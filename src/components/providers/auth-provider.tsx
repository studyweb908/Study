"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  authApi,
  clearToken,
  getToken,
  setToken,
  type ApiUser,
} from "@/lib/api";
import { emitAuthToast } from "@/lib/auth-toast";
import { DEMO_USER_PROFILE } from "@/lib/demo-seed";

type AuthContextValue = {
  user: ApiUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  googleLogin: (credential: string) => Promise<void>;
  refreshUser: () => Promise<void>;
  setUser: (user: ApiUser | null) => void;
  logout: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function toAuthUser(profile: ApiUser): ApiUser {
  return {
    id: profile.id,
    name: profile.name,
    email: profile.email,
    avatar: profile.avatar,
    bio: profile.bio,
    authProvider:
      profile.authProvider ||
      (profile.avatar?.includes("googleusercontent") ? "google" : "local"),
    preferences: profile.preferences,
  };
}

const FALLBACK_DEMO_USER: ApiUser = {
  id: "demo-student",
  name: DEMO_USER_PROFILE.name,
  email: DEMO_USER_PROFILE.email,
  bio: DEMO_USER_PROFILE.bio,
  authProvider: "local",
  preferences: { language: "en", theme: "dark", aiResponseLength: "balanced" },
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<ApiUser | null>(FALLBACK_DEMO_USER);
  const [loading, setLoading] = useState(false);

  const ensureDemoSession = useCallback(async () => {
    try {
      const { token, user: demoUser } = await authApi.demo();
      setToken(token);
      setUser(toAuthUser(demoUser));
    } catch {
      setUser(FALLBACK_DEMO_USER);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const token = getToken();
    if (!token) {
      await ensureDemoSession();
      return;
    }
    const { user: profile } = await authApi.me();
    setUser(toAuthUser(profile));
  }, [ensureDemoSession]);

  useEffect(() => {
    let cancelled = false;
    async function initSession() {
      try {
        const token = getToken();
        if (token) {
          try {
            const { user: profile } = await authApi.me();
            if (!cancelled) {
              setUser(toAuthUser(profile));
            }
            return;
          } catch {
            clearToken();
          }
        }
        const { token: demoToken, user: demoUser } = await authApi.demo();
        setToken(demoToken);
        if (!cancelled) {
          setUser(toAuthUser(demoUser));
        }
      } catch {
        if (!cancelled) {
          setUser(FALLBACK_DEMO_USER);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    void initSession();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const { token, user: nextUser } = await authApi.login({ email, password });
    setToken(token);
    setUser(toAuthUser(nextUser));
  }, []);

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const { token, user: nextUser } = await authApi.register({
        name,
        email,
        password,
      });
      setToken(token);
      setUser(toAuthUser(nextUser));
    },
    []
  );

  const googleLogin = useCallback(
    async (credential: string) => {
      const { token, user: nextUser } = await authApi.google(credential);
      setToken(token);
      try {
        await refreshUser();
      } catch {
        setUser(toAuthUser({ ...nextUser, authProvider: "google" }));
      }
    },
    [refreshUser]
  );

  const logout = useCallback(() => {
    clearToken();
    void ensureDemoSession().then(() => {
      emitAuthToast({
        type: "info",
        title: "Demo session active",
        message: "Signed in as Demo Student.",
      });
    });
  }, [ensureDemoSession]);

  const value = useMemo(
    () => ({
      user,
      loading,
      login,
      register,
      googleLogin,
      refreshUser,
      setUser,
      logout,
    }),
    [user, loading, login, register, googleLogin, refreshUser, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
