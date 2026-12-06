export type HabitarePrintApi = {
  platform: string;
  apiUrl?: string;
  packaged?: boolean;
  print?: (options?: {
    printBackground?: boolean;
    landscape?: boolean;
    pageSize?: string;
  }) => Promise<{ ok: boolean; reason?: string }>;
  getPrinters?: () => Promise<
    Array<{
      name: string;
      displayName: string;
      isDefault: boolean;
      status: number;
    }>
  >;
  getRuntimeInfo?: () => Promise<{ packaged: boolean; apiUrl: string }>;
  getPaths?: () => Promise<{
    documentsPath: string;
    habitareDir?: string;
    backupsDir: string;
  }>;
  ensureBackupsDir?: () => Promise<{
    ok: boolean;
    documentsPath?: string;
    backupsDir?: string;
  }>;
  saveBackup?: (payload: {
    content: string;
    fileName?: string;
    openFolder?: boolean;
  }) => Promise<{
    ok: boolean;
    reason?: string;
    documentsPath?: string;
    backupsDir?: string;
    filePath?: string;
    fileName?: string;
    bytes?: number;
  }>;
  openPath?: (targetPath: string) => Promise<{ ok: boolean; reason?: string }>;
};

declare global {
  interface Window {
    habitare?: HabitarePrintApi;
  }
}

/**
 * Opens the system print dialog using the page @media print CSS
 * (hides form chrome, prints only the receipt). Prefer window.print so
 * real printers receive the styled receipt; Electron IPC print often
 * shows an empty preview and fails on some drivers.
 */
export async function openSystemPrint(_options?: {
  printBackground?: boolean;
  landscape?: boolean;
  pageSize?: string;
}): Promise<{ ok: boolean; reason?: string }> {
  window.print();
  return { ok: true };
}

/** True when running inside the Habitare Electron shell. */
export function isElectronShell(): boolean {
  return Boolean(window.habitare?.print);
}
