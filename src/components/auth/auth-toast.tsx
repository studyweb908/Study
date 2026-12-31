"use client";

import { useSyncExternalStore } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import {
  dismissAuthToast,
  getAuthToastServerSnapshot,
  getAuthToastSnapshot,
  subscribeAuthToast,
} from "@/lib/auth-toast";

export function AuthToast() {
  const toast = useSyncExternalStore(
    subscribeAuthToast,
    getAuthToastSnapshot,
    getAuthToastServerSnapshot
  );

  if (!toast) return null;

  const styles =
    toast.type === "success"
      ? "border-emerald-500/40 bg-[#14231c]/95 text-emerald-100"
      : toast.type === "error"
        ? "border-red-500/40 bg-[#261414]/95 text-red-100"
        : "border-indigo-500/40 bg-slate-900/95 text-slate-100";

  const Icon =
    toast.type === "success"
      ? CheckCircle2
      : toast.type === "error"
        ? AlertCircle
        : Info;

  const iconColor =
    toast.type === "success"
      ? "text-emerald-400"
      : toast.type === "error"
        ? "text-red-400"
        : "text-blue-400";

  return (
    <div
      role={toast.type === "error" ? "alert" : "status"}
      aria-live="polite"
      className="pointer-events-none fixed bottom-20 right-4 z-[100] w-[min(24rem,calc(100vw-2rem))] sm:bottom-auto sm:top-4"
    >
      <div
        className={`pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 shadow-2xl backdrop-blur-md ${styles}`}
      >
        <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${iconColor}`} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-snug">{toast.title}</p>
          <p className="mt-0.5 text-xs leading-relaxed opacity-90">{toast.message}</p>
        </div>
        <button
          type="button"
          onClick={dismissAuthToast}
          aria-label="Dismiss notification"
          className="rounded-md p-1 opacity-70 transition hover:bg-white/10 hover:opacity-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
