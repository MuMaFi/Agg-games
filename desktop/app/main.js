/* Rendernail für macOS und Windows
   - lädt die App über ein eigenes, sicheres Protokoll (app://rendernail), damit Speichern, Fetch, Worker und Kamera/Mikrofon wie im Browser funktionieren
   - isoliert die Seite (COOP/COEP), damit die Spracherkennung mehrere Prozessorkerne nutzen kann
   - passt auf den Arbeitsspeicher auf: über 3 GB wird die App gebeten, Zwischenspeicher zu leeren */
const {app,BrowserWindow,protocol,net,shell,Menu,session,systemPreferences,dialog,ipcMain}=require('electron');
const path=require('path'),fs=require('fs'),{pathToFileURL}=require('url');

protocol.registerSchemesAsPrivileged([{scheme:'app',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true,stream:true,codeCache:true}}]);
app.commandLine.appendSwitch('autoplay-policy','no-user-gesture-required');
/* Harte Grenze für den JavaScript-Speicher der Seite (Sicherheitsnetz gegen Ausreißer) */
app.commandLine.appendSwitch('js-flags','--max-old-space-size=2048');
app.setName('Rendernail');
if(process.platform==='win32')app.setAppUserModelId('net.agggames.rendernail');

const ROOT=path.join(__dirname,'web');
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.onnx':'application/octet-stream','.tflite':'application/octet-stream','.css':'text/css; charset=utf-8','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.gif':'image/gif','.webp':'image/webp','.svg':'image/svg+xml','.wasm':'application/wasm','.mp3':'audio/mpeg','.ogg':'audio/ogg','.wav':'audio/wav','.mp4':'video/mp4','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.txt':'text/plain; charset=utf-8'};
const ISO={'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'credentialless','Cross-Origin-Resource-Policy':'same-origin'};

/* Fenstergröße merken */
const STATE=path.join(app.getPath('userData'),'window.json');
function loadState(){try{return JSON.parse(fs.readFileSync(STATE,'utf8'))}catch{return{width:1440,height:900}}}
function saveState(w){try{if(w.isDestroyed())return;const b=w.getNormalBounds();fs.writeFileSync(STATE,JSON.stringify({...b,max:w.isMaximized()}))}catch{}}

let mainWin=null;
function createWindow(){const st=loadState();
  const w=new BrowserWindow({width:st.width||1440,height:st.height||900,x:st.x,y:st.y,minWidth:900,minHeight:600,backgroundColor:'#1e1e1e',title:'Rendernail',show:false,
    ...(process.platform==='win32'?{autoHideMenuBar:true,icon:path.join(__dirname,'icon.png')}:{}),
    webPreferences:{contextIsolation:true,sandbox:true,nodeIntegration:false,preload:path.join(__dirname,'preload.js'),spellcheck:false}});
  if(st.max)w.maximize();
  w.once('ready-to-show',()=>w.show());
  w.webContents.setWindowOpenHandler(({url})=>{if(/^https?:/i.test(url))shell.openExternal(url);return{action:'deny'}});
  w.webContents.on('will-navigate',(e,url)=>{if(!url.startsWith('app://rendernail/')){e.preventDefault();if(/^https?:/i.test(url))shell.openExternal(url)}});
  w.webContents.on('render-process-gone',(e,d)=>{if(d.reason!=='clean-exit')dialog.showMessageBox(w,{type:'warning',message:'Rendernail musste neu geladen werden.',detail:'Deine Projekte sind gespeichert.'}).then(()=>{if(!w.isDestroyed())w.reload()})});
  ['resize','move','close'].forEach(ev=>w.on(ev,()=>saveState(w)));
  w.on('closed',()=>{if(mainWin===w)mainWin=null});
  w.loadURL('app://rendernail/index.html');mainWin=w;return w}

/* Arbeitsspeicher messen: alle Prozesse der App zusammen, alle 2 s an die Seite melden.
   Die Seite räumt in Stufen auf und stoppt große Aufgaben, damit es unter 4 GB bleibt. */
function watchMemory(){setInterval(()=>{try{const kb=app.getAppMetrics().reduce((a,m)=>a+(m.memory&&m.memory.workingSetSize||0),0),bytes=kb*1024;
  for(const w of BrowserWindow.getAllWindows())if(!w.isDestroyed())w.webContents.send('rn-memory',bytes)}catch{}},2000)}

function menu(){const isMac=process.platform==='darwin';
  Menu.setApplicationMenu(Menu.buildFromTemplate([...(isMac?[{role:'appMenu'}]:[]),
    {label:'Ablage',submenu:[{label:'Neues Fenster',accelerator:'CmdOrCtrl+Shift+N',click:()=>createWindow()},{type:'separator'},isMac?{role:'close',label:'Fenster schließen'}:{role:'quit'}]},
    {label:'Bearbeiten',submenu:[{role:'undo',label:'Widerrufen'},{role:'redo',label:'Wiederholen'},{type:'separator'},{role:'cut',label:'Ausschneiden'},{role:'copy',label:'Kopieren'},{role:'paste',label:'Einsetzen'},{role:'selectAll',label:'Alles auswählen'}]},
    {label:'Darstellung',submenu:[{role:'reload',label:'Neu laden'},{role:'forceReload',label:'Neu laden (ohne Zwischenspeicher)'},{role:'toggleDevTools',label:'Entwicklertools'},{type:'separator'},{role:'resetZoom',label:'Originalgröße'},{role:'zoomIn',label:'Vergrößern'},{role:'zoomOut',label:'Verkleinern'},{type:'separator'},{role:'togglefullscreen',label:'Vollbild'}]},
    {role:'windowMenu',label:'Fenster'},
    {role:'help',label:'Hilfe',submenu:[{label:'AGG Games öffnen',click:()=>shell.openExternal('https://mumafi.github.io/Agg-games/')}]}]))}

app.requestSingleInstanceLock()?app.on('second-instance',()=>{if(mainWin){if(mainWin.isMinimized())mainWin.restore();mainWin.focus()}}):app.quit();

app.whenReady().then(()=>{
  protocol.handle('app',async req=>{const u=new URL(req.url);let p=decodeURIComponent(u.pathname);if(p==='/'||!p)p='/index.html';
    const f=path.normalize(path.join(ROOT,p));if(!f.startsWith(ROOT+path.sep))return new Response('nicht erlaubt',{status:403});
    try{const r=await net.fetch(pathToFileURL(f).toString());if(!r.ok)return new Response('nicht gefunden',{status:404});
      const h=new Headers(ISO);h.set('Content-Type',MIME[path.extname(f).toLowerCase()]||'application/octet-stream');h.set('Cache-Control','no-cache');return new Response(r.body,{status:200,headers:h})}
    catch{return new Response('nicht gefunden',{status:404})}});
  const ses=session.defaultSession;
  ses.setPermissionRequestHandler(async(wc,perm,cb,details)=>{
    if(perm==='media'){const t=(details&&details.mediaTypes)||[];if(process.platform==='darwin'){try{if(t.includes('audio')&&!(await systemPreferences.askForMediaAccess('microphone')))return cb(false);if(t.includes('video')&&!(await systemPreferences.askForMediaAccess('camera')))return cb(false)}catch{}}return cb(true)}
    cb(['fullscreen','clipboard-sanitized-write','clipboard-read','pointerLock'].includes(perm))});
  ses.setPermissionCheckHandler((wc,perm)=>['media','fullscreen','clipboard-sanitized-write','clipboard-read'].includes(perm));
  ses.on('will-download',(e,item)=>{item.setSaveDialogOptions({title:'Speichern',defaultPath:path.join(app.getPath('downloads'),item.getFilename()),buttonLabel:'Speichern'})});
  /* Export/Untertitel: solange die Seite arbeitet, nicht drosseln; sonst darf macOS im Hintergrund sparen */
  /* AAC-Ton über das in macOS eingebaute afconvert (der Browser-Teil kann nicht überall AAC kodieren) */
  ipcMain.handle('rn-aac',async(e,wav)=>{if(process.platform!=='darwin'||!fs.existsSync('/usr/bin/afconvert'))return null;const os=require('os'),{execFile}=require('child_process');
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),'rn-aac-')),a=path.join(dir,'in.wav'),b=path.join(dir,'out.aac');
    try{fs.writeFileSync(a,Buffer.from(wav));await new Promise((ok,no)=>execFile('/usr/bin/afconvert',['-f','adts','-d','aac','-b','192000',a,b],{timeout:600000},(er,so,se)=>er?no(new Error(String(se||er.message).trim().slice(0,200))):ok()));return fs.readFileSync(b)}
    catch(er){return{err:'afconvert: '+(er&&er.message||er)}}finally{try{fs.rmSync(dir,{recursive:true,force:true})}catch{}}});
  /* Ton aus Videos (MP4/MOV) holen, ohne dass die Seite die ganze Datei in den Speicher laden muss */
  const tmpOf=id=>path.join(require('os').tmpdir(),'rn-src-'+String(id).replace(/[^\w-]/g,''));
  ipcMain.handle('rn-tmp',(e,id,chunk,last)=>{try{fs.appendFileSync(tmpOf(id),Buffer.from(chunk));return true}catch{return false}});
  ipcMain.handle('rn-pcm',async(e,id)=>{const a=tmpOf(id),b=a+'.wav';if(process.platform!=='darwin'||!fs.existsSync('/usr/bin/afconvert')){try{fs.rmSync(a,{force:true})}catch{}return null}const{execFile}=require('child_process');
    try{await new Promise((ok,no)=>execFile('/usr/bin/afconvert',['-f','WAVE','-d','LEI16@48000',a,b],{timeout:900000},(er,so,se)=>er?no(new Error(String(se||er.message).trim().slice(0,200))):ok()));return fs.readFileSync(b)}catch(er){return{err:'afconvert: '+(er&&er.message||er)}}finally{try{fs.rmSync(a,{force:true});fs.rmSync(b,{force:true})}catch{}}});
  ipcMain.on('rn-busy',(e,b)=>{try{e.sender.setBackgroundThrottling(!b)}catch{}});
  menu();createWindow();watchMemory();
  app.on('activate',()=>{if(!BrowserWindow.getAllWindows().length)createWindow()})});
app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit()});
