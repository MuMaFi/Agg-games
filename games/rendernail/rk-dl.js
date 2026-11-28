'use strict';
/* ================= Downloads: Rendernail als App für macOS, Windows und Android =================
   Die Dateien baut der Workflow „Rendernail-Apps bauen“ bei jeder Änderung neu und legt sie
   im GitHub-Release „rendernail-app“ ab; die Links hier bleiben dadurch immer gleich. */
const RN_REPO='MuMaFi/Agg-games',RN_TAG='rendernail-app',RN_REL=`https://github.com/${RN_REPO}/releases/download/${RN_TAG}/`;
/* läuft schon als App? (Mac/Windows: rnNative, Android: AGG-Hülle) */
const RN_INAPP=!!window.rnNative||/AGGApp\//.test(navigator.userAgent);
const RN_IC={
  dl:'<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
  mac:'<path d="M15.6 3.2c-.9.1-2 .7-2.6 1.5-.6.7-1 1.7-.9 2.7 1 .1 2-.5 2.6-1.3.6-.8 1-1.8.9-2.9z" fill="currentColor" stroke="none"/><path d="M19.3 16.6c-.5 1.1-.7 1.6-1.3 2.5-.9 1.3-2.1 2.9-3.6 2.9-1.3 0-1.7-.9-3.5-.9s-2.2.9-3.5.9C5.9 22 4.8 20.6 3.9 19.3 1.5 15.8 1.2 11.6 2.7 9.4c1-1.6 2.7-2.5 4.3-2.5s2.6.9 3.9.9 2.1-.9 3.9-.9c1.4 0 2.9.8 4 2.1-3.5 1.9-2.9 6.9.5 7.6z" fill="currentColor" stroke="none"/>',
  win:'<path d="M3 5.2 10.5 4v7.3H3zM11.6 3.8 21 2.5v8.8h-9.4zM3 12.7h7.5V20L3 18.8zM11.6 12.7H21v8.8l-9.4-1.3z" fill="currentColor" stroke="none"/>',
  android:'<path d="M5 9.5h14v8a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 17.5z" fill="currentColor" stroke="none"/><path d="M5.3 8.3a6.7 6.7 0 0 1 13.4 0z" fill="currentColor" stroke="none"/><path d="m7.4 3.3 1.4 2.2M16.6 3.3l-1.4 2.2M3 10.5v5M21 10.5v5M9 19v2.5M15 19v2.5"/>',
  copy:'<rect x="8.5" y="8.5" width="12" height="12" rx="2"/><path d="M15.5 8.5V5.5a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3"/>'};
const RN_APPS={
  mac:{n:'macOS',file:'Rendernail-Mac-AppleChip.zip',title:'Rendernail für macOS',need:'Für Macs mit Apple-Chip (M1 oder neuer)',
    steps:[
      'Lade die ZIP-Datei herunter und öffne sie mit einem Doppelklick. Daraus wird die App „Rendernail“.',
      'Ziehe „Rendernail“ in den Ordner „Programme“ (im Finder links in der Seitenleiste).',
      'Öffne das Terminal: Drücke ⌘ und die Leertaste gleichzeitig, tippe „Terminal“ und drücke Enter. Oder im Finder: Programme → Dienstprogramme → Terminal.',
      {t:'Kopiere diesen Befehl, füge ihn im Terminal mit ⌘ + V ein und drücke Enter. Danach kommt keine Antwort, das ist richtig so.',code:'xattr -cr /Applications/Rendernail.app'},
      'Fertig! Öffne Rendernail im Ordner „Programme“ oder im Launchpad.'],
    more:[
      ['Warum ist der Befehl nötig?','macOS startet Apps aus dem Internet nur ohne Nachfrage, wenn sie bei Apple registriert sind (das kostet 99 € im Jahr). Sonst meldet macOS „Rendernail ist beschädigt“. Der Befehl entfernt nur die Download-Markierung von Rendernail und ändert sonst nichts. Nach einem Update gibst du ihn einfach noch einmal ein.'],
      ['Welchen Chip hat mein Mac?','Klicke oben links auf das Apple-Menü und dann auf „Über diesen Mac“. Steht dort „Chip: Apple M1“ (oder M2, M3, M4 …), passt die App. Steht dort „Prozessor: Intel“, nutze Rendernail einfach hier im Browser.']]},
  win:{n:'Windows',file:'Rendernail-Windows.zip',title:'Rendernail für Windows',need:'Für Windows 10 und 11 (64 Bit)',
    steps:[
      'Lade die ZIP-Datei herunter.',
      'Klicke mit der rechten Maustaste auf die Datei, wähle „Alle extrahieren …“ und dann „Extrahieren“.',
      'Öffne den Ordner „Rendernail“ und doppelklicke auf „Rendernail.exe“.',
      'Erscheint „Der Computer wurde durch Windows geschützt“: Klicke auf „Weitere Informationen“ und dann auf „Trotzdem ausführen“. Das kommt nur beim ersten Start.',
      'Tipp: Rechtsklick auf „Rendernail.exe“ → „Senden an“ → „Desktop (Verknüpfung erstellen)“. Unter Windows 11 findest du das unter „Weitere Optionen anzeigen“.'],
    note:'Unter Windows brauchst du kein Terminal und keinen Befehl.',
    more:[['Warum warnt Windows?','Windows warnt bei Apps, die nicht mit einem gekauften Zertifikat unterschrieben sind. Rendernail ist kostenlos und hat keins. Die App läuft komplett auf deinem PC.']]},
  android:{n:'Android',file:'Rendernail-Android.apk',title:'Rendernail für Android',need:'Für Android 8 oder neuer',
    steps:[
      'Tippe auf dem Handy auf „Herunterladen“. Am Computer: Scanne den QR-Code mit der Kamera deines Handys.',
      'Öffne die heruntergeladene Datei (über die Benachrichtigung oder in der App „Dateien“ unter „Downloads“).',
      'Fragt Android nach „Unbekannte Apps installieren“: Tippe auf „Einstellungen“, schalte „Aus dieser Quelle zulassen“ ein und gehe zurück.',
      'Tippe auf „Installieren“. Warnt Google Play Protect, tippe auf „Weitere Details“ und dann auf „Trotzdem installieren“.'],
    note:'Gespeicherte Bilder und Videos findest du unter „Download/Rendernail“. Schriften, GIFs und die Untertitel-KI brauchen Internet, alles andere geht auch offline.',
    more:[['Und wenn Android APKs bald nicht mehr erlaubt?','Google will das Installieren von Apps außerhalb des Play Stores erschweren. Geht es nicht mehr, öffne Rendernail einfach im Browser (Chrome) und tippe im Menü ⋮ auf „Zum Startbildschirm hinzufügen“. Das funktioniert fast genauso.']]}};

