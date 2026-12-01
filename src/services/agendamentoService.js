import api from './api';

export const listarAgendamentos = () => api.get('/agendamentos');

export const listarAgendamentosEquipe = () => api.get('/auth/agendamentos');

export const criarAgendamento = (agendamento) =>
  api.post('/agendamentos', agendamento);
