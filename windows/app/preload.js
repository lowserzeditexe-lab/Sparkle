const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("sparkle", {
  isDesktop: true,
  minimize: () => ipcRenderer.send('sparkle:minimize'),
  getInfo: () => ipcRenderer.invoke("sparkle:getInfo"),
  detect: () => ipcRenderer.invoke("sparkle:detect"),
  install: (opts) => ipcRenderer.invoke("sparkle:install", opts),
  uninstall: opts=>ipcRenderer.invoke("sparkle:uninstall",opts),
  destination:()=>ipcRenderer.invoke("sparkle:destination"),
  browse:()=>ipcRenderer.invoke("sparkle:browse"),
  onProgress: (cb) => ipcRenderer.on("sparkle:progress", (_e, d) => cb(d)),
});
