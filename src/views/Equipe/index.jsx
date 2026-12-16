import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Alert,
  Button,
  Form,
  InputGroup,
  Modal,
  Spinner,
} from 'react-bootstrap';
import {
  ArrowLeft,
  CalendarDays,
  Check,
  ChevronRight,
  ClipboardList,
  Clock3,
  Droplets,
  FileText,
  Phone,
  Plus,
  Shirt,
  UserRound,
  UsersRound,
  WashingMachine,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { obterMensagemErroApi } from '../../services/api';
import { cadastrarBeneficiario } from '../../services/beneficiarioService';
import {
  listarAgendamentosEquipe,
} from '../../services/agendamentoService';
import {
  avancarAtendimento,
  listarAtendimentos,
  registrarEntradaAgendamento,
} from '../../services/atendimentoService';
import ConfirmModal from '../../components/ui/ConfirmModal';
import {
  mascararCPF,
  mascararTelefone,
  somenteDigitos,
} from '../../utils/formMasks';
import useAuth from '../../contexts/useAuth';
import './Equipe.css';

const HORARIOS = ['08:00', '09:30', '11:00', '14:00', '15:30', '17:00'];
const QUANTIDADE_MAQUINAS = 2;
const VAGAS_POR_HORARIO = 2;
const ETAPAS = [
  { status: 'AGUARDANDO', titulo: 'Aguardando', cor: 'aguardando' },
  { status: 'EM_LAVAGEM', titulo: 'Em lavagem', cor: 'lavagem' },
  { status: 'EM_SECAGEM', titulo: 'Em secagem', cor: 'secagem' },
  { status: 'PRONTO_PARA_RETIRADA', titulo: 'Pronto para retirada', cor: 'retirada' },
  { status: 'ENTREGUE', titulo: 'Entregue', cor: 'entregue' },
];
const PROXIMA_ETAPA = {
  AGUARDANDO: 'EM_LAVAGEM',
  EM_LAVAGEM: 'EM_SECAGEM',
  EM_SECAGEM: 'PRONTO_PARA_RETIRADA',
  PRONTO_PARA_RETIRADA: 'ENTREGUE',
};
const FORMULARIO_INICIAL = { nome: '', telefone: '', documento: '' };
const ENTRADA_INICIAL = { quantidade_roupas: '', peso_kg: '', observacoes: '' };
const INTERVALO_ATUALIZACAO_MS = 10000;

function extrairRegistros(resposta, descricao) {
  if (Array.isArray(resposta.data)) return resposta.data;
  if (Array.isArray(resposta.data?.content)) return resposta.data.content;
  throw new Error(`A API retornou uma lista de ${descricao} inválida.`);
}

function dataLocalISO(data) {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

function obterStatus(registro) {
  return String(registro.status ?? '').toUpperCase();
}

function formatarHora(valor) {
  if (!valor) return '--:--';
  return valor.slice(11, 16) || '--:--';
}

function obterIniciais(nome) {
  return String(nome || 'Beneficiário')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((parte) => parte[0]?.toUpperCase() ?? '')
    .join('');
}

function nomeCurto(nome) {
  const partes = String(nome || 'Beneficiário').trim().split(/\s+/);
  return partes.length > 1 ? `${partes[0]} ${partes[1][0]}.` : partes[0];
}

export default function Equipe() {
  const { user } = useAuth();
  const [agendamentos, setAgendamentos] = useState([]);
  const [atendimentos, setAtendimentos] = useState([]);
  const [formulario, setFormulario] = useState(FORMULARIO_INICIAL);
  const [dadosEntrada, setDadosEntrada] = useState(ENTRADA_INICIAL);
  const [carregando, setCarregando] = useState(true);
  const [salvandoBeneficiario, setSalvandoBeneficiario] = useState(false);
  const [atendimentoEmAtualizacao, setAtendimentoEmAtualizacao] = useState(null);
  const [acaoPendente, setAcaoPendente] = useState(null);
  const [mensagemErro, setMensagemErro] = useState('');
  const [tentativa, setTentativa] = useState(0);
  const cadastroEmCurso = useRef(false);
  const atualizacaoEmCurso = useRef(false);
  const acaoPendenteRef = useRef(null);

  useEffect(() => {
    acaoPendenteRef.current = acaoPendente;
  }, [acaoPendente]);

  const carregarDados = useCallback(({ silencioso = false } = {}) => {
    return Promise.all([listarAgendamentosEquipe(), listarAtendimentos()])
      .then(([respostaAgendamentos, respostaAtendimentos]) => {
        setAgendamentos(extrairRegistros(respostaAgendamentos, 'agendamentos'));
        setAtendimentos(extrairRegistros(respostaAtendimentos, 'atendimentos'));
        setMensagemErro('');
      })
      .catch((erro) => {
        if (!silencioso) {
          setMensagemErro(
            obterMensagemErroApi(
              erro,
              'Não foi possível carregar os dados da equipe. Tente novamente.'
            )
          );
        }
      })
      .finally(() => {
        if (!silencioso) setCarregando(false);
      });
  }, []);

  useEffect(() => {
    carregarDados();
  }, [tentativa, carregarDados]);

  // Atualização periódica: reflete mudanças de outros usuários sem
  // interromper modal/ação em andamento e sem rodar com a aba oculta.
  useEffect(() => {
    const intervalo = setInterval(() => {
      if (document.hidden || atualizacaoEmCurso.current || acaoPendenteRef.current) return;
      carregarDados({ silencioso: true });
    }, INTERVALO_ATUALIZACAO_MS);
    return () => clearInterval(intervalo);
  }, [carregarDados]);

  const agora = new Date();
  const hojeISO = dataLocalISO(agora);
  const agendamentosHoje = agendamentos.filter((agendamento) =>
    agendamento.data_hora_inicio?.slice(0, 10) === hojeISO
    && !['CANCELADO', 'CONCLUIDO'].includes(obterStatus(agendamento))
  );
  const idsDeAgendamentosRegistrados = new Set(
    atendimentos.map((atendimento) => String(atendimento.id_agendamento))
  );
  const filaDeAgendamentos = agendamentosHoje
    .filter((agendamento) =>
      obterStatus(agendamento) === 'AGENDADO'
      && !idsDeAgendamentosRegistrados.has(String(agendamento.id))
    )
    .map((agendamento) => ({
      ...agendamento,
      id: `agendamento-${agendamento.id}`,
      id_agendamento: agendamento.id,
      data_entrada: agendamento.data_hora_inicio,
      status: 'AGUARDANDO',
      origem: 'agendamento',
    }));
  const filaDeAtendimentos = atendimentos.filter(
    (atendimento) => obterStatus(atendimento) === 'AGUARDANDO'
  );
  const fila = [...filaDeAtendimentos, ...filaDeAgendamentos].sort((a, b) =>
    String(a.data_entrada || a.data_hora_inicio || a.criado_em || '')
      .localeCompare(String(b.data_entrada || b.data_hora_inicio || b.criado_em || ''))
  );
  const emOperacao = atendimentos.filter((atendimento) =>
    obterStatus(atendimento) === 'EM_LAVAGEM'
  ).length;
  const maquinasDisponiveis = Math.max(0, QUANTIDADE_MAQUINAS - emOperacao);
  const nomeExibicao = user?.nome?.trim().split(/\s+/)[0] || 'equipe';

  async function cadastrarNovoBeneficiario(event) {
    event.preventDefault();
    if (cadastroEmCurso.current) return;
    const telefone = somenteDigitos(formulario.telefone);
    const documento = somenteDigitos(formulario.documento);

    if (!formulario.nome.trim()) {
      toast.error('Informe o nome completo do beneficiário.');
      return;
    }
    if (telefone.length !== 11) {
      toast.error('Informe o telefone com DDD e 11 números.');
      return;
    }
    if (documento.length !== 11) {
      toast.error('Informe um CPF com 11 números.');
      return;
    }

    cadastroEmCurso.current = true;
    setSalvandoBeneficiario(true);
    try {
      await cadastrarBeneficiario({
        nome: formulario.nome.trim(),
        telefone,
        documento_identificacao: mascararCPF(documento),
      });
      setFormulario(FORMULARIO_INICIAL);
      toast.success('Beneficiário cadastrado com sucesso.');
    } catch (erro) {
      toast.error(
        obterMensagemErroApi(
          erro,
          'Não foi possível cadastrar o beneficiário. Confira os dados e tente novamente.'
        )
      );
    } finally {
      cadastroEmCurso.current = false;
      setSalvandoBeneficiario(false);
    }
  }

  async function registrarEntrada(agendamento, dados) {
    if (atualizacaoEmCurso.current) return;
    const quantidadeRoupas = Number(dados.quantidade_roupas);
    const pesoKg = Number(dados.peso_kg);
    if (!Number.isSafeInteger(quantidadeRoupas) || quantidadeRoupas < 1) {
      toast.error('Informe uma quantidade válida de peças.');
      return;
    }
    if (!Number.isFinite(pesoKg) || pesoKg <= 0) {
      toast.error('Informe um peso válido em quilogramas.');
      return;
    }

    atualizacaoEmCurso.current = true;
    setAtendimentoEmAtualizacao(agendamento.id_agendamento);
    try {
      const { data } = await registrarEntradaAgendamento(agendamento.id_agendamento, {
        quantidade_roupas: quantidadeRoupas,
        peso_kg: pesoKg,
        observacoes: dados.observacoes.trim(),
      });
      setAtendimentos((anteriores) => [...anteriores, data]);
      setAgendamentos((anteriores) =>
        anteriores.map((item) => String(item.id) === String(agendamento.id_agendamento)
          ? { ...item, status: 'EM_ATENDIMENTO' }
          : item)
      );
      if (maquinasDisponiveis > 0) {
        try {
          const { data: atendimentoLavado } = await avancarAtendimento(data.id, 'EM_LAVAGEM');
          setAtendimentos((anteriores) =>
            anteriores.map((item) =>
              String(item.id) === String(atendimentoLavado.id) ? atendimentoLavado : item
            )
          );
          toast.success(`${atendimentoLavado.nome_beneficiario || 'Beneficiário'} entrou na lavagem.`);
        } catch (erroAutomatico) {
          toast.error(
            obterMensagemErroApi(
              erroAutomatico,
              'Entrada registrada, mas não foi possível colocá-la em lavagem agora.'
            )
          );
        }
      } else {
        toast.success('Entrada registrada. Atendimento adicionado à fila de espera.');
      }
      setDadosEntrada(ENTRADA_INICIAL);
      setAcaoPendente(null);
    } catch (erro) {
      toast.error(
        obterMensagemErroApi(
          erro,
          'Não foi possível registrar a entrada. Tente novamente.'
        )
      );
    } finally {
      atualizacaoEmCurso.current = false;
      setAtendimentoEmAtualizacao(null);
    }
  }

  function chamarProximoDaFila() {
    if (maquinasDisponiveis <= 0) {
      toast.error('Não há máquinas disponíveis no momento.');
      return;
    }

    const primeiro = fila[0];
    if (!primeiro) {
      toast.success('Não há ninguém aguardando na fila.');
      return;
    }

    if (primeiro.origem === 'agendamento') {
      setAcaoPendente({ tipo: 'entrada', atendimento: primeiro });
      return;
    }

    avancarEtapa(primeiro);
  }

  async function avancarEtapa(atendimento) {
    if (atualizacaoEmCurso.current) return;
    const statusAtual = obterStatus(atendimento);
    const proximoStatus = PROXIMA_ETAPA[statusAtual];
    if (!proximoStatus) return;

    atualizacaoEmCurso.current = true;
    setAtendimentoEmAtualizacao(atendimento.id);
    try {
      const { data } = await avancarAtendimento(atendimento.id, proximoStatus);
      setAtendimentos((anteriores) => anteriores.map((item) =>
        String(item.id) === String(atendimento.id) ? data : item
      ));
      if (proximoStatus === 'EM_SECAGEM') {
        const proximoDaFila = filaDeAtendimentos[0];
        if (proximoDaFila) {
          try {
            const { data: atendimentoLavado } = await avancarAtendimento(
              proximoDaFila.id,
              'EM_LAVAGEM'
            );
            setAtendimentos((anteriores) =>
              anteriores.map((item) =>
                String(item.id) === String(atendimentoLavado.id)
                  ? atendimentoLavado
                  : item
              )
            );
            toast.success(
              `${atendimentoLavado.nome_beneficiario || 'Beneficiário'} ocupou a máquina livre.`
            );
          } catch (erroAutomatico) {
            toast.error(
              obterMensagemErroApi(
                erroAutomatico,
                'A máquina foi liberada, mas o próximo da fila não pôde ser chamado.'
              )
            );
          }
        }
      }
      setAcaoPendente(null);
      if (proximoStatus === 'ENTREGUE') {
        toast.success(`Entrega confirmada para ${atendimento.nome_beneficiario || 'beneficiário'}.`);
      } else {
        toast.success(`Atendimento avançou para "${ETAPAS.find(
          (etapa) => etapa.status === proximoStatus
        )?.titulo}".`);
      }
    } catch (erro) {
      toast.error(
        obterMensagemErroApi(
          erro,
          'Não foi possível avançar o atendimento. Tente novamente.'
        )
      );
    } finally {
      atualizacaoEmCurso.current = false;
      setAtendimentoEmAtualizacao(null);
    }
  }

  function atualizarCampo({ target: { name, value } }) {
    const valorFormatado = name === 'telefone'
      ? mascararTelefone(value)
      : name === 'documento'
        ? mascararCPF(value)
        : value;
    setFormulario((atual) => ({ ...atual, [name]: valorFormatado }));
  }

  function atualizarDadoEntrada({ target: { name, value } }) {
    setDadosEntrada((atual) => ({ ...atual, [name]: value }));
  }

  function fecharModalEntrada() {
    if (atendimentoEmAtualizacao) return;
    setAcaoPendente(null);
    setDadosEntrada(ENTRADA_INICIAL);
  }

  const atendimentoPendente = acaoPendente?.atendimento;
  const etapaAtualPendente = ETAPAS.find(
    (etapa) => etapa.status === obterStatus(atendimentoPendente || {})
  );
  const etapaDestinoPendente = acaoPendente?.tipo === 'entrada'
    ? ETAPAS[0]
    : ETAPAS.find(
      (etapa) => etapa.status === PROXIMA_ETAPA[obterStatus(atendimentoPendente || {})]
    );
  const nomePendente = atendimentoPendente?.nome_beneficiario || 'Beneficiário';
  const ehEntradaPendente = acaoPendente?.tipo === 'entrada';
  const ehEntregaPendente = acaoPendente?.tipo === 'entrega';
  const mensagemConfirmacao = ehEntregaPendente
    ? `Confirma a entrega das roupas de ${nomePendente} (atendimento #${atendimentoPendente?.id}) ao beneficiário?`
    : `Confirma mover ${nomePendente} de "${etapaAtualPendente?.titulo}" para "${etapaDestinoPendente?.titulo}"?`;

  return (
    <div className="equipe-page">
      <header className="equipe-topbar">
        <div className="equipe-topbar-content">
          <Link className="equipe-brand" to="/" aria-label="Lavanderia Solidária - início">
            <Droplets size={20} aria-hidden="true" />
            <span>Lavanderia<br />Solidária</span>
          </Link>
          <span className="equipe-topbar-label">Operação da equipe</span>
          <div className="equipe-topbar-actions">
            <Button as={Link} to="/equipe/atendimentos" variant="outline-primary" size="sm">
              <ClipboardList size={15} aria-hidden="true" /> Atendimentos
            </Button>
            <Button as={Link} to="/" variant="outline-primary" size="sm" aria-label="Voltar ao site">
              <ArrowLeft size={15} aria-hidden="true" /> Voltar
            </Button>
          </div>
        </div>
      </header>

      <main className="equipe-main">
        <div className="equipe-heading">
          <div>
            <p className="equipe-eyebrow">Painel da equipe</p>
            <h1>Bom dia, {nomeExibicao}.</h1>
            <p>Acompanhe a operação e os atendimentos da lavanderia em um só lugar.</p>
          </div>
          <div className="equipe-date">
            <CalendarDays size={16} aria-hidden="true" />
            <span>{format(agora, "EEEE, dd 'de' MMMM", { locale: ptBR })}</span>
          </div>
        </div>

        {mensagemErro && (
          <Alert variant="danger" role="alert" className="equipe-error">
            <span>{mensagemErro}</span>
            <Button
              variant="outline-danger"
              size="sm"
              onClick={() => {
                setCarregando(true);
                setTentativa((valor) => valor + 1);
              }}
              disabled={carregando}
            >
              {carregando ? <><Spinner size="sm" animation="border" aria-hidden="true" /> Carregando...</> : 'Tentar novamente'}
            </Button>
          </Alert>
        )}

        <section className="equipe-resumo" aria-label="Resumo da operação">
          <article className="equipe-summary-card">
            <span className="equipe-summary-icon equipe-summary-icon--teal">
              <CalendarDays size={18} aria-hidden="true" />
            </span>
            <div>
              <strong>{carregando ? '—' : agendamentosHoje.length}</strong>
              <span>agendamentos hoje</span>
            </div>
          </article>
          <article className="equipe-summary-card">
            <span className="equipe-summary-icon equipe-summary-icon--yellow">
              <WashingMachine size={18} aria-hidden="true" />
            </span>
            <div>
              <strong>{carregando ? '—' : maquinasDisponiveis}</strong>
              <span>máquinas disponíveis</span>
            </div>
          </article>
          <article className="equipe-summary-card">
            <span className="equipe-summary-icon equipe-summary-icon--coral">
              <UsersRound size={18} aria-hidden="true" />
            </span>
            <div>
              <strong>{carregando ? '—' : fila.length}</strong>
              <span>pessoas na fila</span>
            </div>
          </article>
        </section>

        <div className="equipe-top-grid">
          <section className="equipe-panel" aria-labelledby="agenda-titulo">
            <div className="equipe-panel-heading">
              <div>
                <p className="equipe-eyebrow">Capacidade física</p>
                <h2 id="agenda-titulo">Grade de agendamento</h2>
              </div>
              <span className="equipe-capacity">
                <span aria-hidden="true">●</span> 2 máquinas por horário
              </span>
            </div>

            {carregando ? (
              <div className="equipe-slot-grid equipe-skeleton-grid" role="status" aria-label="Carregando agenda">
                {HORARIOS.map((horario) => (
                  <div className="equipe-slot equipe-skeleton-slot" key={horario} aria-hidden="true">
                    <span className="equipe-skeleton-bar equipe-skeleton-bar--short" />
                    <span className="equipe-skeleton-bar" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="equipe-slot-grid">
                {HORARIOS.map((horario) => {
                  const agendamentosDoHorario = agendamentosHoje.filter(
                    (agendamento) =>
                      agendamento.data_hora_inicio?.slice(11, 16) === horario
                  );
                  const vagas = Math.max(
                    0,
                    VAGAS_POR_HORARIO - agendamentosDoHorario.length
                  );

                  return (
                    <article className="equipe-slot" key={horario}>
                      <div className="equipe-slot-heading">
                        <strong>{horario}</strong>
                        <span className={vagas ? 'equipe-slot-open' : 'equipe-slot-full'}>
                          {vagas ? `${vagas} vagas` : 'Lotado'}
                        </span>
                      </div>
                      <div className="equipe-slot-machines">
                        {Array.from({ length: VAGAS_POR_HORARIO }).map((_, index) => (
                          <span
                            className={index < agendamentosDoHorario.length ? 'filled' : ''}
                            key={`${horario}-${index}`}
                            aria-label={index < agendamentosDoHorario.length
                              ? 'Máquina reservada'
                              : 'Máquina disponível'}
                          >
                            <WashingMachine size={15} aria-hidden="true" />
                          </span>
                        ))}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            <div className="equipe-queue">
              <div className="equipe-queue-header">
                <span className="equipe-queue-icon">
                  <UsersRound size={20} aria-hidden="true" />
                </span>
                <div>
                  <strong>Fila de espera</strong>
                  <span>
                    {fila.length
                      ? `${fila.length} ${fila.length === 1 ? 'pessoa aguardando' : 'pessoas aguardando'} hoje`
                      : 'Nenhuma pessoa aguardando hoje'}
                  </span>
                </div>
                <strong className="equipe-queue-count" aria-label={`${fila.length} pessoas na fila`}>
                  {fila.length}
                </strong>
              </div>

              {fila.length ? (
                <ol className="equipe-queue-list" aria-label="Ordem da fila de espera">
                  {fila.map((item, index) => (
                    <li key={item.id}>
                      <span>{index + 1}</span>
                      <strong>{item.nome_beneficiario || 'Beneficiário'}</strong>
                      {index === 0 && <small>Próximo</small>}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="equipe-queue-empty">Nenhum nome na fila no momento.</p>
              )}

              <Button
                type="button"
                variant="primary"
                className="equipe-queue-call"
                onClick={chamarProximoDaFila}
                disabled={Boolean(atendimentoEmAtualizacao) || !fila.length || maquinasDisponiveis <= 0}
              >
                <WashingMachine size={16} aria-hidden="true" />
                {maquinasDisponiveis > 0 ? 'Chamar próximo da fila' : 'Aguardando máquina'}
              </Button>
            </div>
          </section>

          <aside className="equipe-panel equipe-shortcut-panel">
            <div className="equipe-shortcut-heading">
              <div>
                <p className="equipe-eyebrow">Atendimento rápido</p>
                <h2>Novo beneficiário</h2>
              </div>
              <span className="equipe-shortcut-icon">
                <UserRound size={20} aria-hidden="true" />
              </span>
            </div>
            <p>Somente os dados essenciais para agilizar o atendimento presencial.</p>

            <Form className="equipe-quick-form" onSubmit={cadastrarNovoBeneficiario} noValidate>
              <Form.Group controlId="equipe-nome">
                <Form.Label>Nome completo</Form.Label>
                <InputGroup>
                  <InputGroup.Text><UserRound size={16} aria-hidden="true" /></InputGroup.Text>
                  <Form.Control
                    name="nome"
                    placeholder="Ex.: Maria da Silva"
                    value={formulario.nome}
                    onChange={atualizarCampo}
                    autoComplete="name"
                    required
                  />
                </InputGroup>
              </Form.Group>
              <Form.Group controlId="equipe-telefone">
                <Form.Label>Telefone com DDD</Form.Label>
                <InputGroup>
                  <InputGroup.Text><Phone size={16} aria-hidden="true" /></InputGroup.Text>
                  <Form.Control
                    name="telefone"
                    type="tel"
                    placeholder="(00) 00000-0000"
                    value={formulario.telefone}
                    onChange={atualizarCampo}
                    autoComplete="tel"
                    inputMode="numeric"
                    maxLength={16}
                    required
                  />
                </InputGroup>
              </Form.Group>
              <Form.Group controlId="equipe-documento">
                <Form.Label>CPF <span>(necessário para o cadastro)</span></Form.Label>
                <InputGroup>
                  <InputGroup.Text><FileText size={16} aria-hidden="true" /></InputGroup.Text>
                  <Form.Control
                    name="documento"
                    placeholder="000.000.000-00"
                    value={formulario.documento}
                    onChange={atualizarCampo}
                    autoComplete="off"
                    inputMode="numeric"
                    maxLength={14}
                    required
                  />
                </InputGroup>
              </Form.Group>
              <Button
                type="submit"
                variant="primary"
                className="w-100 equipe-submit-beneficiary"
                disabled={salvandoBeneficiario}
              >
                {salvandoBeneficiario ? (
                  <><Spinner size="sm" animation="border" aria-hidden="true" /> Salvando...</>
                ) : (
                  <><Plus size={18} aria-hidden="true" /> Cadastrar beneficiário</>
                )}
              </Button>
            </Form>
            <span className="equipe-secure-note">
              <Check size={14} aria-hidden="true" /> Cadastro seguro e salvo na base local.
            </span>
          </aside>
        </div>

        <section className="equipe-panel equipe-board-panel" aria-labelledby="esteira-titulo">
          <div className="equipe-panel-heading equipe-board-heading">
            <div>
              <p className="equipe-eyebrow">Atualização em tempo real</p>
              <h2 id="esteira-titulo">Esteira de lavagem</h2>
            </div>
            <p>Selecione “Avançar” para mover um atendimento à próxima etapa.</p>
          </div>

          {carregando ? (
            <div className="equipe-board equipe-board-skeleton" role="status" aria-label="Carregando atendimentos">
              {ETAPAS.map((etapa) => (
                <section className="equipe-board-column" key={etapa.status} aria-hidden="true">
                  <span className="equipe-skeleton-bar equipe-skeleton-bar--heading" />
                  {[0, 1].map((item) => (
                    <div className="equipe-skeleton-card" key={item}>
                      <span className="equipe-skeleton-bar equipe-skeleton-bar--name" />
                      <span className="equipe-skeleton-bar" />
                      <span className="equipe-skeleton-bar equipe-skeleton-bar--action" />
                    </div>
                  ))}
                </section>
              ))}
            </div>
          ) : (
            <div
              className="equipe-board"
              role="region"
              aria-label="Esteira de lavagem. Role horizontalmente para consultar todas as etapas."
              tabIndex={0}
            >
              {ETAPAS.map((etapa) => {
                const itens = etapa.status === 'AGUARDANDO'
                  ? [...filaDeAtendimentos, ...filaDeAgendamentos]
                  : atendimentos.filter(
                    (atendimento) => obterStatus(atendimento) === etapa.status
                  );

                return (
                  <section
                    className={`equipe-board-column equipe-board-column--${etapa.cor}`}
                    key={etapa.status}
                    aria-label={`${etapa.titulo}: ${itens.length} atendimentos`}
                  >
                    <div className="equipe-board-column-heading">
                      <span className="equipe-stage-dot" aria-hidden="true" />
                      <h3>{etapa.titulo}</h3>
                      <span className="equipe-stage-count">{itens.length}</span>
                    </div>
                    <div className="equipe-board-items">
                      {itens.length ? itens.map((atendimento) => {
                        const nome = atendimento.nome_beneficiario || 'Beneficiário';
                        const estaSalvando = String(atendimentoEmAtualizacao)
                          === String(atendimento.id_agendamento ?? atendimento.id);
                        const ehAgendamento = atendimento.origem === 'agendamento';
                        const quantidade = atendimento.quantidade_roupas;

                        return (
                          <article className="equipe-board-item" key={atendimento.id}>
                            <div className="equipe-attendee">
                              <span className="equipe-attendee-avatar">
                                {obterIniciais(nome)}
                              </span>
                              <span className="equipe-attendee-info">
                                <strong>{nomeCurto(nome)}</strong>
                                <small>#{ehAgendamento
                                  ? atendimento.id_agendamento
                                  : atendimento.id}</small>
                              </span>
                            </div>
                            <div className="equipe-attendance-meta">
                              <span><Shirt size={13} aria-hidden="true" />
                                {quantidade ? `${quantidade} peças` : 'Quantidade pendente'}
                              </span>
                              <span><Clock3 size={13} aria-hidden="true" />
                                {formatarHora(atendimento.data_entrada)}
                              </span>
                            </div>
                            {etapa.status === 'ENTREGUE' ? (
                              <span className="equipe-finished">
                                <Check size={14} aria-hidden="true" /> Finalizado
                              </span>
                            ) : (
                              <Button
                                type="button"
                                variant="link"
                                className="equipe-advance"
                                disabled={Boolean(atendimentoEmAtualizacao)}
                                onClick={() => setAcaoPendente({
                                  tipo: ehAgendamento
                                    ? 'entrada'
                                    : obterStatus(atendimento) === 'PRONTO_PARA_RETIRADA'
                                      ? 'entrega'
                                      : 'avancar',
                                  atendimento,
                                })}
                              >
                                {estaSalvando ? (
                                  <Spinner size="sm" animation="border" aria-hidden="true" />
                                ) : ehAgendamento
                                  ? 'Registrar entrada'
                                  : obterStatus(atendimento) === 'PRONTO_PARA_RETIRADA'
                                    ? 'Confirmar entrega'
                                    : 'Avançar'}
                                {!estaSalvando && <ChevronRight size={15} aria-hidden="true" />}
                              </Button>
                            )}
                          </article>
                        );
                      }) : (
                        <p className="equipe-empty-column">Nenhum atendimento</p>
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </section>
      </main>
      <Modal
        show={ehEntradaPendente}
        onHide={fecharModalEntrada}
        centered
        backdropClassName="ui-confirm-modal-backdrop"
        className="ui-confirm-modal equipe-entry-modal"
        aria-labelledby="equipe-entry-title"
        aria-describedby="equipe-entry-description"
      >
        <Modal.Header closeButton closeLabel="Fechar">
          <Modal.Title id="equipe-entry-title">Registro de entrada de roupas</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p id="equipe-entry-description" className="equipe-entry-description">
            Beneficiário: <strong>{nomePendente}</strong>. Informe os dados recebidos na lavanderia.
          </p>
          <Form
            id="equipe-entry-form"
            className="equipe-entry-form"
            onSubmit={(event) => {
              event.preventDefault();
              registrarEntrada(atendimentoPendente, dadosEntrada);
            }}
          >
            <Form.Group controlId="equipe-entry-quantity">
              <Form.Label>Quantidade de peças</Form.Label>
              <Form.Control
                type="number"
                name="quantidade_roupas"
                min="1"
                step="1"
                inputMode="numeric"
                value={dadosEntrada.quantidade_roupas}
                onChange={atualizarDadoEntrada}
                required
              />
            </Form.Group>
            <Form.Group controlId="equipe-entry-weight">
              <Form.Label>Peso total (kg)</Form.Label>
              <Form.Control
                type="number"
                name="peso_kg"
                min="0.01"
                step="0.01"
                inputMode="decimal"
                value={dadosEntrada.peso_kg}
                onChange={atualizarDadoEntrada}
                required
              />
            </Form.Group>
            <Form.Group controlId="equipe-entry-notes">
              <Form.Label>Observações <span>(opcional)</span></Form.Label>
              <Form.Control
                as="textarea"
                name="observacoes"
                rows={3}
                maxLength={500}
                placeholder="Ex.: peças delicadas ou instruções especiais"
                value={dadosEntrada.observacoes}
                onChange={atualizarDadoEntrada}
              />
              <Form.Text muted>Até 500 caracteres.</Form.Text>
            </Form.Group>
          </Form>
        </Modal.Body>
        <Modal.Footer>
          <Button
            type="button"
            variant="outline-secondary"
            onClick={fecharModalEntrada}
            disabled={Boolean(atendimentoEmAtualizacao)}
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            form="equipe-entry-form"
            variant="primary"
            disabled={Boolean(atendimentoEmAtualizacao)}
          >
            {atendimentoEmAtualizacao ? (
              <><Spinner size="sm" animation="border" aria-hidden="true" /> Registrando...</>
            ) : 'Registrar entrada'}
          </Button>
        </Modal.Footer>
      </Modal>
      <ConfirmModal
        show={Boolean(acaoPendente) && !ehEntradaPendente}
        title={ehEntregaPendente ? 'Confirmar entrega das roupas?' : 'Confirmar mudança de etapa?'}
        message={mensagemConfirmacao}
        confirmDisabled={Boolean(atendimentoEmAtualizacao)}
        cancelDisabled={Boolean(atendimentoEmAtualizacao)}
        confirmLabel={atendimentoEmAtualizacao
          ? <><Spinner size="sm" animation="border" aria-hidden="true" /> Salvando...</>
          : ehEntregaPendente
            ? 'Confirmar entrega'
            : `Avançar para ${etapaDestinoPendente?.titulo || 'próxima etapa'}`}
        onCancel={() => {
          if (!atendimentoEmAtualizacao) setAcaoPendente(null);
        }}
        onConfirm={() => avancarEtapa(atendimentoPendente)}
      />
    </div>
  );
}
