/**
 * Locale-aware Documents folder already resolved by the OS/Electron
 * (`app.getPath('documents')` → "Documents" or "Mis documentos").
 */
export function habitareBackupsDir(documentsPath: string): string {
  const trimmed = documentsPath.replace(/[\\/]+$/, "");
  return `${trimmed}\\Habitare\\backups`;
}

/**
 * Timestamped backup filename.
 */
export function backupFileName(now = new Date()): string {
  const iso = now.toISOString().replace(/[:.]/g, "-");
  return `habitare-backup-${iso}.json`;
}
