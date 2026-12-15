import { Buffer } from 'node:buffer';
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);
const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const databasePath = resolve(process.env.DB_FILE || resolve(projectRoot, 'db.json'));
const host = process.env.API_HOST || 'localhost';
const port = Number(process.env.API_PORT || 5000);
const sessions = new Map();
const sessionDurationMs = 8 * 60 * 60 * 1000;
let writeQueue = Promise.resolve();

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function readDatabase() {
  const database = JSON.parse(await readFile(databasePath, 'utf8'));
  if (
    !database
    || !Array.isArray(database.colaboradores)
    || !Array.isArray(database.beneficiarios)
    || !Array.isArray(database.agendamentos)
    || !Array.isArray(database.atendimentos)
  ) {
    throw new Error('O banco local não contém as coleções esperadas.');
  }
  return database;
}

async function updateDatabase(update) {
  const operation = writeQueue.then(async () => {
    const database = await readDatabase();
    const result = update(database);
    await writeFile(databasePath, `${JSON.stringify(database, null, 2)}\n`, 'utf8');
    return result;
  });
  writeQueue = operation.catch(() => {});
  return operation;
}

function nextId(records) {
  const ids = records
    .map((record) => Number(record.id))
    .filter((id) => Number.isSafeInteger(id) && id > 0);
  return String(Math.max(0, ...ids) + 1);
}

function compararTextoSeguro(valor, esperado) {
  const valorBuffer = Buffer.from(valor, 'utf8');
  const esperadoBuffer = Buffer.from(esperado, 'utf8');
  return valorBuffer.length === esperadoBuffer.length
    && timingSafeEqual(valorBuffer, esperadoBuffer);
}

async function gerarHashSenha(senha) {
  const salt = randomBytes(16).toString('hex');
  const hash = await scrypt(senha, salt, 64);
  return `scrypt$${salt}$${Buffer.from(hash).toString('hex')}`;
}

async function verificarSenha(senha, senhaHash) {
  if (typeof senhaHash !== 'string' || !senhaHash) {
    return { valida: false, hashAtualizado: null };
  }

  if (senhaHash === 'hash_senha_padrao') {
    return { valida: false, hashAtualizado: null };
  }

  if (senhaHash.startsWith('scrypt$')) {
    const [, salt, hashHex] = senhaHash.split('$');
    if (!salt || !/^[a-f\d]{128}$/i.test(hashHex || '')) {
      return { valida: false, hashAtualizado: null };
    }

    const hashEsperado = Buffer.from(hashHex, 'hex');
    const hashRecebido = Buffer.from(await scrypt(senha, salt, hashEsperado.length));
    return {
      valida: timingSafeEqual(hashRecebido, hashEsperado),
      hashAtualizado: null,
    };
  }

  if (!compararTextoSeguro(senha, senhaHash)) {
    return { valida: false, hashAtualizado: null };
  }

  return {
    valida: true,
    hashAtualizado: await gerarHashSenha(senha),
  };
}

function escreverJson(resposta, status, dados) {
  resposta.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  resposta.end(JSON.stringify(dados));
}

async function lerCorpoJson(requisicao) {
  const partes = [];
  let tamanho = 0;

  for await (const parte of requisicao) {
    tamanho += parte.length;
    if (tamanho > 1024 * 1024) {
      throw new HttpError(413, 'O conteúdo enviado é muito grande.');
    }
    partes.push(parte);
  }

  if (partes.length === 0) return {};

  try {
    return JSON.parse(Buffer.concat(partes).toString('utf8'));
  } catch {
    throw new HttpError(400, 'Os dados enviados não estão em um formato válido.');
  }
}

function beneficiarioPublico(beneficiario) {
  const dadosPublicos = { ...beneficiario };
  delete dadosPublicos.senha_hash;
  return dadosPublicos;
}

