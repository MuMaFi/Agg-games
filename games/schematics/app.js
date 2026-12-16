/* Schemabau — Oberfläche. */
'use strict';
(function(){
const SB = window.SB;
const $ = id => document.getElementById(id);
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ── Sammlung (sammlung.json: nur Verweise und Fakten, keine Dateien) ── */
const KAT = { trapper: 'YouTuber-Fallen', haus: 'Häuser', bau: 'Bauwerke', statue: 'Statuen', falle: 'Fallen & PvP', farm: 'Farmen', redstone: 'Redstone', deko: 'Deko', fahrzeug: 'Fahrzeuge', sonst: 'Sonstiges' };
const MCMOD_SEITE = slug => `https://www.mc-mod.net/schematics/${slug}/`;
const MCMOD_DL = datei => `https://dl2.mc-mod.net/dl2.php?file=${datei}`;
let SAMMLUNG = [], kat = 'alle', suche = '', sortierung = 'name', zeigeBis = 60, gewaehlt = null;
const zahl = n => n.toLocaleString('de-DE');
const vers = v => (v || '').split('.').map(x => x.padStart(4, '0')).join('.');
/* Suche ohne Rücksicht auf Groß/klein, Umlaute und Bindestriche */
const norm = t => String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, ' ');
/* Ein paar deutsche Suchwörter, damit „Burg“ auch „Castle“ findet */
const WOERTER = { burg: 'castle', schloss: 'castle palace', haus: 'house', haeuser: 'house', hauser: 'house', turm: 'tower', kirche: 'church', tempel: 'temple', statue: 'statue', drache: 'dragon', falle: 'trap', farm: 'farm', eisen: 'iron', gold: 'gold', schiff: 'ship', boot: 'boat', bruecke: 'bridge', brucke: 'bridge', baum: 'tree', garten: 'garden', brunnen: 'fountain', muehle: 'mill', muhle: 'mill', mittelalter: 'medieval', modern: 'modern', zug: 'train', auto: 'car', tuer: 'door', tur: 'door', lager: 'storage', dorf: 'village', insel: 'island', weihnachten: 'christmas', leuchtturm: 'lighthouse', zucker: 'sugar', kuerbis: 'pumpkin', kurbis: 'pumpkin', melone: 'melon' };
function passt(e, w){
  return w.every(x => e.such.includes(x) || (WOERTER[x] && WOERTER[x].split(' ').some(y => e.such.includes(y))));
}
function gefiltert(){
  const w = norm(suche).split(' ').filter(Boolean);
  const r = SAMMLUNG.filter(e => (kat === 'alle' || e.kat === kat) && (!w.length || passt(e, w)));
  if(sortierung === 'klein') r.sort((a, b) => (a.bloecke || 1e9) - (b.bloecke || 1e9));
  else if(sortierung === 'gross') r.sort((a, b) => (b.bloecke || 0) - (a.bloecke || 0));
  else if(sortierung === 'neu') r.sort((a, b) => vers(b.version) < vers(a.version) ? -1 : vers(b.version) > vers(a.version) ? 1 : a.name.localeCompare(b.name));
  return r;
}
function chips(){
  const n = { alle: SAMMLUNG.length };
  for(const e of SAMMLUNG) n[e.kat] = (n[e.kat] || 0) + 1;
  $('chips').innerHTML = ['alle', ...Object.keys(KAT)].filter(k => n[k]).map(k =>
    `<button class="chip" data-kat="${k}" aria-pressed="${k === kat}">${k === 'alle' ? 'Alle' : KAT[k]} <small>${n[k]}</small></button>`).join('');
  for(const c of $('chips').querySelectorAll('.chip')) c.addEventListener('click', () => {
    kat = c.dataset.kat; zeigeBis = 60;
    for(const o of $('chips').querySelectorAll('.chip')) o.setAttribute('aria-pressed', String(o === c));
    liste();
  });
}
function liste(){
  const r = gefiltert();
  $('anzahl').textContent = r.length === 1 ? '1 Bau' : `${zahl(r.length)} Bauten`;
  $('liste').innerHTML = r.slice(0, zeigeBis).map(e => `
    <button class="karte" data-i="${e.i}" aria-current="${e === gewaehlt}">
      <b>${esc(e.name)}</b>
      <div class="von">${e.youtuber ? `Falle von <em>${esc(e.youtuber)}</em> · nachgebaut von ${e.autor ? esc(e.autor) : 'einem Fan'}` : `von <em>${esc(e.autor || 'unbekannt')}</em>`} · ${esc(e.quelle)}</div>
      <div class="fuss"><span class="tag">${KAT[e.kat]}</span>${e.groesse ? `<span class="tag">${esc(e.groesse)}</span>` : ''}${e.bloecke ? `<span class="tag"><b>${zahl(e.bloecke)}</b> Blöcke</span>` : ''}<span class="tag">.${esc(e.format)}</span></div>
    </button>`).join('') || '<p class="klein">Nichts gefunden. Probier ein anderes Wort, auch Englisch hilft (die Namen sind englisch).</p>';
  $('mehr').hidden = r.length <= zeigeBis;
  $('mehr').textContent = `Mehr zeigen (${zahl(r.length - zeigeBis)} weitere)`;
  for(const k of $('liste').querySelectorAll('.karte')) k.addEventListener('click', () => waehle(SAMMLUNG[+k.dataset.i]));
}
$('mehr').addEventListener('click', () => { zeigeBis += 120; liste(); });
let suchZeit = 0;
$('suche').addEventListener('input', e => { clearTimeout(suchZeit); suchZeit = setTimeout(() => { suche = e.target.value; zeigeBis = 60; liste(); }, 120); });
$('sort').addEventListener('change', e => { sortierung = e.target.value; liste(); });
$('seiten').innerHTML = SB.SEITEN.map(s => `<a class="seite" href="${esc(s.url)}" target="_blank" rel="noopener"><b>${esc(s.name)}</b><span>${esc(s.text)}</span></a>`).join('');
fetch('sammlung.json?v=202612161400').then(r => { if(!r.ok) throw new Error(r.status); return r.json(); }).then(j => {
  const F = j.felder;
  SAMMLUNG = j.eintraege.map((z, i) => {
    const e = { i };
    F.forEach((f, k) => { e[f] = z[k]; });
    e.mat = e.mat ? e.mat.split(' ').map(t => { const p = t.lastIndexOf(':'); return { id: t.slice(0, p), n: +t.slice(p + 1) }; }) : [];
    e.quelle = 'mc-mod.net'; e.seite = MCMOD_SEITE(e.slug); e.dl = MCMOD_DL(e.datei);
    e.groesse = `${e.w} × ${e.l} × ${e.h}`;
    e.such = ' ' + norm(`${e.name} ${e.autor} ${KAT[e.kat]} ${e.kat}`) + ' ';
    return e;
  });
  /* Fan-Nachbauten der Trap-YouTuber (quellen.js) vorne dazu */
  const extra = (SB.TRAPPER || []).map(t => Object.assign({}, t, { kat: 'trapper', mat: [], seite: t.url, dl: t.url,
    such: ' ' + norm(`${t.name} ${t.youtuber} ${t.autor} trap falle trapper youtuber`) + ' ' }));
  SAMMLUNG = extra.concat(SAMMLUNG);
  SAMMLUNG.forEach((e, i) => { e.i = i; });
  $('untertitel').textContent = `${zahl(SAMMLUNG.length)} kostenlose Bauten: Fallen von Trap-YouTubern, Häuser, Burgen, Statuen, Farmen und Redstone. Ein Klick zeigt Größe, Blockzahl und Materialliste.`;
  chips(); liste();
}).catch(e => { $('liste').innerHTML = `<p class="klein">Die Sammlung konnte nicht geladen werden (${esc(e.message || e)}).</p>`; });

/* Steckbrief eines Baus: alles, was die Originalseite an Fakten nennt */
let steckText = '';
function waehle(e){
  gewaehlt = e;
  for(const k of $('liste').querySelectorAll('.karte')) k.setAttribute('aria-current', String(+k.dataset.i === e.i));
  $('steck').hidden = false; $('info').hidden = true; $('ohne').hidden = true;
  $('s-zurueck').hidden = !s;
  $('s-name').textContent = e.name;
  $('s-autor').textContent = e.youtuber ? `Falle von ${e.youtuber}, nachgebaut${e.autor ? ' von ' + e.autor : ' von einem Fan'} · auf ${e.quelle}` : `von ${e.autor || 'unbekannt'} · auf ${e.quelle}`;
  $('s-gr').innerHTML = e.groesse ? esc(e.groesse).replace(/ × /g, '×<wbr>') : '–';
  $('s-bl').textContent = e.bloecke ? zahl(e.bloecke) : '–';
  $('s-ar').textContent = e.arten ? zahl(e.arten) : '–';
  $('s-meta').textContent = e.w ? `${KAT[e.kat]} · .${e.format}${e.version ? ' · ab Minecraft ' + e.version : ''} · ${e.w} breit, ${e.l} lang, ${e.h} hoch`
    : `${KAT[e.kat]} · .${e.format} · Nachbau aus einem Video, nicht offiziell vom YouTuber`;
  $('s-quelle').textContent = `Die Datei kommt von ${e.quelle}.`;
  $('s-dl').href = e.dl; $('s-dl').hidden = !!e.youtuber;
  $('s-seite').href = e.seite; $('s-seite').textContent = e.youtuber ? `Zur Seite auf ${e.quelle} ↗` : '3D-Vorschau auf mc-mod.net ↗';
  $('s-seite').classList.toggle('haupt', !!e.youtuber);
  const stapel = n => n >= 64 ? `${Math.floor(n / 64)} Stapel${n % 64 ? ' + ' + n % 64 : ''}` : '';
  /* Wie bei geöffneten Dateien: Blöcke in das umrechnen, was man zum Bauen
     wirklich braucht (Redstone-Leitung → Redstone-Staub, Wandfackel → Fackel …) */
  const zeilen = new Map();
  for(const m of e.mat){
    let it = null;
    try { it = SB.itemFuer(SB.zerlege('minecraft:' + m.id)); } catch(x){ it = { id: m.id, name: SB.name(m.id), n: 1 }; }
    if(!it || !it.n) continue;
    const alt = zeilen.get(it.id) || { id: it.id, block: m.id, name: it.name, n: 0 };
    alt.n += m.n * it.n; zeilen.set(it.id, alt);
  }
  const reihen = [...zeilen.values()].sort((a, b) => b.n - a.n);
  $('s-mat').innerHTML = reihen.map(m => {
    let bild = '';
    try {
      const b = modelle && modelle.fuer('minecraft:' + m.block);
      if(b && (b.oben || b.seite)) bild = kachelCanvas(b, true).toDataURL();
    } catch(x){ /* dann ohne Bild */ }
    return `<li>${bild ? `<img alt="" src="${bild}">` : '<i class="ohnebild"></i>'}<span>${esc(m.name)}</span><span class="n">${zahl(m.n)}${stapel(m.n) ? `<small>${stapel(m.n)}</small>` : ''}</span></li>`;
  }).join('') || `<li>${e.youtuber ? 'Die Seite nennt keine Materialliste. Öffne die Datei hier, dann rechnet der Betrachter sie aus.' : 'Keine Angaben'}</li>`;
  steckText = `${e.name} (${e.quelle})\n` + reihen.map(m => `${m.n}× ${m.name}${stapel(m.n) ? ' (' + stapel(m.n) + ')' : ''}`).join('\n');
  if(!s){
    $('leer').querySelector('h3').textContent = e.name;
    $('leer').querySelector('p').textContent = `${e.groesse ? e.groesse + ' Blöcke groß' : 'Größe unbekannt'}${e.bloecke ? ', ' + zahl(e.bloecke) + ' Blöcke' : ''}. Hol dir die Datei bei ${e.quelle} und zieh sie hierher: dann siehst du den Bau in 3D und Ebene für Ebene.`;
    $('leerDl').href = e.youtuber ? e.seite : e.dl; $('leerDl').textContent = `Download bei ${e.quelle} ↗`; $('leerDl').hidden = false;
  }
  if(window.matchMedia('(max-width:980px)').matches) $('steck').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
$('s-kopieren').addEventListener('click', async () => {
  const k = $('s-kopieren');
  try { await navigator.clipboard.writeText(steckText); k.textContent = 'Kopiert ✓'; }
  catch(e){ k.textContent = 'Geht nicht'; }
  setTimeout(() => { k.textContent = 'Kopieren'; }, 1600);
});
$('s-zurueck').addEventListener('click', () => { $('steck').hidden = true; $('info').hidden = !s; });

/* ── Betrachter ─────────────────────────────────────────────────── */
let ansicht = null, s = null, modus = '3d', ebeneY = 0, nur = false;
let paket = null, atlas = null, modelle = null;

/* ── Sperre: ohne Minecraft-Texturen von Mojang geht es nicht los ── */
function torStatus(text, anteil){
  $('torText').textContent = text;
  $('torBalken').hidden = false;
  $('torBalken').firstElementChild.style.width = Math.round((anteil || 0) * 100) + '%';
}
function torFehler(e){
  $('torBalken').hidden = true;
  $('torText').textContent = '';
  $('torFehler').hidden = false;
  $('torFehler').textContent = (e && e.message) || String(e);
  $('torLos').disabled = false; $('torDatei').disabled = false;
}
async function installiere(weg){
  $('torLos').disabled = true; $('torDatei').disabled = true; $('torFehler').hidden = true;
  try { await start(await weg(torStatus)); }
  catch(e){ torFehler(e); }
}
$('torLos').addEventListener('click', () => installiere(SB.mc.vonMojang));
$('torDatei').addEventListener('click', () => $('jar').click());
$('jar').addEventListener('change', e => {
  const f = e.target.files[0]; e.target.value = '';
  if(f) installiere(st => SB.mc.ausDatei(f, st));
});

async function start(p){
  paket = p;
  SB.setzeNamen(paket.namen);
  $('tor').hidden = false;
  torStatus('Texturen werden vorbereitet …', 0);
  atlas = await SB.baueAtlas(paket, f => torStatus('Texturen werden vorbereitet …', f));
  try { ansicht = SB.Ansicht($('gl'), paket, atlas); }
  catch(e){
    /* Kein WebGL (abgeschaltet, Sperrmodus, Treiber …): dann zeichnet die
       Canvas-Ansicht. Sie braucht ein frisches Canvas, denn eines, das
       schon WebGL versucht hat, gibt keinen 2D-Kontext mehr her. */
    console.warn('WebGL nicht nutzbar, nehme Canvas-Ansicht:', e);
    const alt = $('gl'), neu = document.createElement('canvas');
    neu.id = 'gl'; alt.replaceWith(neu);
    ansicht = SB.Ansicht2D(neu, paket, atlas);
  }
  modelle = ansicht.modelle;
  $('mcVersion').textContent = 'Minecraft ' + paket.version;
  $('tor').hidden = true;
  document.body.classList.add('bereit');
  zuletzt();
}
$('mcNeu').addEventListener('click', async ev => {
  ev.preventDefault();
  if(!confirm('Die gespeicherten Minecraft-Texturen löschen und neu von Mojang laden?')) return;
  await SB.mc.entfernen().catch(() => {});
  location.reload();
});
(async () => {
  let p = null;
  try { p = await SB.mc.holen(); } catch(e){ /* kein Speicher: dann eben neu laden */ }
  if(p) start(p).catch(torFehler);
  else { $('tor').hidden = false; $('torWahl').hidden = false; }
})();

function zeigen(neu){
  s = neu;
  $('leer').hidden = true;
  $('info').hidden = false; $('ohne').hidden = true; $('steck').hidden = true;
  $('modus').hidden = false; $('ebenen').hidden = false; $('kamera').hidden = modus !== '3d';
  $('name').textContent = s.name || 'Schematic';
  $('autor').textContent = s.autor ? 'von ' + s.autor : '';
  let n = 0;
  for(let i = 0; i < s.daten.length; i++) if(s.daten[i]) n++;
  $('z-gr').textContent = `${s.w}×${s.l}×${s.h}`;
  $('z-bl').textContent = n.toLocaleString('de-DE');
  $('z-eb').textContent = s.h;
  const r = $('ebene'); r.max = s.h - 1; r.value = s.h - 1; ebeneY = s.h - 1;
  nur = false; $('nur').checked = false;
  ebenenText();
  material();
  if(ansicht) ansicht.setze(s);
  if(modus === 'plan') plan();
}
function ebenenText(){ $('ebeneText').textContent = s ? `Ebene ${ebeneY + 1}/${s.h}` : 'Ebene'; }

$('ebene').addEventListener('input', e => {
  ebeneY = +e.target.value; ebenenText();
  if(ansicht) ansicht.ebene(ebeneY, nur);
  if(modus === 'plan') plan();
});
$('nur').addEventListener('change', e => { nur = e.target.checked; if(ansicht) ansicht.ebene(ebeneY, nur); });
$('kamera').addEventListener('click', () => ansicht && ansicht.zuruecksetzen());
for(const b of document.querySelectorAll('#modus button')) b.addEventListener('click', () => {
  modus = b.dataset.m;
  for(const o of document.querySelectorAll('#modus button')) o.setAttribute('aria-pressed', String(o === b));
  $('plan').hidden = modus !== 'plan'; $('gl').style.visibility = modus === 'plan' ? 'hidden' : '';
  $('kamera').hidden = modus !== '3d';
  if(modus === 'plan'){
    /* Im Bauplan fängt man unten an */
    if(ebeneY === s.h - 1 && s.h > 1){ ebeneY = 0; $('ebene').value = 0; ebenenText(); if(ansicht) ansicht.ebene(0, nur); }
    plan();
  } else if(ansicht) ansicht.groesse();
});

/* ── Bauplan: eine Ebene von oben ───────────────────────────────── */
const PFEIL = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] };
const bildCache = new Map();
/* Kachel für einen Block (Draufsicht), mit Tönung wie im Spiel */
function kachelCanvas(b, seite){
  const tex = seite ? (b.seite || b.oben) : b.oben;
  const farbe = SB.getoent(b.id) ? SB.toenung(b.id, b.p) : null;
  const key = tex + (farbe ? '|' + farbe.join(',') : '');
  let c = bildCache.get(key);
  if(!c){ c = atlas.kachel(tex, farbe); bildCache.set(key, c); }
  return c;
}
/* Draufsicht eines Blocks: alle nach oben zeigenden Flächen des Modells,
   von unten nach oben, jede mit ihrer eigenen UV-Drehung */
