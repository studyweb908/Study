export type AuthToastPayload = {
  id: number;
  type: "success" | "error" | "info";
  title: string;
  message: string;
};

let currentToast: AuthToastPayload | null = null;
let dismissTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) {
    listener();
  }
}

export function emitAuthToast(
  toast: Omit<AuthToastPayload, "id">,
  durationMs = 5500
) {
  if (dismissTimer) {
    clearTimeout(dismissTimer);
    dismissTimer = null;
  }
  currentToast = {
    id: Date.now(),
    ...toast,
  };
  notify();
  if (durationMs > 0) {
    dismissTimer = setTimeout(() => {
      currentToast = null;
      dismissTimer = null;
      notify();
    }, durationMs);
  }
}

export function dismissAuthToast() {
  if (dismissTimer) {
    clearTimeout(dismissTimer);
    dismissTimer = null;
  }
  currentToast = null;
  notify();
}

export function subscribeAuthToast(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getAuthToastSnapshot() {
  return currentToast;
}

export function getAuthToastServerSnapshot() {
  return null;
}
