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

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<ApiUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setUser(null);
      return;
    }
    try {
      const { user: profile } = await authApi.me();
      setUser(toAuthUser(profile));
    } catch {
      clearToken();
      setUser(null);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function initSession() {
      try {
        const token = getToken();
        if (!token) {
          if (!cancelled) {
            setUser(null);
          }
          return;
        }
        try {
          const { user: profile } = await authApi.me();
          if (!cancelled) {
            setUser(toAuthUser(profile));
          }
        } catch {
          clearToken();
          if (!cancelled) {
            setUser(null);
          }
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
    const normalized = toAuthUser(nextUser);
    setUser(normalized);
    emitAuthToast({
      type: "success",
      title: "Signed in",
      message: `Welcome back, ${normalized.name}.`,
    });
  }, []);

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const { token, user: nextUser } = await authApi.register({
        name,
        email,
        password,
      });
      setToken(token);
      const normalized = toAuthUser(nextUser);
      setUser(normalized);
      emitAuthToast({
        type: "success",
        title: "Account created",
        message: `Welcome to StudyWeb, ${normalized.name}.`,
      });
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
      emitAuthToast({
        type: "success",
        title: "Signed in with Google",
        message: `Welcome back, ${nextUser.name}.`,
      });
    },
    [refreshUser]
  );

  const logout = useCallback(() => {
    clearToken();
    setUser(null);
    emitAuthToast({
      type: "info",
      title: "Signed out",
      message: "You have been signed out of StudyWeb.",
    });
  }, []);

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
