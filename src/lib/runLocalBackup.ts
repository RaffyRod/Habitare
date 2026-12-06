import { apiRequest } from "./api";
import { backupFileName } from "./backupPaths";
import { LAST_BACKUP_KEY } from "./backupSettings";
import { loadBranding } from "./brandingStorage";
import { loadLandlordProfile } from "./landlordProfile";

export type LocalBackupInfo = {
  at: string;
  filePath: string;
  backupsDir: string;
  tenants: number;
  receipts: number;
};

export type RunLocalBackupResult = LocalBackupInfo & {
  mode: "electron" | "download";
};

/**
 * Export DB backup via API and save under Documents/Habitare/backups in Electron.
 */
export async function runLocalBackup(input: {
  token: string;
  openFolder?: boolean;
}): Promise<RunLocalBackupResult> {
  const payload = await apiRequest<{
    format: string;
    exportedAt: string;
    counts: { tenants: number; receipts: number };
  }>("/api/backup", { method: "POST", token: input.token });

  const content = JSON.stringify(
    {
      ...payload,
      client: {
        landlord: loadLandlordProfile(),
        branding: loadBranding(),
      },
    },
    null,
    2,
  );
  const fileName = backupFileName(new Date(payload.exportedAt));

  if (window.habitare?.saveBackup) {
    const saved = await window.habitare.saveBackup({
      content,
      fileName,
      openFolder: Boolean(input.openFolder),
    });
    if (!saved.ok || !saved.filePath || !saved.backupsDir) {
      throw new Error(saved.reason ?? "No se pudo guardar el backup");
    }
    const info: LocalBackupInfo = {
      at: payload.exportedAt,
      filePath: saved.filePath,
      backupsDir: saved.backupsDir,
      tenants: payload.counts.tenants,
      receipts: payload.counts.receipts,
    };
    localStorage.setItem(LAST_BACKUP_KEY, JSON.stringify(info));
    return { ...info, mode: "electron" };
  }

  const blob = new Blob([content], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);

  const info: LocalBackupInfo = {
    at: payload.exportedAt,
    filePath: fileName,
    backupsDir: "",
    tenants: payload.counts.tenants,
    receipts: payload.counts.receipts,
  };
  localStorage.setItem(LAST_BACKUP_KEY, JSON.stringify(info));
  return { ...info, mode: "download" };
}
