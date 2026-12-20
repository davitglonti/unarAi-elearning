import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import {
  clearStoredSession,
  getStoredToken,
  getStoredUserJson,
  setStoredSession,
  setUnauthorizedHandler,
} from '../api/httpClient';
import type { AuthResponse, UserProfile } from '../types/api';

interface AuthContextValue {
  user: UserProfile | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<AuthResponse>;
  register: (fullName: string, email: string, password: string) => Promise<AuthResponse>;
  googleLogin: (idToken: string) => Promise<AuthResponse>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setToken(null);
      setUser(null);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [storedToken, storedUserJson] = await Promise.all([
          getStoredToken(),
          getStoredUserJson(),
        ]);
        if (!mounted) return;
        if (storedToken) {
          setToken(storedToken);
          if (storedUserJson) {
            try {
              setUser(JSON.parse(storedUserJson) as UserProfile);
            } catch {
              // ignore corrupt cache
            }
          }
          // Silently verify & refresh profile from backend
          try {
            const freshUser = await api.auth.getMe();
            if (mounted && freshUser) {
              setUser(freshUser);
              await setStoredSession(storedToken, JSON.stringify(freshUser));
            }
          } catch {
            // 401 is handled by unauthorizedHandler; network errors keep cached user
          }
        }
      } finally {
        if (mounted) setIsLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api.auth.login(email, password);
    if (res.token && res.user) {
      setToken(res.token);
      setUser(res.user);
    }
    return res;
  }, []);

  const register = useCallback(async (fullName: string, email: string, password: string) => {
    const res = await api.auth.register(fullName, email, password);
    if (res.token && res.user) {
      setToken(res.token);
      setUser(res.user);
    }
    return res;
  }, []);

  const googleLogin = useCallback(async (idToken: string) => {
    const res = await api.auth.googleLogin(idToken);
    if (res.token && res.user) {
      setToken(res.token);
      setUser(res.user);
    }
    return res;
  }, []);

  const logout = useCallback(async () => {
    await api.auth.logout();
    await clearStoredSession();
    setToken(null);
    setUser(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    const currentToken = await getStoredToken();
    if (!currentToken) return;
    const freshUser = await api.auth.getMe();
    setUser(freshUser);
    await setStoredSession(currentToken, JSON.stringify(freshUser));
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isLoading,
      isAuthenticated: Boolean(token && user),
      login,
      register,
      googleLogin,
      logout,
      refreshProfile,
    }),
    [user, token, isLoading, login, register, googleLogin, logout, refreshProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