function draufsicht(ctx, b, px, py, zelle){
  const k = zelle / 16;
  if(b.fluessig){ ctx.drawImage(kachelCanvas(b), px, py, zelle, zelle); return; }
  const oben = b.flaechen.filter(f => f.dir === 'up').sort((a, c) => a.pos[0][1] - c.pos[0][1]);
  if(!oben.length){ const e = Math.round(zelle * .2); ctx.drawImage(kachelCanvas(b), px + e, py + e, zelle - 2 * e, zelle - 2 * e); return; }
  for(const f of oben){
    const farbe = f.tint && SB.getoent(b.id) ? SB.toenung(b.id, b.p) : null;
    const key = f.tex + (farbe ? '|' + farbe.join(',') : '');
    let bild = bildCache.get(key);
    if(!bild){ bild = atlas.kachel(f.tex, farbe); bildCache.set(key, bild); }
    /* Affine Abbildung Texturpixel (u,v) → Bildschirm (x,z) aus drei Ecken */
    const [p0, p1, , p3] = f.pos, [t0, t1, , t3] = f.uv;
    const du1 = t1[0] - t0[0], dv1 = t1[1] - t0[1], du3 = t3[0] - t0[0], dv3 = t3[1] - t0[1];
    const det = du1 * dv3 - du3 * dv1;
    if(Math.abs(det) < 1e-6) continue;
    const dx1 = (p1[0] - p0[0]) * k, dz1 = (p1[2] - p0[2]) * k, dx3 = (p3[0] - p0[0]) * k, dz3 = (p3[2] - p0[2]) * k;
    const a = (dx1 * dv3 - dx3 * dv1) / det, c = (dx3 * du1 - dx1 * du3) / det;
    const bb = (dz1 * dv3 - dz3 * dv1) / det, d = (dz3 * du1 - dz1 * du3) / det;
    const e = px + p0[0] * k - a * t0[0] - c * t0[1], g = py + p0[2] * k - bb * t0[0] - d * t0[1];
    const xs = f.pos.map(q => q[0]), zs = f.pos.map(q => q[2]);
    ctx.save();
    ctx.beginPath();
    ctx.rect(px + Math.min(...xs) * k, py + Math.min(...zs) * k, (Math.max(...xs) - Math.min(...xs)) * k, (Math.max(...zs) - Math.min(...zs)) * k);
    ctx.clip();
    ctx.transform(a, bb, c, d, e, g);
    ctx.drawImage(bild, 0, 0);
    ctx.restore();
  }
}
let planGeo = null;
function plan(){
  const cv = $('plan');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = cv.clientWidth, H = cv.clientHeight;
  if(!W || !H || !s) return;
  cv.width = W * dpr; cv.height = H * dpr;
  const ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, W, H);
  const rand = 34;
  const zelle = Math.max(4, Math.min(48, Math.floor(Math.min((W - rand * 2) / s.w, (H - rand * 2) / s.l))));
  const x0 = Math.round((W - zelle * s.w) / 2), y0 = Math.round((H - zelle * s.l) / 2);
  planGeo = { x0, y0, zelle };
  const pal = s.palette.map(st => modelle.fuer(st));
  const zeichne = (y, alpha) => {
    ctx.globalAlpha = alpha;
    for(let z = 0; z < s.l; z++) for(let x = 0; x < s.w; x++){
      const v = s.daten[x + z * s.w + y * s.w * s.l];
      if(!v) continue;
      const b = pal[v];
      if(b.luft || !b.oben) continue;
      draufsicht(ctx, b, x0 + x * zelle, y0 + z * zelle, zelle);
      const f = b.p.facing;
      if(alpha === 1 && zelle >= 12 && f){
        const cx = x0 + x * zelle + zelle / 2, cy = y0 + z * zelle + zelle / 2;
        ctx.strokeStyle = '#fff'; ctx.fillStyle = '#111'; ctx.lineWidth = 2.5;
        ctx.font = `700 ${Math.round(zelle * .42)}px ${getComputedStyle(document.body).fontFamily}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const zeichen = PFEIL[f] ? '' : f === 'up' ? '▲' : f === 'down' ? '▼' : '';
        if(PFEIL[f]){
          const [dx, dy] = PFEIL[f], L = zelle * .28;
          ctx.beginPath(); ctx.moveTo(cx - dx * L, cy - dy * L); ctx.lineTo(cx + dx * L, cy + dy * L);
          ctx.moveTo(cx + dx * L + (-dy - dx) * L * .5, cy + dy * L + (dx - dy) * L * .5); ctx.lineTo(cx + dx * L, cy + dy * L);
          ctx.lineTo(cx + dx * L + (dy - dx) * L * .5, cy + dy * L + (-dx - dy) * L * .5);
          ctx.stroke(); ctx.strokeStyle = '#111'; ctx.lineWidth = 1.2; ctx.stroke();
        } else if(zeichen){ ctx.strokeText(zeichen, cx, cy); ctx.fillText(zeichen, cx, cy); }
      }
    }
    ctx.globalAlpha = 1;
  };
  if(ebeneY > 0) zeichne(ebeneY - 1, .18);
  zeichne(ebeneY, 1);
  /* Raster */
  ctx.strokeStyle = 'rgba(17,17,17,.12)'; ctx.lineWidth = 1;
  ctx.beginPath();
  for(let x = 0; x <= s.w; x++){ ctx.moveTo(x0 + x * zelle + .5, y0); ctx.lineTo(x0 + x * zelle + .5, y0 + s.l * zelle); }
  for(let z = 0; z <= s.l; z++){ ctx.moveTo(x0, y0 + z * zelle + .5); ctx.lineTo(x0 + s.w * zelle, y0 + z * zelle + .5); }
  ctx.stroke();
  ctx.fillStyle = '#5a615a'; ctx.font = '700 12px ' + getComputedStyle(document.body).fontFamily;
  ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
  ctx.fillText('N ↑', x0 + s.w * zelle / 2, y0 - 8);
}
window.addEventListener('resize', () => { if(modus === 'plan') plan(); });

$('plan').addEventListener('pointermove', e => {
  const t = $('tipp');
  if(!planGeo || !s){ t.hidden = true; return; }
  const r = e.target.getBoundingClientRect();
  const x = Math.floor((e.clientX - r.left - planGeo.x0) / planGeo.zelle), z = Math.floor((e.clientY - r.top - planGeo.y0) / planGeo.zelle);
  if(x < 0 || z < 0 || x >= s.w || z >= s.l){ t.hidden = true; return; }
  const v = s.daten[x + z * s.w + ebeneY * s.w * s.l];
  if(!v){ t.hidden = true; return; }
  const st = s.palette[v], zz = SB.zerlege(st);
  const props = Object.keys(zz.props).filter(k => k !== 'waterlogged' && k !== 'power').map(k => `${k}: ${zz.props[k]}`).join('\n');
  t.textContent = `${SB.name(zz.id)}\n${zz.id}${props ? '\n' + props : ''}`;
  t.style.left = (e.clientX - r.left) + 'px'; t.style.top = (e.clientY - r.top) + 'px';
  t.hidden = false;
});
$('plan').addEventListener('pointerleave', () => { $('tipp').hidden = true; });

/* ── Materialliste ──────────────────────────────────────────────── */
let materialText = '';
function material(){
  const zaehl = new Map(), pal = s.palette.map(st => SB.itemFuer(SB.zerlege(st)));
  const je = new Uint32Array(s.palette.length);
  for(let i = 0; i < s.daten.length; i++) je[s.daten[i]]++;
  pal.forEach((it, k) => {
    if(!it || !k || !it.n) return;
    const alt = zaehl.get(it.id) || { name: it.name, id: it.id, n: 0, state: s.palette[k] };
    alt.n += it.n * je[k];
    zaehl.set(it.id, alt);
  });
  const reihen = [...zaehl.values()].sort((a, b) => b.n - a.n);
  const stapel = n => n >= 64 ? `${Math.floor(n / 64)} Stapel${n % 64 ? ' + ' + n % 64 : ''}` : '';
  $('mat').innerHTML = reihen.map(r => {
    const b = modelle.fuer(r.state);
    const bildUrl = (b.oben || b.seite) ? kachelCanvas(b, true).toDataURL() : '';
    return `<li>${bildUrl ? `<img alt="" src="${bildUrl}">` : '<i class="ohnebild"></i>'}<span>${esc(r.name)}</span><span class="n">${r.n.toLocaleString('de-DE')}${stapel(r.n) ? `<small>${stapel(r.n)}</small>` : ''}</span></li>`;
  }).join('') || '<li>Leer</li>';
  materialText = `${s.name}\n` + reihen.map(r => `${r.n}× ${r.name}${stapel(r.n) ? ' (' + stapel(r.n) + ')' : ''}`).join('\n');
}
$('kopieren').addEventListener('click', async () => {
  const k = $('kopieren');
  try { await navigator.clipboard.writeText(materialText); k.textContent = 'Kopiert ✓'; }
  catch(e){ k.textContent = 'Geht nicht'; }
  setTimeout(() => { k.textContent = 'Kopieren'; }, 1600);
});

/* ── Export ─────────────────────────────────────────────────────── */
for(const b of document.querySelectorAll('[data-fmt]')) b.addEventListener('click', () => {
  if(!s) return;
  const f = b.dataset.fmt;
  const daten = f === 'litematic' ? SB.formate.alsLitematic(s) : f === 'schem' ? SB.formate.alsSchem(s) : SB.formate.alsNbt(s);
  const blob = new Blob([daten], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = (s.name || 'schematic').replace(/[\\/:*?"<>|]+/g, '_') + '.' + f;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
});

/* ── Öffnen ─────────────────────────────────────────────────────── */
async function oeffne(datei, merken){
  $('lade').hidden = false;
  for(const f of document.querySelectorAll('.mitte .fehler')) f.remove();
  try {
    const neu = await SB.formate.lies(datei);
    if(!neu.w || !neu.h || !neu.l) throw new Error('Die Schematic ist leer.');
    zeigen(neu);
    if(merken !== false) merke(datei).catch(() => {});
  } catch(e){
    $('buehne').insertAdjacentHTML('beforebegin', `<div class="fehler">Konnte „${esc(datei.name)}“ nicht öffnen: ${esc(e.message || e)}</div>`);
  } finally { $('lade').hidden = true; }
}
$('oeffnen').addEventListener('click', () => $('datei').click());
$('oeffnen2').addEventListener('click', () => $('datei').click());
$('datei').addEventListener('change', e => { const f = e.target.files[0]; if(f) oeffne(f); e.target.value = ''; });
const buehne = $('buehne');
buehne.addEventListener('dragover', e => { e.preventDefault(); $('leer').classList.add('ziehen'); });
buehne.addEventListener('dragleave', () => $('leer').classList.remove('ziehen'));
buehne.addEventListener('drop', e => {
  e.preventDefault(); $('leer').classList.remove('ziehen');
  const f = e.dataTransfer.files[0]; if(f) oeffne(f);
});

/* ── Zuletzt geöffnet (bleibt im Browser, IndexedDB) ────────────── */
function db(){
  return new Promise((ok, nein) => {
    if(!window.indexedDB) return nein(new Error('kein IndexedDB'));
    const r = indexedDB.open('schemabau', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('dateien', { keyPath: 'name' });
    r.onsuccess = () => ok(r.result); r.onerror = () => nein(r.error);
  });
}
async function merke(datei){
  if(datei.size > 8e6) return;
  const d = await db();
  const bytes = await datei.arrayBuffer();
  await new Promise((ok, nein) => {
    const tx = d.transaction('dateien', 'readwrite');
    tx.objectStore('dateien').put({ name: datei.name, bytes, zeit: Date.now() });
    tx.oncomplete = ok; tx.onerror = () => nein(tx.error);
  });
  zuletzt();
}
async function alle(){
  const d = await db();
  return new Promise((ok, nein) => {
    const r = d.transaction('dateien').objectStore('dateien').getAll();
    r.onsuccess = () => ok(r.result.sort((a, b) => b.zeit - a.zeit)); r.onerror = () => nein(r.error);
  });
}
async function zuletzt(){
  try {
    const liste = await alle();
    const d = await db();
    const tx = d.transaction('dateien', 'readwrite');
    for(const alt of liste.slice(8)) tx.objectStore('dateien').delete(alt.name);
    const zeigen = liste.slice(0, 8);
    $('zuletztBox').hidden = !zeigen.length;
    $('zuletzt').innerHTML = zeigen.map((e, k) => `<button data-k="${k}">${esc(e.name)} <small>· ${new Date(e.zeit).toLocaleDateString('de-DE')}</small></button>`).join('');
    for(const b of $('zuletzt').querySelectorAll('button')) b.addEventListener('click', () => {
      const e = zeigen[+b.dataset.k];
      oeffne({ name: e.name, arrayBuffer: async () => e.bytes }, false);
    });
  } catch(e){ /* privater Modus o. ä.: dann eben ohne */ }
}
})();