function rnPlatform(){const u=navigator.userAgent;if(/Android/i.test(u))return'android';if(/iPhone|iPad|iPod/.test(u)||(/Macintosh/.test(u)&&navigator.maxTouchPoints>1))return'ios';if(/Mac/.test(u))return'mac';if(/Windows/.test(u))return'win';return'other'}
const RN_DLS={tab:null,info:null,infoP:null};
/* Größe und Datum der Dateien aus dem Release (klappt das nicht, fehlt die Angabe einfach) */
function rnDlInfo(){if(!RN_DLS.infoP)RN_DLS.infoP=fetch(`https://api.github.com/repos/${RN_REPO}/releases/tags/${RN_TAG}`,{headers:{Accept:'application/vnd.github+json'}})
  .then(r=>r.ok?r.json():null).then(j=>{const m={};for(const a of(j&&j.assets)||[])m[a.name]={size:a.size,at:a.updated_at};return RN_DLS.info=m}).catch(()=>RN_DLS.info={});return RN_DLS.infoP}
function rnLoadQR(){return window.qrcode?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement('script');s.src='lib/qrcode.min.js';s.onload=ok;s.onerror=no;document.head.append(s)})}
function rnQR(box,url){rnLoadQR().then(()=>{const q=qrcode(0,'M');q.addData(url);q.make();const n=q.getModuleCount(),m=4,px=4,c=document.createElement('canvas');c.width=c.height=(n+m*2)*px;const x=c.getContext('2d');
  x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.fillStyle='#000';for(let r=0;r<n;r++)for(let k=0;k<n;k++)if(q.isDark(r,k))x.fillRect((k+m)*px,(r+m)*px,px,px);c.setAttribute('role','img');c.setAttribute('aria-label',tr('QR-Code zum Herunterladen'));box.replaceChildren(c)}).catch(()=>{box.remove()})}

