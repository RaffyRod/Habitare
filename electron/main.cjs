const { app, BrowserWindow, ipcMain, dialog, shell } = require("electron");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { startLocalRuntime } = require("./runtime.cjs");
const {
  writeBackupFile,
  writeReceiptPdf,
  habitareDirectory,
  ensureBackupsDirectory,
  ensureHabitareDirectory,
} = require("./backup.cjs");

const isDev = !app.isPackaged;

/** @type {BrowserWindow | null} */
let mainWindow = null;
/** @type {{ stop: () => Promise<void>, apiUrl: string } | null} */
let runtime = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1100,
    minHeight: 700,
    show: false,
    icon: path.join(__dirname, "../assets/icon.png"),
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (isDev) {
    // Prefer IPv4 — Vite may not bind ::1-only; blank window if 127.0.0.1 refused.
    mainWindow.loadURL("http://127.0.0.1:5173/login");
    mainWindow.webContents.on("did-fail-load", (_e, code, desc, url) => {
      console.error("Habitare load failed", { code, desc, url });
    });
  } else {
    mainWindow.loadFile(path.join(__dirname, "../dist/index.html"), {
      hash: "/login",
    });
  }

  mainWindow.once("ready-to-show", () => {
    mainWindow?.show();
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

/**
 * Show the native OS print dialog (all connected printers + Save as PDF).
 */
ipcMain.handle("habitare:print", async (_event, options = {}) => {
  const win = BrowserWindow.fromWebContents(_event.sender) ?? mainWindow;
  if (!win || win.isDestroyed()) {
    return { ok: false, reason: "Ventana no disponible" };
  }

  const printOptions = {
    silent: false,
    printBackground: options.printBackground !== false,
    landscape: Boolean(options.landscape),
    color: true,
    margins: { marginType: "printableArea" },
    pagesPerSheet: 1,
    collate: true,
    copies: 1,
  };

  if (options.pageSize) {
    printOptions.pageSize = options.pageSize;
  }

  return new Promise((resolve) => {
    win.webContents.print(printOptions, (success, failureReason) => {
      if (success) {
        resolve({ ok: true });
        return;
      }
      resolve({
        ok: false,
        reason: failureReason || "Impresión cancelada",
      });
    });
  });
});

/** List printers known to the OS for diagnostics / future picker UI. */
ipcMain.handle("habitare:get-printers", async (event) => {
  const win = BrowserWindow.fromWebContents(event.sender) ?? mainWindow;
  if (!win || win.isDestroyed()) return [];
  const printers = await win.webContents.getPrintersAsync();
  return printers.map((p) => ({
    name: p.name,
    displayName: p.displayName || p.name,
    isDefault: Boolean(p.isDefault),
    status: p.status,
  }));
});

const defaultApiUrl = "http://127.0.0.1:8787";

ipcMain.on("habitare:runtime-info-sync", (event) => {
  event.returnValue = {
    packaged: app.isPackaged,
    apiUrl: runtime?.apiUrl ?? defaultApiUrl,
  };
});

ipcMain.handle("habitare:runtime-info", async () => ({
  packaged: app.isPackaged,
  apiUrl: runtime?.apiUrl ?? defaultApiUrl,
}));

ipcMain.handle("habitare:get-paths", async () => {
  const documentsPath = app.getPath("documents");
  const habitareDir = ensureHabitareDirectory(documentsPath);
  const backupsDir = ensureBackupsDirectory(documentsPath);
  return {
    documentsPath,
    habitareDir,
    backupsDir,
  };
});

/**
 * Ensure Documents/Habitare/backups exists (locale-aware Documents folder).
 */
ipcMain.handle("habitare:ensure-backups-dir", async () => {
  const documentsPath = app.getPath("documents");
  const backupsDir = ensureBackupsDirectory(documentsPath);
  return { ok: true, documentsPath, backupsDir };
});

/**
 * Save a DB backup JSON into Documents/Habitare/backups (locale-aware).
 */
ipcMain.handle("habitare:save-backup", async (_event, payload = {}) => {
  const content = String(payload.content ?? "");
  if (!content) {
    return { ok: false, reason: "Backup vacío" };
  }
  const documentsPath = app.getPath("documents");
  const result = writeBackupFile(
    documentsPath,
    content,
    payload.fileName ? String(payload.fileName) : undefined,
  );
  if (payload.openFolder) {
    await shell.openPath(result.backupsDir);
  }
  return result;
});

ipcMain.handle("habitare:open-path", async (_event, targetPath) => {
  const opened = await shell.openPath(String(targetPath ?? ""));
  return { ok: !opened, reason: opened || undefined };
});

/**
 * Render receipt HTML to a Letter PDF buffer.
 */
async function renderReceiptPdf(html) {
  const stamp = `${Date.now()}-${process.pid}`;
  const htmlPath = path.join(os.tmpdir(), `habitare-recibo-${stamp}.html`);
  fs.writeFileSync(htmlPath, html, "utf8");

  const renderWin = new BrowserWindow({
    width: 900,
    height: 1200,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  try {
    await renderWin.loadFile(htmlPath);
    await renderWin.webContents.executeJavaScript(
      `new Promise((resolve) => {
        const imgs = Array.from(document.images || []);
        if (imgs.length === 0) { resolve(true); return; }
        let left = imgs.length;
        const done = () => { left -= 1; if (left <= 0) resolve(true); };
        imgs.forEach((img) => {
          if (img.complete && img.naturalWidth > 0) done();
          else {
            img.addEventListener("load", done, { once: true });
            img.addEventListener("error", done, { once: true });
          }
        });
        setTimeout(() => resolve(true), 2500);
      })`,
    );
    const pdf = await renderWin.webContents.printToPDF({
      printBackground: true,
      preferCSSPageSize: true,
      pageSize: "Letter",
      margins: { marginType: "default" },
    });
    return pdf;
  } finally {
    if (!renderWin.isDestroyed()) renderWin.destroy();
    try {
      fs.unlinkSync(htmlPath);
    } catch {
      /* ignore */
    }
  }
}

/**
 * Print receipt HTML: render PDF → open real Windows print dialog via SumatraPDF
 * (pdf-to-printer). Electron's own dialog cannot show print preview on Windows;
 * Sumatra's -print-dialog is an actual print UI (printer selection), not a save dialog.
 */
ipcMain.handle("habitare:print-html", async (_event, payload = {}) => {
  const html = String(payload.html ?? "");
  if (!html) {
    return { ok: false, reason: "Recibo vacío" };
  }

  let pdfRaw;
  try {
    pdfRaw = await renderReceiptPdf(html);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, reason: `No se pudo preparar el recibo: ${message}` };
  }

  const pdf = Buffer.isBuffer(pdfRaw) ? pdfRaw : Buffer.from(pdfRaw);
  if (pdf.length < 5 || pdf.subarray(0, 4).toString() !== "%PDF") {
    return { ok: false, reason: "El PDF del recibo no es válido" };
  }

  const documentsPath = app.getPath("documents");
  ensureHabitareDirectory(documentsPath);

  /** @type {{ ok: boolean, filePath?: string } | null} */
  let saved = null;
  const save =
    payload.save && typeof payload.save === "object"
      ? payload.save
      : {
          tenantFolder: "Sin clasificar",
          monthFolder: "Sin mes",
          fileBase: "Recibo",
        };

  try {
    saved = writeReceiptPdf(documentsPath, save, pdf);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, reason: `No se pudo guardar el PDF: ${message}` };
  }

  const pdfPath = path.join(
    os.tmpdir(),
    `habitare-recibo-print-${Date.now()}-${process.pid}.pdf`,
  );
  fs.writeFileSync(pdfPath, pdf);

  try {
    const { print } = require("pdf-to-printer");
    await print(pdfPath, {
      printDialog: true,
      paperSize: "letter",
      orientation: "portrait",
      scale: "fit",
    });
    return {
      ok: true,
      savedPath: saved.filePath,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    // User cancel or Sumatra failure — PDF already kept under Documents.
    if (/cancel/i.test(message)) {
      return {
        ok: false,
        reason: "Impresión cancelada",
        savedPath: saved.filePath,
      };
    }
    return {
      ok: false,
      reason: `No se pudo imprimir: ${message}`,
      savedPath: saved.filePath,
    };
  } finally {
    try {
      fs.unlinkSync(pdfPath);
    } catch {
      /* ignore */
    }
  }
});

app.whenReady().then(async () => {
  ensureHabitareDirectory(app.getPath("documents"));

  if (!isDev) {
    try {
      runtime = await startLocalRuntime(app);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : String(error);
      dialog.showErrorBox(
        "Habitare no pudo iniciar",
        `No se pudo arrancar la base de datos o el API local.\n\n${message}`,
      );
      app.quit();
      return;
    }
  }

  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", async (event) => {
  if (!runtime) return;
  event.preventDefault();
  const stopper = runtime;
  runtime = null;
  await stopper.stop().catch(() => undefined);
  app.exit(0);
});
