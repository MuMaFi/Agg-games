/* Ton über ffmpeg (WebAssembly, lib/ffmpeg): eigener AAC-Kodierer, liest den Ton aus jeder Datei
   und prüft das fertige Video. So hängt der Ton im Export nicht davon ab, was Browser, macOS,
   Windows oder Android gerade können. Der Kodierer wird erst beim ersten Bedarf geladen und
   danach wieder beendet, damit er keinen Arbeitsspeicher belegt. */
const RN_FF={w:null,p:null,n:0,cb:new Map(),bad:'',idle:0,hold:0,q:Promise.resolve()};
const rnFFBase=()=>window.RN_FF_BASE||'lib/ffmpeg/',rnFFCore=()=>window.RN_FF_CORE||rnFFBase();
function rnFF(){clearTimeout(RN_FF.idle);if(RN_FF.p)return RN_FF.p;
  RN_FF.p=(async()=>{if(!window.Worker||!window.WebAssembly)throw new Error('kein WebAssembly');
    const w=new Worker(rnFFBase()+'rn-ff-worker.js?v=1');RN_FF.w=w;
    w.onmessage=e=>{const m=e.data;if(m.id==null){if(RN_FF.onprog)try{RN_FF.onprog(m)}catch{}return}const c=RN_FF.cb.get(m.id);if(!c)return;RN_FF.cb.delete(m.id);m.ok?c.ok(m.r):c.no(Object.assign(new Error(m.err),{log:m.log,ff:true}))};
    w.onerror=e=>{try{e.preventDefault()}catch{}rnFFKill('Hintergrund-Teil: '+(e.message||'Fehler'))};
    await Promise.race([rnFFCall('load',{base:new URL(rnFFCore(),location.href).href}),new Promise((_,no)=>setTimeout(()=>no(new Error('Laden dauert zu lange')),120000))]);RN_FF.bad='';return true})()
   .catch(e=>{RN_FF.bad=String(e&&e.message||e).slice(0,160);console.warn('ffmpeg:',RN_FF.bad);rnFFKill();return false});
  return RN_FF.p}
function rnFFKill(why){const w=RN_FF.w;RN_FF.w=null;RN_FF.p=null;try{w&&w.terminate()}catch{}for(const c of RN_FF.cb.values())c.no(Object.assign(new Error(why||'beendet'),{ff:true}));RN_FF.cb.clear()}
function rnFFCall(op,a,tr){return new Promise((ok,no)=>{if(!RN_FF.w)return no(Object.assign(new Error('Ton-Kodierer nicht geladen'),{ff:true}));const id=++RN_FF.n;RN_FF.cb.set(id,{ok,no});RN_FF.w.postMessage({id,op,a},tr||[])})}
/* Aufgaben, die eine Datei einhängen, nacheinander ausführen */
function rnFFJob(f){const r=RN_FF.q.then(f,f);RN_FF.q=r.catch(()=>{});return r}
/* Nach getaner Arbeit beenden (gibt den Speicher des Kodierers wieder frei) */
function rnFFRest(ms=20000){clearTimeout(RN_FF.idle);RN_FF.idle=setTimeout(()=>{if(!RN_FF.cb.size&&!RN_FF.hold)rnFFKill()},ms)}
const rnFFErr=log=>(log||[]).filter(l=>/error|invalid|not |fail|unable|could/i.test(l)).slice(-2).join(' · ').slice(0,200)||'unbekannter Fehler';

/* WAV im Hintergrund-Teil anlegen und stückweise füllen (16 Bit, Stereo) */
async function rnFFWavStart(name,frames,sr){const h=new ArrayBuffer(44),v=new DataView(h),w=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))},n=frames*4;
  w(0,'RIFF');v.setUint32(4,36+n,true);w(8,'WAVE');w(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true);v.setUint32(24,sr,true);v.setUint32(28,sr*4,true);v.setUint16(32,4,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,n,true);
  await rnFFCall('write',{name,data:h},[h])}
