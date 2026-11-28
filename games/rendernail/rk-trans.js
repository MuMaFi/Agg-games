'use strict';
/* ================= Übergänge zwischen Clips der Hauptspur =================
   Ein Übergang gehört zum hinteren Clip (c.tr = {k, d}). Die Länge des Videos ändert sich nicht:
   Im Übergang läuft der vordere Clip kurz über sein Ende hinaus weiter (oder bleibt stehen), der hintere beginnt etwas früher.
   Liegt vor dem Clip eine Lücke oder ist er der erste, wird aus dem Hintergrund (schwarz) übergeblendet. */
const VE_TR=[['fade','Überblenden',.6],['black','Schwarz',.7],['white','Weißer Blitz',.5],['slideL','Schieben',.5],['slideU','Nach oben',.5],['whip','Peitsche',.35],
  ['wipe','Wischen',.6],['circle','Kreis',.7],['zoom','Zoom',.5],['spin','Drehen',.6],['blur','Unschärfe',.7],['pixel','Pixel',.7],['glitch','Glitch',.45]];
const veEaseIO=u=>u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2;
function veTrD(B,A){const d=clamp(+(B.tr&&B.tr.d)||.6,.15,2);return Math.min(d,veL(B),A?veL(A):d)}
/* vorderer Clip, der direkt an B anschließt (oder null) */
function veTrPrev(B){const P=VE.p,i=P.main.indexOf(B);if(i<=0)return null;const A=P.main[i-1];return Math.abs(A._s+veL(A)-B._s)<.03?A:null}
function veTrAt(t){const P=VE.p;for(const B of P.main){if(!B.tr||!B.tr.k)continue;const A=veTrPrev(B),d=veTrD(B,A),a=B._s-(A?d/2:0),b=B._s+(A?d/2:d);if(t>=a&&t<b)return{A,B,k:B.tr.k,p:clamp((t-a)/(b-a),0,1),d}}return null}
/* Ist ein Clip gerade im Übergang außerhalb seiner eigenen Zeit? ('head' = Vorlauf, 'tail' = Nachlauf) */
function veTrWin(c,t){const P=VE.p,i=P.main.indexOf(c);if(i<0)return null;
  if(c.tr&&c.tr.k){const A=veTrPrev(c);if(A){const d=veTrD(c,A);if(t>=c._s-d/2&&t<c._s)return'head'}}
  const N=P.main[i+1];if(N&&N.tr&&N.tr.k&&veTrPrev(N)===c){const d=veTrD(N,c),e=c._s+veL(c);if(t>=e&&t<e+d/2)return'tail'}return null}
