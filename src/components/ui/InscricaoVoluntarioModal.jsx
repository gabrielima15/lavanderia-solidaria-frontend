import { useRef, useState } from 'react';
import { Button, Form, Modal, Spinner } from 'react-bootstrap';
import { CheckCircle2, HeartHandshake } from 'lucide-react';
import toast from 'react-hot-toast';
import { obterMensagemErroApi } from '../../services/api';
import { inscreverVoluntario } from '../../services/inscricaoVoluntarioService';
import { mascararTelefone, somenteDigitos } from '../../utils/formMasks';
import './InscricaoVoluntarioModal.css';

const FORMULARIO_INICIAL = {
  nome: '',
  email: '',
  telefone: '',
  area_interesse: '',
  disponibilidade: '',
};

export default function InscricaoVoluntarioModal({ show, onHide }) {
  const [formulario, setFormulario] = useState(FORMULARIO_INICIAL);
  const [enviando, setEnviando] = useState(false);
  const [inscricaoEnviada, setInscricaoEnviada] = useState(false);
  const requisicaoEmCurso = useRef(false);

  function fecharModal() {
    if (enviando) return;
    setFormulario(FORMULARIO_INICIAL);
    setInscricaoEnviada(false);
    onHide();
  }

  function atualizarCampo({ target: { name, value } }) {
    setFormulario((atual) => ({
      ...atual,
      [name]: name === 'telefone' ? mascararTelefone(value) : value,
    }));
  }

  async function enviarInscricao(event) {
    event.preventDefault();
    if (requisicaoEmCurso.current) return;
    const telefone = somenteDigitos(formulario.telefone);
    if (telefone.length !== 10 && telefone.length !== 11) {
      toast.error('Informe um telefone com DDD.');
      return;
    }

    requisicaoEmCurso.current = true;
    setEnviando(true);
    try {
      await inscreverVoluntario({
        ...formulario,
        nome: formulario.nome.trim(),
        email: formulario.email.trim(),
        telefone,
      });
      setInscricaoEnviada(true);
    } catch (erro) {
      toast.error(
        obterMensagemErroApi(
          erro,
          'Não foi possível enviar sua inscrição. Tente novamente.'
        )
      );
    } finally {
      requisicaoEmCurso.current = false;
      setEnviando(false);
    }
  }

  return (
    <Modal
      show={show}
      onHide={fecharModal}
      centered
      scrollable
      className="inscricao-voluntario-modal"
      aria-labelledby="inscricao-voluntario-titulo"
    >
      <Modal.Header closeButton={!enviando} closeLabel="Fechar">
        <Modal.Title id="inscricao-voluntario-titulo">
          {inscricaoEnviada ? 'Inscrição recebida' : 'Quero ser voluntário'}
        </Modal.Title>
      </Modal.Header>
      {inscricaoEnviada ? (
        <Modal.Body className="inscricao-voluntario-sucesso">
          <CheckCircle2 size={42} aria-hidden="true" />
          <h2>Obrigado por querer ajudar!</h2>
          <p>
            Recebemos sua inscrição. A equipe entrará em contato pelo e-mail ou
            telefone informado.
          </p>
          <Button type="button" variant="primary" onClick={fecharModal}>
            Concluir
          </Button>
        </Modal.Body>
      ) : (
        <>
          <Modal.Body>
            <div className="inscricao-voluntario-intro">
              <span><HeartHandshake size={20} aria-hidden="true" /></span>
              <p>
                Conte um pouco sobre você. Nossa equipe entrará em contato para
                combinar os próximos passos.
              </p>
            </div>
            <Form id="inscricao-voluntario-form" onSubmit={enviarInscricao}>
              <Form.Group className="mb-3" controlId="inscricao-voluntario-nome">
                <Form.Label>Nome completo</Form.Label>
                <Form.Control
                  type="text"
                  name="nome"
                  autoComplete="name"
                  maxLength={120}
                  value={formulario.nome}
                  onChange={atualizarCampo}
                  required
                />
              </Form.Group>
              <Form.Group className="mb-3" controlId="inscricao-voluntario-email">
                <Form.Label>E-mail</Form.Label>
                <Form.Control
                  type="email"
                  name="email"
                  autoComplete="email"
                  maxLength={254}
                  value={formulario.email}
                  onChange={atualizarCampo}
                  required
                />
              </Form.Group>
              <Form.Group className="mb-3" controlId="inscricao-voluntario-telefone">
                <Form.Label>Telefone com DDD</Form.Label>
                <Form.Control
                  type="tel"
                  name="telefone"
                  autoComplete="tel"
                  placeholder="(00) 00000-0000"
                  inputMode="tel"
                  maxLength={16}
                  value={formulario.telefone}
                  onChange={atualizarCampo}
                  required
                />
              </Form.Group>
              <Form.Group className="mb-3" controlId="inscricao-voluntario-area">
                <Form.Label>Como gostaria de contribuir?</Form.Label>
                <Form.Select
                  name="area_interesse"
                  value={formulario.area_interesse}
                  onChange={atualizarCampo}
                  required
                >
                  <option value="">Selecione uma opção</option>
                  <option value="LAVAGEM">Lavagem e cuidado com as roupas</option>
                  <option value="ATENDIMENTO">Acolhimento e atendimento</option>
                  <option value="ORGANIZACAO">Organização do espaço</option>
                  <option value="DIVULGACAO">Comunicação e divulgação</option>
                  <option value="OUTRO">Outra forma de ajudar</option>
                </Form.Select>
              </Form.Group>
              <Form.Group controlId="inscricao-voluntario-disponibilidade">
                <Form.Label>Disponibilidade</Form.Label>
                <Form.Select
                  name="disponibilidade"
                  value={formulario.disponibilidade}
                  onChange={atualizarCampo}
                  required
                >
                  <option value="">Selecione sua disponibilidade</option>
                  <option value="MANHA">Manhã</option>
                  <option value="TARDE">Tarde</option>
                  <option value="FIM_DE_SEMANA">Fim de semana</option>
                  <option value="FLEXIVEL">Flexível</option>
                </Form.Select>
              </Form.Group>
            </Form>
          </Modal.Body>
          <Modal.Footer>
            <Button
              type="button"
              variant="outline-secondary"
              onClick={fecharModal}
              disabled={enviando}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              form="inscricao-voluntario-form"
              variant="primary"
              disabled={enviando}
            >
              {enviando ? (
                <><Spinner size="sm" animation="border" aria-hidden="true" /> Enviando...</>
              ) : 'Enviar inscrição'}
            </Button>
          </Modal.Footer>
        </>
      )}
    </Modal>
  );
}
