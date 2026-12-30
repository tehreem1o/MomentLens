import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { request, TOKEN_KEY } from './api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  // Restore a saved session on app start.
  useEffect(() => {
    (async () => {
      const saved = await AsyncStorage.getItem(TOKEN_KEY);
      if (saved) {
        try {
          const me = await request('/api/me', { token: saved });
          setToken(saved);
          setUser(me);
        } catch {
          await AsyncStorage.removeItem(TOKEN_KEY);
        }
      }
      setReady(true);
    })();
  }, []);

  const startSession = useCallback(async (data) => {
    await AsyncStorage.setItem(TOKEN_KEY, data.token);
    setToken(data.token);
    setUser(data.user);
  }, []);

  const login = useCallback(
    (email, password) => request('/api/auth/login', { method: 'POST', body: { email, password } }).then(startSession),
    [startSession]
  );

  const register = useCallback(
    (name, email, password) =>
      request('/api/auth/register', { method: 'POST', body: { name, email, password } }).then(startSession),
    [startSession]
  );

  const logout = useCallback(async () => {
    await AsyncStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ token, user, ready, login, register, logout, updateUser: setUser }),
    [token, user, ready, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
