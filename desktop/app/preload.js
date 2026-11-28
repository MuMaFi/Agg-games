/* Kleine, sichere Brücke zur Mac-App: Speicher-Warnung und App-Infos */
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('rnNative',{
  app:true,platform:process.platform,
  setBusy(b){ipcRenderer.send('rn-busy',!!b)},
  onMemory(cb){if(typeof cb==='function')ipcRenderer.on('rn-memory',(e,b)=>{try{cb(b)}catch{}})}
});
