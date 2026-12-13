import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BtnGhost,
  BtnPrimary,
  Field,
  PageHeader,
  Panel,
  PanelBody,
  PanelHead,
  inputClassName,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useLocale } from "../context/LocaleContext";
import { useToast } from "../context/ToastContext";
import { isPrivilegedAdmin } from "../lib/auth";
import { apiRequest } from "../lib/api";
import {
  loadBranding,
  loadStoredLogoDataUrl,
  saveBranding,
  LOGO_KEY,
} from "../lib/brandingStorage";
import type { AppLocale } from "../lib/locale";
import {
  detectPriorInstall,
  hasPriorInstall,
  isSetupComplete,
  markSetupComplete,
} from "../lib/setupState";
import { homePathFor } from "../lib/pageAccess";
import {
  loadLandlordProfile,
  saveLandlordProfile,
} from "../lib/landlordProfile";

type ImportResult = {
  created: number;
  updated: number;
};

/**
 * First-run / fresh-install wizard: company name, logo, optional DB import.
 * Skipped automatically when a previous Habitare install is detected.
 */
export function SetupPage() {
  const { token, user } = useAuth();
  const { locale, setLocale, t } = useLocale();
  const toast = useToast();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);

  const [checking, setChecking] = useState(true);
  const [companyName, setCompanyName] = useState(
    () => loadBranding().residentialName,
  );
  const [logoPreview, setLogoPreview] = useState<string | null>(() =>
    loadStoredLogoDataUrl(),
  );
  const [importBusy, setImportBusy] = useState(false);
  const [importSummary, setImportSummary] = useState<string | null>(null);

  useEffect(() => {
    if (!isPrivilegedAdmin(user?.role)) {
      navigate(homePathFor(user), { replace: true });
      return;
    }
    let cancelled = false;
    void detectPriorInstall().then((info) => {
      if (cancelled) return;
      if (isSetupComplete() || hasPriorInstall(info)) {
        markSetupComplete();
        navigate(homePathFor(user), { replace: true });
        return;
      }
      setChecking(false);
    });
    return () => {
      cancelled = true;
    };
  }, [navigate, user]);

  function onLogoFile(file: File) {
    if (!file.type.startsWith("image/")) {
      toast.error(t("pages.setup.logoTypeError"));
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error(t("common.logoMax2mb"));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? "");
      if (!dataUrl.startsWith("data:image/")) {
        toast.error(t("common.couldNotReadLogo"));
        return;
      }
      localStorage.setItem(LOGO_KEY, dataUrl);
      setLogoPreview(dataUrl);
      toast.success(t("pages.setup.logoLoaded"));
    };
    reader.readAsDataURL(file);
  }

  async function onImportDb(file: File) {
    if (!token) {
      toast.error(t("common.sessionUnavailable"));
      return;
    }
    const lower = file.name.toLowerCase();
    const ok =
      lower.endsWith(".xlsx") ||
      lower.endsWith(".xls") ||
      lower.endsWith(".csv") ||
      lower.endsWith(".json");
    if (!ok) {
      toast.error(t("pages.setup.importFileTypeError"));
      return;
    }
    setImportBusy(true);
    const buffer = await file.arrayBuffer();
    const contentBase64 = btoa(
      Array.from(new Uint8Array(buffer), (b) => String.fromCharCode(b)).join(
        "",
      ),
    );
    try {
      const result = await apiRequest<ImportResult>("/api/import/tenants", {
        method: "POST",
        token,
        body: {
          filename: file.name,
          contentBase64,
          defaultPaymentDay: 5,
        },
      });
      setImportSummary(
        t("pages.setup.importSummary", {
          created: result.created,
          updated: result.updated,
        }),
      );
      toast.success(t("pages.setup.tenantsImported"));
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : t("pages.setup.importError"),
      );
    } finally {
      setImportBusy(false);
    }
  }

  function finish() {
    const name =
      companyName.trim() ||
      (locale === "en" ? "My residential" : "Mi residencial");
    const branding = loadBranding();
    saveBranding({
      ...branding,
      residentialName: name,
      sidebarLabel: name.length > 18 ? name.slice(0, 18) : name,
      loginSubtitle:
        locale === "en" ? `Management · ${name}` : `Administración · ${name}`,
    });
    const landlord = loadLandlordProfile();
    if (!landlord.name.trim()) {
      saveLandlordProfile({
        ...landlord,
        name: locale === "en" ? "Landlord" : "Arrendador",
      });
    }
    markSetupComplete();
    toast.success(t("common.setupDone"));
    navigate(homePathFor(user), { replace: true });
  }

  if (checking) {
    return (
      <div className="mx-auto max-w-lg py-16 text-center text-[var(--muted)]">
        {t("pages.setup.checking")}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title={t("pages.setup.title")}
        description={t("pages.setup.description")}
      />

      <Panel className="mb-4">
        <PanelHead title={t("pages.setup.panelLanguage")} />
        <PanelBody className="grid gap-3">
          <p className="text-sm text-[var(--muted)]">
            {t("pages.setup.languageHint")}
          </p>
          <div
            className="grid w-full max-w-md grid-cols-2 gap-2"
            role="group"
            aria-label={t("config.languageGroup")}
          >
            {(
              [
                { id: "es" as AppLocale, label: t("config.languageEs") },
                { id: "en" as AppLocale, label: t("config.languageEn") },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={locale === opt.id}
                onClick={() => setLocale(opt.id)}
                className={`rounded-xl px-3 py-2.5 text-sm font-bold transition ${
                  locale === opt.id
                    ? "bg-[var(--green-700)] text-white"
                    : "border border-[var(--line)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </PanelBody>
      </Panel>

      <Panel className="mb-4">
        <PanelHead title={t("pages.setup.panelCompany")} />
        <PanelBody>
          <Field label={t("pages.setup.fieldCompany")} htmlFor="setup-company">
            <input
              id="setup-company"
              className={inputClassName()}
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Ej. Moreta Reyes Residencial"
            />
          </Field>
        </PanelBody>
      </Panel>

      <Panel className="mb-4">
        <PanelHead title={t("pages.setup.panelLogo")} />
        <PanelBody className="grid gap-3 sm:grid-cols-[120px_1fr] sm:items-center">
          <div className="grid h-[100px] w-[100px] place-items-center overflow-hidden rounded-full border border-[var(--line)] bg-white">
            {logoPreview ? (
              <img
                src={logoPreview}
                alt="Logo"
                className="h-full w-full object-contain p-2"
              />
            ) : (
              <span className="text-xs text-[var(--muted)]">
                {t("pages.setup.logoPlaceholder")}
              </span>
            )}
          </div>
          <div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) onLogoFile(f);
              }}
            />
            <BtnPrimary type="button" onClick={() => fileRef.current?.click()}>
              {t("pages.setup.loadLogo")}
            </BtnPrimary>
            <p className="mt-2 text-xs text-[var(--muted)]">
              {t("pages.setup.logoHint")}
            </p>
          </div>
        </PanelBody>
      </Panel>

      <Panel className="mb-4">
        <PanelHead title={t("pages.setup.panelDatabase")} />
        <PanelBody className="grid gap-3">
          <p className="text-sm text-[var(--muted)]">
            {t("pages.setup.databaseHint")}
          </p>
          <input
            type="file"
            accept=".xlsx,.xls,.csv,.json"
            className="hidden"
            id="setup-db"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void onImportDb(f);
            }}
          />
          <div className="flex flex-wrap gap-2">
            <BtnPrimary
              type="button"
              disabled={importBusy || !token}
              onClick={() => document.getElementById("setup-db")?.click()}
            >
              {importBusy
                ? t("pages.setup.importing")
                : t("pages.setup.loadDb")}
            </BtnPrimary>
            {importSummary ? (
              <span className="self-center text-sm text-[var(--green-700)]">
                {importSummary}
              </span>
            ) : null}
          </div>
        </PanelBody>
      </Panel>

      <div className="flex flex-wrap gap-2">
        <BtnPrimary type="button" onClick={finish}>
          {t("pages.setup.saveAndContinue")}
        </BtnPrimary>
        <BtnGhost
          type="button"
          onClick={() => {
            markSetupComplete();
            navigate(homePathFor(user), { replace: true });
          }}
        >
          {t("pages.setup.skip")}
        </BtnGhost>
      </div>
    </div>
  );
}
