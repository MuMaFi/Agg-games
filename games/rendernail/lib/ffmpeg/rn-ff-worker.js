/* Rendernail: ffmpeg (WebAssembly) im Hintergrund, nur für den Ton.
   WAV → AAC, Ton aus beliebigen Videos lesen, fertige Datei prüfen.
   Läuft überall gleich, unabhängig davon, welche Ton-Kodierer Browser oder System haben. */
let core=null,log=[];
async function load(base){if(core)return;importScripts(base+'ffmpeg-core.js');
  core=await createFFmpegCore({mainScriptUrlOrBlob:base+'ffmpeg-core.js#'+btoa(JSON.stringify({wasmURL:base+'ffmpeg-core.wasm'}))});
  core.setLogger(m=>{log.push(m.message);if(log.length>600)log.splice(0,200)});
  core.setProgress(p=>postMessage({prog:p.progress,time:p.time}))}
function mnt(){try{core.FS.unmount('/in')}catch{}try{core.FS.mkdir('/in')}catch{}}
onmessage=async e=>{const{id,op,a}=e.data;
  try{let r=null,tr=[];
    if(op==='load')await load(a.base);
    else if(op==='write')core.FS.writeFile(a.name,new Uint8Array(a.data));
    else if(op==='append'){const s=core.FS.open(a.name,'a');core.FS.write(s,new Uint8Array(a.data),0,a.data.byteLength);core.FS.close(s)}
    else if(op==='mount'){mnt();core.FS.mount(core.FS.filesystems.WORKERFS,{blobs:[{name:a.name,data:a.blob}]},'/in')}
    else if(op==='unmount'){try{core.FS.unmount('/in')}catch{}}
    else if(op==='exec'){log=[];core.setTimeout(a.timeout||-1);let ret=-1;try{ret=core.exec(...a.args)}finally{core.reset()}r={ret,log:log.slice(-80)}}
    else if(op==='read'){const d=core.FS.readFile(a.name);r=d.buffer.byteLength===d.byteLength?d.buffer:d.slice().buffer;tr=[r]}
    else if(op==='rm'){for(const n of[].concat(a.name))try{core.FS.unlink(n)}catch{}}
    postMessage({id,ok:true,r},tr)}
  catch(er){postMessage({id,ok:false,err:String(er&&er.message||er).slice(0,200),log:log.slice(-30)})}};
