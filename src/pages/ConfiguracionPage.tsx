import { useRef, useState } from "react";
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

const BRANDING_KEY = "habitare-branding";
const LOGO_KEY = "habitare-logo-dataurl";

type Branding = {
  loginSubtitle: string;
  residentialName: string;
  sidebarLabel: string;
  tagline: string;
};

function loadBranding(): Branding {
  const raw = localStorage.getItem(BRANDING_KEY);
  if (!raw) {
    return {
      loginSubtitle: "Administración · Moreta Reyes Residencial",
      residentialName: "Moreta Reyes Residencial",
      sidebarLabel: "Moreta Reyes",
      tagline: "Tu espacio, tu hogar",
    };
  }
  return JSON.parse(raw) as Branding;
}

export function ConfiguracionPage() {
  const { theme, setTheme } = useTheme();
  const { logout, user, token } = useAuth();
  const toast = useToast();
  const logoInputRef = useRef<HTMLInputElement>(null);
  const initialBrand = loadBranding();
  const [loginSubtitle, setLoginSubtitle] = useState(initialBrand.loginSubtitle);
  const [residentialName, setResidentialName] = useState(
    initialBrand.residentialName,
  );
  const [sidebarLabel, setSidebarLabel] = useState(initialBrand.sidebarLabel);
  const [tagline, setTagline] = useState(initialBrand.tagline);
  const [logoSrc, setLogoSrc] = useState(
    () => localStorage.getItem(LOGO_KEY) ?? defaultLogoUrl,
  );
  const [remindersOn, setRemindersOn] = useState(true);
  const [backupOn, setBackupOn] = useState(true);
  const [startWithWindows, setStartWithWindows] = useState(true);
  const [minimizeTray, setMinimizeTray] = useState(true);
  const [landlord, setLandlord] = useState<LandlordProfile>(() =>
    loadLandlordProfile(),
  );
  function updateLandlord<K extends keyof LandlordProfile>(
    key: K,
    value: LandlordProfile[K],
  ) {
    setLandlord((prev) => ({ ...prev, [key]: value }));
  }

  function saveAll() {
    saveLandlordProfile(landlord);
    localStorage.setItem(
      BRANDING_KEY,
      JSON.stringify({
        loginSubtitle,
        residentialName,
        sidebarLabel,
        tagline,
      } satisfies Branding),
    );
    toast.success("Configuración guardada · branding y arrendador");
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
        description="Branding, usuarios, recordatorios, carpeta de recibos, backup e inicio con Windows"
        actions={
          <BtnPrimary type="button" onClick={saveAll}>
            Guardar cambios
          </BtnPrimary>
        }
      />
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
                      <strong className="block font-brand text-xl">Habitare</strong>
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
                  onClick={() => setTheme("light")}
                  className={`rounded-xl px-4 py-2 text-sm font-bold ${
                    theme === "light"
                      ? "bg-[var(--green-700)] text-white"
                      : "border border-[var(--line)]"
                  }`}
                >
                  Sol · claro
                </button>
                <button
                  type="button"
                  aria-pressed={theme === "dark"}
                  onClick={() => setTheme("dark")}
                  className={`rounded-xl px-4 py-2 text-sm font-bold ${
                    theme === "dark"
                      ? "bg-[var(--green-700)] text-white"
                      : "border border-[var(--line)]"
                  }`}
                >
                  Luna · oscuro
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
              <select className={inputClassName()} defaultValue="Alquiler" style={{ width: "auto" }}>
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
                    updateLandlord(
                      "idType",
                      e.target.value as LandlordIdType,
                    )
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
              hint={`Backup semanal + recordatorios de pago a las 12:00 AM · día ${PAYMENT_DAY_MIN}–${PAYMENT_DAY_MAX}`}
            >
              <input
                type="email"
                className={inputClassName()}
                defaultValue="admin@moretareyes.com"
              />
            </Field>
            <ToggleRow
              title="Recordatorio de cobro (12:00 AM)"
              hint="El día acordado con cada inquilino te avisa por Gmail"
              on={remindersOn}
              onToggle={() => setRemindersOn((v) => !v)}
            />
            <Field
              label="Carpeta de recibos impresos"
              hint="Mes → Inquilino + mes → archivo Inquilino + mes + año.pdf"
            >
              <div className="rounded-[10px] border border-[var(--line)] bg-black/[0.04] px-3 py-2.5 text-sm font-semibold dark:bg-white/[0.04]">
                Mis Documentos\Habitare
              </div>
            </Field>
            <div className="rounded-xl border border-dashed border-[var(--line)] p-4">
              <div className="text-[0.72rem] font-extrabold uppercase tracking-wider text-[var(--gold-600)]">
                Ejemplo al imprimir
              </div>
              <code className="mt-2 block break-all font-mono text-xs">
                Mis Documentos\Habitare\Noviembre 2026\Frank Encarnacion Pérez -
                Noviembre\Frank Encarnacion Pérez - Noviembre - 2026.pdf
              </code>
            </div>
            <BtnGhost
              type="button"
              className="justify-self-start text-xs"
              onClick={() => {
                toast.info(
                  "Carpeta de recibos: Mis Documentos\\Habitare (se abre al imprimir desde Recibo)",
                );
              }}
            >
              Abrir carpeta Habitare
            </BtnGhost>
          </PanelBody>
        </Panel>
      </div>

      <Panel className="mt-4">
        <PanelHead title="Backup de la base de datos" />
        <PanelBody className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Día automático">
              <select className={inputClassName()}>
                <option>Viernes</option>
              </select>
            </Field>
            <Field label="Hora">
              <input type="time" className={inputClassName()} defaultValue="08:00" />
            </Field>
          </div>
          <ToggleRow
            title="Backup automático"
            hint="Usa el Gmail del admin · app abierta o en bandeja"
            on={backupOn}
            onToggle={() => setBackupOn((v) => !v)}
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <strong className="field-label block font-brand text-[1.05rem] font-semibold">
                Último backup
              </strong>
              <span className="text-xs text-[var(--muted)]">
                Vie 28 nov 2026 · 08:01 · Enviado a Gmail
              </span>
            </div>
            <BtnGhost
              type="button"
              className="text-xs"
              onClick={() =>
                toast.info(
                  "Prueba de envío registrada · conecta Gmail en una próxima versión",
                )
              }
            >
              Probar envío
            </BtnGhost>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <BtnPrimary
              type="button"
              onClick={() => {
                const stamp = new Date().toISOString();
                const blob = new Blob(
                  [
                    JSON.stringify(
                      {
                        exportedAt: stamp,
                        note: "Habitare backup stub · dump real en siguiente fase",
                        landlord: loadLandlordProfile(),
                        branding: loadBranding(),
                      },
                      null,
                      2,
                    ),
                  ],
                  { type: "application/json" },
                );
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `habitare-backup-${stamp.slice(0, 10)}.json`;
                a.click();
                URL.revokeObjectURL(url);
                toast.success("Backup JSON generado y descargado");
              }}
            >
              Generar backup ahora
            </BtnPrimary>
            <BtnGhost
              type="button"
              onClick={() => {
                const stamp = new Date().toISOString();
                const blob = new Blob(
                  [
                    JSON.stringify(
                      {
                        exportedAt: stamp,
                        landlord: loadLandlordProfile(),
                        branding: loadBranding(),
                      },
                      null,
                      2,
                    ),
                  ],
                  { type: "application/json" },
                );
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `habitare-backup-pc-${stamp.slice(0, 10)}.json`;
                a.click();
                URL.revokeObjectURL(url);
                toast.success("Backup guardado en descargas del PC");
              }}
            >
              Guardar en PC…
            </BtnGhost>
            <span className="text-xs text-[var(--muted)]">
              Manual: crea el dump al instante y opcionalmente lo envía a Gmail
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
            hint="Sigue corriendo backups y recordatorios 12:00 AM"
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
