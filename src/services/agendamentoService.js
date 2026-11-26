import api from './api';

export const listarAgendamentos = () => api.get('/agendamentos');

export const criarAgendamento = (agendamento) =>
  api.post('/agendamentos', agendamento);
