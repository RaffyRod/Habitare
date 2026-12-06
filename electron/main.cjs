const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("path");

const isDev = !app.isPackaged;

/** @type {BrowserWindow | null} */
let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1100,
    minHeight: 700,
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

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
