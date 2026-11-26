import axios from 'axios';

// Única instância de comunicação com o backend.
// Aceita o nome padrao do Vite ou a variavel URL usada neste workspace.
const apiBaseUrl = import.meta.env.VITE_API_URL || import.meta.env.URL;
const api = axios.create({ baseURL: apiBaseUrl });

api.interceptors.request.use((config) => {
  if (!apiBaseUrl) {
    return Promise.reject(
      new Error('URL da API não configurada. Defina VITE_API_URL no arquivo .env.')
    );
  }

  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export default api;
