import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { PAYMENT_DAY_MAX, PAYMENT_DAY_MIN } from "../lib/paymentDay";
import {
  landlordIdLabel,
  loadLandlordProfile,
  saveLandlordProfile,
  type LandlordIdType,
  type LandlordProfile,
} from "../lib/landlordProfile";
import { useTheme } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { apiRequest } from "../lib/api";
import {
  LAST_BACKUP_KEY,
  WEEKDAY_OPTIONS,
  loadBackupSettings,
  saveBackupSettings,
  type BackupSettings,
} from "../lib/backupSettings";
import {
  LOGO_KEY,
  loadBranding,
  saveBranding,
  type Branding,
} from "../lib/brandingStorage";
import { applyClientBackupState } from "../lib/clientBackup";
import {
  loadRemindersEnabled,
  saveRemindersEnabled,
} from "../lib/collectionReminders";
import { runLocalBackup, type LocalBackupInfo } from "../lib/runLocalBackup";
import { StatusPill } from "../components/StatusPill";
import { UsersAdminSection } from "../components/UsersAdminSection";
import {
  BtnGhost,
  BtnPrimary,
  Field,
  inputClassName,
  PageHeader,
  Panel,
  PanelBody,
  PanelHead,
  selectClassName,
} from "../components/ui";
import defaultLogoUrl from "../../design/mocks/logo.png";

type LastBackupInfo = LocalBackupInfo;

type ImportTenantsResult = {
  created: number;
  updated: number;
  unitsCreated: number;
  total: number;
  errors: { row: number; message: string }[];
};

type RestoreBackupResult = {
  ok: true;
  format: "habitare-backup-v1";
  exportedAt: string | null;
  counts: Record<string, number>;
};

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      const comma = result.indexOf(",");
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error("No se pudo leer el archivo"));
    reader.readAsDataURL(file);
  });
}

