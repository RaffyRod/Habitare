const { app, BrowserWindow, ipcMain, dialog, shell } = require("electron");
const path = require("path");
const { startLocalRuntime } = require("./runtime.cjs");
const {
  writeBackupFile,
  habitareDirectory,
  ensureBackupsDirectory,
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
    mainWindow.loadURL("http://localhost:5173/login");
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
  const backupsDir = ensureBackupsDirectory(documentsPath);
  return {
    documentsPath,
    habitareDir: habitareDirectory(documentsPath),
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

app.whenReady().then(async () => {
  ensureBackupsDirectory(app.getPath("documents"));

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
