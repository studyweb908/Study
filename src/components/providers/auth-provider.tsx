"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  AUTH_UNAUTHORIZED_EVENT,
  ApiError,
  authApi,
  clearToken,
  getToken,
  setToken,
  type ApiUser,
} from "@/lib/api";
import { emitAuthToast } from "@/lib/auth-toast";
import { getWelcomeBackStorageKey } from "@/lib/onboarding-profile";

const LogoutConfirmModal = dynamic(
  () =>
    import("@/components/auth/logout-confirm-modal").then(
      (m) => m.LogoutConfirmModal
    ),
  { ssr: false }
);

const USER_CACHE_KEY = "studyweb_user_cache";

function clearWelcomeBackFlags(userId?: string | null) {
  if (typeof window === "undefined") return;
  try {
    if (userId) {
      sessionStorage.removeItem(getWelcomeBackStorageKey(userId));
    } else {
      const keysToRemove: string[] = [];
      for (let i = 0; i < sessionStorage.length; i += 1) {
        const k = sessionStorage.key(i);
        if (k && k.startsWith("studyweb_welcome_seen:")) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach((k) => sessionStorage.removeItem(k));
    }
  } catch {
    // Ignore sessionStorage errors
  }
}

function readCachedUser(): ApiUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(USER_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ApiUser>;
    if (parsed && typeof parsed.id === "string" && typeof parsed.email === "string") {
      return toAuthUser(parsed as ApiUser);
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

function writeCachedUser(user: ApiUser | null) {
  if (typeof window === "undefined") return;
  try {
    if (!user) {
      localStorage.removeItem(USER_CACHE_KEY);
    } else {
      localStorage.setItem(USER_CACHE_KEY, JSON.stringify(user));
    }
  } catch {
    // Ignore storage write errors
  }
}

type AuthContextValue = {
  user: ApiUser | null;
  loading: boolean;
  justLoggedOut: boolean;
  login: (email: string, password: string) => Promise<{ user: ApiUser }>;
  register: (name: string, email: string, password: string) => Promise<void>;
  googleLogin: (credential: string) => Promise<{ user: ApiUser }>;
  refreshUser: () => Promise<void>;
  setUser: (user: ApiUser | null) => void;
  logout: () => void;
  requestLogout: () => void;
  deleteAccount: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function toAuthUser(profile: ApiUser): ApiUser {
  return {
    id: profile.id,
    name: profile.name,
    email: profile.email,
    avatar: profile.avatar,
    bio: profile.bio,
    isAdmin: Boolean(profile.isAdmin),
    suspended: Boolean(profile.suspended),
    authProvider:
      profile.authProvider ||
      (profile.avatar?.includes("googleusercontent") ? "google" : "local"),
    preferences: profile.preferences,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUserState] = useState<ApiUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [justLoggedOut, setJustLoggedOut] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);

  const setUser = useCallback((next: ApiUser | null) => {
    const normalized = next ? toAuthUser(next) : null;
    setUserState(normalized);
    writeCachedUser(normalized);
  }, []);

  const refreshUser = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setUser(null);
      return;
    }
    try {
      const { user: profile } = await authApi.me();
      setUser(toAuthUser(profile));
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearToken();
        setUser(null);
      }
    }
  }, [setUser]);

  useEffect(() => {
    let cancelled = false;
    async function initSession() {
      const token = getToken();
      if (!token) {
        writeCachedUser(null);
        if (!cancelled) {
          setUserState(null);
          setLoading(false);
        }
        return;
      }

      const cached = readCachedUser();
      if (cached && !cancelled) {
        setUserState(cached);
        setLoading(false);
      }

      try {
        const { user: profile } = await authApi.me();
        if (!cancelled) {
          const normalized = toAuthUser(profile);
          setUserState(normalized);
          writeCachedUser(normalized);
        }
      } catch (err) {
        const isUnauthorized = err instanceof ApiError && err.status === 401;
        if (isUnauthorized || !cached) {
          clearToken();
          writeCachedUser(null);
          if (!cancelled) {
            setUserState(null);
          }
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    void initSession();

    const handleUnauthorized = () => {
      clearToken();
      writeCachedUser(null);
      if (!cancelled) {
        setUserState(null);
        setLoading(false);
      }
    };
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => {
      cancelled = true;
      window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
    };
  }, []);

  const login = useCallback(
    async (email: string, password: string): Promise<{ user: ApiUser }> => {
      setJustLoggedOut(false);
      const { token, user: nextUser } = await authApi.login({ email, password });
      clearWelcomeBackFlags(nextUser.id);
      setToken(token);
      const normalized = toAuthUser(nextUser);
      setUser(normalized);
      emitAuthToast({
        type: "success",
        title: "Signed in",
        message: `Welcome back, ${normalized.name}.`,
      });
      return { user: normalized };
    },
    [setUser]
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      setJustLoggedOut(false);
      const { token, user: nextUser } = await authApi.register({
        name,
        email,
        password,
      });
      clearWelcomeBackFlags(nextUser.id);
      setToken(token);
      const normalized = toAuthUser(nextUser);
      setUser(normalized);
      emitAuthToast({
        type: "success",
        title: "Account created",
        message: `Welcome to StudyWeb, ${normalized.name}.`,
      });
    },
    [setUser]
  );

  const googleLogin = useCallback(
    async (credential: string): Promise<{ user: ApiUser }> => {
      setJustLoggedOut(false);
      const { token, user: nextUser } = await authApi.google(credential);
      clearWelcomeBackFlags(nextUser.id);
      setToken(token);
      const normalized = toAuthUser({ ...nextUser, authProvider: "google" });
      setUser(normalized);
      void refreshUser();
      emitAuthToast({
        type: "success",
        title: "Signed in with Google",
        message: `Welcome back, ${nextUser.name}.`,
      });
      return { user: normalized };
    },
    [refreshUser, setUser]
  );

  const logout = useCallback(() => {
    setLogoutModalOpen(false);
    setJustLoggedOut(true);
    clearWelcomeBackFlags(null);
    clearToken();
    writeCachedUser(null);
    setUserState(null);
    emitAuthToast({
      type: "info",
      title: "Signed out",
      message: "You have been signed out of StudyWeb.",
    });
  }, []);

  const deleteAccount = useCallback(async () => {
    await authApi.deleteAccount();
    setLogoutModalOpen(false);
    setJustLoggedOut(true);
    clearWelcomeBackFlags(null);
    clearToken();
    writeCachedUser(null);
    setUserState(null);
    emitAuthToast({
      type: "info",
      title: "Study account deleted",
      message: "Your StudyWeb account and study data have been permanently removed.",
    });
    router.replace("/");
  }, [router]);

  const requestLogout = useCallback(() => {
    setLogoutModalOpen(true);
  }, []);

  const handleConfirmLogout = useCallback(() => {
    logout();
    router.replace("/");
  }, [logout, router]);

  const value = useMemo(
    () => ({
      user,
      loading,
      justLoggedOut,
      login,
      register,
      googleLogin,
      refreshUser,
      setUser,
      logout,
      requestLogout,
      deleteAccount,
    }),
    [
      user,
      loading,
      justLoggedOut,
      login,
      register,
      googleLogin,
      refreshUser,
      setUser,
      logout,
      requestLogout,
      deleteAccount,
    ]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
      {logoutModalOpen ? (
        <LogoutConfirmModal
          open={logoutModalOpen}
          userEmail={user?.email}
          onCancel={() => setLogoutModalOpen(false)}
          onConfirm={handleConfirmLogout}
        />
      ) : null}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
