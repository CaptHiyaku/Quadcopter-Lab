import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import * as authService from "../services/authService";
import type {
  AuthSession,
  LoginPayload,
  RegisterPayload,
  UserAccount,
  UserRole,
} from "../types";

export interface AuthContextValue {
  session: AuthSession | null;
  user: UserAccount | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  login: (payload: LoginPayload) => AuthSession;
  loginDemo: () => AuthSession;
  register: (payload: RegisterPayload) => AuthSession;
  logout: () => void;
  updateProfile: (updates: { name?: string; role?: UserRole }) => AuthSession;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function getErrorMessage(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

function readInitialSession(): AuthSession | null {
  if (typeof window === "undefined") return null;
  try {
    authService.ensureDemoUser();
    return authService.getCurrentSession();
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(readInitialSession);
  const [isLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key === "aerolab_session_v1" || event.key === null) {
        setSession(authService.getCurrentSession());
      }
    };

    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const login = useCallback((payload: LoginPayload): AuthSession => {
    setError(null);
    try {
      const nextSession = authService.loginUser(payload);
      setSession(nextSession);
      return nextSession;
    } catch (err) {
      setError(getErrorMessage(err, "Gagal login. Periksa kembali kredensial."));
      throw err;
    }
  }, []);

  const loginDemo = useCallback((): AuthSession => {
    return login({
      email: authService.DEMO_ACCOUNT_EMAIL,
      password: authService.DEMO_ACCOUNT_PASSWORD,
    });
  }, [login]);

  const register = useCallback((payload: RegisterPayload): AuthSession => {
    setError(null);
    try {
      const nextSession = authService.registerUser(payload);
      setSession(nextSession);
      return nextSession;
    } catch (err) {
      setError(getErrorMessage(err, "Gagal mendaftarkan akun baru."));
      throw err;
    }
  }, []);

  const logout = useCallback(() => {
    authService.logoutUser();
    setSession(null);
    setError(null);
  }, []);

  const updateProfile = useCallback(
    (updates: { name?: string; role?: UserRole }): AuthSession => {
      setError(null);
      try {
        const nextSession = authService.updateSessionProfile(updates);
        setSession(nextSession);
        return nextSession;
      } catch (err) {
        setError(getErrorMessage(err, "Gagal memperbarui profil pengguna."));
        throw err;
      }
    },
    [],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      isAuthenticated: session !== null,
      isLoading,
      error,
      login,
      loginDemo,
      register,
      logout,
      updateProfile,
      clearError,
    }),
    [
      session,
      isLoading,
      error,
      login,
      loginDemo,
      register,
      logout,
      updateProfile,
      clearError,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth harus digunakan di dalam <AuthProvider>.");
  }
  return ctx;
}