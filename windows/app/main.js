const { app, BrowserWindow, ipcMain, dialog } = require("electron");
const path = require("path");
const installer = require("./clients");


app.setName("Sparkle");
if (process.platform === "win32") app.setAppUserModelId("lowserzeditexe-lab.Sparkle.Installer");

function payloadDir() {
  return app.isPackaged
    ? path.join(process.resourcesPath, "payload")
    : path.join(__dirname, "..", "payload");
}

let win;
function createWindow() {
  win = new BrowserWindow({
    width: 960,
    height: 650,
    resizable: true, minWidth: 520, minHeight: 520,
    frame: false,
    autoHideMenuBar: true,
    backgroundColor: "#101010",
    title: "Sparkle",
    icon: path.join(__dirname, "icon.ico"),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.loadFile(path.join(__dirname,"ui","index.html"));
  win.on("close",e=>{if(working)e.preventDefault()});
}
let working=false;
app.whenReady().then(()=>{
 const handle=(name,action)=>ipcMain.handle("sparkle:"+name,async(event,opts)=>{
  if(!win || event.sender!==win.webContents || event.senderFrame!==win.webContents.mainFrame)throw Error("Fenêtre invalide.");
  if(working)throw Error("Une opération est déjà en cours.");
  working=true;
  try{return await action(opts)}finally{working=false}
 });
 ipcMain.on("sparkle:minimize",event=>{if(win&&event.sender===win.webContents)win.minimize()});
 ipcMain.handle("sparkle:getInfo",()=>({version:app.getVersion(),plugin:installer.readPluginMeta(payloadDir())}));
 const list=()=>installer.detect().map(({profile,folder,...item})=>item);
 ipcMain.handle("sparkle:detect",async event=>{
  if(event.sender!==win.webContents||event.senderFrame!==win.webContents.mainFrame)throw Error("Fenêtre invalide.");
  await installer.scanWindows();return list();
 });
 handle("browse",async()=>{
  const answer=await dialog.showOpenDialog(win,{title:"Sélectionner le client installé",properties:["openFile"],filters:[{name:"Application Windows",extensions:["exe"]}]});
  if(answer.canceled||!answer.filePaths.length)return null;
  const id=installer.addManual(answer.filePaths[0]);return {id,apps:list()};
 });
 const send=d=>{if(win&&!win.isDestroyed())win.webContents.send("sparkle:progress",d)};
 handle("install",opts=>installer.change(opts,payloadDir(),send));
 handle("uninstall",opts=>installer.change(opts,payloadDir(),send,true));
 createWindow();
 app.on("activate",()=>{if(!BrowserWindow.getAllWindows().length)createWindow()});
});
app.on("window-all-closed",()=>app.quit());

