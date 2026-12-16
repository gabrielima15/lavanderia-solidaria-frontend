import axios from 'axios';

// Única instância de comunicação com o backend.
// Aceita o nome padrao do Vite ou a variavel URL usada neste workspace.
const apiBaseUrl = import.meta.env.VITE_API_URL || import.meta.env.URL;
const api = axios.create({ baseURL: apiBaseUrl });

// Edite estas mensagens para alterar os textos amigáveis exibidos ao usuário.
const mensagensErroHttp = {
  400: 'Não foi possível concluir a solicitação. Confira os dados e tente novamente.',
  401: 'Não foi possível autenticar. Verifique seus dados de acesso ou entre novamente.',
  403: 'Você não tem permissão para realizar esta ação.',
  404: 'Não encontramos o que você solicitou. Atualize a página e tente novamente.',
  409: 'Esta informação já está cadastrada. Confira os dados e tente novamente.',
  422: 'Alguns dados não puderam ser validados. Confira as informações e tente novamente.',
};

function obterMensagemAmigavel(erro) {
  if (erro.code === 'ECONNABORTED' || erro.code === 'ETIMEDOUT') {
    return 'A solicitação demorou mais que o esperado. Tente novamente.';
  }

  if (erro.response) {
    // Prioriza a mensagem especifica enviada pela API (ex.: limite de peso).
    const mensagemBackend = erro.response?.data?.message || erro.response?.data?.detail;
    if (typeof mensagemBackend === 'string' && mensagemBackend.trim()) {
      return mensagemBackend;
    }

    return mensagensErroHttp[erro.response.status]
      || (erro.response.status >= 500
        ? 'O serviço está temporariamente indisponível. Tente novamente em instantes.'
        : 'Não foi possível concluir a solicitação. Tente novamente.');
  }

  if (erro.request) {
    return 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.';
  }

  return 'Ocorreu um erro inesperado. Tente novamente.';
}

export function obterMensagemErroApi(erro, mensagemPadrao) {
  return erro?.userMessage || mensagemPadrao;
}

api.interceptors.request.use((config) => {
  if (!apiBaseUrl) {
    const erro = new Error('URL da API não configurada. Defina VITE_API_URL no arquivo .env.');
    erro.userMessage = 'O serviço não está configurado. Entre em contato com o suporte.';
    return Promise.reject(erro);
  }

  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (resposta) => resposta,
  (erro) => {
    if (erro && typeof erro === 'object') {
      erro.userMessage = obterMensagemAmigavel(erro);
    }
    return Promise.reject(erro);
  }
);

export default api;
