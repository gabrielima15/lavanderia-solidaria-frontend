import { useEffect, useRef, useState } from "react";
import { addDays, addHours, format } from "date-fns";
import { ptBR } from "date-fns/locale";
import ConfirmModal from "./ConfirmModal";
import Alert from "./Alert";
import { Spinner } from "react-bootstrap";
import toast from "react-hot-toast";
import {
  mascararCPF,
  mascararTelefone,
  somenteDigitos,
} from "../../utils/formMasks";
import {
  buscarBeneficiarioPorDocumento,
  cadastrarBeneficiario,
} from "../../services/beneficiarioService";
import { obterMensagemErroApi } from "../../services/api";
import {
  criarAgendamento,
  listarAgendamentos,
} from "../../services/agendamentoService";
import "./AgendamentoModal.css";

const CAPACIDADE_POR_HORARIO = 2;
const HORARIOS = ["08:00", "09:30", "11:00", "14:00", "15:30", "17:00"];
const formatarDataHora = (data) => format(data, "yyyy-MM-dd'T'HH:mm:ss");

const capitalizarPalavras = (texto) => {
  return texto
    .replace(/\./g, "")
    .replace(/(^|\s|-)\S/g, (letra) => letra.toUpperCase());
};

const gerarProximosDias = () => {
  const hoje = new Date();
  return Array.from({ length: 6 }).map((_, index) => {
    const data = addDays(hoje, index);
    return {
      dataOriginal: data,
      diaSemana: capitalizarPalavras(format(data, "EEE", { locale: ptBR })),
      diaNumero: format(data, "dd"),
      mes: capitalizarPalavras(format(data, "MMM", { locale: ptBR })),
      completo: capitalizarPalavras(format(data, "EEEE, dd 'de' MMMM", { locale: ptBR })),
    };
  });
};

