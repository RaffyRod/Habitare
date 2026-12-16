import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { PAYMENT_DAY_MAX, PAYMENT_DAY_MIN } from "../lib/paymentDay";
import {
  loadLandlordProfile,
  saveLandlordProfile,
  type LandlordIdType,
  type LandlordProfile,
} from "../lib/landlordProfile";
import { useLocale } from "../context/LocaleContext";
import { useTheme } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import type { MessageKey } from "../i18n/messages";
import type { AppLocale } from "../lib/locale";
import { apiRequest } from "../lib/api";
import { isValidEmail } from "../lib/email";
import type { AuthUser, UserRole } from "../lib/auth";
import type { PermissionKey } from "../lib/permissions";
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
  getDefaultBillingPeriod,
  loadBillingCollectionMode,
  saveBillingCollectionMode,
  type BillingCollectionMode,
} from "../lib/billingPeriod";
import {
  DEFAULT_COLLECTION_START_HOUR,
  REMINDER_START_HOUR_MAX,
  REMINDER_START_HOUR_MIN,
  formatReminderStartLabel,
  loadReminderStartHour,
  loadRemindersEnabled,
  saveReminderStartHour,
  saveRemindersEnabled,
} from "../lib/collectionReminders";
import { runLocalBackup, type LocalBackupInfo } from "../lib/runLocalBackup";
import { StatusPill } from "../components/StatusPill";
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
  token: string;
  user: {
    id: string;
    username: string;
    displayName: string;
    email: string | null;
    role: UserRole;
    permissions?: PermissionKey[];
  };
};

function fileToBase64(file: File, errorMsg: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      const comma = result.indexOf(",");
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error(errorMsg));
    reader.readAsDataURL(file);
  });
}

