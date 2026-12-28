import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  type AuthUser,
  type UserRole,
  type Wallet,
  api,
  setAccessToken,
  setUnauthorizedHandler,
} from './api';

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  isAuthenticated: boolean;
  hasRole: (...roles: UserRole[]) => boolean;
  login: (input: { email: string; password: string }) => Promise<AuthUser>;
  register: (input: {
    email: string;
    password: string;
    fullName: string;
    phone?: string;
  }) => Promise<{ user: AuthUser; wallet: Wallet }>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<AuthUser | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setTokenState] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const applySession = useCallback((nextUser: AuthUser | null, nextToken: string | null) => {
    setAccessToken(nextToken);
    setTokenState(nextToken);
    setUser(nextUser);
  }, []);

  const refreshSession = useCallback(async (): Promise<AuthUser | null> => {
    try {
      const res = await api.auth.refresh();
      applySession(res.data.user, res.data.token);
      return res.data.user;
    } catch {
      applySession(null, null);
      return null;
    }
  }, [applySession]);

  useEffect(() => {
    setUnauthorizedHandler(() => applySession(null, null));
    let cancelled = false;
    refreshSession().finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => {
      cancelled = true;
      setUnauthorizedHandler(null);
    };
  }, [applySession, refreshSession]);

  const login = useCallback(
    async (input: { email: string; password: string }) => {
      const res = await api.auth.login(input);
      applySession(res.data.user, res.data.token);
      return res.data.user;
    },
    [applySession],
  );

  const register = useCallback(
    async (input: { email: string; password: string; fullName: string; phone?: string }) => {
      const res = await api.auth.register(input);
      applySession(res.data.user, res.data.token);
      return { user: res.data.user, wallet: res.data.wallet };
    },
    [applySession],
  );

  const logout = useCallback(async () => {
    try {
      await api.auth.logout();
    } finally {
      applySession(null, null);
    }
  }, [applySession]);

  const hasRole = useCallback(
    (...roles: UserRole[]) => Boolean(user && roles.includes(user.role)),
    [user],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      loading,
      isAuthenticated: Boolean(user && token),
      hasRole,
      login,
      register,
      logout,
      refreshSession,
    }),
    [user, token, loading, hasRole, login, register, logout, refreshSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return ctx;
}
