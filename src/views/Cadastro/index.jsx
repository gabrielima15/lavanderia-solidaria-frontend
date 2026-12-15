import { useRef, useState } from 'react';
import { Row, Col, Form, Button, Alert, Spinner } from 'react-bootstrap';
import { UserRound, Phone, Mail, FileText, Info, LockKeyhole } from 'lucide-react';
import toast from 'react-hot-toast';
import AuthIntro from '../../components/auth/AuthIntro';
import AuthCard from '../../components/auth/AuthCard';
import CampoComIcone from '../../components/common/CampoComIcone';
import { obterMensagemErroApi } from '../../services/api';
import { cadastrarBeneficiario } from '../../services/beneficiarioService';
import {
  mascararCPF,
  mascararTelefone,
  somenteDigitos,
  validarEmail,
} from '../../utils/formMasks';

const formularioInicial = {
  nome: '',
  telefone: '',
  documento: '',
  email: '',
  senha: '',
};

function validarFormulario(form) {
  const erros = {};
  const telefone = somenteDigitos(form.telefone);

  if (!form.nome.trim()) {
    erros.nome = 'Informe seu nome completo.';
  } else if (form.nome.trim().length < 3) {
    erros.nome = 'Digite um nome com pelo menos 3 caracteres.';
  }

  if (telefone.length !== 11) {
    erros.telefone = 'Informe os 11 dígitos do telefone celular, incluindo o DDD.';
  }

  const documento = somenteDigitos(form.documento);
  if (documento.length !== 11) {
    erros.documento = 'O CPF deve conter exatamente 11 números.';
  }

  if (!form.email.trim()) {
    erros.email = 'Informe seu e-mail para acessar sua conta.';
  } else if (!validarEmail(form.email.trim())) {
    erros.email = 'Informe um e-mail válido.';
  }

  if (!form.senha) {
    erros.senha = 'Crie uma senha para acessar sua conta.';
  } else if (form.senha.length < 8) {
    erros.senha = 'A senha deve conter pelo menos 8 caracteres.';
  }

  return erros;
}

