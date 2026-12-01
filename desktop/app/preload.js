/* Kleine, sichere Brücke zur Mac-App: Speicher-Warnung und App-Infos */
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('rnNative',{
  app:true,platform:process.platform,
  setBusy(b){ipcRenderer.send('rn-busy',!!b)},
  /* Ton als WAV → AAC (ADTS) über macOS, wenn der Browser-Teil keinen Ton kodieren kann; sonst null */
  aac(wav){return ipcRenderer.invoke('rn-aac',wav)},
  /* Ton aus großen Videodateien über macOS herausholen: Datei stückweise übergeben, dann WAV (48 kHz) zurück */
  tmp(id,chunk,last){return ipcRenderer.invoke('rn-tmp',id,chunk,last)},pcm(id){return ipcRenderer.invoke('rn-pcm',id)},
  onMemory(cb){if(typeof cb==='function')ipcRenderer.on('rn-memory',(e,b)=>{try{cb(b)}catch{}})}
});