export function ConfiguracionPage() {
  const { theme, setTheme } = useTheme();
  const { locale, setLocale, t } = useLocale();
  const { logout, user, token, setSession } = useAuth();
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
  const [reminderStartHour, setReminderStartHour] = useState(() =>
    loadReminderStartHour(),
  );
  const [adminGmail, setAdminGmail] = useState("");
  const [gmailAppPassword, setGmailAppPassword] = useState("");
  const [emailRemindersOn, setEmailRemindersOn] = useState(true);
  const [gmailConfigured, setGmailConfigured] = useState(false);
  const [mailAdminPassword, setMailAdminPassword] = useState("");
  const [mailBusy, setMailBusy] = useState(false);
  const [billingMode, setBillingMode] = useState<BillingCollectionMode>(() =>
    loadBillingCollectionMode(),
  );
  const [backupSettings, setBackupSettings] = useState<BackupSettings>(() =>
    loadBackupSettings(),
  );
  const canEditBilling = user?.role === "admin" || user?.role === "super_admin";
  const canManageBackup =
    user?.role === "admin" || user?.role === "super_admin";
  const selectedBackupDays = WEEKDAY_OPTIONS.filter((d) =>
    backupSettings.daysOfWeek.includes(d.value),
  ).map((d) => t(`config.weekday.${d.value}` as MessageKey));
  const backupDaysSummary =
    selectedBackupDays.length > 0
      ? t("config.backupDaysSummary", {
          days: selectedBackupDays.join(", "),
          time: backupSettings.time,
        })
      : t("config.backupDaysNone");
  const billingPreviewPeriod = getDefaultBillingPeriod(new Date(), billingMode);
  const billingPreviewLabel = new Date(
    billingPreviewPeriod.year,
    billingPreviewPeriod.month - 1,
    1,
  ).toLocaleDateString(locale === "en" ? "en-US" : "es-DO", {
    month: "long",
    year: "numeric",
  });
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

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    void apiRequest<{
      adminEmail: string | null;
      emailRemindersEnabled: boolean;
      gmailConfigured: boolean;
    }>("/api/settings/mail", { token }).then((data) => {
      if (cancelled) return;
      setAdminGmail(data.adminEmail ?? "");
      setEmailRemindersOn(data.emailRemindersEnabled);
      setGmailConfigured(data.gmailConfigured);
    });
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function saveMailSettings() {
    if (!token) {
      toast.error(t("common.sessionUnavailable"));
      return;
    }
    const email = adminGmail.trim();
    if (email && !isValidEmail(email)) {
      toast.error(t("common.emailInvalid"));
      return;
    }
    if (!mailAdminPassword.trim()) {
      toast.error(t("config.gmailPasswordConfirm"));
      return;
    }
    setMailBusy(true);
    const body: {
      adminEmail: string | null;
      emailRemindersEnabled: boolean;
      adminPassword: string;
      gmailAppPassword?: string;
    } = {
      adminEmail: email || null,
      emailRemindersEnabled: emailRemindersOn,
      adminPassword: mailAdminPassword,
    };
    if (gmailAppPassword.trim()) {
      body.gmailAppPassword = gmailAppPassword.trim();
    }
    await apiRequest<{
      adminEmail: string | null;
      emailRemindersEnabled: boolean;
      gmailConfigured: boolean;
    }>("/api/settings/mail", { method: "PUT", token, body })
      .then((data) => {
        setAdminGmail(data.adminEmail ?? "");
        setEmailRemindersOn(data.emailRemindersEnabled);
        setGmailConfigured(data.gmailConfigured);
        setGmailAppPassword("");
        setMailAdminPassword("");
        toast.success(t("config.gmailSaved"));
      })
      .finally(() => setMailBusy(false));
  }

  async function runMailJobsNow() {
    if (!token) {
      toast.error(t("common.sessionUnavailable"));
      return;
    }
    setMailBusy(true);
    await apiRequest<{
      sent: number;
      failed: number;
      skipped: number;
    }>("/api/settings/mail/run", { method: "POST", token })
      .then((result) => {
        toast.success(
          t("config.gmailRunDone", {
            sent: result.sent,
            failed: result.failed,
            skipped: result.skipped,
          }),
        );
      })
      .finally(() => setMailBusy(false));
  }

  function persistBackupSettings(next: BackupSettings) {
    setBackupSettings(next);
    saveBackupSettings(next);
  }

  /**
   * Export DB via API and save under Documents/Habitare/backups when in Electron.
   */
  async function createLocalBackup(openFolder: boolean) {
    if (!token) {
      toast.error(t("common.sessionUnavailable"));
      return;
    }
    setBackupBusy(true);
    const result = await runLocalBackup({ token, openFolder });
    setLastBackup(result);
    if (result.backupsDir) setBackupsDir(result.backupsDir);
    if (result.mode === "electron") {
      toast.success(t("config.backupSavedLocal", { tenants: result.tenants }));
    } else {
      toast.info(t("config.backupDownloaded"));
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
    saveReminderStartHour(reminderStartHour);
    window.dispatchEvent(
      new CustomEvent("habitare:reminders-changed", {
        detail: { enabled: remindersOn, startHour: reminderStartHour },
      }),
    );
    toast.success(t("config.toastSaved"));
  }

  async function onImportFile(file: File) {
    if (!token) {
      toast.error(t("common.sessionUnavailable"));
      return;
    }
    const lower = file.name.toLowerCase();
    const okExt =
      lower.endsWith(".xlsx") ||
      lower.endsWith(".xls") ||
      lower.endsWith(".csv") ||
      lower.endsWith(".json");
    if (!okExt) {
      toast.error(t("config.importFileTypeError"));
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast.error(t("config.importFileSizeError"));
      return;
    }
    setImportBusy(true);
    setImportResult(null);
    const contentBase64 = await fileToBase64(
      file,
      t("common.couldNotReadFile"),
    );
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
          t("config.importSuccess", {
            created: result.created,
            updated: result.updated,
          }),
        );
      })
      .catch((err: Error) => {
        toast.error(err.message);
      })
      .finally(() => setImportBusy(false));
  }

  async function onRestoreBackup(file: File) {
    if (!token) {
      toast.error(t("common.sessionUnavailable"));
      return;
    }
    if (!file.name.toLowerCase().endsWith(".json")) {
      toast.error(t("config.restoreFileTypeError"));
      return;
    }
    if (file.size > 32 * 1024 * 1024) {
      toast.error(t("config.restoreFileSizeError"));
      return;
    }
    const confirmed = window.confirm(t("config.restoreConfirm"));
    if (!confirmed) return;

    setRestoreBusy(true);
    setRestoreResult(null);
    try {
      const text = await file.text();
      let clientBlock: unknown = null;
      try {
        const parsed = JSON.parse(text) as { client?: unknown };
        clientBlock = parsed.client ?? null;
      } catch {
        toast.error(t("common.invalidJson"));
        return;
      }
      const contentBase64 = await fileToBase64(
        file,
        t("common.couldNotReadFile"),
      );
      const result = await apiRequest<RestoreBackupResult>(
        "/api/backup/restore",
        {
          method: "POST",
          token,
          body: {
            filename: file.name,
            contentBase64,
          },
        },
      );
      // Persist UI success before reminting session so a remount cannot wipe it.
      setRestoreResult(result);
      applyClientBackupState(clientBlock);
      const nextUser: AuthUser = {
        id: result.user.id,
        username: result.user.username,
        displayName: result.user.displayName,
        email: result.user.email,
        role: result.user.role,
        permissions: result.user.permissions ?? [],
      };
      setSession(nextUser, result.token);
      toast.success(
        t("config.restoreSuccess", {
          tenants: result.counts.tenants ?? 0,
          receipts: result.counts.receipts ?? 0,
        }),
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setRestoreBusy(false);
    }
  }

  function onLogoFile(file: File) {
    if (!file.type.startsWith("image/")) {
      toast.error(t("config.logoTypeError"));
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error(t("common.logoMax2mb"));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? "");
      localStorage.setItem(LOGO_KEY, dataUrl);
      setLogoSrc(dataUrl);
      toast.success(t("config.toastLogoUpdated"));
    };
    reader.readAsDataURL(file);
  }

  return (
    <div>
      <PageHeader
        title={t("config.title")}
        description={t("config.description")}
        actions={
          <BtnPrimary type="button" onClick={saveAll}>
            {t("common.save")}
          </BtnPrimary>
        }
      />

      {canManageBackup ? (
        <Panel className="mb-4" data-testid="config-backup-panel">
          <PanelHead
            title={t("config.backupTitle")}
            meta={<StatusPill tone="info">{t("config.backupMeta")}</StatusPill>}
          />
          <PanelBody className="grid gap-4">
            <p className="text-sm text-[var(--muted)]">
              {t("config.backupBody")}
            </p>
            {backupsDir ? (
              <p className="rounded-xl border border-[var(--line)] px-4 py-3 text-xs break-all">
                {t("config.backupFolder", { path: backupsDir })}
              </p>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-[1.4fr_0.8fr]">
              <div>
                <Field label={t("config.backupDay")}>
                  <div
                    className="grid grid-cols-2 gap-2 sm:grid-cols-3"
                    role="group"
                    aria-label={t("config.backupDay")}
                    data-testid="config-backup-days"
                  >
                    {WEEKDAY_OPTIONS.map((d) => {
                      const checked = backupSettings.daysOfWeek.includes(
                        d.value,
                      );
                      return (
                        <label
                          key={d.value}
                          className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors ${
                            checked
                              ? "border-[var(--green-700)] bg-[color-mix(in_srgb,var(--green-100)_80%,transparent)] dark:bg-[#1a2e26]"
                              : "border-[var(--line)] bg-black/[0.02] dark:bg-white/[0.03]"
                          }`}
                        >
                          <input
                            type="checkbox"
                            className="h-4 w-4 accent-[var(--green-700)]"
                            checked={checked}
                            onChange={() => {
                              const next = checked
                                ? backupSettings.daysOfWeek.filter(
                                    (v) => v !== d.value,
                                  )
                                : [...backupSettings.daysOfWeek, d.value];
                              persistBackupSettings({
                                ...backupSettings,
                                daysOfWeek: next,
                              });
                            }}
                          />
                          {t(`config.weekday.${d.value}` as MessageKey)}
                        </label>
                      );
                    })}
                  </div>
                </Field>
                <p className="mt-2 text-xs text-[var(--muted)]">
                  {t("config.backupDaysHint")}
                </p>
                <p
                  className="mt-1 text-xs font-semibold text-[var(--ink)]"
                  data-testid="config-backup-days-summary"
                >
                  {backupDaysSummary}
                </p>
              </div>
              <Field label={t("config.backupTime")}>
                <input
                  type="time"
                  className={inputClassName()}
                  value={backupSettings.time}
                  step={60}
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
              title={t("config.backupAuto")}
              hint={t("config.backupAutoHint")}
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
                  {t("config.backupLast")}
                </strong>
                <span className="text-xs text-[var(--muted)]">
                  {lastBackup
                    ? t("config.backupLastMeta", {
                        when: new Date(lastBackup.at).toLocaleString(
                          locale === "en" ? "en-US" : "es-DO",
                        ),
                        tenants: lastBackup.tenants,
                        receipts: lastBackup.receipts,
                      })
                    : t("config.backupNever")}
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
                    toast.info(t("config.desktopFolderShort"));
                    return;
                  }
                  void window.habitare.openPath(target);
                }}
              >
                {t("config.openFolder")}
              </BtnGhost>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={restoreInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                data-testid="config-restore-input"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  // Defer past the file-input change turn so window.confirm does not
                  // deadlock Playwright's dialog handler (classic E2E flake).
                  if (file)
                    window.setTimeout(() => void onRestoreBackup(file), 0);
                }}
              />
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
                {backupBusy
                  ? t("config.backupGenerating")
                  : t("config.backupNow")}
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
                {t("config.backupSavePc")}
              </BtnGhost>
              <BtnGhost
                type="button"
                disabled={restoreBusy || !token}
                onClick={() => restoreInputRef.current?.click()}
              >
                {restoreBusy
                  ? t("config.restoreBusy")
                  : t("config.restoreLoad")}
              </BtnGhost>
              <span className="text-xs text-[var(--muted)]">
                {t("config.backupIncludes")}
              </span>
            </div>

            <div className="rounded-xl border border-[var(--line)] bg-black/[0.02] px-4 py-3 dark:bg-white/[0.03]">
              <h3 className="field-label m-0 font-brand text-[1.05rem] font-semibold">
                {t("config.restoreTitle")}
              </h3>
              <p className="mt-1 text-sm text-[var(--muted)]">
                {t("config.restoreBody")}
              </p>
              {restoreResult ? (
                <div
                  className="mt-3 rounded-xl border border-[var(--line)] px-4 py-3 text-sm"
                  data-testid="config-restore-result"
                >
                  <p>
                    {t("config.restorePanelResult", {
                      tenants: String(restoreResult.counts.tenants ?? 0),
                      receipts: String(restoreResult.counts.receipts ?? 0),
                      users: String(restoreResult.counts.users ?? 0),
                    })}
                  </p>
                  {restoreResult.exportedAt ? (
                    <p className="mt-1 text-[var(--muted)]">
                      {t("config.restoreExportedAt", {
                        date: new Date(restoreResult.exportedAt).toLocaleString(
                          locale === "en" ? "en-US" : "es-DO",
                        ),
                      })}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>
          </PanelBody>
        </Panel>
      ) : null}

      <Panel className="mb-4">
        <PanelHead
          title={t("config.importTitle")}
          meta={<StatusPill tone="info">Excel · CSV · JSON</StatusPill>}
        />
        <PanelBody className="grid gap-3">
          <p className="text-sm text-[var(--muted)]">
            {t("config.importBody")}
          </p>
          <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
            <Field label={t("config.importPayDay")} htmlFor="import-pay-day">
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
                {importBusy ? t("config.importBusy") : t("config.importLoad")}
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
                        fullName: t("config.importSampleTenantName"),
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
                {t("config.importSample")}
              </BtnGhost>
            </div>
          </div>
          {importResult ? (
            <div className="rounded-xl border border-[var(--line)] px-4 py-3 text-sm">
              <p>
                {t("config.importPanelRows", {
                  total: String(importResult.total),
                  created: String(importResult.created),
                  updated: String(importResult.updated),
                  units: String(importResult.unitsCreated),
                })}
              </p>
              {importResult.errors.length > 0 ? (
                <ul className="mt-2 list-disc pl-5 text-red-700">
                  {importResult.errors.slice(0, 8).map((err) => (
                    <li key={`${err.row}-${err.message}`}>
                      {t("config.importRowError", {
                        row: String(err.row),
                        message: err.message,
                      })}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-[var(--muted)]">
                  {t("config.importNoRowErrors")}
                </p>
              )}
            </div>
          ) : null}
        </PanelBody>
      </Panel>

      <Panel className="mb-4">
        <PanelHead
          title={t("config.identityTitle")}
          meta={<StatusPill tone="info">{t("config.identityMeta")}</StatusPill>}
        />
        <PanelBody>
          <div className="grid gap-6 lg:grid-cols-2">
            <form className="grid gap-4" onSubmit={(e) => e.preventDefault()}>
              <Field
                label={t("config.softwareName")}
                hint={t("config.softwareHint")}
              >
                <div className="rounded-[10px] border border-[var(--line)] bg-black/[0.04] px-3 py-2.5 font-brand text-lg font-bold dark:bg-white/[0.04]">
                  Habitare
                </div>
              </Field>
              <Field
                label={t("config.loginLine")}
                hint={t("config.loginLineHint")}
              >
                <input
                  className={inputClassName()}
                  value={loginSubtitle}
                  onChange={(e) => setLoginSubtitle(e.target.value)}
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={t("config.residentialName")}>
                  <input
                    className={inputClassName()}
                    value={residentialName}
                    onChange={(e) => setResidentialName(e.target.value)}
                  />
                </Field>
                <Field label={t("config.sidebarLabel")}>
                  <input
                    className={inputClassName()}
                    value={sidebarLabel}
                    onChange={(e) => setSidebarLabel(e.target.value)}
                  />
                </Field>
              </div>
              <Field label={t("config.tagline")}>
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
                {t("config.testResidentialDemo")}
              </BtnGhost>
            </form>

            <div>
              <p className="mb-3 text-xs font-extrabold uppercase tracking-wider text-[var(--gold-600)]">
                {t("config.livePreview")}
              </p>
              <div className="grid gap-3">
                <div className="rounded-xl border border-[var(--line)] p-4">
                  <div className="mb-2 font-brand text-[0.7rem] font-semibold uppercase tracking-wide text-[var(--ink)]">
                    {t("config.previewLoginLabel")}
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
                  <div className="mb-2 font-brand text-[0.7rem] font-semibold uppercase tracking-wide text-[var(--ink)]">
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
                    {t("config.previewResidentialLabel")}{" "}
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
            title={t("config.logoTitle")}
            meta={<StatusPill tone="ok">{t("config.logoActive")}</StatusPill>}
          />
          <PanelBody>
            <div className="flex flex-wrap gap-4">
              <img
                src={logoSrc}
                alt={t("config.logoCurrent")}
                className="h-20 w-20 rounded-full border border-[var(--gold-500)] object-cover"
              />
              <div className="min-w-0 flex-1">
                <strong>{t("config.logoCurrent")}</strong>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  {t("config.logoHint")}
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
                    {t("config.logoUpload")}
                  </BtnPrimary>
                  <BtnGhost
                    type="button"
                    className="!px-3 !py-2 text-xs"
                    onClick={() => {
                      localStorage.removeItem(LOGO_KEY);
                      setLogoSrc(defaultLogoUrl);
                      toast.success(t("config.toastLogoReset"));
                    }}
                  >
                    {t("config.logoReset")}
                  </BtnGhost>
                </div>
                <span className="mt-2 block text-xs text-[var(--muted)]">
                  {t("config.logoFormats")}
                </span>
              </div>
            </div>
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHead title={t("config.appearance")} />
          <PanelBody className="grid gap-4">
            <div className="grid items-center gap-3 sm:grid-cols-[minmax(0,1fr)_17rem]">
              <div className="min-w-0">
                <strong className="field-label block font-brand text-[1.05rem] font-semibold">
                  {t("config.themeTitle")}
                </strong>
                <span className="text-xs text-[var(--muted)]">
                  {t("config.themeHint")}
                </span>
              </div>
              <div
                className="grid w-full grid-cols-2 gap-2 justify-self-end"
                role="group"
                aria-label={t("config.themeTitle")}
              >
                <button
                  type="button"
                  aria-pressed={theme === "light"}
                  aria-label={t("config.themeLight")}
                  onClick={() => setTheme("light")}
                  className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-bold ${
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
                  {t("config.themeLight")}
                </button>
                <button
                  type="button"
                  aria-pressed={theme === "dark"}
                  aria-label={t("config.themeDark")}
                  onClick={() => setTheme("dark")}
                  className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-bold ${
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
                  {t("config.themeDark")}
                </button>
              </div>
            </div>
            <div className="grid items-center gap-3 sm:grid-cols-[minmax(0,1fr)_17rem]">
              <div className="min-w-0">
                <strong className="field-label block font-brand text-[1.05rem] font-semibold">
                  {t("config.languageTitle")}
                </strong>
                <span className="text-xs text-[var(--muted)]">
                  {t("config.languageHint")}
                </span>
              </div>
              <div
                className="grid w-full grid-cols-2 gap-2 justify-self-end"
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
                    aria-label={opt.label}
                    onClick={() => setLocale(opt.id)}
                    className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-bold ${
                      locale === opt.id
                        ? "bg-[var(--green-700)] text-white"
                        : "border border-[var(--line)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid items-center gap-3 sm:grid-cols-[minmax(0,1fr)_17rem]">
              <div className="min-w-0">
                <strong className="field-label block font-brand text-[1.05rem] font-semibold">
                  {t("config.receiptTypeTitle")}
                </strong>
                <span className="text-xs text-[var(--muted)]">
                  {t("config.receiptTypeHint")}
                </span>
              </div>
              <select
                className={`${inputClassName()} w-full justify-self-end`}
                defaultValue="rent"
              >
                <option value="rent">{t("config.receiptRent")}</option>
                <option value="maintenance">
                  {t("config.receiptMaintenance")}
                </option>
              </select>
            </div>
          </PanelBody>
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2 lg:items-start">
        <div className="grid gap-4 self-start">
          <Panel className="self-start">
            <PanelHead title={t("config.landlordTitle")} />
            <PanelBody className="grid content-start gap-4">
              <Field label={t("config.landlordName")}>
                <input
                  className={`${inputClassName()} max-w-md`}
                  value={landlord.name}
                  onChange={(e) => updateLandlord("name", e.target.value)}
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-[minmax(0,11rem)_minmax(0,14rem)]">
                <Field
                  label={t("config.landlordDocType")}
                  hint={t("config.landlordDocHint")}
                >
                  <select
                    className={selectClassName()}
                    value={landlord.idType}
                    onChange={(e) =>
                      updateLandlord("idType", e.target.value as LandlordIdType)
                    }
                  >
                    <option value="cedula">{t("config.landlordCedula")}</option>
                    <option value="rnc">{t("config.landlordRnc")}</option>
                  </select>
                </Field>
                <Field
                  label={
                    landlord.idType === "rnc"
                      ? t("config.landlordRnc")
                      : t("config.landlordCedula")
                  }
                >
                  <input
                    className={inputClassName()}
                    value={landlord.idNumber}
                    onChange={(e) => updateLandlord("idNumber", e.target.value)}
                  />
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-[minmax(0,11rem)_minmax(0,16rem)]">
                <Field label={t("config.landlordPhone")}>
                  <input
                    className={inputClassName()}
                    value={landlord.phone}
                    onChange={(e) => updateLandlord("phone", e.target.value)}
                  />
                </Field>
                <Field label={t("config.landlordCity")}>
                  <input
                    className={inputClassName()}
                    value={landlord.city}
                    onChange={(e) => updateLandlord("city", e.target.value)}
                  />
                </Field>
              </div>
              <Field label={t("config.landlordAddress")}>
                <input
                  className={`${inputClassName()} max-w-lg`}
                  value={landlord.address}
                  onChange={(e) => updateLandlord("address", e.target.value)}
                />
              </Field>
            </PanelBody>
          </Panel>

          {canEditBilling ? (
            <Panel data-testid="config-billing-panel">
              <PanelHead title={t("config.billingTitle")} />
              <PanelBody className="grid gap-4">
                <p className="m-0 text-sm font-medium text-[var(--muted)]">
                  {t("config.billingIntro")}
                </p>
                <div
                  className="grid gap-3 sm:grid-cols-2"
                  role="radiogroup"
                  aria-label={t("config.billingTitle")}
                >
                  {(
                    [
                      {
                        mode: "same_month" as const,
                        title: t("config.billingSameMonth"),
                        hint: t("config.billingSameMonthHint"),
                        testId: "billing-mode-same-month",
                      },
                      {
                        mode: "next_month" as const,
                        title: t("config.billingNextMonth"),
                        hint: t("config.billingNextMonthHint"),
                        testId: "billing-mode-next-month",
                      },
                    ] as const
                  ).map((opt) => {
                    const selected = billingMode === opt.mode;
                    return (
                      <button
                        key={opt.mode}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        data-testid={opt.testId}
                        className={`rounded-2xl border px-4 py-3 text-left transition ${
                          selected
                            ? "border-[var(--green-700)] bg-[var(--green-100)] shadow-soft"
                            : "border-[var(--line)] bg-[var(--surface)] hover:border-[var(--gold-500)]"
                        }`}
                        onClick={() => {
                          setBillingMode(opt.mode);
                          saveBillingCollectionMode(opt.mode);
                          window.dispatchEvent(
                            new CustomEvent("habitare:billing-mode-changed", {
                              detail: { mode: opt.mode },
                            }),
                          );
                          toast.success(t("config.billingSaved"));
                        }}
                      >
                        <strong className="field-label block font-brand text-[1.05rem] font-semibold text-[var(--green-900)] dark:text-[var(--cream-100)]">
                          {opt.title}
                        </strong>
                        <span className="mt-1 block text-sm font-medium text-[var(--muted)]">
                          {opt.hint}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p
                  className="m-0 rounded-xl border border-[var(--line)] bg-black/[0.03] px-3 py-2.5 text-sm font-semibold dark:bg-white/[0.04]"
                  data-testid="billing-mode-preview"
                >
                  {t("config.billingPreview", { period: billingPreviewLabel })}
                </p>
              </PanelBody>
            </Panel>
          ) : null}

          {user?.role === "admin" || user?.role === "super_admin" ? (
            <Panel>
              <PanelHead title={t("config.usersTitle")} />
              <PanelBody>
                <p className="mb-3 text-sm text-[var(--muted)]">
                  {t("config.usersHint")}
                </p>
                <Link
                  to="/usuarios"
                  className="inline-flex rounded-xl bg-[var(--green-700)] px-4 py-2.5 text-sm font-bold text-white hover:bg-[var(--green-800)]"
                >
                  {t("config.openUsers")}
                </Link>
              </PanelBody>
            </Panel>
          ) : null}
        </div>

        <Panel className="self-start">
          <PanelHead title={t("config.gmailTitle")} />
          <PanelBody className="grid content-start gap-4">
            <Field
              label={t("config.gmailLabel")}
              hint={t("config.gmailHint", {
                min: PAYMENT_DAY_MIN,
                max: PAYMENT_DAY_MAX,
                time: formatReminderStartLabel(reminderStartHour, locale),
              })}
            >
              <input
                type="email"
                className={inputClassName()}
                value={adminGmail}
                onChange={(e) => setAdminGmail(e.target.value)}
                autoComplete="username"
              />
            </Field>
            <Field
              label={t("config.gmailAppPassword")}
              hint={t("config.gmailAppPasswordHint")}
            >
              <input
                type="password"
                className={`${inputClassName()} max-w-xs`}
                value={gmailAppPassword}
                onChange={(e) => setGmailAppPassword(e.target.value)}
                autoComplete="new-password"
                placeholder={
                  gmailConfigured
                    ? t("config.gmailConfigured")
                    : t("config.gmailNotConfigured")
                }
              />
            </Field>
            <ToggleRow
              title={t("config.emailRemindersTitle")}
              hint={t("config.emailRemindersHint")}
              on={emailRemindersOn}
              onToggle={() => setEmailRemindersOn((v) => !v)}
            />
            <Field label={t("config.gmailPasswordConfirm")}>
              <input
                type="password"
                className={`${inputClassName()} max-w-xs`}
                value={mailAdminPassword}
                onChange={(e) => setMailAdminPassword(e.target.value)}
                autoComplete="current-password"
              />
            </Field>
            <div className="flex flex-wrap gap-2">
              <BtnPrimary
                type="button"
                disabled={mailBusy}
                onClick={() => void saveMailSettings()}
              >
                {t("config.gmailSave")}
              </BtnPrimary>
              <BtnGhost
                type="button"
                disabled={mailBusy || !gmailConfigured}
                onClick={() => void runMailJobsNow()}
              >
                {t("config.gmailRunNow")}
              </BtnGhost>
            </div>
            <ToggleRow
              title={t("config.reminderTitle")}
              hint={t("config.reminderHint")}
              on={remindersOn}
              onToggle={() => {
                setRemindersOn((v) => {
                  const next = !v;
                  saveRemindersEnabled(next);
                  window.dispatchEvent(
                    new CustomEvent("habitare:reminders-changed", {
                      detail: {
                        enabled: next,
                        startHour: reminderStartHour,
                      },
                    }),
                  );
                  return next;
                });
              }}
            />
            <Field
              label={t("config.reminderStartHour")}
              hint={t("config.reminderStartHourHint")}
              htmlFor="reminder-start-hour"
            >
              <select
                id="reminder-start-hour"
                className={`${selectClassName()} max-w-[10.5rem]`}
                value={reminderStartHour}
                onChange={(e) => {
                  const hour = Number(e.target.value);
                  const next =
                    Number.isInteger(hour) &&
                    hour >= REMINDER_START_HOUR_MIN &&
                    hour <= REMINDER_START_HOUR_MAX
                      ? hour
                      : DEFAULT_COLLECTION_START_HOUR;
                  setReminderStartHour(next);
                  saveReminderStartHour(next);
                  window.dispatchEvent(
                    new CustomEvent("habitare:reminders-changed", {
                      detail: { enabled: remindersOn, startHour: next },
                    }),
                  );
                }}
              >
                {Array.from(
                  {
                    length:
                      REMINDER_START_HOUR_MAX - REMINDER_START_HOUR_MIN + 1,
                  },
                  (_, i) => REMINDER_START_HOUR_MIN + i,
                ).map((hour) => (
                  <option key={hour} value={hour}>
                    {formatReminderStartLabel(hour, locale)}
                  </option>
                ))}
              </select>
            </Field>
            <BtnGhost
              type="button"
              className="text-sm"
              onClick={() => {
                window.dispatchEvent(
                  new CustomEvent("habitare:preview-collection-tray"),
                );
              }}
            >
              {t("config.reminderTest")}
            </BtnGhost>
            <Field
              label={t("config.receiptsFolder")}
              hint={t("config.receiptsFolderHint")}
            >
              <div className="rounded-[10px] border border-[var(--line)] bg-black/[0.04] px-3 py-2.5 text-sm font-semibold break-all dark:bg-white/[0.04]">
                {habitareDir ?? "Documentos\\Habitare"}
              </div>
            </Field>
            <div className="rounded-xl border border-dashed border-[var(--line)] p-4">
              <div className="text-[0.72rem] font-extrabold uppercase tracking-wider text-[var(--gold-600)]">
                {t("config.printExample")}
              </div>
              <code className="mt-2 block break-all font-mono text-xs">
                {(habitareDir ?? "Documentos\\Habitare") +
                  "\\Frank Encarnacion Pérez\\Diciembre 2026\\Frank Encarnacion Pérez - Diciembre - 01.pdf"}
              </code>
              <p className="mt-2 text-xs text-[var(--muted)]">
                {t("config.printExampleHint")}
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
                toast.info(t("config.desktopFolderHint"));
              }}
            >
              {t("config.openHabitareFolder")}
            </BtnGhost>
          </PanelBody>
        </Panel>
      </div>

      <Panel className="mt-4">
        <PanelHead title={t("config.windowsTitle")} />
        <PanelBody className="grid gap-3">
          <ToggleRow
            title={t("config.startWithWindows")}
            hint={t("config.startWithWindowsHint")}
            on={startWithWindows}
            onToggle={() => setStartWithWindows((v) => !v)}
          />
          <ToggleRow
            title={t("config.minimizeTray")}
            hint={t("config.minimizeTrayHint")}
            on={minimizeTray}
            onToggle={() => setMinimizeTray((v) => !v)}
          />
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--line)] px-4 py-3">
            <div>
              <strong className="field-label block font-brand text-[1.05rem] font-semibold">
                {t("config.onOpen")}
              </strong>
              <span className="text-xs text-[var(--muted)]">
                {t("config.onOpenHint")}
              </span>
            </div>
            <StatusPill tone="info">{t("config.fixed")}</StatusPill>
          </div>
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--line)] px-4 py-3">
            <div>
              <strong className="field-label block font-brand text-[1.05rem] font-semibold">
                {t("config.profilePassword")}
              </strong>
              <span className="text-xs text-[var(--muted)]">
                {t("config.profilePasswordHint")}
              </span>
            </div>
            <Link
              to="/perfil"
              className="rounded-xl border border-[var(--line)] px-4 py-2.5 text-sm font-bold hover:bg-black/5 dark:hover:bg-white/5"
            >
              {t("config.goProfile")}
            </Link>
          </div>
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--line)] px-4 py-3">
            <div>
              <strong className="field-label block font-brand text-[1.05rem] font-semibold">
                {t("config.signOut")}
              </strong>
              <span className="text-xs text-[var(--muted)]">
                {t("config.signOutHint")}
              </span>
            </div>
            <BtnGhost type="button" onClick={logout}>
              {t("nav.logout")}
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
