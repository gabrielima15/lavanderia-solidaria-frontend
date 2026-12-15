import { useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Row, Col, Form, Button, Alert, Spinner } from 'react-bootstrap';
import { Mail, LockKeyhole, LogIn, Info } from 'lucide-react';
import toast from 'react-hot-toast';
import AuthIntro from '../../components/auth/AuthIntro';
import AuthCard from '../../components/auth/AuthCard';
import CampoComIcone from '../../components/common/CampoComIcone';
import { obterMensagemErroApi } from '../../services/api';
import { validarEmail } from '../../utils/formMasks';
import useAuth from '../../contexts/useAuth';

function validarFormulario(form) {
  const erros = {};

  if (!form.email.trim()) {
    erros.email = 'Informe seu e-mail.';
  } else if (!validarEmail(form.email.trim())) {
    erros.email = 'Informe um e-mail válido.';
  }

  if (!form.senha) {
    erros.senha = 'Informe sua senha.';
  }

  return erros;
}

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn } = useAuth();
  const [form, setForm] = useState({ email: '', senha: '' });
  const [touched, setTouched] = useState({});
  const [enviado, setEnviado] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [mensagem, setMensagem] = useState(null);
  const requisicaoEmCurso = useRef(false);
  const erros = validarFormulario(form);

  function atualizarCampo({ target: { name, value } }) {
    setForm((atual) => ({ ...atual, [name]: value }));
    setMensagem(null);
  }

  function marcarCampo({ target: { name } }) {
    setTouched((atual) => ({ ...atual, [name]: true }));
  }

  function erroVisivel(campo, valor) {
    const preenchido = typeof valor === 'string' && valor.trim().length > 0;
    return (enviado || touched[campo] || preenchido) ? erros[campo] : undefined;
  }

  async function entrar(event) {
    event.preventDefault();
    if (requisicaoEmCurso.current) return;
    setEnviado(true);
    setMensagem(null);

    if (Object.keys(erros).length > 0) {
      toast.error('Revise os campos destacados.');
      return;
    }

    requisicaoEmCurso.current = true;
    setCarregando(true);
    try {
      await signIn({ email: form.email.trim(), senha: form.senha });
      toast.success('Login realizado com sucesso.');
      navigate(location.state?.from?.pathname || '/', { replace: true });
    } catch (erroApi) {
      setMensagem({
        tipo: 'danger',
        texto: obterMensagemErroApi(
          erroApi,
          erroApi.message === 'O servidor não retornou um token de acesso válido.'
            ? erroApi.message
            : 'Não foi possível entrar. Verifique seu e-mail e sua senha.'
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
          etiqueta="ACESSO À PLATAFORMA"
          titulo={<>Bem-vindo(a)<br />de volta.</>}
          texto="Acesse sua conta para acompanhar os atendimentos e fazer parte da nossa rede de cuidado e solidariedade."
          destaque="Cuidar das pessoas também é facilitar o acesso a um atendimento digno."
        />
      </Col>

      <Col lg={6}>
        <AuthCard icone={LogIn} titulo="Entre na sua conta" subtitulo="Informe seus dados de acesso.">
          <Form onSubmit={entrar} noValidate>
            <CampoComIcone
              id="email"
              label="E-mail"
              icone={Mail}
              type="email"
              placeholder="seuemail@exemplo.com"
              value={form.email}
              onChange={atualizarCampo}
              onBlur={marcarCampo}
              erro={erroVisivel('email', form.email)}
              valido={!erroVisivel('email', form.email) && Boolean(form.email.trim())}
              autoComplete="username"
              required
            />
            <CampoComIcone
              id="senha"
              label="Senha"
              icone={LockKeyhole}
              type="password"
              placeholder="Digite sua senha"
              value={form.senha}
              onChange={atualizarCampo}
              onBlur={marcarCampo}
              erro={erroVisivel('senha', form.senha)}
              valido={!erroVisivel('senha', form.senha) && Boolean(form.senha)}
              autoComplete="current-password"
              required
            />

            <div className="auth-note mb-3">
              <Info size={17} className="flex-shrink-0" aria-hidden="true" />
              <p className="mb-0">Seus dados de acesso devem ser mantidos em segurança.</p>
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
                  <Spinner size="sm" animation="border" aria-hidden="true" /> Entrando...
                </>
              ) : 'Entrar'}
            </Button>

            <p className="small text-body-secondary text-center mt-4 mb-2">Ainda não possui cadastro?</p>
            <Button as={Link} to="/cadastro" variant="outline-primary" className="w-100">
              Cadastrar beneficiário
            </Button>
          </Form>
        </AuthCard>
      </Col>
    </Row>
  );
}
