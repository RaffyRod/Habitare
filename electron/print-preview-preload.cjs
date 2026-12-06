const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("habitarePreview", {
  getPrinters: () => ipcRenderer.invoke("habitare:preview-get-printers"),
  print: (options) => ipcRenderer.invoke("habitare:preview-print", options ?? {}),
  openFolder: () => ipcRenderer.invoke("habitare:preview-open-folder"),
  close: () => ipcRenderer.invoke("habitare:preview-close"),
});
