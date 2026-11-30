import api from './api';

export const listarAtendimentos = () => api.get('/auth/atendimentos');

export const avancarAtendimento = (id, status) =>
  api.patch(`/auth/atendimentos/${encodeURIComponent(id)}/status`, { status });

export const registrarEntradaAgendamento = (id, dadosEntrada) =>
  api.post(`/auth/agendamentos/${encodeURIComponent(id)}/entrada`, dadosEntrada);