export function ConfiguracionPage() {
  const { theme, setTheme } = useTheme();
  const { logout, user, token } = useAuth();
  const toast = useToast();
  const logoInputRef = useRef<HTMLInputElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);
  const restoreInputRef = useRef<HTMLInputElement>(null);
  const initialBrand = loadBranding();
  const [loginSubtitle, setLoginSubtitle] = useState(
    initialBrand.loginSubtitle,
  );
  const [residentialName, setResidentialName] = useState(
    initialBrand.residentialName,
  );
  const [sidebarLabel, setSidebarLabel] = useState(initialBrand.sidebarLabel);
  const [tagline, setTagline] = useState(initialBrand.tagline);
  const [logoSrc, setLogoSrc] = useState(
    () => localStorage.getItem(LOGO_KEY) ?? defaultLogoUrl,
  );
  const [remindersOn, setRemindersOn] = useState(() => loadRemindersEnabled());
  const [backupSettings, setBackupSettings] = useState<BackupSettings>(() =>
    loadBackupSettings(),
  );
  const [startWithWindows, setStartWithWindows] = useState(true);
  const [minimizeTray, setMinimizeTray] = useState(true);
  const [importBusy, setImportBusy] = useState(false);
  const [importResult, setImportResult] = useState<ImportTenantsResult | null>(
    null,
  );
  const [importPaymentDay, setImportPaymentDay] = useState(5);
  const [restoreBusy, setRestoreBusy] = useState(false);
  const [restoreResult, setRestoreResult] =
    useState<RestoreBackupResult | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupsDir, setBackupsDir] = useState<string | null>(null);
  const [habitareDir, setHabitareDir] = useState<string | null>(null);
  const [lastBackup, setLastBackup] = useState<LastBackupInfo | null>(() => {
    const raw = localStorage.getItem(LAST_BACKUP_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as LastBackupInfo;
  });
  const [landlord, setLandlord] = useState<LandlordProfile>(() =>
    loadLandlordProfile(),
  );

  useEffect(() => {
    const api = window.habitare;
    if (!api?.getPaths) return;
    void (api.ensureBackupsDir?.() ?? Promise.resolve(null))
      .then(() => api.getPaths?.())
      .then((paths) => {
        if (!paths) return;
        setBackupsDir(paths.backupsDir);
        setHabitareDir(paths.habitareDir ?? null);
      });
  }, []);

  function persistBackupSettings(next: BackupSettings) {
    setBackupSettings(next);
    saveBackupSettings(next);
  }

  /**
   * Export DB via API and save under Documents/Habitare/backups when in Electron.
   */
  async function createLocalBackup(openFolder: boolean) {
    if (!token) {
      toast.error("Sesión no disponible");
      return;
    }
    setBackupBusy(true);
    const result = await runLocalBackup({ token, openFolder });
    setLastBackup(result);
    if (result.backupsDir) setBackupsDir(result.backupsDir);
    if (result.mode === "electron") {
      toast.success(`Backup guardado en local · ${result.tenants} inquilinos`);
    } else {
      toast.info(
        "Backup descargado · en la app de escritorio se guarda en Documentos/Mis documentos",
      );
    }
    setBackupBusy(false);
  }
  function updateLandlord<K extends keyof LandlordProfile>(
    key: K,
    value: LandlordProfile[K],
  ) {
    setLandlord((prev) => ({ ...prev, [key]: value }));
  }

  function saveAll() {
    saveLandlordProfile(landlord);
    saveBranding({
      loginSubtitle,
      residentialName,
      sidebarLabel,
      tagline,
    } satisfies Branding);
    saveBackupSettings(backupSettings);
    saveRemindersEnabled(remindersOn);
    toast.success("Configuración guardada · branding, backup y arrendador");
  }

  async function onImportFile(file: File) {
    if (!token) {
      toast.error("Sesión no disponible");
      return;
    }
    const lower = file.name.toLowerCase();
    const okExt =
      lower.endsWith(".xlsx") ||
      lower.endsWith(".xls") ||
      lower.endsWith(".csv") ||
      lower.endsWith(".json");
    if (!okExt) {
      toast.error("Usa Excel (.xlsx/.xls), CSV o JSON");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast.error("El archivo supera 8 MB");
      return;
    }
    setImportBusy(true);
    setImportResult(null);
    const contentBase64 = await fileToBase64(file);
    void apiRequest<ImportTenantsResult>("/api/import/tenants", {
      method: "POST",
      token,
      body: {
        filename: file.name,
        contentBase64,
        defaultPaymentDay: importPaymentDay,
      },
    })
      .then((result) => {
        setImportResult(result);
        toast.success(
          `Importación lista · ${result.created} nuevos · ${result.updated} actualizados`,
        );
      })
      .catch((err: Error) => {
        toast.error(err.message);
      })
      .finally(() => setImportBusy(false));
  }

  async function onRestoreBackup(file: File) {
    if (!token) {
      toast.error("Sesión no disponible");
      return;
    }
    if (!file.name.toLowerCase().endsWith(".json")) {
      toast.error("El backup debe ser un JSON (habitare-backup-… .json)");
      return;
    }
    if (file.size > 32 * 1024 * 1024) {
      toast.error("El backup supera 32 MB");
      return;
    }
    const confirmed = window.confirm(
      "Esto reemplaza TODOS los datos actuales (inquilinos, recibos, usuarios, etc.) por el contenido del backup.\n\n¿Continuar?",
    );
    if (!confirmed) return;

    setRestoreBusy(true);
    setRestoreResult(null);
    const text = await file.text();
    let clientBlock: unknown = null;
    try {
      const parsed = JSON.parse(text) as { client?: unknown };
      clientBlock = parsed.client ?? null;
    } catch {
      toast.error("JSON de backup inválido");
      setRestoreBusy(false);
      return;
    }
    const contentBase64 = await fileToBase64(file);
    void apiRequest<RestoreBackupResult>("/api/backup/restore", {
      method: "POST",
      token,
      body: {
        filename: file.name,
        contentBase64,
      },
    })
      .then((result) => {
        applyClientBackupState(clientBlock);
        setRestoreResult(result);
        toast.success(
          `Backup restaurado · ${result.counts.tenants ?? 0} inquilinos · ${result.counts.receipts ?? 0} recibos`,
        );
      })
      .catch((err: Error) => {
        toast.error(err.message);
      })
      .finally(() => setRestoreBusy(false));
  }

  function onLogoFile(file: File) {
    if (!file.type.startsWith("image/")) {
      toast.error("El logo debe ser PNG o JPG");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error("El logo supera 2 MB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? "");
      localStorage.setItem(LOGO_KEY, dataUrl);
      setLogoSrc(dataUrl);
      toast.success("Logo actualizado · se usa en recibos nuevos");
    };
    reader.readAsDataURL(file);
  }

  return (
    <div>
      <PageHeader
        title="Configuración"
        description="Importar BD, branding, usuarios, recordatorios, backup e inicio con Windows"
        actions={
          <BtnPrimary type="button" onClick={saveAll}>
            Guardar cambios
          </BtnPrimary>
        }
      />

      <Panel className="mb-4">
        <PanelHead
          title="Restaurar backup completo"
          meta={<StatusPill tone="warn">habitare-backup-v1</StatusPill>}
        />
        <PanelBody className="grid gap-3">
          <p className="text-sm text-[var(--muted)]">
            Carga un JSON de <strong>Generar backup ahora</strong> desde{" "}
            <code>Documentos\Habitare\backups</code>. Restaura toda la base
            (inquilinos, recibos, usuarios, mantenimientos, auditoría…) más
            logo, branding, arrendador, tema y avatares. Los PDF quedan en
            Documentos; no van dentro del JSON. Reemplaza los datos actuales.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={restoreInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void onRestoreBackup(file);
              }}
            />
            <BtnPrimary
              type="button"
              disabled={restoreBusy || !token}
              onClick={() => restoreInputRef.current?.click()}
            >
              {restoreBusy ? "Restaurando…" : "Cargar backup…"}
            </BtnPrimary>
          </div>
          {restoreResult ? (
            <div className="rounded-xl border border-[var(--line)] px-4 py-3 text-sm">
              <p>
                Restaurado · inquilinos{" "}
                <strong>{restoreResult.counts.tenants ?? 0}</strong> · recibos{" "}
                <strong>{restoreResult.counts.receipts ?? 0}</strong> · usuarios{" "}
                <strong>{restoreResult.counts.users ?? 0}</strong>
              </p>
              {restoreResult.exportedAt ? (
                <p className="mt-1 text-[var(--muted)]">
                  Emitido:{" "}
                  {new Date(restoreResult.exportedAt).toLocaleString("es-DO")}
                </p>
              ) : null}
            </div>
          ) : null}
        </PanelBody>
      </Panel>

      <Panel className="mb-4">
        <PanelHead
          title="Importar inquilinos"
          meta={<StatusPill tone="info">Excel · CSV · JSON</StatusPill>}
        />
        <PanelBody className="grid gap-3">
          <p className="text-sm text-[var(--muted)]">
            Solo lista de inquilinos (no es el backup completo). Crea o
            actualiza por sección + apartamento. Columnas: Seccion, Apt, Nombre,
            Nuevo alquiler / Actual Alquiler, Numero de Telefono, Vencimiento,
            Día de pago. Hoja preferida: Inquilinos.
          </p>
          <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
            <Field label="Día de pago por defecto" htmlFor="import-pay-day">
              <input
                id="import-pay-day"
                type="number"
                min={PAYMENT_DAY_MIN}
                max={PAYMENT_DAY_MAX}
                className={inputClassName()}
                value={importPaymentDay}
                onChange={(e) =>
                  setImportPaymentDay(
                    Math.min(
                      PAYMENT_DAY_MAX,
                      Math.max(
                        PAYMENT_DAY_MIN,
                        Number(e.target.value) || PAYMENT_DAY_MIN,
                      ),
                    ),
                  )
                }
              />
            </Field>
            <div className="flex flex-wrap items-end gap-2">
              <input
                ref={importInputRef}
                type="file"
                accept=".xlsx,.xls,.csv,.json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void onImportFile(file);
                }}
              />
              <BtnPrimary
                type="button"
                disabled={importBusy || !token}
                onClick={() => importInputRef.current?.click()}
              >
                {importBusy ? "Importando…" : "Cargar archivo…"}
              </BtnPrimary>
              <BtnGhost
                type="button"
                className="text-xs"
                onClick={() => {
                  const sample = {
                    tenants: [
                      {
                        section: "A",
                        apartment: "1A",
                        fullName: "Ejemplo Inquilino",
                        phone: "8090000000",
                        rentAmount: 10000,
                        paymentDay: 5,
                        contractExpiresOn: "2027-01-15",
                      },
                    ],
                  };
                  const blob = new Blob([JSON.stringify(sample, null, 2)], {
                    type: "application/json",
                  });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = "habitare-import-ejemplo.json";
                  a.click();
                  URL.revokeObjectURL(url);
                }}
              >
                Descargar ejemplo JSON
              </BtnGhost>
            </div>
          </div>
          {importResult ? (
            <div className="rounded-xl border border-[var(--line)] px-4 py-3 text-sm">
              <p>
                Procesadas <strong>{importResult.total}</strong> filas ·{" "}
                <strong>{importResult.created}</strong> creadas ·{" "}
                <strong>{importResult.updated}</strong> actualizadas ·{" "}
                <strong>{importResult.unitsCreated}</strong> unidades nuevas
              </p>
              {importResult.errors.length > 0 ? (
                <ul className="mt-2 list-disc pl-5 text-red-700">
                  {importResult.errors.slice(0, 8).map((err) => (
                    <li key={`${err.row}-${err.message}`}>
                      Fila {err.row}: {err.message}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-[var(--muted)]">Sin errores de fila</p>
              )}
            </div>
          ) : null}
        </PanelBody>
      </Panel>

      <Panel className="mb-4">
        <PanelHead
          title="Identidad"
          meta={<StatusPill tone="info">Residencial editable</StatusPill>}
        />
        <PanelBody>
          <div className="grid gap-6 lg:grid-cols-2">
            <form className="grid gap-4" onSubmit={(e) => e.preventDefault()}>
              <Field
                label="Nombre del software"
                hint="Fijo · aparece en login, sidebar y título de ventana"
              >
                <div className="rounded-[10px] border border-[var(--line)] bg-black/[0.04] px-3 py-2.5 font-brand text-lg font-bold dark:bg-white/[0.04]">
                  Habitare
                </div>
              </Field>
              <Field
                label="Línea bajo el nombre (login)"
                hint="Si cambia el residencial, edítalo aquí."
              >
                <input
                  className={inputClassName()}
                  value={loginSubtitle}
                  onChange={(e) => setLoginSubtitle(e.target.value)}
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Nombre del residencial">
                  <input
                    className={inputClassName()}
                    value={residentialName}
                    onChange={(e) => setResidentialName(e.target.value)}
                  />
                </Field>
                <Field label="Etiqueta corta (sidebar)">
                  <input
                    className={inputClassName()}
                    value={sidebarLabel}
                    onChange={(e) => setSidebarLabel(e.target.value)}
                  />
                </Field>
              </div>
              <Field label="Eslogan (opcional)">
                <input
                  className={inputClassName()}
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                />
              </Field>
              <BtnGhost
                type="button"
                className="justify-self-start text-xs"
                onClick={() => {
                  setLoginSubtitle("Administración · Residencial Los Pinos");
                  setResidentialName("Residencial Los Pinos");
                  setSidebarLabel("Los Pinos");
                }}
              >
                Probar cambio de residencial (demo)
              </BtnGhost>
            </form>

            <div>
              <p className="mb-3 text-xs font-extrabold uppercase tracking-wider text-[var(--gold-600)]">
                Vista previa en vivo
              </p>
              <div className="grid gap-3">
                <div className="rounded-xl border border-[var(--line)] p-4">
                  <div className="mb-2 text-[0.7rem] font-bold uppercase tracking-wide text-[var(--muted)]">
                    Login · valor actual
                  </div>
                  <div className="flex flex-col items-center gap-1 text-center">
                    <img
                      src={logoSrc}
                      alt=""
                      className="mb-1 h-12 w-12 rounded-full border border-[var(--gold-500)] object-cover"
                    />
                    <strong className="font-brand text-2xl">Habitare</strong>
                    <span className="text-sm text-[var(--muted)]">
                      {loginSubtitle}
                    </span>
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--line)] p-4">
                  <div className="mb-2 text-[0.7rem] font-bold uppercase tracking-wide text-[var(--muted)]">
                    Sidebar
                  </div>
                  <div
                    className="flex items-center gap-3 rounded-xl px-3 py-3 text-[#f4efe4]"
                    style={{
                      background: "linear-gradient(180deg,#06261c,#0b3d2e)",
                    }}
                  >
                    <img
                      src={logoSrc}
                      alt=""
                      className="h-11 w-11 rounded-full border-[1.5px] border-[var(--gold-500)] object-cover"
                    />
                    <div>
                      <strong className="block font-brand text-xl">
                        Habitare
                      </strong>
                      <span className="text-[0.72rem] uppercase tracking-[0.08em] opacity-75">
                        {sidebarLabel}
                      </span>
                    </div>
                  </div>
                  <p className="mt-3 text-sm text-[var(--muted)]">
                    Residencial:{" "}
                    <strong className="text-[var(--ink)] dark:text-[var(--cream-100)]">
                      {residentialName}
                    </strong>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </PanelBody>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel>
          <PanelHead
            title="Logo del residencial"
            meta={<StatusPill tone="ok">Activo en recibos</StatusPill>}
          />
          <PanelBody>
            <div className="flex flex-wrap gap-4">
              <img
                src={logoSrc}
                alt="Logo actual"
                className="h-20 w-20 rounded-full border border-[var(--gold-500)] object-cover"
              />
              <div className="min-w-0 flex-1">
                <strong>Logo actual</strong>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  Este archivo se imprime en todos los recibos nuevos. Puedes
                  cambiarlo cuando quieras; los recibos viejos conservan el logo
                  con el que se generaron.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/png,image/jpeg"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) onLogoFile(file);
                      e.target.value = "";
                    }}
                  />
                  <BtnPrimary
                    type="button"
                    className="!px-3 !py-2 text-xs"
                    onClick={() => logoInputRef.current?.click()}
                  >
                    Subir nuevo logo
                  </BtnPrimary>
                  <BtnGhost
                    type="button"
                    className="!px-3 !py-2 text-xs"
                    onClick={() => {
                      localStorage.removeItem(LOGO_KEY);
                      setLogoSrc(defaultLogoUrl);
                      toast.success("Logo restablecido al predeterminado");
                    }}
                  >
                    Restablecer
                  </BtnGhost>
                </div>
                <span className="mt-2 block text-xs text-[var(--muted)]">
                  PNG o JPG · recomendado cuadrado / circular · máx. 2 MB
                </span>
              </div>
            </div>
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHead title="Apariencia" />
          <PanelBody className="grid gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <strong className="field-label block font-brand text-[1.05rem] font-semibold">
                  Tema de la app
                </strong>
                <span className="text-xs text-[var(--muted)]">
                  Por defecto: claro · sol = light · luna = dark
                </span>
              </div>
              <div className="flex gap-2" role="group" aria-label="Tema">
                <button
                  type="button"
                  aria-pressed={theme === "light"}
                  aria-label="Tema claro"
                  onClick={() => setTheme("light")}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold ${
                    theme === "light"
                      ? "bg-[var(--green-700)] text-white"
                      : "border border-[var(--line)]"
                  }`}
                >
                  <svg
                    viewBox="0 0 24 24"
                    width="16"
                    height="16"
                    fill="currentColor"
                    aria-hidden
                  >
                    <path d="M12 4a1 1 0 0 1 1 1v1.1a1 1 0 1 1-2 0V5a1 1 0 0 1 1-1zm0 12.5A3.5 3.5 0 1 1 15.5 13 3.5 3.5 0 0 1 12 16.5zM5.6 6.3a1 1 0 0 1 1.4 0l.8.8a1 1 0 1 1-1.4 1.4l-.8-.8a1 1 0 0 1 0-1.4zM4 12a1 1 0 0 1 1-1h1.1a1 1 0 1 1 0 2H5a1 1 0 0 1-1-1zm1.6 5.7a1 1 0 0 1 1.4 0l.8-.8a1 1 0 0 1 1.4 1.4l-.8.8a1 1 0 0 1-1.4 0zM12 17.9a1 1 0 0 1 1 1V20a1 1 0 1 1-2 0v-1.1a1 1 0 0 1 1-1zm5.7-1.6a1 1 0 0 1 1.4-1.4l.8.8a1 1 0 0 1-1.4 1.4zm1.2-5.3H20a1 1 0 1 1 0 2h-1.1a1 1 0 1 1 0-2zm-.4-5.7a1 1 0 0 1 0 1.4l-.8.8a1 1 0 1 1-1.4-1.4l.8-.8a1 1 0 0 1 1.4 0z" />
                  </svg>
                  Claro
                </button>
                <button
                  type="button"
                  aria-pressed={theme === "dark"}
                  aria-label="Tema oscuro"
                  onClick={() => setTheme("dark")}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold ${
                    theme === "dark"
                      ? "bg-[var(--green-700)] text-white"
                      : "border border-[var(--line)]"
                  }`}
                >
                  <svg
                    viewBox="0 0 24 24"
                    width="16"
                    height="16"
                    fill="currentColor"
                    aria-hidden
                  >
                    <path d="M13.1 3.1a1 1 0 0 1 1.1 1.3A7.5 7.5 0 1 0 19.6 15a1 1 0 0 1 1.5 1.1A9.5 9.5 0 1 1 12 2.5a1 1 0 0 1 1.1.6z" />
                  </svg>
                  Oscuro
                </button>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <strong className="field-label block font-brand text-[1.05rem] font-semibold">
                  Tipo de recibo por defecto
                </strong>
                <span className="text-xs text-[var(--muted)]">
                  Siempre Alquiler al abrir el generador
                </span>
              </div>
              <select
                className={inputClassName()}
                defaultValue="Alquiler"
                style={{ width: "auto" }}
              >
                <option>Alquiler</option>
                <option>Mantenimiento</option>
              </select>
            </div>
          </PanelBody>
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel>
          <PanelHead title="Datos del arrendador" />
          <PanelBody className="grid gap-4">
            <Field label="Nombre / razón social">
              <input
                className={inputClassName()}
                value={landlord.name}
                onChange={(e) => updateLandlord("name", e.target.value)}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Tipo de documento"
                hint="Así aparecerá en el recibo (Cédula o RNC)"
              >
                <select
                  className={selectClassName()}
                  value={landlord.idType}
                  onChange={(e) =>
                    updateLandlord("idType", e.target.value as LandlordIdType)
                  }
                >
                  <option value="cedula">Cédula</option>
                  <option value="rnc">RNC</option>
                </select>
              </Field>
              <Field label={landlordIdLabel(landlord.idType)}>
                <input
                  className={inputClassName()}
                  value={landlord.idNumber}
                  onChange={(e) => updateLandlord("idNumber", e.target.value)}
                />
              </Field>
            </div>
            <Field label="Teléfono">
              <input
                className={inputClassName()}
                value={landlord.phone}
                onChange={(e) => updateLandlord("phone", e.target.value)}
              />
            </Field>
            <Field label="Ciudad por defecto">
              <input
                className={inputClassName()}
                value={landlord.city}
                onChange={(e) => updateLandlord("city", e.target.value)}
              />
            </Field>
            <Field label="Dirección del residencial">
              <input
                className={inputClassName()}
                value={landlord.address}
                onChange={(e) => updateLandlord("address", e.target.value)}
              />
            </Field>
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHead title="Gmail, recordatorios y carpeta" />
          <PanelBody className="grid gap-4">
            <Field
              label="Gmail del admin"
              hint={`Backup semanal + recordatorios de cobro desde 8:00 AM · día ${PAYMENT_DAY_MIN}–${PAYMENT_DAY_MAX}`}
            >
              <input
                type="email"
                className={inputClassName()}
                defaultValue="admin@moretareyes.com"
              />
            </Field>
            <ToggleRow
              title="Recordatorio de cobro (desde 8:00 AM)"
              hint="Tray en app cada 2 h + sonido leve; Luego deja elegir hora; Gmail opcional después"
              on={remindersOn}
              onToggle={() => {
                setRemindersOn((v) => {
                  const next = !v;
                  saveRemindersEnabled(next);
                  window.dispatchEvent(
                    new CustomEvent("habitare:reminders-changed", {
                      detail: { enabled: next },
                    }),
                  );
                  return next;
                });
              }}
            />
            <BtnGhost
              type="button"
              className="text-sm"
              onClick={() => {
                window.dispatchEvent(
                  new CustomEvent("habitare:preview-collection-tray"),
                );
              }}
            >
              Probar aviso de cobro + sonido
            </BtnGhost>
            <Field
              label="Carpeta de recibos impresos"
              hint="Documents o Mis documentos según el idioma de Windows"
            >
              <div className="rounded-[10px] border border-[var(--line)] bg-black/[0.04] px-3 py-2.5 text-sm font-semibold break-all dark:bg-white/[0.04]">
                {habitareDir ?? "Documentos\\Habitare"}
              </div>
            </Field>
            <div className="rounded-xl border border-dashed border-[var(--line)] p-4">
              <div className="text-[0.72rem] font-extrabold uppercase tracking-wider text-[var(--gold-600)]">
                Ejemplo al imprimir
              </div>
              <code className="mt-2 block break-all font-mono text-xs">
                {(habitareDir ?? "Documentos\\Habitare") +
                  "\\Frank Encarnacion Pérez\\Diciembre 2026\\Frank Encarnacion Pérez - Diciembre - 01.pdf"}
              </code>
              <p className="mt-2 text-xs text-[var(--muted)]">
                Habitare\Inquilino\Mes · secuencia 01… · al 06 borra el 01 (máx.
                5 PDFs por mes del inquilino)
              </p>
            </div>
            <BtnGhost
              type="button"
              className="justify-self-start text-xs"
              onClick={() => {
                if (habitareDir && window.habitare?.openPath) {
                  void window.habitare.openPath(habitareDir);
                  return;
                }
                toast.info(
                  "Abre Habitare en escritorio para ver Documentos\\Habitare",
                );
              }}
            >
              Abrir carpeta Habitare
            </BtnGhost>
          </PanelBody>
        </Panel>
      </div>

      <Panel className="mt-4">
        <PanelHead
          title="Backup de la base de datos"
          meta={
            <StatusPill tone="info">Documentos / Mis documentos</StatusPill>
          }
        />
        <PanelBody className="grid gap-4">
          <p className="text-sm text-[var(--muted)]">
            El dump real de la DB se guarda en la carpeta de documentos del
            sistema (Documents o Mis documentos, según el idioma de Windows):
            Habitare\backups.
          </p>
          {backupsDir ? (
            <p className="rounded-xl border border-[var(--line)] px-4 py-3 text-xs break-all">
              Carpeta: <strong>{backupsDir}</strong>
            </p>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Día automático">
              <select
                className={inputClassName()}
                value={backupSettings.dayOfWeek}
                onChange={(e) =>
                  persistBackupSettings({
                    ...backupSettings,
                    dayOfWeek: Number(e.target.value),
                  })
                }
              >
                {WEEKDAY_OPTIONS.map((d) => (
                  <option key={d.value} value={d.value}>
                    {d.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Hora">
              <input
                type="time"
                className={inputClassName()}
                value={backupSettings.time}
                onChange={(e) =>
                  persistBackupSettings({
                    ...backupSettings,
                    time: e.target.value || "08:00",
                  })
                }
              />
            </Field>
          </div>
          <ToggleRow
            title="Backup automático"
            hint="Guarda un JSON local en Documentos\Habitare\backups el día y hora elegidos (con la app abierta)"
            on={backupSettings.enabled}
            onToggle={() =>
              persistBackupSettings({
                ...backupSettings,
                enabled: !backupSettings.enabled,
              })
            }
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <strong className="field-label block font-brand text-[1.05rem] font-semibold">
                Último backup
              </strong>
              <span className="text-xs text-[var(--muted)]">
                {lastBackup
                  ? `${new Date(lastBackup.at).toLocaleString()} · ${lastBackup.tenants} inquilinos · ${lastBackup.receipts} recibos`
                  : "Aún no se ha generado un backup en este equipo"}
              </span>
              {lastBackup?.filePath ? (
                <span className="mt-1 block text-xs break-all text-[var(--muted)]">
                  {lastBackup.filePath}
                </span>
              ) : null}
            </div>
            <BtnGhost
              type="button"
              className="text-xs"
              disabled={!backupsDir && !lastBackup?.backupsDir}
              onClick={() => {
                const target = lastBackup?.backupsDir ?? backupsDir;
                if (!target || !window.habitare?.openPath) {
                  toast.info("Abre Habitare en escritorio para ver la carpeta");
                  return;
                }
                void window.habitare.openPath(target);
              }}
            >
              Abrir carpeta
            </BtnGhost>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <BtnPrimary
              type="button"
              disabled={backupBusy || !token}
              onClick={() => {
                void createLocalBackup(false).catch((err: Error) => {
                  toast.error(err.message);
                  setBackupBusy(false);
                });
              }}
            >
              {backupBusy ? "Generando…" : "Generar backup ahora"}
            </BtnPrimary>
            <BtnGhost
              type="button"
              disabled={backupBusy || !token}
              onClick={() => {
                void createLocalBackup(true).catch((err: Error) => {
                  toast.error(err.message);
                  setBackupBusy(false);
                });
              }}
            >
              Guardar en PC…
            </BtnGhost>
            <span className="text-xs text-[var(--muted)]">
              Incluye inquilinos, unidades, recibos, mantenimientos y usuarios
            </span>
          </div>
        </PanelBody>
      </Panel>

      <UsersAdminSection token={token} currentUser={user} />

      <Panel className="mt-4">
        <PanelHead title="Windows y sesión" />
        <PanelBody className="grid gap-3">
          <ToggleRow
            title="Iniciar Habitare con Windows"
            hint="Arranca en bandeja · la UI siempre pide login"
            on={startWithWindows}
            onToggle={() => setStartWithWindows((v) => !v)}
          />
          <ToggleRow
            title="Minimizar a bandeja al cerrar"
            hint="Sigue corriendo backups y recordatorios de cobro"
            on={minimizeTray}
            onToggle={() => setMinimizeTray((v) => !v)}
          />
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--line)] px-4 py-3">
            <div>
              <strong className="field-label block font-brand text-[1.05rem] font-semibold">
                Al abrir la ventana
              </strong>
              <span className="text-xs text-[var(--muted)]">
                Siempre Login → Dashboard (sin saltar login)
              </span>
            </div>
            <StatusPill tone="info">Fijo</StatusPill>
          </div>
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--line)] px-4 py-3">
            <div>
              <strong className="field-label block font-brand text-[1.05rem] font-semibold">
                Perfil y contraseña
              </strong>
              <span className="text-xs text-[var(--muted)]">
                Nombre, correo, foto y clave · menú del avatar
              </span>
            </div>
            <Link
              to="/perfil"
              className="rounded-xl border border-[var(--line)] px-4 py-2.5 text-sm font-bold hover:bg-black/5 dark:hover:bg-white/5"
            >
              Ir a mi perfil
            </Link>
          </div>
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--line)] px-4 py-3">
            <div>
              <strong className="field-label block font-brand text-[1.05rem] font-semibold">
                Cerrar sesión
              </strong>
              <span className="text-xs text-[var(--muted)]">
                Vuelve a la pantalla de login
              </span>
            </div>
            <BtnGhost type="button" onClick={logout}>
              Salir
            </BtnGhost>
          </div>
        </PanelBody>
      </Panel>
    </div>
  );
}

function ToggleRow({
  title,
  hint,
  on,
  onToggle,
}: {
  title: string;
  hint: string;
  on: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--line)] px-4 py-3">
      <div>
        <strong className="field-label block font-brand text-[1.05rem] font-semibold">
          {title}
        </strong>
        <span className="text-xs text-[var(--muted)]">{hint}</span>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        onClick={onToggle}
        className={`inline-flex h-7 w-12 items-center rounded-full px-1 transition ${
          on ? "bg-[var(--green-700)]" : "bg-black/15 dark:bg-white/20"
        }`}
      >
        <span
          className={`h-5 w-5 rounded-full bg-white shadow transition ${
            on ? "translate-x-5" : ""
          }`}
        />
      </button>
    </div>
  );
}
