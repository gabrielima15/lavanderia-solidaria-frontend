import { useCallback, useMemo, useState } from 'react';
import { login as autenticar } from '../services/authService';
import { AuthContext } from './AuthContext';

const PERFIL_STORAGE_KEY = 'perfil_usuario';
const USUARIO_STORAGE_KEY = 'usuario_autenticado';
const PERFIS_COLABORADOR = ['RESPONSAVEL', 'VOLUNTARIO'];

export default function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const [user, setUser] = useState(() => {
    const perfil = localStorage.getItem(PERFIL_STORAGE_KEY);
    const usuarioSalvo = localStorage.getItem(USUARIO_STORAGE_KEY);
    let dadosUsuario = {};

    if (usuarioSalvo) {
      try {
        const usuarioArmazenado = JSON.parse(usuarioSalvo);
        if (usuarioArmazenado && typeof usuarioArmazenado === 'object') {
          dadosUsuario = usuarioArmazenado;
        }
      } catch {
        localStorage.removeItem(USUARIO_STORAGE_KEY);
      }
    }

    return perfil || Object.keys(dadosUsuario).length
      ? { ...dadosUsuario, perfil }
      : null;
  });

  const signIn = useCallback(async (credentials) => {
    const { data } = await autenticar(credentials);

    if (typeof data?.token !== 'string' || !data.token.trim()) {
      throw new Error('O servidor não retornou um token de acesso válido.');
    }

    const usuario = data.user ?? data.colaborador ?? null;
    const perfil = typeof usuario?.perfil === 'string'
      ? usuario.perfil.trim().toUpperCase()
      : '';

    localStorage.setItem('token', data.token);
    if (perfil) {
      localStorage.setItem(PERFIL_STORAGE_KEY, perfil);
    } else {
      localStorage.removeItem(PERFIL_STORAGE_KEY);
    }
    if (usuario) {
      localStorage.setItem(USUARIO_STORAGE_KEY, JSON.stringify({
        nome: typeof usuario.nome === 'string' ? usuario.nome : '',
        foto_perfil: typeof usuario.foto_perfil === 'string' ? usuario.foto_perfil : '',
      }));
    } else {
      localStorage.removeItem(USUARIO_STORAGE_KEY);
    }
    setToken(data.token);
    setUser(usuario ? { ...usuario, perfil } : null);
    return data;
  }, []);

  const signOut = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem(PERFIL_STORAGE_KEY);
    localStorage.removeItem(USUARIO_STORAGE_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const isColaborador = PERFIS_COLABORADOR.includes(user?.perfil);
  const value = useMemo(() => ({
    token,
    user,
    isAuthenticated: Boolean(token),
    isColaborador,
    signIn,
    signOut,
  }), [token, user, isColaborador, signIn, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