/* Quellzeit auch außerhalb von in/out (Material davor/danach nutzen, sonst stehen bleiben) */
function veSrcTx(c,t){const m=veMedia(c.asset),dur=m&&m.dur?m.dur:c.out;return clamp(c.in+(t-c._s)*(c.speed||1),0,Math.max(0,dur-.001))}
const veTrC={};function veTrCan(k,w,h){let c=veTrC[k];if(!c)c=veTrC[k]=mk(w,h);if(c.width!==w||c.height!==h){c.width=w;c.height=h}return c}
/* A und B (je ein fertiges Bild) zu einem Übergangsbild zusammensetzen; p = Fortschritt 0…1 */
function veTrComp(x,A,B,k,p,W,H){const e=veEaseIO(p),sn=Math.sin(p*Math.PI);x.globalAlpha=1;x.globalCompositeOperation='source-over';x.imageSmoothingEnabled=true;
  if(k==='fade'){x.drawImage(A,0,0,W,H);x.globalAlpha=e;x.drawImage(B,0,0,W,H)}
  else if(k==='black'||k==='white'){x.drawImage(p<.5?A:B,0,0,W,H);x.globalAlpha=veEaseIO(clamp(p<.5?p*2:(1-p)*2,0,1));x.fillStyle=k==='black'?'#000':'#fff';x.fillRect(0,0,W,H)}
  else if(k==='slideL'){x.drawImage(A,-e*W,0,W,H);x.drawImage(B,(1-e)*W,0,W,H)}
  else if(k==='slideU'){x.drawImage(A,0,-e*H,W,H);x.drawImage(B,0,(1-e)*H,W,H)}
  else if(k==='whip'){const n=7,bl=sn*W*.12;for(let i=0;i<n;i++){const o=(i/(n-1)-.5)*bl;x.globalAlpha=i===(n>>1)?1:.22;x.drawImage(A,-e*W+o,0,W,H);x.drawImage(B,(1-e)*W+o,0,W,H)}}
  else if(k==='wipe'){x.drawImage(A,0,0,W,H);const xw=W*(1-e),f=W*.04;x.save();x.beginPath();x.rect(xw,0,W-xw+1,H);x.clip();x.drawImage(B,0,0,W,H);x.restore();
    if(sn>.02){const g=x.createLinearGradient(xw-f,0,xw+f,0);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(.5,'rgba(0,0,0,.35)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(xw-f,0,f*2,H)}}
  else if(k==='circle'){x.drawImage(A,0,0,W,H);const r=e*Math.hypot(W,H)/2;if(r>0){x.save();x.beginPath();x.arc(W/2,H/2,r,0,Math.PI*2);x.clip();x.drawImage(B,0,0,W,H);x.restore();x.strokeStyle='rgba(255,255,255,'+(.5*sn)+')';x.lineWidth=Math.max(2,W*.006);x.beginPath();x.arc(W/2,H/2,r,0,Math.PI*2);x.stroke()}}
  else if(k==='zoom'){const dz=(C,s,a)=>{for(let i=2;i>=0;i--){const ss=s*(1+i*.035*sn);x.globalAlpha=a*(i?.28:1);x.drawImage(C,W/2-W*ss/2,H/2-H*ss/2,W*ss,H*ss)}};dz(A,1+e*.9,1);const aB=clamp((p-.35)/.3,0,1);if(aB>0)dz(B,1.9-.9*e,aB)}
  else if(k==='spin'){const th=e*Math.PI/2,dr=(C,a,al)=>{const c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a)),sc=Math.max((W*c+H*s)/W,(W*s+H*c)/H);x.save();x.globalAlpha=al;x.translate(W/2,H/2);x.rotate(a);x.scale(sc,sc);x.drawImage(C,-W/2,-H/2,W,H);x.restore()};
    dr(A,th,1);const aB=clamp((p-.4)/.2,0,1);if(aB>0)dr(B,th-Math.PI/2,aB)}
  else if(k==='blur'){const f=1+sn*20,w=Math.max(4,Math.round(W/f)),h=Math.max(4,Math.round(H/f)),t=veTrCan('s',w,h),tx=t.getContext('2d'),m=veTrCan('m',Math.max(4,Math.round(W/3)),Math.max(4,Math.round(H/3))),mx=m.getContext('2d');
    tx.imageSmoothingEnabled=true;tx.globalAlpha=1;tx.drawImage(A,0,0,w,h);tx.globalAlpha=e;tx.drawImage(B,0,0,w,h);tx.globalAlpha=1;mx.imageSmoothingEnabled=true;mx.drawImage(t,0,0,m.width,m.height);x.imageSmoothingQuality='high';x.drawImage(m,0,0,W,H)}
  else if(k==='pixel'){const bs=Math.max(1,Math.round(1+sn*Math.min(W,H)/14)),w=Math.max(2,Math.round(W/bs)),h=Math.max(2,Math.round(H/bs)),t=veTrCan('s',w,h),tx=t.getContext('2d');tx.imageSmoothingEnabled=true;tx.clearRect(0,0,w,h);tx.drawImage(p<.5?A:B,0,0,w,h);x.imageSmoothingEnabled=false;x.drawImage(t,0,0,W,H);x.imageSmoothingEnabled=true}
  else if(k==='glitch'){const C=p<.5?A:B;x.drawImage(C,0,0,W,H);let sd=(Math.floor(p*24)+1)*7919;const rnd=()=>{sd=(sd*16807)%2147483647;return sd/2147483647};
    for(let i=0;i<Math.round(12*sn);i++){const y=rnd()*H,h=(.015+rnd()*.07)*H,dx=(rnd()-.5)*W*.18*sn;x.drawImage(C,0,y,W,h,dx,y,W,h)}
    x.globalCompositeOperation='screen';x.globalAlpha=.45*sn;x.drawImage(C,W*.015*sn,0,W,H);x.drawImage(C,-W*.015*sn,0,W,H);x.globalCompositeOperation='source-over';
    for(let i=0;i<Math.round(5*sn);i++){x.globalAlpha=.25+.35*rnd();x.fillStyle=rnd()<.5?'#00e5ff':'#ff2bd6';x.fillRect(0,rnd()*H,W,(.004+rnd()*.012)*H)}}
  else{x.drawImage(p<.5?A:B,0,0,W,H)}
  x.globalAlpha=1;x.globalCompositeOperation='source-over'}

/* ---------- Kleine Vorschaubilder der Übergänge (bewegen sich beim Drüberfahren) ---------- */
let veTrSmp=null;
function veTrSamples(){if(veTrSmp)return veTrSmp;const W=96,H=60,a=mk(W,H),b=mk(W,H);let x=a.getContext('2d'),g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,'#1f7a8c');g.addColorStop(1,'#163a5f');x.fillStyle=g;x.fillRect(0,0,W,H);x.fillStyle='#e9f5f2';x.beginPath();x.arc(34,30,13,0,7);x.fill();x.fillStyle='#7fd1b9';x.fillRect(58,14,24,32);
  x=b.getContext('2d');g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,'#f2a65a');g.addColorStop(1,'#c4405b');x.fillStyle=g;x.fillRect(0,0,W,H);x.fillStyle='#fff3d6';x.fillRect(18,16,26,26);x.fillStyle='#ffd166';x.beginPath();x.moveTo(62,44);x.lineTo(74,16);x.lineTo(86,44);x.fill();return veTrSmp={a,b}}