function rnI16(L,R){const n=L.length,o=new Int16Array(n*2);for(let i=0,j=0;i<n;i++){let x=L[i];x=x>1?1:x<-1?-1:x||0;o[j++]=x<0?x*32768:x*32767;x=R[i];x=x>1?1:x<-1?-1:x||0;o[j++]=x<0?x*32768:x*32767}return o}
async function rnFFWavAdd(name,L,R){const d=rnI16(L,R||L);await rnFFCall('append',{name,data:d.buffer},[d.buffer])}
/* WAV → AAC-LC (ADTS, 192 kbit/s), das Standardformat für MP4 auf Mac, iPhone, Windows, Android und Discord */
async function rnFFAac(name){const out=name+'.aac';
  try{const r=await rnFFCall('exec',{args:['-hide_banner','-nostats','-i',name,'-c:a','aac','-b:a','192k','-f','adts',out]});
    if(r.ret!==0)throw Object.assign(new Error('AAC-Kodierer: '+rnFFErr(r.log)),{ff:true});return new Uint8Array(await rnFFCall('read',{name:out}))}
  finally{try{await rnFFCall('rm',{name:[name,out]})}catch{}}}
/* Ganze Tonspur (zwei Kanäle) als AAC */
async function rnFFAacOf(L,R,sr){if(!await rnFF())throw Object.assign(new Error('Ton-Kodierer nicht geladen ('+RN_FF.bad+')'),{ff:true});const nm='t'+(++RN_FF.n)+'.wav',S=sr*10;await rnFFWavStart(nm,L.length,sr);for(let i=0;i<L.length;i+=S)await rnFFWavAdd(nm,L.subarray(i,i+S),(R||L).subarray(i,i+S));return rnFFAac(nm)}
/* Ton aus einer beliebigen Datei holen (MP4, MOV, MKV, WebM, MP3, M4A, FLAC …). Große Videos werden
   dabei nur gelesen, nicht komplett in den Speicher geladen. Ergebnis: WAV (48 kHz, Stereo) */
async function rnFFPcm(blob,sr=48000){if(!await rnFF())throw new Error('Ton-Kodierer nicht geladen ('+RN_FF.bad+')');
  return rnFFJob(async()=>{const nm='src'+(++RN_FF.n),out='/pcm'+RN_FF.n+'.wav';
    try{await rnFFCall('mount',{name:nm,blob});const r=await rnFFCall('exec',{args:['-hide_banner','-nostats','-i','/in/'+nm,'-vn','-sn','-dn','-ac','2','-ar',String(sr),'-c:a','pcm_s16le','-f','wav',out]});
      if(r.ret!==0){const t=(r.log||[]).join('\n');throw new Error(/does not contain any stream|matches no streams/i.test(t)?'kein Ton in der Datei':'ffmpeg: '+rnFFErr(r.log))}
      return await rnFFCall('read',{name:out})}
    finally{try{await rnFFCall('rm',{name:out});await rnFFCall('unmount',{})}catch{}rnFFRest()}})}
/* Fertiges Video prüfen wie ein Player: Tonspur da? In welchem Format? Wie laut? */
async function rnFFCheck(blob){if(!await rnFF())return null;
  return rnFFJob(async()=>{const nm='chk'+(++RN_FF.n)+'.mp4';
    try{await rnFFCall('mount',{name:nm,blob});const r=await rnFFCall('exec',{args:['-hide_banner','-nostats','-i','/in/'+nm,'-map','0:a:0','-af','volumedetect','-f','null','-']}),t=(r.log||[]).join('\n'),
        st=(t.match(/Stream #0:\d+[^\n]*?: Audio: ([^\n]+)/)||[])[1],mx=(t.match(/max_volume: (-?[\d.]+|-inf) dB/)||[])[1],mn=(t.match(/mean_volume: (-?[\d.]+|-inf) dB/)||[])[1];
      const num=v=>v==null?null:v==='-inf'?-Infinity:parseFloat(v);return{audio:st?st.replace(/\s*\(default\)\s*$/,'').slice(0,90):'',max:num(mx),mean:num(mn),ret:r.ret}}
    finally{try{await rnFFCall('unmount',{})}catch{}rnFFRest()}})}