export function AgendamentoModal({ isOpen, onClose }) {
  const proximosDias = gerarProximosDias();

  const [passo, setPasso] = useState(1);
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [documento, setDocumento] = useState("");
  const [diaSelecionado, setDiaSelecionado] = useState(proximosDias[0]);
  const [horarioSelecionado, setHorarioSelecionado] = useState("15:30");
  const [confirmacaoAberta, setConfirmacaoAberta] = useState(false);
  const [entrarNaFila, setEntrarNaFila] = useState(false);
  const [agendamentoNaFila, setAgendamentoNaFila] = useState(false);
  const [agendamentos, setAgendamentos] = useState([]);
  const [horariosCarregados, setHorariosCarregados] = useState(false);
  const [carregandoAgendamento, setCarregandoAgendamento] = useState(false);
  const [erroHorarios, setErroHorarios] = useState(false);
  const [tentativaCarregamento, setTentativaCarregamento] = useState(0);
  const requisicaoEmCurso = useRef(false);
  const carregandoHorarios = isOpen && !horariosCarregados && !erroHorarios;

  useEffect(() => {
    if (!isOpen) return undefined;

    let ativo = true;

    listarAgendamentos()
      .then(({ data }) => {
        const registros = Array.isArray(data) ? data : data?.content;
        if (!Array.isArray(registros)) {
          throw new Error("A API retornou uma lista de horários inválida.");
        }
        if (ativo) {
          setAgendamentos(registros);
          setHorariosCarregados(true);
        }
      })
      .catch((erro) => {
        if (!ativo) return;
        setErroHorarios(true);
        toast.error(
          obterMensagemErroApi(erro, "Não foi possível carregar os horários. Tente novamente.")
        );
      })

    return () => {
      ativo = false;
    };
  }, [isOpen, tentativaCarregamento]);

  if (!isOpen) return null;

  const calcularVagasRestantes = (hora) => {
    const data = new Date(diaSelecionado.dataOriginal);
    const [horas, minutos] = hora.split(":").map(Number);
    data.setHours(horas, minutos, 0, 0);
    const horario = formatarDataHora(data).slice(0, 16);
    const ocupadas = agendamentos.filter(
      (agendamento) =>
        agendamento.data_hora_inicio?.slice(0, 16) === horario &&
        agendamento.status?.toUpperCase() !== "CANCELADO"
    ).length;
    return Math.max(0, CAPACIDADE_POR_HORARIO - ocupadas);
  };

  const handleFechar = () => {
    setPasso(1);
    setConfirmacaoAberta(false);
    setEntrarNaFila(false);
    setAgendamentoNaFila(false);
    setHorariosCarregados(false);
    setErroHorarios(false);
    setNome("");
    setTelefone("");
    setDocumento("");
    onClose();
  };

  const handleAvancarPasso1 = (e) => {
    e.preventDefault();
    if (!nome.trim()) {
      toast.error("Por favor, informe seu nome completo.");
      return;
    }
    if (somenteDigitos(telefone).length !== 11) {
      toast.error("Informe o telefone com DDD e exatamente 11 números.");
      return;
    }
    if (somenteDigitos(documento).length !== 11) {
      toast.error("Informe o CPF com exatamente 11 números.");
      return;
    }
    setPasso(2);
  };

  const handleConfirmarHorario = async () => {
    if (requisicaoEmCurso.current || carregandoHorarios || erroHorarios) return;

    const vagas = calcularVagasRestantes(horarioSelecionado);
    if (vagas === 0 && !entrarNaFila) {
      toast.error("Este horário está lotado. Escolha outro ou entre na fila.");
      setConfirmacaoAberta(false);
      return;
    }

    requisicaoEmCurso.current = true;
    setCarregandoAgendamento(true);
    try {
      const documentoIdentificacao = mascararCPF(documento);
      const { data: beneficiariosData } = await buscarBeneficiarioPorDocumento(
        documentoIdentificacao
      );
      const beneficiarios = Array.isArray(beneficiariosData)
        ? beneficiariosData
        : Array.isArray(beneficiariosData?.content)
          ? beneficiariosData.content
          : [];
      let beneficiario = beneficiarios.find(
        (registro) =>
          somenteDigitos(registro.CPF ?? registro.documento_identificacao ?? "") ===
          somenteDigitos(documentoIdentificacao)
      );

      if (!beneficiario) {
        const resposta = await cadastrarBeneficiario({
          nome: nome.trim(),
          telefone: somenteDigitos(telefone),
          documento_identificacao: documentoIdentificacao,
          email: null,
        });
        beneficiario = resposta.data;
      }

      if (beneficiario?.id === undefined || beneficiario?.id === null) {
        throw new Error("A API não retornou o identificador do beneficiário.");
      }

      const idBeneficiario = Number(beneficiario.id);
      if (!Number.isInteger(idBeneficiario)) {
        throw new Error("O identificador do beneficiário precisa ser um número inteiro.");
      }

      const inicio = new Date(diaSelecionado.dataOriginal);
      const [horas, minutos] = horarioSelecionado.split(":").map(Number);
      inicio.setHours(horas, minutos, 0, 0);
      const agendamento = {
        id_beneficiario: idBeneficiario,
        id_colaborador: null,
        data_hora_inicio: formatarDataHora(inicio),
        data_hora_fim: formatarDataHora(addHours(inicio, 2)),
        status: "AGENDADO",
        criado_em: formatarDataHora(new Date()),
      };
      const resposta = await criarAgendamento(agendamento);
      setAgendamentos((atuais) => [...atuais, resposta.data ?? agendamento]);

      const statusRetorno = String(resposta.data?.status ?? "").toUpperCase();
      const naFila = statusRetorno === "FILA_DE_ESPERA";
      setAgendamentoNaFila(naFila);

      if (naFila) {
        toast.success(
          "Horário lotado no momento. Você entrou na fila de espera e avisaremos quando surgir uma vaga."
        );
      } else {
        toast.success("Agendamento confirmado com sucesso!");
      }
      setConfirmacaoAberta(false);
      setPasso(3);
    } catch (erro) {
      toast.error(
        obterMensagemErroApi(
          erro,
          "Não foi possível concluir o agendamento. Tente novamente."
        )
      );
    } finally {
      requisicaoEmCurso.current = false;
      setCarregandoAgendamento(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={handleFechar}>
      <div className="modal-container" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="modal-close-btn"
          onClick={handleFechar}
          aria-label="Fechar"
        >
          ✕
        </button>

        {/* PASSO 1: CADASTRO */}
        {passo === 1 && (
          <form onSubmit={handleAvancarPasso1} className="modal-content-box" noValidate>
            <div className="modal-icon-box">👤</div>
            <span className="modal-step-label">PASSO 1 DE 2</span>
            <h2 className="modal-title">Vamos fazer seu cadastro</h2>
            <p className="modal-subtitle">É rápido e seus dados ficam seguros.</p>

            <div className="progress-bar">
              <div className="progress-fill" style={{ width: "50%" }} />
            </div>

            <div className="form-group">
              <label>Nome completo</label>
              <div className="input-wrapper">
                <span className="input-icon">👤</span>
                <input
                  type="text"
                  placeholder="Como podemos chamar você?"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label>Telefone com DDD</label>
              <div className="input-wrapper">
                <span className="input-icon">📞</span>
                <input
                  type="tel"
                  placeholder="(00) 00000-0000"
                  value={telefone}
                  onChange={(e) => setTelefone(mascararTelefone(e.target.value))}
                  inputMode="numeric"
                  maxLength={16}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="agendamento-documento">CPF</label>
              <div className="input-wrapper">
                <span className="input-icon" aria-hidden="true">▤</span>
                <input
                  id="agendamento-documento"
                  type="text"
                  placeholder="000.000.000-00"
                  value={documento}
                  onChange={(e) => setDocumento(mascararCPF(e.target.value))}
                  inputMode="numeric"
                  maxLength={14}
                  required
                />
              </div>
            </div>

            <button type="submit" className="btn-modal-primary">
              Continuar &gt;
            </button>

            <p className="modal-footer-note">
              Usaremos seu telefone apenas para avisos sobre a lavagem.
            </p>
          </form>
        )}

        {/* PASSO 2: ESCOLHA DE HORÁRIO */}
        {passo === 2 && (
          <div className="modal-content-box">
            <span className="modal-step-label">PASSO 2 DE 2</span>
            <h2 className="modal-title">Escolha seu horário</h2>
            <p className="modal-subtitle">Selecione um dia e um horário disponível.</p>
            {carregandoHorarios && (
              <p className="agendamento-loading-label" role="status">
                <Spinner size="sm" animation="border" aria-hidden="true" />
                Carregando horários disponíveis...
              </p>
            )}
            {erroHorarios && (
              <Alert variant="danger">
                Não foi possível carregar os horários.{" "}
                <button
                  type="button"
                  className="btn btn-link p-0 align-baseline"
                  onClick={() => {
                    setErroHorarios(false);
                    setTentativaCarregamento((tentativa) => tentativa + 1);
                  }}
                >
                  Tentar novamente
                </button>
              </Alert>
            )}

            <div className="progress-bar">
              <div className="progress-fill" style={{ width: "100%" }} />
            </div>

            <div className="dias-grid" aria-busy={carregandoHorarios}>
              {carregandoHorarios
                ? proximosDias.map((dia) => (
                  <span className="skeleton skeleton-dia" key={dia.diaNumero} aria-hidden="true" />
                ))
                : proximosDias.map((dia) => {
                const ativo = diaSelecionado.diaNumero === dia.diaNumero;
                return (
                  <button
                    key={dia.diaNumero}
                    type="button"
                    disabled={carregandoHorarios}
                    className={`dia-card ${ativo ? "ativo" : ""}`}
                    onClick={() => {
                      setDiaSelecionado(dia);
                      setEntrarNaFila(false);
                    }}
                  >
                    <span className="dia-semana">{dia.diaSemana}</span>
                    <strong className="dia-numero">{dia.diaNumero}</strong>
                    <span className="dia-mes">{dia.mes}</span>
                  </button>
                );
              })}
            </div>

            <label className="section-label">Horários disponíveis</label>
            <div className="horarios-grid" aria-busy={carregandoHorarios}>
              {carregandoHorarios
                ? HORARIOS.map((hora) => (
                  <span className="skeleton skeleton-horario" key={hora} aria-hidden="true" />
                ))
                : HORARIOS.map((hora) => {
                const vagas = calcularVagasRestantes(hora);
                const lotado = vagas === 0;
                const ativo = horarioSelecionado === hora;

                return (
                  <button
                    key={hora}
                    type="button"
                    disabled={carregandoHorarios || erroHorarios}
                    className={`horario-card ${ativo ? "ativo" : ""} ${lotado ? "lotado" : ""}`}
                    onClick={() => {
                      setHorarioSelecionado(hora);
                      setEntrarNaFila(lotado);
                    }}
                  >
                    <strong>{hora}</strong>
                    <span>
                      {lotado ? "Lotado" : `${vagas} ${vagas === 1 ? "vaga" : "vagas"}`}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="fila-box">
              <div className="fila-info">
                <span className="fila-icon">👥</span>
                <div>
                  <strong>Seu horário está lotado?</strong>
                  <p>Entre na fila e avisaremos quando surgir uma vaga.</p>
                </div>
              </div>
              <button
                type="button"
                className="btn-fila"
                disabled={carregandoHorarios || carregandoAgendamento || erroHorarios}
                onClick={() => {
                  setEntrarNaFila(true);
                  setConfirmacaoAberta(true);
                }}
              >
                Entrar na fila
              </button>
            </div>

            <button
              type="button"
              className="btn-modal-primary"
              aria-haspopup="dialog"
              aria-expanded={confirmacaoAberta}
              disabled={
                carregandoHorarios ||
                carregandoAgendamento ||
                erroHorarios ||
                (calcularVagasRestantes(horarioSelecionado) === 0 && !entrarNaFila)
              }
              onClick={() => {
                if (calcularVagasRestantes(horarioSelecionado) > 0) {
                  setEntrarNaFila(false);
                }
                setConfirmacaoAberta(true);
              }}
            >
              {entrarNaFila ? "Entrar na fila >" : "Confirmar horário >"}
            </button>
            <button type="button" className="btn-modal-secondary" onClick={() => setPasso(1)}>
              Voltar
            </button>
          </div>
        )}

        {/* PASSO 3: CONFIRMAÇÃO */}
        {passo === 3 && (
          <div className="modal-content-box confirmacao-content">
            <div className="check-circle">✓</div>
            <span className="modal-step-label">
              {agendamentoNaFila ? "NA FILA DE ESPERA" : "AGENDAMENTO CONCLUÍDO"}
            </span>
            <h2 className="modal-title">Tudo certo, {nome}!</h2>
            <p className="modal-subtitle">
              {agendamentoNaFila
                ? "O horário encheu, então você entrou na fila de espera. Avisaremos quando surgir uma vaga."
                : "Seu horário está reservado. Esperamos você por aqui."}
            </p>

            <div className="resumo-card">
              <span className="resumo-icon">📅</span>
              <div>
                <strong>{diaSelecionado.completo}</strong>
                <p>
                  {agendamentoNaFila
                    ? `preferência às ${horarioSelecionado} — entraremos em contato se surgir vaga`
                    : `às ${horarioSelecionado} - Rua da Esperança, 120`}
                </p>
              </div>
            </div>

            <button type="button" className="btn-modal-primary" onClick={handleFechar}>
              Concluir
            </button>
          </div>
        )}
      </div>
      <ConfirmModal
        show={confirmacaoAberta}
        title={entrarNaFila ? "Entrar na fila de espera?" : "Confirmar agendamento?"}
        message={entrarNaFila
          ? `Este horário está lotado. Deseja entrar na fila de espera para ${diaSelecionado.completo} às ${horarioSelecionado}?`
          : `Deseja reservar ${diaSelecionado.completo} às ${horarioSelecionado}?`}
        confirmDisabled={carregandoAgendamento}
        cancelDisabled={carregandoAgendamento}
        confirmLabel={carregandoAgendamento
          ? <><Spinner size="sm" animation="border" aria-hidden="true" /> Enviando...</>
          : entrarNaFila ? "Entrar na fila" : "Confirmar horário"}
        onCancel={() => setConfirmacaoAberta(false)}
        onConfirm={handleConfirmarHorario}
      />
    </div>
  );
}