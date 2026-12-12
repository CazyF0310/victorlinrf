const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("cgo", {
  getCloseAction: () => ipcRenderer.invoke("cgo:get-close-action"),
  setCloseAction: (action) => ipcRenderer.invoke("cgo:set-close-action", action),
  loadLibrary: () => ipcRenderer.invoke("cgo:load-library"),
  saveLibrary: (data) => ipcRenderer.invoke("cgo:save-library", data),
  importFile: (payload) => ipcRenderer.invoke("cgo:import-file", payload),
  revealFile: (fileUrl) => ipcRenderer.invoke("cgo:reveal-file", fileUrl),
});