export default function Cadastro() {
  const [form, setForm] = useState(formularioInicial);
  const [touched, setTouched] = useState({});
  const [enviado, setEnviado] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [mensagem, setMensagem] = useState(null);
  const requisicaoEmCurso = useRef(false);
  const erros = validarFormulario(form);

  function atualizarCampo({ target: { name, value } }) {
    const valorFormatado = name === 'telefone'
      ? mascararTelefone(value)
      : name === 'documento'
        ? mascararCPF(value)
        : value;

    setForm((atual) => ({ ...atual, [name]: valorFormatado }));
    setMensagem(null);
  }

  function marcarCampo({ target: { name } }) {
    setTouched((atual) => ({ ...atual, [name]: true }));
  }

  function erroVisivel(campo, valor) {
    const preenchido = typeof valor === 'string' && valor.trim().length > 0;
    return (enviado || touched[campo] || preenchido) ? erros[campo] : undefined;
  }

  async function cadastrar(event) {
    event.preventDefault();
    if (requisicaoEmCurso.current) return;
    setEnviado(true);
    setMensagem(null);

    if (Object.keys(erros).length > 0) {
      toast.error('Revise os campos destacados antes de continuar.');
      return;
    }

    requisicaoEmCurso.current = true;
    setCarregando(true);
    try {
      await cadastrarBeneficiario({
        nome: form.nome.trim(),
        telefone: somenteDigitos(form.telefone),
        documento_identificacao: form.documento,
        email: form.email.trim(),
        senha: form.senha,
      });
      setForm(formularioInicial);
      setTouched({});
      setEnviado(false);
      toast.success('Cadastro realizado com sucesso.');
    } catch (erroApi) {
      setMensagem({
        tipo: 'danger',
        texto: obterMensagemErroApi(
          erroApi,
          'Não foi possível cadastrar seus dados. Confira as informações e tente novamente.'
        ),
      });
    } finally {
      requisicaoEmCurso.current = false;
      setCarregando(false);
    }
  }

  return (
    <Row className="align-items-center g-5 py-5">
      <Col lg={6}>
        <AuthIntro
          etiqueta="CADASTRO DE BENEFICIÁRIO"
          titulo={<>Vamos começar<br />com seus dados.</>}
          texto="Queremos organizar o atendimento e facilitar o acompanhamento das roupas recebidas pela Lavanderia Solidária."
          destaque="Um atendimento acolhedor começa com uma informação bem registrada."
        />
      </Col>

      <Col lg={6}>
        <AuthCard icone={UserRound} titulo="Seus dados" subtitulo="Preencha as informações abaixo.">
          <Form onSubmit={cadastrar} noValidate>
            <CampoComIcone
              id="nome"
              label="Nome completo"
              icone={UserRound}
              obrigatorio
              type="text"
              placeholder="Digite seu nome completo"
              value={form.nome}
              onChange={atualizarCampo}
              onBlur={marcarCampo}
              erro={erroVisivel('nome', form.nome)}
              valido={!erroVisivel('nome', form.nome) && Boolean(form.nome.trim())}
              autoComplete="name"
              required
            />
            <CampoComIcone
              id="telefone"
              label="Telefone celular com DDD"
              icone={Phone}
              obrigatorio
              type="tel"
              placeholder="(00) 00000-0000"
              value={form.telefone}
              onChange={atualizarCampo}
              onBlur={marcarCampo}
              erro={erroVisivel('telefone', form.telefone)}
              valido={!erroVisivel('telefone', form.telefone) && Boolean(form.telefone)}
              autoComplete="tel"
              inputMode="numeric"
              maxLength={16}
              required
            />
            <CampoComIcone
              id="documento"
              label="CPF"
              icone={FileText}
              obrigatorio
              type="text"
              placeholder="000.000.000-00"
              value={form.documento}
              onChange={atualizarCampo}
              onBlur={marcarCampo}
              erro={erroVisivel('documento', form.documento)}
              valido={!erroVisivel('documento', form.documento) && Boolean(form.documento)}
              autoComplete="off"
              inputMode="numeric"
              maxLength={14}
              required
            />
            <CampoComIcone
              id="email"
              label="E-mail"
              icone={Mail}
              obrigatorio
              type="email"
              placeholder="seuemail@exemplo.com"
              value={form.email}
              onChange={atualizarCampo}
              onBlur={marcarCampo}
              erro={erroVisivel('email', form.email)}
              valido={!erroVisivel('email', form.email) && Boolean(form.email.trim())}
              autoComplete="email"
              required
            />
            <CampoComIcone
              id="senha"
              label="Senha"
              icone={LockKeyhole}
              obrigatorio
              type="password"
              placeholder="Crie uma senha com pelo menos 8 caracteres"
              value={form.senha}
              onChange={atualizarCampo}
              onBlur={marcarCampo}
              erro={erroVisivel('senha', form.senha)}
              valido={!erroVisivel('senha', form.senha) && Boolean(form.senha)}
              autoComplete="new-password"
              minLength={8}
              required
            />

            <div className="auth-note mb-3">
              <Info size={17} className="flex-shrink-0" aria-hidden="true" />
              <p className="mb-0">
                Solicitamos apenas informações para organizar o atendimento. Seus dados devem ser
                protegidos e utilizados conforme as regras de privacidade.
              </p>
            </div>

            {mensagem && (
              <Alert variant={mensagem.tipo} role="alert" className="d-flex align-items-center gap-2">
                <Info size={18} className="flex-shrink-0" aria-hidden="true" />
                <span>{mensagem.texto}</span>
              </Alert>
            )}

            <Button type="submit" variant="primary" className="w-100 py-2" disabled={carregando}>
              {carregando ? (
                <>
                  <Spinner size="sm" animation="border" aria-hidden="true" /> Cadastrando...
                </>
              ) : 'Cadastrar beneficiário'}
            </Button>

            <p className="small text-body-secondary mt-3 mb-0">
              <span className="text-danger">*</span> Campo obrigatório
            </p>
          </Form>
        </AuthCard>
      </Col>
    </Row>
  );
}
