const { contextBridge, ipcRenderer } = require("electron");

const runtimeInfo = ipcRenderer.sendSync("habitare:runtime-info-sync") || {
  packaged: false,
  apiUrl: "http://127.0.0.1:8787",
};

contextBridge.exposeInMainWorld("habitare", {
  platform: process.platform,
  apiUrl: runtimeInfo.apiUrl,
  packaged: Boolean(runtimeInfo.packaged),
  /**
   * Opens the system print dialog (any connected printer / PDF).
   */
  print: (options) => ipcRenderer.invoke("habitare:print", options ?? {}),
  /**
   * Render HTML → save PDF under Documents → open viewer (preview + Ctrl+P).
   */
  printHtml: (payload) => ipcRenderer.invoke("habitare:print-html", payload),
  /**
   * Returns printers registered in the OS.
   */
  getPrinters: () => ipcRenderer.invoke("habitare:get-printers"),
  /**
   * Async runtime snapshot (port may have been remapped).
   */
  getRuntimeInfo: () => ipcRenderer.invoke("habitare:runtime-info"),
  /**
   * Locale Documents path + Habitare backups folder.
   */
  getPaths: () => ipcRenderer.invoke("habitare:get-paths"),
  /**
   * Locale written by the Windows installer (es | en), if any.
   */
  getInstallLocale: () => ipcRenderer.invoke("habitare:get-install-locale"),
  detectPriorInstall: () => ipcRenderer.invoke("habitare:detect-prior-install"),
  /**
   * Create Documents/Habitare/backups if missing.
   */
  ensureBackupsDir: () => ipcRenderer.invoke("habitare:ensure-backups-dir"),
  /**
   * Persist backup JSON under Documents/Habitare/backups.
   */
  saveBackup: (payload) => ipcRenderer.invoke("habitare:save-backup", payload),
  /**
   * Reveal a file or folder in the OS shell.
   */
  openPath: (targetPath) =>
    ipcRenderer.invoke("habitare:open-path", targetPath),
});
