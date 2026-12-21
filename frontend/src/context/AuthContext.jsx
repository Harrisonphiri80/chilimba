import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, getToken, setToken } from '../api/client.js';
import { setLanguage } from '../i18n/index.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(!getToken());

  useEffect(() => {
    if (!getToken()) return;
    api.get('/auth/me')
      .then((d) => setUser(d.user))
      .catch(() => setToken(null))
      .finally(() => setReady(true));
  }, []);

  const finish = useCallback((data) => {
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const value = useMemo(() => ({
    user,
    ready,
    login: async (email, password) => finish(await api.post('/auth/login', { email, password })),
    register: async (name, email, password, language) => finish(await api.post('/auth/register', { name, email, password, language })),
    logout: () => { setToken(null); setUser(null); },
    saveLanguage: async (lang) => {
      setLanguage(lang);
      if (getToken()) {
        const d = await api.patch('/auth/me', { language: lang }).catch(() => null);
        if (d) setUser(d.user);
      }
    },
  }), [user, ready, finish]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