function veTrTile(k,n,on,click){const S=veTrSamples(),b=document.createElement('button');b.type='button';b.className='ve-trt';b.setAttribute('aria-pressed',!!on);b.title=n;const cv=mk(96,60),cx=cv.getContext('2d');veTrComp(cx,S.a,S.b,k,.45,96,60);
  const sp=document.createElement('span');sp.textContent=n;b.append(cv,sp);let raf=0,t0=0;const go=now=>{if(!t0)t0=now;const p=((now-t0)/1400)%1;veTrComp(cx,S.a,S.b,k,p<.15?0:p>.85?1:(p-.15)/.7,96,60);raf=requestAnimationFrame(go)};
  const stop=()=>{cancelAnimationFrame(raf);raf=0;t0=0;veTrComp(cx,S.a,S.b,k,.45,96,60)};b.addEventListener('mouseenter',()=>{if(!raf)raf=requestAnimationFrame(go)});b.addEventListener('mouseleave',stop);b.addEventListener('focus',()=>{if(!raf)raf=requestAnimationFrame(go)});b.addEventListener('blur',stop);b.addEventListener('click',click);return b}

/* ---------- Anwenden ---------- */
/* Ziel: ausgewählter Clip der Hauptspur, sonst der Schnitt am nächsten zum Zeitregler */
function veTrTarget(){const P=VE.p;if(!P||!P.main.length)return null;veLayout();const sel=veFind(VE.sel);if(sel&&P.main.includes(sel))return sel;const c=P.main.slice(1);if(!c.length)return P.main[0];return c.reduce((a,b)=>Math.abs(b._s-VE.t)<Math.abs(a._s-VE.t)?b:a)}
function veTrSet(c,k){if(!c)return;if(!k){delete c.tr}else{const def=(VE_TR.find(x=>x[0]===k)||[])[2]||.6;c.tr={k,d:c.tr&&c.tr.k?c.tr.d:def}}veCommit();veAll()}
function veTrApply(k){const c=veTrTarget();if(!c){toast('Füge zuerst zwei Clips auf der Hauptspur hinzu.');return}veTrSet(c,k);VE.sel=c.id;VE.tool='trans';veTimeline();veProps();veLayout();vePause();veGoto(Math.max(0,c._s-veTrD(c,veTrPrev(c))/2-.3));
  toastAct(tr('Übergang')+': '+tr((VE_TR.find(x=>x[0]===k)||[])[1]||''),'Abspielen',()=>{vePlay()})}
function veTrAll(c){const P=VE.p;veLayout();let n=0;for(const B of P.main.slice(1)){if(veTrPrev(B)){B.tr={...c.tr};n++}}veCommit();veAll();veUndoToast(n+' '+tr(n===1?'Schnitt':'Schnitte')+' '+tr('mit Übergang.'))}
function veLibTrans(box){box.append(Object.assign(document.createElement('p'),{className:'sub',textContent:'Antippen setzt den Übergang an den ausgewählten Clip oder an den Schnitt am Zeitregler. Fahr mit der Maus darüber, um ihn zu sehen.'}));
  const g=document.createElement('div');g.className='ve-trgrid';const T=veTrTarget(),cur=T&&T.tr?T.tr.k:null;for(const[k,n]of VE_TR)g.append(veTrTile(k,n,cur===k,()=>veTrApply(k)));box.append(g)}
function veTransProps(P,c){const s=vSec(P,'Übergang',veTrPrev(c)?'Vom vorherigen Clip zu diesem.':'Davor ist kein Clip: Der Übergang kommt aus dem Hintergrund.');const g=document.createElement('div');g.className='ve-trgrid';
  g.append(veTrTile('','Keiner',!c.tr,()=>veTrSet(c,null)));for(const[k,n]of VE_TR)g.append(veTrTile(k,n,c.tr&&c.tr.k===k,()=>{veTrSet(c,k);vePause();veGoto(Math.max(0,c._s-veTrD(c,veTrPrev(c))/2-.2))}));s.append(g);
  if(c.tr&&c.tr.k){vRange(s,'Dauer',.15,2,.05,()=>c.tr.d,v=>{c.tr.d=v},v=>String(Math.round(v*100)/100).replace('.',',')+' s');const r=document.createElement('div');r.className='btnrow';vBtn(r,'▶ Ansehen',()=>{vePause();veGoto(Math.max(0,c._s-veTrD(c,veTrPrev(c))/2-.4));vePlay()});vBtn(r,'Auf alle Schnitte anwenden',()=>veTrAll(c));s.append(r)}}
