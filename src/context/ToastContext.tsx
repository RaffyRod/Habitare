import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useLocale } from "./LocaleContext";

export type ToastTone = "ok" | "error" | "info";

export type ToastItem = {
  id: string;
  message: string;
  tone: ToastTone;
};

type ToastApi = {
  push: (message: string, tone?: ToastTone) => void;
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
};

const ToastContext = createContext<ToastApi | null>(null);

const DISMISS_MS = 3800;

export function ToastProvider({ children }: { children: ReactNode }) {
  const { t } = useLocale();
  const [items, setItems] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setItems((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (message: string, tone: ToastTone = "ok") => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setItems((prev) => [...prev.slice(-4), { id, message, tone }]);
      window.setTimeout(() => dismiss(id), DISMISS_MS);
    },
    [dismiss],
  );

  const api = useMemo<ToastApi>(
    () => ({
      push,
      success: (message) => push(message, "ok"),
      error: (message) => push(message, "error"),
      info: (message) => push(message, "info"),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        className="no-print pointer-events-none fixed bottom-6 right-6 z-[80] flex w-[min(26rem,calc(100vw-2rem))] flex-col gap-2.5"
        aria-live="polite"
        aria-relevant="additions"
      >
        {items.map((item) => (
          <div
            key={item.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-3 rounded-2xl border-2 px-4 py-3.5 shadow-[0_12px_40px_rgba(6,38,28,0.22)] ring-1 ring-black/5 ${
              item.tone === "error"
                ? "border-red-500 bg-red-100 text-red-950"
                : item.tone === "info"
                  ? "border-sky-500 bg-sky-100 text-sky-950"
                  : "border-[var(--green-700)] bg-[#eef7f1] text-[var(--green-900)]"
            }`}
          >
            <span
              className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[0.7rem] font-black text-white ${
                item.tone === "error"
                  ? "bg-red-600"
                  : item.tone === "info"
                    ? "bg-sky-600"
                    : "bg-[var(--green-700)]"
              }`}
              aria-hidden
            >
              {item.tone === "error" ? "!" : item.tone === "info" ? "i" : "✓"}
            </span>
            <p className="min-w-0 flex-1 text-[0.95rem] font-bold leading-snug">
              {item.message}
            </p>
            <button
              type="button"
              className="shrink-0 rounded-lg border border-black/10 bg-[var(--field)] px-2 py-1 text-xs font-bold hover:bg-[var(--surface-muted)] dark:border-white/15"
              onClick={() => dismiss(item.id)}
              aria-label={t("toast.dismiss")}
            >
              ✕
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within ToastProvider");
  }
  return ctx;
}
