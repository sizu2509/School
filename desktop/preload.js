const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("desktopApp", {
  retryLoad: () => ipcRenderer.send("desktop:retry-load"),
});
