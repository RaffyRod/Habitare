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
import { useToast } from "../context/ToastContext";
import { apiRequest } from "../lib/api";
import {
  loadBranding,
  loadStoredLogoDataUrl,
  saveBranding,
  LOGO_KEY,
} from "../lib/brandingStorage";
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
      toast.error("El logo debe ser una imagen");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Logo máximo 2 MB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? "");
      if (!dataUrl.startsWith("data:image/")) {
        toast.error("No se pudo leer el logo");
        return;
      }
      localStorage.setItem(LOGO_KEY, dataUrl);
      setLogoPreview(dataUrl);
      toast.success("Logo cargado");
    };
    reader.readAsDataURL(file);
  }

  async function onImportDb(file: File) {
    if (!token) {
      toast.error("Sesión no disponible");
      return;
    }
    const lower = file.name.toLowerCase();
    const ok =
      lower.endsWith(".xlsx") ||
      lower.endsWith(".xls") ||
      lower.endsWith(".csv") ||
      lower.endsWith(".json");
    if (!ok) {
      toast.error("Usa Excel, CSV o JSON");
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
        `${result.created} nuevos · ${result.updated} actualizados`,
      );
      toast.success("Base de inquilinos importada");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al importar");
    } finally {
      setImportBusy(false);
    }
  }

  function finish() {
    const name = companyName.trim() || "Mi residencial";
    const branding = loadBranding();
    saveBranding({
      ...branding,
      residentialName: name,
      sidebarLabel: name.length > 18 ? name.slice(0, 18) : name,
      loginSubtitle: `Administración · ${name}`,
    });
    const landlord = loadLandlordProfile();
    if (!landlord.name.trim()) {
      saveLandlordProfile({ ...landlord, name: "Arrendador" });
    }
    markSetupComplete();
    toast.success("Configuración inicial lista");
    navigate(homePathFor(user), { replace: true });
  }

  if (checking) {
    return (
      <div className="mx-auto max-w-lg py-16 text-center text-[var(--muted)]">
        Comprobando instalación anterior…
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title="Configuración inicial"
        description="No se detectó una instalación previa. Carga tu marca y, si quieres, tu base de inquilinos."
      />

      <Panel className="mb-4">
        <PanelHead title="1 · Empresa / residencial" />
        <PanelBody>
          <Field label="Nombre de la empresa" htmlFor="setup-company">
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
        <PanelHead title="2 · Logo" />
        <PanelBody className="grid gap-3 sm:grid-cols-[120px_1fr] sm:items-center">
          <div className="grid h-[100px] w-[100px] place-items-center overflow-hidden rounded-full border border-[var(--line)] bg-white">
            {logoPreview ? (
              <img
                src={logoPreview}
                alt="Logo"
                className="h-full w-full object-contain p-2"
              />
            ) : (
              <span className="text-xs text-[var(--muted)]">Sin logo</span>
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
              Cargar logo…
            </BtnPrimary>
            <p className="mt-2 text-xs text-[var(--muted)]">
              PNG o JPG · se usa en recibos y notificaciones
            </p>
          </div>
        </PanelBody>
      </Panel>

      <Panel className="mb-4">
        <PanelHead title="3 · Cargar base de datos (opcional)" />
        <PanelBody className="grid gap-3">
          <p className="text-sm text-[var(--muted)]">
            Excel, CSV o JSON de inquilinos (mismo formato que Configuración →
            Importar).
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
              {importBusy ? "Importando…" : "Cargar archivo DB…"}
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
          Guardar y continuar
        </BtnPrimary>
        <BtnGhost
          type="button"
          onClick={() => {
            markSetupComplete();
            navigate(homePathFor(user), { replace: true });
          }}
        >
          Omitir por ahora
        </BtnGhost>
      </div>
    </div>
  );
}
