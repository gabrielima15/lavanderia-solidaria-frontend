import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Form, InputGroup, Spinner, Table } from 'react-bootstrap';
import {
  ArrowLeft,
  CalendarDays,
  ClipboardList,
  Search,
  X,
} from 'lucide-react';
import { format, isValid, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { obterMensagemErroApi } from '../../services/api';
import { listarAtendimentos } from '../../services/atendimentoService';
import './ConsultaAtendimentos.css';

const STATUS_ATENDIMENTO = [
  { valor: 'AGUARDANDO', rotulo: 'Aguardando' },
  { valor: 'EM_LAVAGEM', rotulo: 'Em lavagem' },
  { valor: 'EM_SECAGEM', rotulo: 'Em secagem' },
  { valor: 'PRONTO_PARA_RETIRADA', rotulo: 'Pronto para retirada' },
  { valor: 'ENTREGUE', rotulo: 'Entregue' },
];

function extrairAtendimentos(resposta) {
  if (Array.isArray(resposta.data)) return resposta.data;
  if (Array.isArray(resposta.data?.content)) return resposta.data.content;
  throw new Error('A API retornou uma lista de atendimentos inválida.');
}

function nomeStatus(status) {
  return STATUS_ATENDIMENTO.find((item) => item.valor === status)?.rotulo
    || status.replaceAll('_', ' ').toLowerCase();
}

function dataDoAtendimento(valor) {
  if (!valor) return null;
  const data = parseISO(valor);
  return isValid(data) ? data : null;
}

function formatarData(valor) {
  const data = dataDoAtendimento(valor);
  return data ? format(data, 'dd/MM/yyyy', { locale: ptBR }) : '—';
}

function formatarHora(valor) {
  return valor ? valor.slice(11, 16) : '—';
}

export default function ConsultaAtendimentos() {
  const [atendimentos, setAtendimentos] = useState([]);
  const [beneficiario, setBeneficiario] = useState('');
  const [data, setData] = useState('');
  const [status, setStatus] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let ativo = true;

    listarAtendimentos()
      .then((resposta) => {
        const registros = extrairAtendimentos(resposta);
        if (ativo) {
          setAtendimentos(registros);
          setErro('');
        }
      })
      .catch((erroApi) => {
        if (ativo) {
          setErro(
            obterMensagemErroApi(
              erroApi,
              'Não foi possível carregar os atendimentos. Tente novamente.'
            )
          );
        }
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });

    return () => {
      ativo = false;
    };
  }, [tentativa]);

  const atendimentosFiltrados = atendimentos
    .filter((atendimento) => {
      const nome = String(atendimento.nome_beneficiario || '').toLocaleLowerCase('pt-BR');
      const termo = beneficiario.trim().toLocaleLowerCase('pt-BR');
      const dataRegistro = dataDoAtendimento(atendimento.data_entrada);
      const dataFormatada = dataRegistro
        ? format(dataRegistro, 'yyyy-MM-dd')
        : '';
      const statusRegistro = String(atendimento.status || '').toUpperCase();

      return (!termo || nome.includes(termo))
        && (!data || dataFormatada === data)
        && (!status || statusRegistro === status);
    })
    .sort((a, b) => String(b.data_entrada || '').localeCompare(String(a.data_entrada || '')));

  function limparFiltros() {
    setBeneficiario('');
    setData('');
    setStatus('');
  }

  const filtrosAtivos = Boolean(beneficiario || data || status);

  return (
    <div className="consulta-atendimentos-page">
      <header className="consulta-atendimentos-topbar">
        <Link className="consulta-atendimentos-brand" to="/" aria-label="Lavanderia Solidária - início">
          <ClipboardList size={20} aria-hidden="true" />
          <span>Lavanderia<br />Solidária</span>
        </Link>
        <Button as={Link} to="/equipe" variant="outline-primary" size="sm">
          <ArrowLeft size={15} aria-hidden="true" />
          Voltar ao painel
        </Button>
      </header>

      <main className="consulta-atendimentos-main">
        <div className="consulta-atendimentos-heading">
          <div>
            <p className="consulta-atendimentos-eyebrow">Painel da equipe</p>
            <h1>Consulta de atendimentos</h1>
            <p>Encontre atendimentos por beneficiário, data de entrada ou etapa da lavagem.</p>
          </div>
          <div className="consulta-atendimentos-total" aria-live="polite">
            {carregando ? 'Carregando...' : `${atendimentosFiltrados.length} resultados`}
          </div>
        </div>

        <section className="consulta-atendimentos-filtros" aria-labelledby="filtros-titulo">
          <div className="consulta-atendimentos-section-title">
            <div>
              <p className="consulta-atendimentos-eyebrow">Busca</p>
              <h2 id="filtros-titulo">Filtrar atendimentos</h2>
            </div>
            {filtrosAtivos && (
              <Button
                type="button"
                variant="link"
                className="consulta-atendimentos-limpar"
                onClick={limparFiltros}
              >
                <X size={15} aria-hidden="true" /> Limpar filtros
              </Button>
            )}
          </div>

          <div className="consulta-atendimentos-filtros-grid">
            <Form.Group controlId="filtro-beneficiario">
              <Form.Label>Beneficiário</Form.Label>
              <InputGroup>
                <InputGroup.Text><Search size={16} aria-hidden="true" /></InputGroup.Text>
                <Form.Control
                  type="search"
                  placeholder="Digite o nome do beneficiário"
                  value={beneficiario}
                  onChange={(event) => setBeneficiario(event.target.value)}
                />
              </InputGroup>
            </Form.Group>

            <Form.Group controlId="filtro-data-atendimento">
              <Form.Label>Data de entrada</Form.Label>
              <InputGroup>
                <InputGroup.Text><CalendarDays size={16} aria-hidden="true" /></InputGroup.Text>
                <Form.Control
                  type="date"
                  value={data}
                  onChange={(event) => setData(event.target.value)}
                />
              </InputGroup>
            </Form.Group>

            <Form.Group controlId="filtro-status-atendimento">
              <Form.Label>Status da lavagem</Form.Label>
              <Form.Select value={status} onChange={(event) => setStatus(event.target.value)}>
                <option value="">Todos os status</option>
                {STATUS_ATENDIMENTO.map((item) => (
                  <option value={item.valor} key={item.valor}>{item.rotulo}</option>
                ))}
              </Form.Select>
            </Form.Group>
          </div>
        </section>

        <section className="consulta-atendimentos-resultados" aria-labelledby="resultados-titulo">
          <div className="consulta-atendimentos-section-title">
            <div>
              <p className="consulta-atendimentos-eyebrow">Registros</p>
              <h2 id="resultados-titulo">Atendimentos encontrados</h2>
            </div>
          </div>

          {erro && (
            <Alert variant="danger" role="alert" className="consulta-atendimentos-erro">
              <span>{erro}</span>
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

          {carregando ? (
            <div className="table-responsive consulta-atendimentos-tabela-wrap" role="status" aria-label="Carregando atendimentos">
              <Table className="consulta-atendimentos-tabela consulta-atendimentos-skeleton" aria-hidden="true">
                <thead>
                  <tr>
                    <th>Beneficiário</th>
                    <th>Data de entrada</th>
                    <th>Horário</th>
                    <th>Peças</th>
                    <th>Status da lavagem</th>
                  </tr>
                </thead>
                <tbody>
                  {[0, 1, 2, 3].map((linha) => (
                    <tr key={linha}>
                      {[0, 1, 2, 3, 4].map((coluna) => (
                        <td key={coluna}>
                          <span className="consulta-skeleton-bar" />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          ) : !erro && atendimentosFiltrados.length === 0 ? (
            <div className="consulta-atendimentos-vazio">
              <ClipboardList size={28} aria-hidden="true" />
              <strong>
                {filtrosAtivos
                  ? 'Nenhum atendimento corresponde aos filtros.'
                  : 'Ainda não há atendimentos cadastrados.'}
              </strong>
              <span>Altere os filtros ou tente novamente mais tarde.</span>
            </div>
          ) : !erro ? (
            <div className="table-responsive consulta-atendimentos-tabela-wrap">
              <Table hover className="consulta-atendimentos-tabela">
                <thead>
                  <tr>
                    <th scope="col">Beneficiário</th>
                    <th scope="col">Data de entrada</th>
                    <th scope="col">Horário</th>
                    <th scope="col">Peças</th>
                    <th scope="col">Status da lavagem</th>
                  </tr>
                </thead>
                <tbody>
                  {atendimentosFiltrados.map((atendimento) => {
                    const statusAtual = String(atendimento.status || '').toUpperCase();
                    return (
                      <tr key={atendimento.id}>
                        <td>
                          <strong>{atendimento.nome_beneficiario || 'Beneficiário'}</strong>
                          <small>Atendimento #{atendimento.id}</small>
                        </td>
                        <td>{formatarData(atendimento.data_entrada)}</td>
                        <td>{formatarHora(atendimento.data_entrada)}</td>
                        <td>{atendimento.quantidade_roupas ?? '—'}</td>
                        <td>
                          <span className={`consulta-atendimentos-status consulta-atendimentos-status--${statusAtual.toLowerCase()}`}>
                            <span aria-hidden="true" />
                            {nomeStatus(statusAtual)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
            </div>
          ) : null}
        </section>
      </main>
    </div>
  );
}
