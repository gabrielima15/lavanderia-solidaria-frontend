import api from './api';

export const listarAgendamentos = () => api.get('/agendamentos');

export const listarAgendamentosEquipe = () => api.get('/agendamentos/painel');

export const criarAgendamento = (agendamento) =>
  api.post('/agendamentos', agendamento);
