import api from './api';

//bckend

export const cadastrarBeneficiario = ({
  nome,
  telefone,
  email,
  documento_identificacao,
  senha,
}) => {
  const dadosCadastro = {
    nome,
    telefone,
    email,
    documento_identificacao,
  };

  if (senha) {
    dadosCadastro.senha = senha;
  }

  return api.post('/auth/beneficiarios', dadosCadastro);
};

export const buscarBeneficiarioPorDocumento = async (documento) => {
  const resposta = await api.get('/beneficiarios', {
    params: { documento_identificacao: documento },
  });

  const registros = Array.isArray(resposta.data)
    ? resposta.data
    : Array.isArray(resposta.data?.content)
      ? resposta.data.content
      : [];
  const existe = registros.some(
    (registro) =>
      registro.documento_identificacao === documento || registro.CPF === documento
  );

  return existe
    ? resposta
    : api.get('/beneficiarios', { params: { CPF: documento } });
};
