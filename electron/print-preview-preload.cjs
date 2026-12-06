const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("habitarePreview", {
  savePdf: () => ipcRenderer.invoke("habitare:preview-save-pdf"),
  print: () => ipcRenderer.invoke("habitare:preview-print"),
  close: () => ipcRenderer.invoke("habitare:preview-close"),
});