function rnDlPanel(box,k){const A=RN_APPS[k],url=RN_REL+A.file,el=(t,c,txt)=>{const e=document.createElement(t);if(c)e.className=c;if(txt!=null)e.textContent=txt;return e};box.replaceChildren();
  const card=el('div','dl-card'),top=el('div','dl-top');top.innerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${RN_IC[k]}</svg>`;
  const tt=el('div','dl-tt');tt.append(el('b',null,A.title),el('span','sub',A.need));const meta=el('span','sub dl-meta');tt.append(meta);top.append(tt);card.append(top);
  const row=el('div','dl-get'),a=el('a','btn primary');a.href=url;a.target='_blank';a.rel='noopener';a.innerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${RN_IC.dl}</svg><span></span>`;a.querySelector('span').textContent='Herunterladen';row.append(a);
  if(k==='android'&&rnPlatform()!=='android'){const qb=el('div','dl-qr');row.append(qb);rnQR(qb,url)}card.append(row);
  rnDlInfo().then(m=>{const f=m&&m[A.file];if(f){const d=new Date(f.at);meta.textContent=Math.max(1,Math.round(f.size/1048576))+' MB · '+d.toLocaleDateString(LANG==='en'?'en-GB':'de-DE')}
    else if(m&&Object.keys(m).length){meta.textContent='Wird gerade gebaut, schau in ein paar Minuten noch einmal vorbei.';a.setAttribute('aria-disabled','true');a.classList.add('off')}});
  card.append(el('h3','dl-h','So installierst du es'));const ol=el('ol','dl-steps');
  for(const s of A.steps){const li=el('li');li.append(el('span',null,typeof s==='string'?s:s.t));if(s.code){const cb=el('div','dl-code'),code=el('code',null,s.code),b=el('button','btn sm');b.type='button';b.innerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${RN_IC.copy}</svg><span></span>`;b.querySelector('span').textContent='Kopieren';
      b.addEventListener('click',async()=>{let ok=false;try{await navigator.clipboard.writeText(s.code);ok=true}catch{try{const r=document.createRange();r.selectNodeContents(code);const sel=getSelection();sel.removeAllRanges();sel.addRange(r);ok=document.execCommand('copy')}catch{}}
        b.querySelector('span').textContent=ok?'Kopiert!':'Markiert, jetzt ⌘ + C';setTimeout(()=>{b.querySelector('span').textContent='Kopieren'},2200)});cb.append(code,b);li.append(cb)}ol.append(li)}
  card.append(ol);if(A.note)card.append(el('p','dl-note',A.note));
  for(const[q,t]of A.more||[]){const d=el('details','dl-more');d.append(el('summary',null,q),el('p',null,t));card.append(d)}
  box.append(card)}

function rnDownloads(){let d=$('#dl-dlg');
  if(!d){d=document.createElement('dialog');d.id='dl-dlg';d.className='setdlg dldlg';d.setAttribute('aria-labelledby','dl-h');
    d.innerHTML='<div class="set-head"><h2 id="dl-h">Downloads</h2><button class="btn ghost sm icon" type="button" aria-label="Schließen">×</button></div><div class="dl-body"></div>';
    d.querySelector('.set-head button').addEventListener('click',()=>d.close());d.addEventListener('click',e=>{if(e.target===d)d.close()});document.body.append(d)}
  const body=d.querySelector('.dl-body'),pf=rnPlatform();body.replaceChildren();
  const intro=document.createElement('p');intro.className='sub';intro.textContent='Rendernail als App: eigenes Fenster, läuft auch offline und ist kostenlos.';body.append(intro);
  if(pf==='ios'){const p=document.createElement('p');p.className='dl-note';p.textContent='Für iPhone und iPad gibt es keine App. Rendernail läuft hier im Browser: Tippe auf „Teilen“ und dann auf „Zum Home-Bildschirm“.';body.append(p)}
  if(!RN_DLS.tab)RN_DLS.tab=RN_APPS[pf]?pf:'mac';
  const seg=document.createElement('div');seg.className='seg dl-tabs';seg.setAttribute('role','tablist');const panel=document.createElement('div');panel.setAttribute('role','tabpanel');
  for(const k of['mac','win','android']){const b=document.createElement('button');b.type='button';b.setAttribute('role','tab');b.setAttribute('aria-pressed',RN_DLS.tab===k);b.setAttribute('aria-selected',RN_DLS.tab===k);
    b.innerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${RN_IC[k]}</svg><span></span>`;b.querySelector('span').textContent=RN_APPS[k].n;
    b.addEventListener('click',()=>{RN_DLS.tab=k;seg.querySelectorAll('button').forEach(x=>{x.setAttribute('aria-pressed',x===b);x.setAttribute('aria-selected',x===b)});rnDlPanel(panel,k)});seg.append(b)}
  body.append(seg,panel);rnDlPanel(panel,RN_DLS.tab);
  const foot=document.createElement('p');foot.className='sub dl-foot';foot.textContent='Projekte im Browser und in der App werden getrennt gespeichert.';body.append(foot);
  if(!d.open)d.showModal()}

{const b=$('#dl-open');if(b){if(RN_INAPP)b.hidden=true;else b.addEventListener('click',rnDownloads)}}
if(RN_INAPP)document.documentElement.classList.add('in-app');
if(!RN_INAPP&&/[?&#]downloads\b/.test(location.search+location.hash))setTimeout(rnDownloads,600);

/* Android-Hülle: Zurück-Taste schließt erst offene Fenster und Leisten, beim Wegschalten hält das Video an */
window.androidZurueck=()=>{const d=document.querySelector('dialog[open]');if(d){d.close();return true}
  const v=document.querySelector('#v-video .ve.lib-open,#v-video .ve.props-open');if(v&&typeof veSheet==='function'){veSheet(null);return true}return false};
window.androidPause=()=>{try{if(typeof VE!=='undefined'&&VE.playing)vePause()}catch{}};