function criarInscricaoVoluntario(corpo) {
  if (!corpo || typeof corpo !== 'object' || Array.isArray(corpo)) {
    throw new HttpError(400, 'Envie os dados da inscrição em um objeto válido.');
  }

  const nome = typeof corpo.nome === 'string' ? corpo.nome.trim() : '';
  const email = typeof corpo.email === 'string' ? corpo.email.trim().toLowerCase() : '';
  const telefone = typeof corpo.telefone === 'string'
    ? corpo.telefone.replace(/\D/g, '')
    : '';
  const areaInteresse = typeof corpo.area_interesse === 'string'
    ? corpo.area_interesse
    : '';
  const disponibilidade = typeof corpo.disponibilidade === 'string'
    ? corpo.disponibilidade
    : '';

  if (!nome || nome.length > 120) {
    throw new HttpError(400, 'Informe um nome com até 120 caracteres.');
  }
  if (
    email.length > 254
    || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    throw new HttpError(400, 'Informe um endereço de e-mail válido.');
  }
  if (telefone.length !== 10 && telefone.length !== 11) {
    throw new HttpError(400, 'Informe um telefone válido com DDD.');
  }
  if (!['LAVAGEM', 'ATENDIMENTO', 'ORGANIZACAO', 'DIVULGACAO', 'OUTRO'].includes(areaInteresse)) {
    throw new HttpError(400, 'Selecione uma forma de contribuição válida.');
  }
  if (!['MANHA', 'TARDE', 'FIM_DE_SEMANA', 'FLEXIVEL'].includes(disponibilidade)) {
    throw new HttpError(400, 'Selecione uma disponibilidade válida.');
  }

  return { nome, email, telefone, area_interesse: areaInteresse, disponibilidade };
}

function emailJaCadastrado(database, email) {
  const emailNormalizado = email.toLowerCase();
  return [...database.colaboradores, ...database.beneficiarios].some(
    (registro) => registro.email?.trim().toLowerCase() === emailNormalizado
  );
}

async function criarBeneficiario(corpo) {
  const nome = typeof corpo.nome === 'string' ? corpo.nome.trim() : '';
  const telefone = typeof corpo.telefone === 'string' ? corpo.telefone : '';
  const documento = typeof corpo.documento_identificacao === 'string'
    ? corpo.documento_identificacao
    : '';
  const email = typeof corpo.email === 'string' ? corpo.email.trim() : '';
  const senha = corpo.senha;

  if (!nome || !telefone || !documento) {
    throw new HttpError(400, 'Informe nome, telefone e documento do beneficiário.');
  }
  if (senha !== undefined && (typeof senha !== 'string' || senha.length < 8)) {
    throw new HttpError(400, 'A senha deve conter pelo menos 8 caracteres.');
  }
  if (senha && (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    throw new HttpError(400, 'Informe um e-mail válido para criar uma conta.');
  }

  const senhaHash = senha ? await gerarHashSenha(senha) : null;
  return updateDatabase((database) => {
    if (email && emailJaCadastrado(database, email)) {
      throw new HttpError(409, 'Este e-mail já está cadastrado.');
    }

    const beneficiario = {
      id: nextId(database.beneficiarios),
      nome,
      telefone,
      documento_identificacao: documento,
      email: email || null,
      senha_hash: senhaHash,
      ativo: true,
      data_registro: new Date().toISOString(),
    };
    database.beneficiarios.push(beneficiario);
    return beneficiarioPublico(beneficiario);
  });
}

function sessaoDaRequisicao(requisicao) {
  const token = requisicao.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return null;

  const sessao = sessions.get(token);
  if (!sessao || sessao.expiraEm <= Date.now()) {
    sessions.delete(token);
    return null;
  }
  return sessao;
}

function exigirColaborador(requisicao) {
  const sessao = sessaoDaRequisicao(requisicao);
  if (!sessao) throw new HttpError(401, 'Entre novamente para acessar o painel.');
  if (!['RESPONSAVEL', 'VOLUNTARIO'].includes(sessao.usuario.perfil)) {
    throw new HttpError(403, 'Você não tem permissão para acessar este painel.');
  }
  return sessao;
}

async function fazerLogin(requisicao, resposta) {
  const corpo = await lerCorpoJson(requisicao);
  const email = typeof corpo.email === 'string' ? corpo.email.trim().toLowerCase() : '';
  const senha = typeof corpo.senha === 'string' ? corpo.senha : '';
  if (!email || !senha) {
    throw new HttpError(400, 'Informe seu e-mail e sua senha.');
  }

  const database = await readDatabase();
  const colaborador = database.colaboradores.find(
    (registro) => registro.email?.trim().toLowerCase() === email
  );
  const beneficiario = database.beneficiarios.find(
    (registro) => registro.email?.trim().toLowerCase() === email
  );
  const registro = colaborador || beneficiario;
  const colecao = colaborador ? 'colaboradores' : 'beneficiarios';
  const perfil = colaborador ? colaborador.perfil : 'BENEFICIARIO';

  if (!registro || registro.ativo === false) {
    throw new HttpError(401, 'E-mail ou senha inválidos.');
  }

  const verificacao = await verificarSenha(senha, registro.senha_hash);
  if (!verificacao.valida) {
    throw new HttpError(401, 'E-mail ou senha inválidos.');
  }

  if (verificacao.hashAtualizado) {
    await updateDatabase((dadosAtuais) => {
      const contaAtual = dadosAtuais[colecao].find(
        (conta) => String(conta.id) === String(registro.id)
      );
      if (!contaAtual) throw new HttpError(401, 'E-mail ou senha inválidos.');
      contaAtual.senha_hash = verificacao.hashAtualizado;
    });
  }

  const token = randomBytes(32).toString('hex');
  const usuario = {
    id: registro.id,
    nome: registro.nome,
    email: registro.email,
    perfil,
    ...(typeof registro.foto_perfil === 'string' && registro.foto_perfil.trim()
      ? { foto_perfil: registro.foto_perfil.trim() }
      : {}),
  };
  sessions.set(token, {
    usuario,
    expiraEm: Date.now() + sessionDurationMs,
  });
  escreverJson(resposta, 200, { token, user: usuario });
}

function definirCors(requisicao, resposta) {
  const origem = requisicao.headers.origin;
  if (origem && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origem)) {
    resposta.setHeader('Access-Control-Allow-Origin', origem);
    resposta.setHeader('Vary', 'Origin');
  }
  resposta.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  resposta.setHeader('Access-Control-Allow-Methods', 'GET, PATCH, POST, OPTIONS');
}

