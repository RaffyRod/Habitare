const {
  app,
  BrowserWindow,
  ipcMain,
  dialog,
  shell,
  Menu,
} = require("electron");
const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");
const { startLocalRuntime } = require("./runtime.cjs");
const {
  writeBackupFile,
  writeReceiptPdf,
  writeNotificationPdf,
  habitareDirectory,
  ensureBackupsDirectory,
  ensureHabitareDirectory,
} = require("./backup.cjs");

const isDev = !app.isPackaged;
const DEV_UI_URL = "http://127.0.0.1:5173/login";
const MAX_LOAD_RETRIES = 8;

/** @type {BrowserWindow | null} */
let mainWindow = null;
/** @type {BrowserWindow | null} */
let previewWindow = null;
/** @type {string | null} */
let previewPdfPath = null;
/** @type {{ stop: () => Promise<void>, apiUrl: string } | null} */
let runtime = null;
/** @type {number} */
let loadAttempts = 0;
/** @type {ReturnType<typeof setTimeout> | null} */
let loadRetryTimer = null;

/**
 * Habitare-owned print preview (PDF embed + printer pick + silent print).
 * Avoids Win11/Sumatra system print dialog that has no preview.
 * @param {string} pdfFilePath
 */
function openPrintPreviewWindow(pdfFilePath) {
  previewPdfPath = pdfFilePath;

  if (previewWindow && !previewWindow.isDestroyed()) {
    previewWindow.focus();
    const fileUrl = pathToFileUrl(pdfFilePath);
    previewWindow.loadFile(path.join(__dirname, "print-preview.html"), {
      query: { pdf: fileUrl },
    });
    return;
  }

  previewWindow = new BrowserWindow({
    width: 920,
    height: 1000,
    minWidth: 720,
    minHeight: 640,
    show: false,
    autoHideMenuBar: true,
    title: "Habitare · Vista previa",
    icon: path.join(__dirname, "../assets/icon.png"),
    webPreferences: {
      preload: path.join(__dirname, "print-preview-preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  const fileUrl = pathToFileUrl(pdfFilePath);
  previewWindow.loadFile(path.join(__dirname, "print-preview.html"), {
    query: { pdf: fileUrl },
  });
  previewWindow.once("ready-to-show", () => {
    if (previewWindow && !previewWindow.isDestroyed()) previewWindow.show();
  });
  previewWindow.on("closed", () => {
    previewWindow = null;
    previewPdfPath = null;
  });
}

/**
 * @param {string} filePath
 */
function pathToFileUrl(filePath) {
  const resolved = path.resolve(filePath).replace(/\\/g, "/");
  const withSlash = resolved.startsWith("/") ? resolved : `/${resolved}`;
  return `file://${withSlash}`;
}

/**
 * @param {string} url
 * @param {number} timeoutMs
 */
function waitForHttpOk(url, timeoutMs = 60_000) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const tick = () => {
      const req = http.get(url, (res) => {
        res.resume();
        if ((res.statusCode ?? 500) < 500) {
          resolve(undefined);
          return;
        }
        retry();
      });
      req.on("error", retry);
      req.setTimeout(2000, () => {
        req.destroy();
        retry();
      });
    };
    const retry = () => {
      if (Date.now() - started >= timeoutMs) {
        reject(new Error(`Timeout waiting for ${url}`));
        return;
      }
      setTimeout(tick, 400);
    };
    tick();
  });
}

function clearLoadRetry() {
  if (loadRetryTimer) {
    clearTimeout(loadRetryTimer);
    loadRetryTimer = null;
  }
}

/**
 * Load UI with retries — avoids permanent blank window when Vite/API flaps.
 * @param {BrowserWindow} win
 */
async function loadMainUi(win) {
  if (!win || win.isDestroyed()) return;
  loadAttempts += 1;
  try {
    if (isDev) {
      await waitForHttpOk("http://127.0.0.1:5173/", 90_000);
      if (win.isDestroyed()) return;
      await win.loadURL(DEV_UI_URL);
    } else {
      const indexHtml = path.join(__dirname, "../dist/index.html");
      if (!fs.existsSync(indexHtml)) {
        throw new Error(`No se encontró la UI empaquetada: ${indexHtml}`);
      }
      await win.loadFile(indexHtml, { hash: "/login" });
    }
    loadAttempts = 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("Habitare UI load failed", {
      attempt: loadAttempts,
      message,
    });
    if (loadAttempts >= MAX_LOAD_RETRIES) {
      if (!isDev) {
        dialog.showErrorBox(
          "Habitare no pudo abrir la interfaz",
          `Reintenta abrir la app. Si continúa, reinstala Habitare.\n\n${message}`,
        );
      }
      return;
    }
    clearLoadRetry();
    loadRetryTimer = setTimeout(
      () => {
        void loadMainUi(win);
      },
      Math.min(1000 * loadAttempts, 5000),
    );
  }
}

/**
 * Soft recovery when the renderer dies or hangs (common after HMR in dev).
 * @param {BrowserWindow} win
 * @param {string} reason
 */
function recoverRenderer(win, reason) {
  if (!win || win.isDestroyed()) return;
  console.warn("Habitare recovering renderer:", reason);
  clearLoadRetry();
  loadAttempts = 0;
  void loadMainUi(win);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1100,
    minHeight: 700,
    show: false,
    autoHideMenuBar: !isDev,
    icon: path.join(__dirname, "../assets/icon.png"),
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false,
      backgroundThrottling: false,
    },
  });

  if (!isDev) {
    Menu.setApplicationMenu(null);
  }

  const win = mainWindow;
  win.webContents.on("did-fail-load", (_e, code, desc, url, isMainFrame) => {
    if (!isMainFrame) return;
    // -3 = aborted (navigation superseded); ignore.
    if (code === -3) return;
    console.error("Habitare did-fail-load", { code, desc, url });
    recoverRenderer(win, `did-fail-load ${code}`);
  });

  win.webContents.on("render-process-gone", (_e, details) => {
    console.error("Habitare render-process-gone", details);
    recoverRenderer(win, `render-process-gone:${details.reason}`);
  });

  win.webContents.on("unresponsive", () => {
    console.warn("Habitare renderer unresponsive — reloading");
    recoverRenderer(win, "unresponsive");
  });

  win.webContents.on("did-finish-load", () => {
    loadAttempts = 0;
    // Wait for React mount; only recover if #root stays empty (HMR/crash).
    setTimeout(() => {
      if (win.isDestroyed()) return;
      void win.webContents
        .executeJavaScript(
          `(() => {
            const root = document.getElementById('root');
            if (!root || root.childElementCount > 0) return false;
            const key = "habitare-blank-reload";
            const n = Number(sessionStorage.getItem(key) || "0");
            if (n >= 2) return false;
            sessionStorage.setItem(key, String(n + 1));
            return true;
          })()`,
        )
        .then((shouldReload) => {
          if (shouldReload) recoverRenderer(win, "blank-root");
        })
        .catch(() => undefined);
    }, 2500);
  });

  void loadMainUi(win);

  win.once("ready-to-show", () => {
    if (!win.isDestroyed()) win.show();
  });

  win.on("closed", () => {
    clearLoadRetry();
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
 * Locale chosen in the NSIS installer (Documents/Habitare/install-locale.txt).
 */
ipcMain.handle("habitare:get-install-locale", async () => {
  const documentsPath = app.getPath("documents");
  const habitareDir = ensureHabitareDirectory(documentsPath);
  const filePath = path.join(habitareDir, "install-locale.txt");
  if (!fs.existsSync(filePath)) {
    return { locale: null, filePath };
  }
  const raw = String(fs.readFileSync(filePath, "utf8") || "")
    .trim()
    .toLowerCase();
  const locale = raw === "en" || raw === "es" ? raw : null;
  return { locale, filePath };
});

/**
 * Detect leftover data from a previous Habitare install (AppData / DB Backups).
 */
ipcMain.handle("habitare:detect-prior-install", async () => {
  const userData = app.getPath("userData");
  const documentsPath = app.getPath("documents");
  const pgdata = path.join(userData, "pgdata");
  const runtime = path.join(userData, "runtime.json");
  const habitareDocs = path.join(documentsPath, "Habitare");
  const dbBackups = path.join(habitareDocs, "DB Backups");

  const hasPgData =
    fs.existsSync(pgdata) &&
    fs.readdirSync(pgdata).some((name) => name !== "." && name !== "..");
  const hasAppData = fs.existsSync(runtime) || hasPgData;
  let hasDbBackups = false;
  if (fs.existsSync(dbBackups)) {
    hasDbBackups = fs
      .readdirSync(dbBackups)
      .some((name) => name.toLowerCase().startsWith("uninstall-"));
  }
  const hasDocumentsHabitare = fs.existsSync(habitareDocs);

  return {
    hasAppData,
    hasPgData,
    hasDbBackups,
    hasDocumentsHabitare,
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
        const finish = () => resolve(true);
        const waitFonts = (document.fonts && document.fonts.ready)
          ? document.fonts.ready.catch(() => undefined)
          : Promise.resolve();
        const waitImgs = new Promise((res) => {
          const imgs = Array.from(document.images || []);
          if (imgs.length === 0) { res(true); return; }
          let left = imgs.length;
          const done = () => { left -= 1; if (left <= 0) res(true); };
          imgs.forEach((img) => {
            if (img.complete && img.naturalWidth > 0) done();
            else {
              img.addEventListener("load", done, { once: true });
              img.addEventListener("error", done, { once: true });
            }
          });
          setTimeout(() => res(true), 2500);
        });
        Promise.all([waitFonts, waitImgs]).then(finish).catch(finish);
        setTimeout(finish, 4000);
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
 * Virtual printers cannot receive silent Sumatra jobs (no output path dialog).
 * @param {string} name
 */
function isVirtualPdfPrinter(name) {
  return /print to pdf|xps document|onenote|fax|microsoft print to pdf/i.test(
    String(name || ""),
  );
}

/**
 * Copy PDF to a short ASCII temp path so Sumatra does not choke on accents/spaces.
 * @param {string} pdfPath
 */
function copyPdfToTempForPrint(pdfPath) {
  const dir = path.join(os.tmpdir(), "habitare-print");
  fs.mkdirSync(dir, { recursive: true });
  const dest = path.join(dir, `print-${Date.now()}.pdf`);
  fs.copyFileSync(pdfPath, dest);
  return dest;
}

ipcMain.handle("habitare:preview-get-printers", async () => {
  try {
    const { getPrinters, getDefaultPrinter } = require("pdf-to-printer");
    const [printers, def] = await Promise.all([
      getPrinters(),
      getDefaultPrinter().catch(() => null),
    ]);
    const defaultName = def?.name || null;
    const mapped = (printers || []).map((p) => ({
      name: p.name,
      displayName: p.name,
      isDefault: Boolean(defaultName && p.name === defaultName),
      virtual: isVirtualPdfPrinter(p.name),
    }));
    // Prefer a physical printer as default when possible
    const physical = mapped.filter((p) => !p.virtual);
    if (physical.length && mapped.every((p) => !p.isDefault || p.virtual)) {
      physical[0].isDefault = true;
      for (const p of mapped) {
        if (p !== physical[0]) p.isDefault = false;
      }
    }
    return mapped;
  } catch {
    if (!mainWindow || mainWindow.isDestroyed()) return [];
    const printers = await mainWindow.webContents.getPrintersAsync();
    return printers.map((p) => ({
      name: p.name,
      displayName: p.displayName || p.name,
      isDefault: Boolean(p.isDefault),
      virtual: isVirtualPdfPrinter(p.name),
      status: p.status,
    }));
  }
});

ipcMain.handle("habitare:preview-print", async (_event, options = {}) => {
  if (!previewPdfPath || !fs.existsSync(previewPdfPath)) {
    return { ok: false, reason: "No hay PDF de vista previa" };
  }

  const printerName = options.printer ? String(options.printer) : "";

  // PDF already saved — virtual "Print to PDF" has nothing useful to do silently.
  if (printerName && isVirtualPdfPrinter(printerName)) {
    shell.showItemInFolder(previewPdfPath);
    return {
      ok: true,
      message: "Este PDF ya está guardado. Se abrió la carpeta en Documentos.",
    };
  }

  let tempPdf = null;
  try {
    const { print } = require("pdf-to-printer");
    tempPdf = copyPdfToTempForPrint(previewPdfPath);
    const opts = {
      paperSize: "letter",
      orientation: "portrait",
      scale: "fit",
      silent: true,
      printDialog: false,
    };
    if (printerName) opts.printer = printerName;
    await print(tempPdf, opts);
    return { ok: true, message: "Impresión enviada a la impresora." };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/cancel/i.test(message)) {
      return { ok: false, reason: "Impresión cancelada" };
    }
    // Fallback: open folder so the user can print the saved PDF manually
    shell.showItemInFolder(previewPdfPath);
    return {
      ok: false,
      reason:
        "No se pudo enviar a esa impresora. Se abrió la carpeta del PDF guardado.",
    };
  } finally {
    if (tempPdf) {
      fs.promises.unlink(tempPdf).catch(() => {});
    }
  }
});

ipcMain.handle("habitare:preview-open-folder", async () => {
  if (!previewPdfPath || !fs.existsSync(previewPdfPath)) {
    return { ok: false, reason: "No hay PDF de vista previa" };
  }
  shell.showItemInFolder(previewPdfPath);
  return { ok: true };
});

ipcMain.handle("habitare:preview-close", async () => {
  if (previewWindow && !previewWindow.isDestroyed()) {
    previewWindow.close();
  }
  return { ok: true };
});

/**
 * Print/export HTML: render PDF → save under Documents → Habitare preview window
 * (printer picker + silent print). Avoids Win11/Sumatra dialog without preview.
 */
ipcMain.handle("habitare:print-html", async (_event, payload = {}) => {
  const html = String(payload.html ?? "");
  if (!html) {
    return { ok: false, reason: "Documento vacío" };
  }

  const save =
    payload.save && typeof payload.save === "object" ? payload.save : null;
  const kind =
    save?.kind === "notification"
      ? "notification"
      : save?.kind === "receipt"
        ? "receipt"
        : // Heuristic: notification payloads have no monthFolder
          save && !save.monthFolder && save.tenantFolder && save.fileBase
          ? "notification"
          : "receipt";

  let pdfRaw;
  try {
    pdfRaw = await renderReceiptPdf(html);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, reason: `No se pudo preparar el PDF: ${message}` };
  }

  const pdf = Buffer.isBuffer(pdfRaw) ? pdfRaw : Buffer.from(pdfRaw);
  if (pdf.length < 5 || pdf.subarray(0, 4).toString() !== "%PDF") {
    return { ok: false, reason: "El PDF generado no es válido" };
  }

  const documentsPath = app.getPath("documents");
  ensureHabitareDirectory(documentsPath);

  /** @type {{ ok: boolean, filePath?: string } | null} */
  let saved = null;

  try {
    if (kind === "notification") {
      saved = writeNotificationPdf(
        documentsPath,
        {
          tenantFolder: save?.tenantFolder,
          fileBase: save?.fileBase,
        },
        pdf,
      );
    } else {
      saved = writeReceiptPdf(
        documentsPath,
        save ?? {
          tenantFolder: "Sin clasificar",
          monthFolder: "Sin mes",
          typeFolder: "mensualidad",
          fileBase: "Recibo",
        },
        pdf,
      );
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, reason: `No se pudo guardar el PDF: ${message}` };
  }

  try {
    openPrintPreviewWindow(saved.filePath);
    return {
      ok: true,
      savedPath: saved.filePath,
      previewed: true,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      ok: false,
      reason: `PDF guardado · no se pudo abrir la vista previa: ${message}`,
      savedPath: saved.filePath,
    };
  }
});

app.whenReady().then(async () => {
  ensureHabitareDirectory(app.getPath("documents"));

  if (!isDev) {
    try {
      runtime = await startLocalRuntime(app);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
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
