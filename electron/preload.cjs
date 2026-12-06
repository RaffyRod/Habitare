const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("habitare", {
  platform: process.platform,
  /**
   * Opens the system print dialog (any connected printer / PDF).
   */
  print: (options) => ipcRenderer.invoke("habitare:print", options ?? {}),
  /**
   * Returns printers registered in the OS.
   */
  getPrinters: () => ipcRenderer.invoke("habitare:get-printers"),
});
