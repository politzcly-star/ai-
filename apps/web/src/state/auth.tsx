'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import type { AuthUser } from '../api/auth';
import { getMe, login as apiLogin, logout as apiLogout, register as apiRegister } from '../api/auth';
import { clearAuthCookie, writeAuthCookie } from '../utils/authCookie';

interface AuthState {
  user: AuthUser | null;
  loading: boolean;
  initialized: boolean;
}

interface AuthContextValue extends AuthState {
  login: (email: string, password: string, opts?: { rememberMe?: boolean }) => Promise<void>;
  register: (email: string, password: string, displayName?: string, inviteCode?: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  triggerLogin: () => void;
  loginTrigger: number;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const STORAGE_KEY = 'od:auth:token';
const EXPIRES_KEY = 'od:auth:expiresAt';

function syncTokenToCookie(token: string | null): void {
  if (token) {
    writeAuthCookie(token);
  } else {
    clearAuthCookie();
  }
}

export function getStoredToken(): string | null {
  if (typeof localStorage === 'undefined') return null;
  return localStorage.getItem(STORAGE_KEY);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({ user: null, loading: true, initialized: false });

  const refreshUser = useCallback(async () => {
    const token = localStorage.getItem(STORAGE_KEY) ?? sessionStorage.getItem(STORAGE_KEY);
    if (!token) {
      syncTokenToCookie(null);
      setState({ user: null, loading: false, initialized: true });
      return;
    }
    // Keep the cookie in lockstep with localStorage so any future server-
    // rendered guard sees the same value.
    syncTokenToCookie(token);
    try {
      const { user } = await getMe();
      setState({ user, loading: false, initialized: true });
    } catch {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(EXPIRES_KEY);
      syncTokenToCookie(null);
      setState({ user: null, loading: false, initialized: true });
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const login = useCallback(async (email: string, password: string, opts?: { rememberMe?: boolean }) => {
    const remember = opts?.rememberMe ?? true;
    const result = await apiLogin({ email, password });
    if (remember) {
      localStorage.setItem(STORAGE_KEY, result.token);
    } else {
      sessionStorage.setItem(STORAGE_KEY, result.token);
    }
    syncTokenToCookie(result.token);
    setState({ user: result.user, loading: false, initialized: true });
  }, []);

  const register = useCallback(async (email: string, password: string, displayName?: string, inviteCode?: string) => {
    await apiRegister({ email, password, displayName, inviteCode });
    // Auto-login after registration
    const result = await apiLogin({ email, password });
    syncTokenToCookie(result.token);
    setState({ user: result.user, loading: false, initialized: true });
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiLogout();
    } finally {
      localStorage.removeItem(STORAGE_KEY);
      sessionStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(EXPIRES_KEY);
      syncTokenToCookie(null);
      setState({ user: null, loading: false, initialized: true });
    }
  }, []);

  const [loginTrigger, setLoginTrigger] = useState(0);

  const triggerLogin = useCallback(() => {
    setLoginTrigger((n) => n + 1);
  }, []);

  return (
    <AuthContext.Provider value={{ ...state, login, register, logout, refreshUser, triggerLogin, loginTrigger }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
