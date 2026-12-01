import api from './api';

export const inscreverVoluntario = (inscricao) =>
  api.post('/inscricoes-voluntarios', inscricao);
