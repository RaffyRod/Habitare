export type HabitarePrintApi = {
  platform: string;
  apiUrl?: string;
  packaged?: boolean;
  print?: (options?: {
    printBackground?: boolean;
    landscape?: boolean;
    pageSize?: string;
  }) => Promise<{ ok: boolean; reason?: string }>;
  printHtml?: (payload: {
    html: string;
    save?:
      | {
          kind?: "receipt";
          tenantFolder: string;
          monthFolder: string;
          typeFolder?: "mensualidad" | "deposito";
          fileBase: string;
        }
      | {
          kind: "notification";
          tenantFolder: string;
          fileBase: string;
        };
  }) => Promise<{
    ok: boolean;
    reason?: string;
    previewed?: boolean;
    savedPath?: string;
  }>;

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
  getInstallLocale?: () => Promise<{
    locale: "es" | "en" | null;
    filePath?: string;
  }>;
  detectPriorInstall?: () => Promise<{
    hasAppData: boolean;
    hasPgData: boolean;
    hasDbBackups: boolean;
    hasDocumentsHabitare: boolean;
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
    habitareDir?: string;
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
 * Browser print via hidden iframe (no window.open → no popup blocker).
 */
function printHtmlInIframe(
  html: string,
): Promise<{ ok: boolean; reason?: string }> {
  return new Promise((resolve) => {
    const frame = document.createElement("iframe");
    frame.setAttribute("aria-hidden", "true");
    frame.style.position = "fixed";
    frame.style.right = "0";
    frame.style.bottom = "0";
    frame.style.width = "0";
    frame.style.height = "0";
    frame.style.border = "0";
    document.body.appendChild(frame);

    const win = frame.contentWindow;
    const doc = frame.contentDocument;
    if (!win || !doc) {
      frame.remove();
      resolve({ ok: false, reason: "No se pudo preparar la impresión" });
      return;
    }

    doc.open();
    doc.write(html);
    doc.close();

    const cleanup = () => {
      frame.remove();
    };

    win.addEventListener(
      "afterprint",
      () => {
        cleanup();
        resolve({ ok: true });
      },
      { once: true },
    );

    const waitForImages = () =>
      new Promise<void>((done) => {
        const imgs = Array.from(doc.images ?? []);
        if (imgs.length === 0) {
          done();
          return;
        }
        let left = imgs.length;
        const tick = () => {
          left -= 1;
          if (left <= 0) done();
        };
        imgs.forEach((img) => {
          if (img.complete && img.naturalWidth > 0) tick();
          else {
            img.addEventListener("load", tick, { once: true });
            img.addEventListener("error", tick, { once: true });
          }
        });
        window.setTimeout(() => done(), 2500);
      });

    void waitForImages().then(() => {
      win.focus();
      win.print();
    });
  });
}

/**
 * Print a frozen receipt HTML document.
 * Electron: PDF → SumatraPDF print dialog (real printers).
 * Browser: hidden iframe + system print dialog (no popup window).
 */
export type PrintHtmlSave =
  | {
      kind?: "receipt";
      tenantFolder: string;
      monthFolder: string;
      typeFolder?: "mensualidad" | "deposito";
      fileBase: string;
    }
  | {
      kind: "notification";
      tenantFolder: string;
      fileBase: string;
    };

export async function printReceiptHtml(
  html: string,
  options?: {
    token?: string | null;
    save?: PrintHtmlSave;
  },
): Promise<{
  ok: boolean;
  reason?: string;
  previewed?: boolean;
  savedPath?: string;
}> {
  if (window.habitare?.printHtml) {
    return window.habitare.printHtml({
      html,
      save: options?.save,
    });
  }

  return printHtmlInIframe(html);
}

/**
 * Opens the system print dialog using the page @media print CSS.
 * Prefer printReceiptHtml for receipts so dates match the form snapshot.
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
