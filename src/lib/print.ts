export type HabitarePrintApi = {
  platform: string;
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
};

declare global {
  interface Window {
    habitare?: HabitarePrintApi;
  }
}

/**
 * Opens the OS print dialog so the user can pick any connected printer
 * (or Save as PDF). Uses Electron when available; falls back to window.print.
 */
export async function openSystemPrint(options?: {
  printBackground?: boolean;
  landscape?: boolean;
  pageSize?: string;
}): Promise<{ ok: boolean; reason?: string }> {
  const api = window.habitare;
  if (api?.print) {
    return api.print({
      printBackground: options?.printBackground ?? true,
      landscape: options?.landscape ?? false,
      pageSize: options?.pageSize ?? "Letter",
    });
  }

  window.print();
  return { ok: true };
}

/** True when running inside the Habitare Electron shell. */
export function isElectronShell(): boolean {
  return Boolean(window.habitare?.print);
}
