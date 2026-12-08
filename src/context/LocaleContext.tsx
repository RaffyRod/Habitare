import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { translate, type MessageKey } from "../i18n/messages";
import {
  applyLocaleToDocument,
  persistLocale,
  readInstallLocale,
  readStoredLocale,
  resolveLocale,
  type AppLocale,
} from "../lib/locale";

type LocaleContextValue = {
  locale: AppLocale;
  setLocale: (locale: AppLocale) => void;
  t: (key: MessageKey, vars?: Record<string, string | number>) => string;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<AppLocale>(() =>
    resolveLocale(readStoredLocale()),
  );

  useEffect(() => {
    applyLocaleToDocument(locale);
    persistLocale(locale);
  }, [locale]);

  useEffect(() => {
    if (readStoredLocale()) return;
    let cancelled = false;
    void readInstallLocale().then((installLocale) => {
      if (cancelled || !installLocale) return;
      if (readStoredLocale()) return;
      setLocaleState(installLocale);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const setLocale = useCallback((next: AppLocale) => {
    setLocaleState(next);
  }, []);

  const t = useCallback(
    (key: MessageKey, vars?: Record<string, string | number>) =>
      translate(locale, key, vars),
    [locale],
  );

  const value = useMemo(
    () => ({ locale, setLocale, t }),
    [locale, setLocale, t],
  );

  return (
    <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
  );
}

export function useLocale(): LocaleContextValue {
  const ctx = useContext(LocaleContext);
  if (!ctx) throw new Error("useLocale must be used within LocaleProvider");
  return ctx;
}
