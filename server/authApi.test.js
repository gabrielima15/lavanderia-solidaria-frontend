import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import process from 'node:process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));

async function obterPortaLivre() {
  const servidor = createServer();
  await new Promise((resolveListen, reject) => {
    servidor.once('error', reject);
    servidor.listen(0, 'localhost', resolveListen);
  });
  const { port } = servidor.address();
  await new Promise((resolveClose, reject) => {
    servidor.close((erro) => (erro ? reject(erro) : resolveClose()));
  });
  return port;
}

async function aguardarApi(port) {
  for (let tentativa = 0; tentativa < 40; tentativa += 1) {
    try {
      const resposta = await fetch(`http://localhost:${port}/health`);
      if (resposta.ok) return;
    } catch {
      await new Promise((resolveSleep) => setTimeout(resolveSleep, 100));
    }
  }
  throw new Error('A API local não iniciou a tempo.');
}

test('autentica colaboradores e grava contas com senha protegida', async (contexto) => {
  const diretorioTeste = await mkdtemp(join(tmpdir(), 'lavanderia-auth-'));
  const caminhoBanco = join(diretorioTeste, 'db.json');
  const port = await obterPortaLivre();
  const senhaLegada = 'senha-legada-de-teste';
  const senhaNova = 'senha-nova-de-teste';
  const ambienteApi = {
    ...process.env,
    API_HOST: 'localhost',
    API_PORT: String(port),
    DB_FILE: caminhoBanco,
  };
  const database = {
    colaboradores: [{
      id: '1',
      nome: 'Colaborador de teste',
      email: 'colaborador@example.test',
      senha_hash: senhaLegada,
      perfil: 'VOLUNTARIO',
      foto_perfil: '/fotos/colaborador.png',
      ativo: true,
    }],
    beneficiarios: [{ id: '7', nome: 'Pessoa de teste' }],
    agendamentos: [{
      id: '10',
      id_beneficiario: '7',
      data_hora_inicio: '2026-11-29T08:00:00',
      status: 'AGENDADO',
    }],
    atendimentos: [{
      id: '1',
      id_beneficiario: '7',
      id_agendamento: '1',
      status: 'EM_LAVAGEM',
    }],
  };
  await writeFile(caminhoBanco, JSON.stringify(database), 'utf8');

  const processoApi = spawn(process.execPath, [join(projectRoot, 'server', 'authApi.js')], {
    cwd: projectRoot,
    env: ambienteApi,
    stdio: 'ignore',
  });

  contexto.after(async () => {
    if (processoApi.exitCode === null) {
      const processoEncerrado = once(processoApi, 'exit');
      processoApi.kill();
      await processoEncerrado;
    }
    await rm(diretorioTeste, { recursive: true, force: true });
  });

  await aguardarApi(port);
  const processoDuplicado = spawn(
    process.execPath,
    [join(projectRoot, 'server', 'authApi.js')],
    {
      cwd: projectRoot,
      env: ambienteApi,
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  );
  let saidaProcessoDuplicado = '';
  processoDuplicado.stdout.setEncoding('utf8');
  processoDuplicado.stdout.on('data', (trecho) => {
    saidaProcessoDuplicado += trecho;
  });
  const [codigoProcessoDuplicado] = await once(processoDuplicado, 'close');
  assert.equal(codigoProcessoDuplicado, 0);
  assert.match(saidaProcessoDuplicado, /API local já está ativa/);

  const baseUrl = `http://localhost:${port}`;
  const inscricaoSemObjeto = await fetch(`${baseUrl}/inscricoes-voluntarios`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: 'null',
  });
  assert.equal(inscricaoSemObjeto.status, 400);

  const inscricaoInvalida = await fetch(`${baseUrl}/inscricoes-voluntarios`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nome: '', email: 'email-invalido', telefone: '' }),
  });
  assert.equal(inscricaoInvalida.status, 400);

  const inscricao = await fetch(`${baseUrl}/inscricoes-voluntarios`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      nome: 'Voluntária de teste',
      email: ' VOLUNTARIA@example.test ',
      telefone: '(83) 99999-0000',
      area_interesse: 'ATENDIMENTO',
      disponibilidade: 'FLEXIVEL',
    }),
  });
  assert.equal(inscricao.status, 201);
  const dadosInscricao = await inscricao.json();
  assert.equal(dadosInscricao.email, 'voluntaria@example.test');
  assert.equal(dadosInscricao.telefone, '83999990000');
  assert.equal(dadosInscricao.status, 'PENDENTE');

  const login = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'COLABORADOR@example.test', senha: senhaLegada }),
  });
  assert.equal(login.status, 200);
  const dadosLogin = await login.json();
  assert.equal(dadosLogin.user.perfil, 'VOLUNTARIO');
  assert.equal(dadosLogin.user.foto_perfil, '/fotos/colaborador.png');
  assert.equal(typeof dadosLogin.token, 'string');

  const colaboradoresExpostos = await fetch(`${baseUrl}/colaboradores`);
  assert.equal(colaboradoresExpostos.status, 404);

  const painel = await fetch(`${baseUrl}/auth/atendimentos`, {
    headers: { Authorization: `Bearer ${dadosLogin.token}` },
  });
  assert.equal(painel.status, 200);
  assert.equal((await painel.json()).length, 1);

  const agendaDaEquipe = await fetch(`${baseUrl}/auth/agendamentos`, {
    headers: { Authorization: `Bearer ${dadosLogin.token}` },
  });
  assert.equal(agendaDaEquipe.status, 200);
  assert.equal((await agendaDaEquipe.json())[0].nome_beneficiario, 'Pessoa de teste');

  const atendimentosSemSessao = await fetch(`${baseUrl}/auth/atendimentos`);
  assert.equal(atendimentosSemSessao.status, 401);

  const entradaSemSessao = await fetch(`${baseUrl}/auth/agendamentos/10/entrada`, {
    method: 'POST',
  });
  assert.equal(entradaSemSessao.status, 401);

  const entradaInvalida = await fetch(`${baseUrl}/auth/agendamentos/10/entrada`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${dadosLogin.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ quantidade_roupas: 0, peso_kg: 0, observacoes: '' }),
  });
  assert.equal(entradaInvalida.status, 400);

  const dadosEntrada = {
    quantidade_roupas: 6,
    peso_kg: 4.25,
    observacoes: 'Edredom e roupas delicadas.',
  };
  const entrada = await fetch(`${baseUrl}/auth/agendamentos/10/entrada`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${dadosLogin.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(dadosEntrada),
  });
  assert.equal(entrada.status, 201);
  const atendimentoCriado = await entrada.json();
  assert.equal(atendimentoCriado.status, 'AGUARDANDO');
  assert.equal(atendimentoCriado.nome_beneficiario, 'Pessoa de teste');
  assert.equal(atendimentoCriado.quantidade_roupas, 6);
  assert.equal(atendimentoCriado.peso_kg, 4.25);
  assert.equal(atendimentoCriado.observacoes, 'Edredom e roupas delicadas.');

  const entradaDuplicada = await fetch(`${baseUrl}/auth/agendamentos/10/entrada`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${dadosLogin.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(dadosEntrada),
  });
  assert.equal(entradaDuplicada.status, 409);

  for (const status of ['EM_LAVAGEM', 'EM_SECAGEM', 'PRONTO_PARA_RETIRADA', 'ENTREGUE']) {
    const avancar = await fetch(`${baseUrl}/auth/atendimentos/${atendimentoCriado.id}/status`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${dadosLogin.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ status }),
    });
    assert.equal(avancar.status, 200);
    assert.equal((await avancar.json()).status, status);
  }

  const senhaIncorreta = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'colaborador@example.test', senha: 'senha-incorreta' }),
  });
  assert.equal(senhaIncorreta.status, 401);

  const beneficiario = await fetch(`${baseUrl}/auth/beneficiarios`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      nome: 'Beneficiário de teste',
      telefone: '83999990000',
      documento_identificacao: '999.999.999-99',
      email: 'beneficiario@example.test',
      senha: senhaNova,
    }),
  });
  assert.equal(beneficiario.status, 201);
  const dadosBeneficiario = await beneficiario.json();
  assert.equal('senha_hash' in dadosBeneficiario, false);

  const databaseSalvo = JSON.parse(await readFile(caminhoBanco, 'utf8'));
  assert.equal(databaseSalvo.inscricoes_voluntarios.length, 1);
  assert.equal(databaseSalvo.inscricoes_voluntarios[0].id, '1');
  const colaboradorSalvo = databaseSalvo.colaboradores[0];
  const beneficiarioSalvo = databaseSalvo.beneficiarios.find(
    (registro) => registro.email === 'beneficiario@example.test'
  );
  const atendimentoEntregue = databaseSalvo.atendimentos.find(
    (registro) => String(registro.id) === String(atendimentoCriado.id)
  );
  assert.equal(atendimentoEntregue.status, 'ENTREGUE');
  assert.equal(atendimentoEntregue.id_colaborador_entrega, '1');
  assert.ok(atendimentoEntregue.data_entrega);
  assert.match(colaboradorSalvo.senha_hash, /^scrypt\$/);
  assert.match(beneficiarioSalvo.senha_hash, /^scrypt\$/);
  assert.equal('senha' in beneficiarioSalvo, false);
  assert.equal(beneficiarioSalvo.ativo, true);
  assert.ok(beneficiarioSalvo.data_registro);

  const loginBeneficiario = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'beneficiario@example.test', senha: senhaNova }),
  });
  assert.equal(loginBeneficiario.status, 200);
  assert.equal((await loginBeneficiario.json()).user.perfil, 'BENEFICIARIO');
});
