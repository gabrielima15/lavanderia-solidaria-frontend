import { useCallback, useMemo, useState } from 'react';
import { login as autenticar } from '../services/authService';
import { AuthContext } from './AuthContext';

export default function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const [user, setUser] = useState(null);

  const signIn = useCallback(async (credentials) => {
    const { data } = await autenticar(credentials);

    if (typeof data?.token !== 'string' || !data.token.trim()) {
      throw new Error('O servidor não retornou um token de acesso válido.');
    }

    localStorage.setItem('token', data.token);
    setToken(data.token);
    setUser(data.user ?? null);
    return data;
  }, []);

  const signOut = useCallback(() => {
    localStorage.removeItem('token');
    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo(() => ({
    token,
    user,
    isAuthenticated: Boolean(token),
    signIn,
    signOut,
  }), [token, user, signIn, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