const servidor = createServer(async (requisicao, resposta) => {
  definirCors(requisicao, resposta);

  if (requisicao.method === 'OPTIONS') {
    resposta.writeHead(204);
    resposta.end();
    return;
  }

  try {
    const url = new URL(requisicao.url, 'http://127.0.0.1');

    if (requisicao.method === 'GET' && url.pathname === '/health') {
      escreverJson(resposta, 200, { status: 'ok' });
      return;
    }

    if (requisicao.method === 'POST' && url.pathname === '/auth/login') {
      await fazerLogin(requisicao, resposta);
      return;
    }

    if (requisicao.method === 'POST' && url.pathname === '/inscricoes-voluntarios') {
      const dadosInscricao = criarInscricaoVoluntario(await lerCorpoJson(requisicao));
      const inscricao = await updateDatabase((database) => {
        if (database.inscricoes_voluntarios === undefined) {
          database.inscricoes_voluntarios = [];
        }
        if (!Array.isArray(database.inscricoes_voluntarios)) {
          throw new Error('A coleção de inscrições de voluntários é inválida.');
        }

        const novaInscricao = {
          id: nextId(database.inscricoes_voluntarios),
          ...dadosInscricao,
          status: 'PENDENTE',
          criada_em: new Date().toISOString(),
        };
        database.inscricoes_voluntarios.push(novaInscricao);
        return novaInscricao;
      });
      escreverJson(resposta, 201, inscricao);
      return;
    }

    if (
      requisicao.method === 'POST'
      && ['/auth/beneficiarios', '/beneficiarios'].includes(url.pathname)
    ) {
      const beneficiario = await criarBeneficiario(await lerCorpoJson(requisicao));
      escreverJson(resposta, 201, beneficiario);
      return;
    }

    if (requisicao.method === 'GET' && url.pathname === '/beneficiarios') {
      const database = await readDatabase();
      const documento = url.searchParams.get('documento_identificacao');
      const cpf = url.searchParams.get('CPF');
      const email = url.searchParams.get('email')?.toLowerCase();
      if (!documento && !cpf && !email) {
        throw new HttpError(400, 'Informe um documento para localizar o beneficiário.');
      }
      const beneficiarios = database.beneficiarios.filter((beneficiario) =>
        (!documento || beneficiario.documento_identificacao === documento)
        && (!cpf || beneficiario.CPF === cpf)
        && (!email || beneficiario.email?.toLowerCase() === email)
      );
      escreverJson(resposta, 200, beneficiarios.map(beneficiarioPublico));
      return;
    }

    if (requisicao.method === 'GET' && url.pathname === '/agendamentos') {
      const database = await readDatabase();
      escreverJson(resposta, 200, database.agendamentos);
      return;
    }

    if (requisicao.method === 'GET' && url.pathname === '/auth/agendamentos') {
      exigirColaborador(requisicao);
      const database = await readDatabase();
      const beneficiarios = new Map(
        database.beneficiarios.map((beneficiario) => [
          String(beneficiario.id),
          beneficiario.nome,
        ])
      );
      const agendamentos = database.agendamentos.map((agendamento) => ({
        ...agendamento,
        nome_beneficiario: beneficiarios.get(String(agendamento.id_beneficiario))
          || 'Beneficiário',
      }));
      escreverJson(resposta, 200, agendamentos);
      return;
    }

    const rotaEntradaAgendamento = url.pathname.match(
      /^\/auth\/agendamentos\/([^/]+)\/entrada$/
    );
    if (requisicao.method === 'POST' && rotaEntradaAgendamento) {
      const sessao = exigirColaborador(requisicao);
      const corpo = await lerCorpoJson(requisicao);
      const quantidadeRoupas = Number(corpo.quantidade_roupas);
      const pesoKg = Number(corpo.peso_kg);
      const observacoes = corpo.observacoes ?? '';
      if (!Number.isSafeInteger(quantidadeRoupas) || quantidadeRoupas < 1) {
        throw new HttpError(400, 'Informe uma quantidade válida de peças.');
      }
      if (!Number.isFinite(pesoKg) || pesoKg <= 0) {
        throw new HttpError(400, 'Informe um peso válido em quilogramas.');
      }
      if (typeof observacoes !== 'string' || observacoes.length > 500) {
        throw new HttpError(400, 'As observações devem ter no máximo 500 caracteres.');
      }

      const atendimento = await updateDatabase((database) => {
        const agendamento = database.agendamentos.find(
          (item) => String(item.id) === decodeURIComponent(rotaEntradaAgendamento[1])
        );
        if (!agendamento || agendamento.status === 'CANCELADO') {
          throw new HttpError(404, 'O agendamento não foi encontrado.');
        }
        if (agendamento.status !== 'AGENDADO') {
          throw new HttpError(409, 'Este agendamento não está aguardando entrada.');
        }
        if (database.atendimentos.some(
          (item) => String(item.id_agendamento) === String(agendamento.id)
        )) {
          throw new HttpError(409, 'A entrada deste agendamento já foi registrada.');
        }

        const novoAtendimento = {
          id: nextId(database.atendimentos),
          id_beneficiario: agendamento.id_beneficiario,
          id_agendamento: agendamento.id,
          id_colaborador_entrada: sessao.usuario.id,
          id_colaborador_entrega: null,
          data_entrada: new Date().toISOString(),
          quantidade_roupas: quantidadeRoupas,
          peso_kg: pesoKg,
          status: 'AGUARDANDO',
          data_entrega: null,
          observacoes: observacoes.trim(),
        };
        database.atendimentos.push(novoAtendimento);
        agendamento.status = 'EM_ATENDIMENTO';

        return {
          ...novoAtendimento,
          nome_beneficiario: database.beneficiarios.find(
            (beneficiario) => String(beneficiario.id) === String(agendamento.id_beneficiario)
          )?.nome || 'Beneficiário',
        };
      });
      escreverJson(resposta, 201, atendimento);
      return;
    }

    if (requisicao.method === 'POST' && url.pathname === '/agendamentos') {
      const corpo = await lerCorpoJson(requisicao);
      if (!corpo.id_beneficiario || !corpo.data_hora_inicio) {
        throw new HttpError(400, 'Informe o beneficiário e o horário do agendamento.');
      }
      const agendamento = await updateDatabase((database) => {
        const novoAgendamento = { ...corpo, id: nextId(database.agendamentos) };
        database.agendamentos.push(novoAgendamento);
        return novoAgendamento;
      });
      escreverJson(resposta, 201, agendamento);
      return;
    }

    if (requisicao.method === 'GET' && url.pathname === '/auth/atendimentos') {
      exigirColaborador(requisicao);
      const database = await readDatabase();
      const beneficiarios = new Map(
        database.beneficiarios.map((beneficiario) => [
          String(beneficiario.id),
          beneficiario.nome,
        ])
      );
      const atendimentos = database.atendimentos.map((atendimento) => ({
        ...atendimento,
        nome_beneficiario: beneficiarios.get(String(atendimento.id_beneficiario))
          || 'Beneficiário',
      }));
      escreverJson(resposta, 200, atendimentos);
      return;
    }

    const rotaStatusAtendimento = url.pathname.match(
      /^\/auth\/atendimentos\/([^/]+)\/status$/
    );
    if (requisicao.method === 'PATCH' && rotaStatusAtendimento) {
      const sessao = exigirColaborador(requisicao);
      const corpo = await lerCorpoJson(requisicao);
      const proximaEtapa = {
        AGUARDANDO: 'EM_LAVAGEM',
        EM_LAVAGEM: 'EM_SECAGEM',
        EM_SECAGEM: 'PRONTO_PARA_RETIRADA',
        PRONTO_PARA_RETIRADA: 'ENTREGUE',
      };
      const atendimento = await updateDatabase((database) => {
        const registro = database.atendimentos.find(
          (item) => String(item.id) === decodeURIComponent(rotaStatusAtendimento[1])
        );
        if (!registro) throw new HttpError(404, 'O atendimento não foi encontrado.');

        const proxima = proximaEtapa[String(registro.status).toUpperCase()];
        if (!proxima || corpo.status !== proxima) {
          throw new HttpError(409, 'O atendimento não pode avançar para essa etapa.');
        }
        if (proxima === 'EM_LAVAGEM') {
          const maquinasEmUso = database.atendimentos.filter((item) =>
            String(item.status).toUpperCase() === 'EM_LAVAGEM'
          ).length;
          if (maquinasEmUso >= 2) {
            throw new HttpError(409, 'Todas as máquinas estão ocupadas.');
          }
        }

        registro.status = proxima;
        if (proxima === 'ENTREGUE') {
          registro.data_entrega = new Date().toISOString();
          registro.id_colaborador_entrega = sessao.usuario.id;
        }
        return {
          ...registro,
          nome_beneficiario: database.beneficiarios.find(
            (beneficiario) => String(beneficiario.id) === String(registro.id_beneficiario)
          )?.nome || 'Beneficiário',
        };
      });
      escreverJson(resposta, 200, atendimento);
      return;
    }

    if (requisicao.method === 'GET' && url.pathname === '/atendimentos') {
      throw new HttpError(401, 'Entre na sua conta para acessar os atendimentos.');
    }

    throw new HttpError(404, 'O endereço solicitado não existe.');
  } catch (erro) {
    const status = erro instanceof HttpError ? erro.status : 500;
    const mensagem = erro instanceof HttpError
      ? erro.message
      : 'Ocorreu um erro interno no serviço. Tente novamente.';
    escreverJson(resposta, status, { message: mensagem });
  }
});

servidor.on('error', (erro) => {
  if (erro.code !== 'EADDRINUSE') {
    console.error('Não foi possível iniciar a API local:', erro);
    process.exitCode = 1;
    return;
  }

  fetch(`http://${host}:${port}/health`, { signal: AbortSignal.timeout(1500) })
    .then(async (resposta) => {
      if (resposta.ok && (await resposta.json()).status === 'ok') {
        console.log(`A API local já está ativa em http://${host}:${port}.`);
        return;
      }

      throw new Error('A porta está ocupada por outro serviço.');
    })
    .catch(() => {
      console.error(
        `Não foi possível iniciar a API local: a porta ${port} já está em uso por outro serviço.`
      );
      console.error('Encerre esse serviço ou configure outra porta em API_PORT.');
      process.exitCode = 1;
    });
});

servidor.listen(port, host, () => {
  console.log(`API local da Lavanderia Solidária disponível em http://${host}:${port}`);
});
