import api from './api';

export const listarAtendimentos = () => api.get('/atendimentos');

export const avancarAtendimento = (id, status) =>
  api.patch(`/atendimentos/${encodeURIComponent(id)}/status`, { status });

export const registrarEntradaAgendamento = (id, dadosEntrada) =>
  api.post(`/agendamentos/${encodeURIComponent(id)}/entrada`, dadosEntrada);
