'use strict';
/* HUSS HUSS HUSS — eine 60-Sekunden-Geschichte mit Klötzchen-Figuren.
   Alles hier ist eine reine Funktion der Zeit: zeichne(t) malt genau das Bild für Sekunde t.
   Dadurch läuft die Vorschau synchron zum Ton und der Export ist Bild für Bild exakt. */
const ZP = window.ZEITPLAN, T = THREE;
const W = 1080, H = 1920, BPS = ZP.bpm / 60;
const TAU = Math.PI * 2, PI = Math.PI;

/* ---------- kleine Helfer ---------- */
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = k => (k = clamp(k), k * k * (3 - 2 * k));
const easeOut = k => 1 - Math.pow(1 - clamp(k), 3);
const beat = t => t * BPS;
const hop = t => Math.abs(Math.sin(beat(t) * PI));          // 0..1 im Takt
const mats = new Map();
function M(c, o = {}) {
  const k = c + JSON.stringify(o);
  if (!mats.has(k)) mats.set(k, new T.MeshStandardMaterial(Object.assign({ color: c, roughness: .75, metalness: 0 }, o)));
  return mats.get(k);
}
function glow(c, op = 1) { return new T.MeshBasicMaterial({ color: c, transparent: op < 1, opacity: op, toneMapped: false }); }
function box(w, h, d, mat, x = 0, y = 0, z = 0, p) {
  const m = new T.Mesh(new T.BoxGeometry(w, h, d), typeof mat === 'string' ? M(mat) : mat);
  m.position.set(x, y, z); if (p) p.add(m); return m;
}
function zyl(rt, rb, h, mat, x = 0, y = 0, z = 0, p, seg = 20) {
  const m = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg), typeof mat === 'string' ? M(mat) : mat);
  m.position.set(x, y, z); if (p) p.add(m); return m;
}
function leinwand(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.anisotropy = 4; return t; }
const FONT = '"Luckiest Guy", "Arial Black", Impact, sans-serif';
function schild(text, { w = 1024, h = 256, farbe = '#ff3df2', groesse = 150, glut = 40, bg = null, rand = null } = {}) {
  return leinwand(w, h, (x) => {
    if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); }
    if (rand) { x.strokeStyle = rand; x.lineWidth = 14; x.strokeRect(10, 10, w - 20, h - 20); }
    x.font = `${groesse}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.shadowColor = farbe; x.shadowBlur = glut; x.fillStyle = farbe;
    for (let i = 0; i < (glut ? 3 : 1); i++) x.fillText(text, w / 2, h / 2 + groesse * .06);
    if (glut) { x.shadowBlur = 0; x.fillStyle = '#fff'; x.globalAlpha = .75; x.fillText(text, w / 2, h / 2 + groesse * .06); }
  });
}
function ebene(tex, w, h, x = 0, y = 0, z = 0, p, opt = {}) {
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial(Object.assign({ map: tex, transparent: true, toneMapped: false }, opt)));
  m.position.set(x, y, z); if (p) p.add(m); return m;
}
function sprite(tex, s, p) { const m = new T.Sprite(new T.SpriteMaterial({ map: tex, toneMapped: false })); m.scale.set(s[0], s[1], 1); if (p) p.add(m); return m; }

/* ---------- Renderer ---------- */
const glc = document.createElement('canvas');
const R = new T.WebGLRenderer({ canvas: glc, antialias: true, preserveDrawingBuffer: true });
/* Farben bleiben so, wie sie im Code stehen (keine sRGB-Umrechnung, die alles blass macht) */
const scene = new T.Scene();
const cam = new T.PerspectiveCamera(50, W / H, .1, 500);
const fuell = new T.PointLight('#fff2e6', .3, 0); cam.add(fuell); scene.add(cam);   // Fülllicht von vorn, damit Gesichter nie im Dunkeln sind
let RW = W, RH = H;
function aufloesung(f) { RW = Math.round(W * f); RH = Math.round(H * f); R.setPixelRatio(1); R.setSize(RW, RH, false); }
aufloesung(.5);

/* ---------- Himmel ---------- */
const himmel = {
  nacht: leinwand(8, 512, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#050816'); g.addColorStop(.55, '#1a1450'); g.addColorStop(1, '#4a1f6e'); x.fillStyle = g; x.fillRect(0, 0, w, h); }),
  abend: leinwand(8, 512, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2a1d5c'); g.addColorStop(.5, '#a24a8a'); g.addColorStop(.8, '#ff8a5c'); g.addColorStop(1, '#ffc16b'); x.fillStyle = g; x.fillRect(0, 0, w, h); }),
  dunkel: new T.Color('#07040e'),
  zimmer: new T.Color('#120f22'),
};

/* ---------- Gesichter ---------- */
const gesichter = new Map();
function gesicht(haut, art) {
  const k = haut + art;
  if (gesichter.has(k)) return gesichter.get(k);
  const tex = leinwand(256, 256, (x) => {
    x.fillStyle = haut; x.fillRect(0, 0, 256, 256);
    const auge = (cx, zu) => {
      x.fillStyle = '#1b1b1b';
      if (zu) { x.lineWidth = 9; x.lineCap = 'round'; x.strokeStyle = '#1b1b1b'; x.beginPath(); x.arc(cx, 118, 17, PI * 1.1, PI * 1.9); x.stroke(); return; }
      x.beginPath(); x.ellipse(cx, 118, 15, art === 'schock' ? 24 : 21, 0, 0, TAU); x.fill();
      x.fillStyle = '#fff'; x.beginPath(); x.arc(cx + 5, 110, 5.5, 0, TAU); x.fill();
    };
    const zu = art === 'genuss' || art === 'schlaf';
    auge(90, zu); auge(166, zu);
    x.strokeStyle = '#1b1b1b'; x.lineCap = 'round'; x.lineWidth = 9;
    const braue = (cx, a) => { x.beginPath(); x.moveTo(cx - 20, 84 + a); x.lineTo(cx + 20, 84 - a); x.stroke(); };
    if (art === 'grummel') { braue(90, -7); braue(166, 7); }
    if (art === 'traurig') { braue(90, 8); braue(166, -8); }
    if (art === 'schock') { braue(90, 3); braue(166, -3); }
    x.lineWidth = 8;
    x.beginPath();
    if (art === 'froh' || art === 'genuss') { x.arc(128, 160, 34, PI * .15, PI * .85); x.stroke(); }
    else if (art === 'lachen') { x.fillStyle = '#3a1010'; x.arc(128, 158, 38, 0, PI); x.closePath(); x.fill(); x.fillStyle = '#fff'; x.fillRect(100, 158, 56, 10); }
    else if (art === 'traurig') { x.arc(128, 205, 30, PI * 1.2, PI * 1.8); x.stroke(); }
    else if (art === 'grummel') { x.moveTo(108, 190); x.lineTo(150, 186); x.stroke(); }
    else if (art === 'schock') { x.fillStyle = '#3a1010'; x.ellipse(128, 190, 16, 22, 0, 0, TAU); x.fill(); }
    else if (art === 'schlaf') { x.fillStyle = '#3a1010'; x.ellipse(128, 186, 9, 11, 0, 0, TAU); x.fill(); }
    else if (art === 'cool') { x.moveTo(104, 184); x.quadraticCurveTo(140, 196, 160, 172); x.stroke(); }
    if (art !== 'schock' && art !== 'grummel') { x.fillStyle = 'rgba(255,110,110,.35)'; x.beginPath(); x.ellipse(62, 160, 16, 10, 0, 0, TAU); x.ellipse(194, 160, 16, 10, 0, 0, TAU); x.fill(); }
  });
  const m = new T.MeshStandardMaterial({ map: tex, roughness: .7 });
  gesichter.set(k, m); return m;
}

/* ---------- Figuren ---------- */
function figur(o = {}) {
  const haut = o.haut || '#f6c89a';
  const g = new T.Group(), hip = new T.Group(); hip.position.y = 2; g.add(hip);
  const schatten = new T.Mesh(new T.CircleGeometry(1.5, 24), new T.MeshBasicMaterial({ color: 0, transparent: true, opacity: .35, depthWrite: false }));
  schatten.rotation.x = -PI / 2; schatten.position.y = .03; g.add(schatten);
  box(2, 2, 1, o.shirt || '#3b82f6', 0, 1, 0, hip);
  if (o.streifen) box(2.02, .3, 1.02, o.streifen, 0, 1.2, 0, hip);
  if (o.kette) { const k = new T.Mesh(new T.TorusGeometry(.5, .05, 6, 24, PI), M('#ffd34d', { metalness: .9, roughness: .3 })); k.rotation.z = PI; k.position.set(0, 1.95, .52); hip.add(k); }
  const kopf = new T.Group(); kopf.position.y = 2.02; hip.add(kopf);
  const hm = M(haut);
  const kk = new T.Mesh(new T.BoxGeometry(1.6, 1.5, 1.5), [hm, hm, hm, hm, gesicht(haut, o.gesicht || 'froh'), hm]);
  kk.position.y = .75; kopf.add(kk);
  if (o.haar) {
    box(1.68, .36, 1.58, o.haar, 0, 1.55, -.02, kopf); box(1.68, 1.05, .3, o.haar, 0, 1.05, -.66, kopf);
    if (o.lang) { box(1.7, 1.9, .34, o.haar, 0, .55, -.72, kopf); box(.22, 1.4, 1.2, o.haar, .86, .75, -.1, kopf); box(.22, 1.4, 1.2, o.haar, -.86, .75, -.1, kopf); }
    else box(.2, .5, 1.1, o.haar, .82, 1.25, -.15, kopf), box(.2, .5, 1.1, o.haar, -.82, 1.25, -.15, kopf);
  }
  if (o.muetze) { box(1.72, .5, 1.62, o.muetze, 0, 1.72, 0, kopf); box(1.5, .1, .85, o.muetze, 0, 1.5, 1.15, kopf); box(.3, .12, .3, o.muetze, 0, 2.02, 0, kopf); }
  if (o.beanie) { box(1.72, .62, 1.62, o.beanie, 0, 1.75, 0, kopf); box(1.74, .2, 1.64, '#ffffff', 0, 1.45, 0, kopf); }
  const brille = new T.Group(); brille.position.set(0, .86, .78); kopf.add(brille);
  const bm = M('#0c0c0c', { roughness: .15, metalness: .6 });
  box(.62, .36, .08, bm, -.38, 0, 0, brille); box(.62, .36, .08, bm, .38, 0, 0, brille); box(1.7, .1, .08, bm, 0, .14, 0, brille);
  box(.14, .05, .02, glow('#ffffff', .8), -.5, .08, .05, brille); box(.14, .05, .02, glow('#ffffff', .8), .26, .08, .05, brille);
  brille.visible = !!o.brille;
  const kh = new T.Group(); kopf.add(kh); kh.visible = !!o.kopfhoerer;
  { const bg = new T.Mesh(new T.TorusGeometry(.92, .1, 8, 24, PI), M('#222')); bg.position.y = .8; kh.add(bg);
    zyl(.36, .36, .26, '#111', .9, .75, 0, kh).rotation.z = PI / 2; zyl(.36, .36, .26, '#111', -.9, .75, 0, kh).rotation.z = PI / 2;
    zyl(.24, .24, .28, '#ff2d55', .92, .75, 0, kh).rotation.z = PI / 2; zyl(.24, .24, .28, '#ff2d55', -.92, .75, 0, kh).rotation.z = PI / 2; }
  const arm = (s) => {
    const a = new T.Group(); a.position.set(s * 1.5, 1.92, 0); hip.add(a);
    if (o.langarm) box(1, 1.82, 1, o.shirt || '#3b82f6', 0, -.91, 0, a);
    else { box(1.02, .85, 1.02, o.shirt || '#3b82f6', 0, -.42, 0, a); box(.96, 1.05, .96, hm, 0, -1.35, 0, a); }
    if (o.langarm) box(.96, .2, .96, hm, 0, -1.92, 0, a);
    const hand = new T.Group(); hand.position.y = -1.95; a.add(hand);
    return { a, hand };
  };
  const L = arm(1), Rr = arm(-1);
  const bein = (s) => { const b = new T.Group(); b.position.set(s * .5, 0, 0); hip.add(b); box(.98, 1.85, 1, o.hose || '#24324a', 0, -.92, 0, b); box(1, .3, 1.15, o.schuh || '#1d1d1d', 0, -1.85, .06, b); return b; };
  const bL = bein(1), bR = bein(-1);
  const f = { g, hip, kopf, kk, haut, armL: L.a, armR: Rr.a, handL: L.hand, handR: Rr.hand, beinL: bL, beinR: bR, brille, kh, schatten, art: o.gesicht || 'froh' };
  f.gesicht = (a) => { if (a !== f.art) { f.art = a; kk.material[4] = gesicht(haut, a); } };
  return f;
}
function becher(f) { const c = zyl(.32, .24, .62, '#e0262b', 0, 0, .25); zyl(.33, .33, .06, '#ffffff', 0, .3, 0, c); f.handL.add(c); f.becher = c; return c; }
function grund(f) {
  f.hip.position.set(0, 2, 0); f.hip.rotation.set(0, 0, 0); f.kopf.rotation.set(0, 0, 0);
  for (const a of [f.armL, f.armR, f.beinL, f.beinR]) a.rotation.set(0, 0, 0);
  f.g.visible = true; f.schatten.visible = true;
}
/* Arm heben: s=+1 linker Arm (bei +x), wert in Radiant von „hängt“ bis „ganz oben“ (PI) */
function seit(f, links, wert) { (links ? f.armL : f.armR).rotation.z = (links ? 1 : -1) * wert; }
function vor(f, links, wert) { (links ? f.armL : f.armR).rotation.x = -wert; }
function becherGerade(f) { if (f.becher) { f.becher.rotation.x = -f.armL.rotation.x; f.becher.rotation.z = -f.armL.rotation.z; } }

/* Tanzbewegungen — alle nur von t abhängig */
function tanz(f, t, s = 0, stil = 0, kraft = 1) {
  grund(f);
  const b = beat(t) + s * .37, h = Math.abs(Math.sin(b * PI)) * kraft;
  if (stil === 0) {            // hüpfen, Becher hoch
    f.hip.position.y = 2 + h * .7;
    seit(f, true, 2.5 + Math.sin(b * PI) * .25); vor(f, true, .3);
    seit(f, false, .4 + h * .5); vor(f, false, .5 * h);
    f.beinL.rotation.x = -h * .35; f.beinR.rotation.x = h * .2;
    f.kopf.rotation.z = Math.sin(b * PI) * .15; f.kopf.rotation.x = -.1;
  } else if (stil === 1) {     // Arme pumpen
    f.hip.position.y = 2 + h * .35;
    const w = Math.sin(b * PI * 2) > 0;
    seit(f, true, w ? 2.9 : 1.2); seit(f, false, w ? 1.2 : 2.9);
    f.hip.rotation.y = Math.sin(b * PI) * .25; f.kopf.rotation.x = -h * .25;
  } else if (stil === 2) {     // seitlich wippen
    f.hip.position.x = Math.sin(b * PI) * .45; f.hip.position.y = 2 + h * .25;
    f.hip.rotation.z = Math.sin(b * PI) * .12;
    vor(f, true, 1 + Math.sin(b * PI) * .5); vor(f, false, 1 - Math.sin(b * PI) * .5);
    f.kopf.rotation.z = -Math.sin(b * PI) * .2;
  } else {                     // beide Arme hoch und springen
    f.hip.position.y = 2 + h * .9;
    seit(f, true, 2.8 + Math.sin(b * TAU) * .2); seit(f, false, 2.8 - Math.sin(b * TAU) * .2);
    f.beinL.rotation.x = -h * .5; f.beinR.rotation.x = -h * .5;
    f.kopf.rotation.x = -.15;
  }
  becherGerade(f);
}
function gehen(f, t, tempo = 1) {
  grund(f); const s = Math.sin(t * 7 * tempo);
  f.beinL.rotation.x = s * .6; f.beinR.rotation.x = -s * .6; f.armL.rotation.x = -s * .5; f.armR.rotation.x = s * .5;
  f.hip.position.y = 2 + Math.abs(Math.cos(t * 7 * tempo)) * .12; becherGerade(f);
}
function stehen(f, t, s = 0) {
  grund(f); f.hip.position.y = 2 + Math.sin(t * 2 + s) * .03; f.armL.rotation.z = .06; f.armR.rotation.z = -.06;
  f.kopf.rotation.y = Math.sin(t * .9 + s) * .08; becherGerade(f);
}
function sitzen(f, t, haltung = 'kinn') {
  grund(f); f.hip.position.y = 1.05; f.beinL.rotation.x = -1.35; f.beinR.rotation.x = -1.35;
  if (haltung === 'kinn') {     // Kopf auf die Hand gestützt, gelangweilt
    f.hip.rotation.x = .28; f.beinL.rotation.x = -1.35 - .28; f.beinR.rotation.x = -1.35 - .28;
    f.armR.rotation.x = -2.35; f.armR.rotation.z = .25; f.kopf.rotation.z = -.22; f.kopf.rotation.x = .05;
    f.armL.rotation.x = -.9; f.armL.rotation.z = .05;
  }
  f.schatten.visible = false;
}

/* ---------- Stücke für die Sets ---------- */
function haus(p, x, z, w, h, farbe, dach, fensterFarbe, r) {
  const g = new T.Group(); g.position.set(x, 0, z); p.add(g);
  box(w, h, 8, farbe, 0, h / 2, 0, g);
  const d = new T.Mesh(new T.ConeGeometry(w * .75, 3.5, 4), M(dach)); d.rotation.y = PI / 4; d.position.y = h + 1.75; d.scale.z = 8 / (w * 1.05); g.add(d);
  const fm = glow(fensterFarbe);
  for (let ix = 0; ix < Math.floor(w / 3.2); ix++) for (let iy = 0; iy < Math.floor(h / 4); iy++) {
    if (r() < .25) continue;
    box(1.6, 2, .1, fm, -w / 2 + 2 + ix * 3.2, 2.6 + iy * 4, 4.02, g);
  }
  box(2, 3.4, .1, M('#3a2516'), w / 2 - 2.2, 1.7, 4.03, g);
  return g;
}
function lichterkette(p, a, b, n, sag, farben) {
  const geo = new T.SphereGeometry(.14, 8, 6), list = [];
  for (let i = 0; i <= n; i++) {
    const k = i / n, m = new T.Mesh(geo, glow(farben[i % farben.length]));
    m.position.set(lerp(a[0], b[0], k), lerp(a[1], b[1], k) - Math.sin(k * PI) * sag, lerp(a[2], b[2], k)); p.add(m); list.push(m);
  }
  return list;
}
function laterne(p, x, z, farbe = '#ffd27a') {
  zyl(.15, .2, 9, '#2a2a33', x, 4.5, z, p); box(1.6, .3, .5, '#2a2a33', x + .6, 9, z, p);
  const kopf = box(.9, .25, .5, glow(farbe), x + 1.1, 8.8, z, p);
  const l = new T.PointLight(farbe, 1.6, 26, 1.6); l.position.set(x + 1.1, 8.3, z); p.add(l);
  const kegel = new T.Mesh(new T.ConeGeometry(3.2, 8.5, 24, 1, true), new T.MeshBasicMaterial({ color: farbe, transparent: true, opacity: .07, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
  kegel.position.set(x + 1.1, 4.5, z); p.add(kegel);
  return l;
}
function baum(p, x, z, s = 1, gruen = '#2f8a3e') {
  zyl(.35 * s, .45 * s, 3 * s, '#6b4226', x, 1.5 * s, z, p, 8);
  box(3.2 * s, 2.4 * s, 3.2 * s, gruen, x, 4 * s, z, p); box(2.2 * s, 1.4 * s, 2.2 * s, gruen, x, 5.6 * s, z, p);
}
function pflanze(p, x, y, z, s = 1) {
  const g = new T.Group(); g.position.set(x, y, z); g.scale.setScalar(s); p.add(g);
  zyl(.55, .4, .9, '#c4622d', 0, .45, 0, g, 12); zyl(.58, .58, .14, '#a94f22', 0, .9, 0, g, 12);
  const blaetter = [];
  for (let i = 0; i < 5; i++) {
    const b = new T.Group(); b.position.y = .9; b.rotation.y = i / 5 * TAU; g.add(b);
    const bl = box(.35, 1.5, .1, '#3bbf55', 0, .7, 0, b); bl.rotation.x = .45; blaetter.push(b);
  }
  const brille = new T.Group(); brille.position.set(0, 1.75, .35); g.add(brille);
  box(.32, .2, .05, '#0c0c0c', -.2, 0, 0, brille); box(.32, .2, .05, '#0c0c0c', .2, 0, 0, brille); box(.75, .05, .05, '#0c0c0c', 0, .08, 0, brille);
  brille.visible = false;
  return { g, blaetter, brille };
}
function zuschauer(seed, n, bereich, opts = {}) {
  const r = rng(seed), list = [];
  const shirts = ['#ff4d6d', '#ffd23f', '#3ec1d3', '#8f5cff', '#2ecc71', '#ff8c42', '#f72585', '#4361ee', '#111111', '#ffffff'];
  const haare = ['#2b1b10', '#5a3a1e', '#e8c36a', '#111', '#a0522d', '#d7d7d7', '#ff7bb0'];
  const haeute = ['#f6c89a', '#e8b07f', '#c68c5c', '#8d5a3b', '#f9d9b9'];
  const hosen = ['#24324a', '#2f3e2b', '#3c3c3c', '#6d8fbf', '#111'];
  for (let i = 0; i < n; i++) {
    const lang = r() < .4, art = r();
    const f = figur({
      shirt: shirts[Math.floor(r() * shirts.length)], hose: hosen[Math.floor(r() * hosen.length)], haut: haeute[Math.floor(r() * haeute.length)],
      haar: haare[Math.floor(r() * haare.length)], lang, brille: r() < .2, beanie: !lang && art < .15 ? shirts[Math.floor(r() * 9)] : null,
      gesicht: r() < .5 ? 'lachen' : 'froh', langarm: r() < .3,
    });
    f.g.position.set(lerp(bereich[0], bereich[1], r()), 0, lerp(bereich[2], bereich[3], r()));
    f.g.rotation.y = (r() - .5) * .9; f.seed = r() * 10; f.stil = Math.floor(r() * 4);
    if (opts.becher && r() < .6) becher(f);
    list.push(f);
  }
  list.sort((a, b) => a.g.position.z - b.g.position.z);
  return list;
}
function ben() { return figur({ shirt: '#f2f2f2', hose: '#2c3e66', haar: '#5a3416', muetze: '#e0262b', gesicht: 'grummel', schuh: '#e8e8e8' }); }

/* ---------- Konfetti ---------- */
function konfetti(p, n, bereich) {
  const geo = new T.PlaneGeometry(.28, .16), mat = new T.MeshBasicMaterial({ side: T.DoubleSide, toneMapped: false });
  const im = new T.InstancedMesh(geo, mat, n), r = rng(99), farben = ['#ff3d6e', '#ffd23f', '#3ec1d3', '#8f5cff', '#2ecc71', '#ffffff'];
  const d = [];
  for (let i = 0; i < n; i++) { d.push([lerp(bereich[0], bereich[1], r()), lerp(bereich[2], bereich[3], r()), r() * 30, .8 + r() * 1.4, r() * 10, r() * 3]); im.setColorAt(i, new T.Color(farben[i % farben.length])); }
  p.add(im); const o = new T.Object3D();
  im.zeit = (t) => {
    for (let i = 0; i < n; i++) {
      const [x, z, y0, v, ph, sw] = d[i];
      o.position.set(x + Math.sin(t * sw + ph) * .6, 20 - ((y0 + t * v * 2.4) % 22), z);
      o.rotation.set(t * 3 + ph, t * 2 + ph, ph); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
  };
  return im;
}

/* =================================================================
   SETS
   ================================================================= */
const SETS = {};
function neuesSet(name) { const g = new T.Group(); g.visible = false; scene.add(g); SETS[name] = { g }; return SETS[name]; }

/* --- Stadt bei Nacht --- */
{
  const S = neuesSet('stadt'), g = S.g, r = rng(3);
  g.add(new T.HemisphereLight('#8a7dff', '#1a1030', .55));
  const mond = new T.DirectionalLight('#b9b4ff', .5); mond.position.set(-10, 20, 10); g.add(mond);
  box(140, .1, 14, '#262833', 0, -.05, 0, g);                          // Straße
  for (let x = -60; x < 60; x += 6) box(2.6, .02, .3, glow('#d9d2a0', .6), x, .02, 0, g);
  box(140, .5, 8, '#6d6d78', 0, .25, 11, g); box(140, .5, .3, '#9a9aa6', 0, .27, 7.05, g);   // Gehweg + Bordstein
  box(140, .5, 6, '#6d6d78', 0, .25, -10, g);
  box(160, .1, 60, '#1d3322', 0, -.06, -40, g);
  const farben = ['#6e4bd8', '#3a6fd8', '#d8476e', '#2f9e8f', '#d89a3a'];
  for (let i = 0; i < 9; i++) haus(g, -40 + i * 10 + r() * 2, -18 - r() * 3, 8.5, 7 + r() * 6, farben[i % 5], '#2a2140', i % 2 ? '#ffd27a' : '#ff8bd8', r);
  const neon = ebene(schild('HUSSHAUSEN', { farbe: '#ff4df0', groesse: 170 }), 13, 3.25, -2, 13.5, -13.8, g);
  S.neon = neon;
  const kl = ['#ffde59', '#ff5ea8', '#5ee7ff', '#9dff6b'];
  S.kette = [...lichterkette(g, [-22, 9, -6], [0, 9, -6], 24, 1.5, kl), ...lichterkette(g, [0, 9, -6], [22, 9, -6], 24, 1.5, kl)];
  laterne(g, 7, 9.5);
  const p1 = new T.PointLight('#ff4df0', 2.2, 40, 1.6); p1.position.set(-8, 6, -2); g.add(p1);
  const p2 = new T.PointLight('#3ad7ff', 2, 40, 1.6); p2.position.set(9, 6, 0); g.add(p2);
  S.lichter = [p1, p2];
  S.leute = zuschauer(11, 16, [-13, 13, -5, 3.5], { becher: true });
  for (const f of S.leute) { g.add(f.g); f.heim = f.g.position.clone(); f.heimR = f.g.rotation.y; }
  S.ben = ben(); S.ben.g.position.set(1.2, .5, 8.1); g.add(S.ben.g);
  // Handy + Nachrichtenblase für Ben
  const handy = box(.55, .95, .08, '#111', 0, .1, .55); const bild = box(.47, .84, .02, glow('#7ab8ff'), 0, 0, .05, handy);
  S.handy = handy; S.ben.handL.add(handy); handy.visible = false;
  S.blase = sprite(schild('0 NEW MESSAGES', { w: 1024, h: 300, farbe: '#ffffff', groesse: 120, glut: 0, bg: '#2a2a3a', rand: '#ff3d6e' }), [5.2, 1.52], g);
  S.blase.visible = false;
  // Einladungen über den Köpfen
  const brief = leinwand(256, 256, (x) => {
    x.fillStyle = '#fff'; x.strokeStyle = '#222'; x.lineWidth = 10; x.beginPath(); x.roundRect(20, 60, 216, 140, 18); x.fill(); x.stroke();
    x.beginPath(); x.moveTo(24, 66); x.lineTo(128, 140); x.lineTo(232, 66); x.stroke();
    x.fillStyle = '#ff2d55'; x.beginPath(); x.moveTo(128, 178); x.bezierCurveTo(70, 140, 100, 100, 128, 128); x.bezierCurveTo(156, 100, 186, 140, 128, 178); x.fill();
  });
  S.briefe = S.leute.map(f => { const s = sprite(brief, [1.6, 1.6], g); s.visible = false; return s; });
}

/* --- Park am Abend --- */
{
  const S = neuesSet('park'), g = S.g, r = rng(5);
  g.add(new T.HemisphereLight('#ffc6a0', '#4a3060', .8));
  const sonne = new T.DirectionalLight('#ffb07a', 1.1); sonne.position.set(-15, 10, 8); g.add(sonne);
  box(160, .1, 120, '#4f9a45', 0, -.05, -20, g);
  box(5, .06, 120, '#c9a77a', 0, 0, -20, g).rotation.y = .35;
  for (let i = 0; i < 18; i++) { const x = (r() - .5) * 70, z = -10 - r() * 40; if (Math.abs(x) < 4) continue; baum(g, x, z, .9 + r() * .7, ['#2f8a3e', '#3c9d48', '#26733a'][i % 3]); }
  baum(g, -11, 2, 1.3); baum(g, 12, -1, 1.1);
  // Bank
  const bank = new T.Group(); bank.position.set(0, 0, 4); g.add(bank);
  box(7, .3, 1.6, '#8a5a32', 0, 1.25, 0, bank); box(7, 1.2, .25, '#8a5a32', 0, 2.1, -.75, bank);
  for (const x of [-3.1, 3.1]) box(.3, 1.25, 1.4, '#333', x, .62, 0, bank);
  laterne(g, -5, 3, '#ffe2a8');
  S.ben = ben(); S.ben.g.position.set(-1.5, .25, 4.2); g.add(S.ben.g);
  S.pflanze = pflanze(g, 1.6, 1.4, 4.1, 1.1);
  // Freundespaare
  S.paare = [];
  const z = zuschauer(21, 6, [-8, 8, -6, 0]);
  for (let i = 0; i < 3; i++) {
    const a = z[i * 2], b = z[i * 2 + 1];
    const x = -7 + i * 7, zz = -2 - (i % 2) * 3;
    a.g.position.set(x - 1.6, 0, zz); b.g.position.set(x + 1.6, 0, zz); a.g.rotation.y = PI / 2 - .3; b.g.rotation.y = -PI / 2 + .3;
    g.add(a.g); g.add(b.g); S.paare.push([a, b, i]);
  }
  S.herzen = [];
  const herz = leinwand(128, 128, (x) => { x.fillStyle = '#ff3d6e'; x.beginPath(); x.moveTo(64, 112); x.bezierCurveTo(-10, 60, 30, 0, 64, 38); x.bezierCurveTo(98, 0, 138, 60, 64, 112); x.fill(); });
  for (let i = 0; i < 9; i++) { const s = sprite(herz, [.9, .9], g); S.herzen.push(s); }
}

/* --- Club --- */
{
  const S = neuesSet('club'), g = S.g, r = rng(8);
  g.add(new T.HemisphereLight('#5a3aff', '#100820', .35));
  box(60, 20, .5, '#0d0a18', 0, 10, -14, g); box(.5, 20, 40, '#0d0a18', -16, 10, 0, g); box(.5, 20, 40, '#0d0a18', 16, 10, 0, g);
  box(60, .1, 60, '#0a0a12', 0, -.06, 0, g);
  S.fliesen = [];
  for (let ix = -5; ix <= 5; ix++) for (let iz = -4; iz <= 4; iz++) {
    const m = box(2.3, .06, 2.3, new T.MeshBasicMaterial({ color: '#222', toneMapped: false }), ix * 2.45, 0, iz * 2.45, g); m.ix = ix; m.iz = iz; S.fliesen.push(m);
  }
  const kugel = new T.Mesh(new T.IcosahedronGeometry(1.4, 2), new T.MeshPhongMaterial({ color: '#cfd6e6', specular: '#ffffff', shininess: 120, flatShading: true }));
  kugel.position.set(0, 13, -2); g.add(kugel); zyl(.04, .04, 6, '#666', 0, 17, -2, g); S.kugel = kugel;
  S.strahlen = [];
  const sf = ['#ff3df2', '#3ad7ff', '#ffe14d', '#7dff6b', '#ff5a3d'];
  for (let i = 0; i < 6; i++) {
    const k = new T.Mesh(new T.ConeGeometry(1.6, 22, 16, 1, true), new T.MeshBasicMaterial({ color: sf[i % 5], transparent: true, opacity: .14, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
    k.geometry.translate(0, -11, 0); const h = new T.Group(); h.position.set(-12 + i * 4.8, 17, -10); h.add(k); g.add(h); S.strahlen.push(h);
  }
  S.lichter = sf.slice(0, 3).map((c, i) => { const l = new T.PointLight(c, 2.5, 40, 1.5); l.position.set(-8 + i * 8, 9, 4); g.add(l); return l; });
  // DJ-Pult mit DJ
  box(8, 2.6, 2.2, '#1b1b26', 0, 1.3, -9, g); box(8.1, .3, .1, glow('#ff3df2'), 0, 2.2, -7.88, g);
  S.dj = figur({ shirt: '#111', haar: '#111', kopfhoerer: true, gesicht: 'cool', brille: true, kette: true }); S.dj.g.position.set(0, 0, -10.6); g.add(S.dj.g);
  S.leute = zuschauer(31, 18, [-11, 11, -5, 7]); for (const f of S.leute) g.add(f.g);
}

/* --- Bens Zimmer --- */
{
  const S = neuesSet('zimmer'), g = S.g;
  g.add(new T.HemisphereLight('#8f86c9', '#20172e', .55));
  box(30, .2, 30, '#8a5f3c', 0, -.1, 0, g);
  box(30, 18, .3, '#3b3f6e', 0, 9, -6, g); box(.3, 18, 30, '#353964', -9, 9, 0, g);
  // Fenster mit Mond und Party draußen
  const fenster = leinwand(512, 512, (x) => {
    const gr = x.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#0b1030'); gr.addColorStop(1, '#4a1f6e'); x.fillStyle = gr; x.fillRect(0, 0, 512, 512);
    x.fillStyle = '#fff8d0'; x.beginPath(); x.arc(380, 120, 46, 0, TAU); x.fill();
    const r = rng(4); for (let i = 0; i < 9; i++) { x.fillStyle = ['#2a2140', '#33285a'][i % 2]; const h = 120 + r() * 200; x.fillRect(i * 60 - 10, 512 - h, 58, h); for (let k = 0; k < 6; k++) { x.fillStyle = r() < .5 ? '#ffd27a' : '#ff8bd8'; x.fillRect(i * 60 + 4 + (k % 2) * 24, 512 - h + 16 + Math.floor(k / 2) * 40, 14, 20); } }
    x.strokeStyle = '#d8d8e8'; x.lineWidth = 18; x.strokeRect(0, 0, 512, 512); x.beginPath(); x.moveTo(256, 0); x.lineTo(256, 512); x.moveTo(0, 256); x.lineTo(512, 256); x.stroke();
  });
  S.fenster = ebene(fenster, 6, 6, 4, 8.5, -5.8, g, { transparent: false });
  S.fensterLicht = new T.PointLight('#ff6ad5', .8, 18, 1.8); S.fensterLicht.position.set(4, 8, -3); g.add(S.fensterLicht);
  const poster = leinwand(256, 360, (x) => { x.fillStyle = '#111'; x.fillRect(0, 0, 256, 360); x.font = `110px ${FONT}`; x.textAlign = 'center'; x.fillStyle = '#ffde59'; x.fillText('DJ', 128, 150); x.font = `48px ${FONT}`; x.fillStyle = '#ff3df2'; x.fillText('SOMEDAY', 128, 230); x.strokeStyle = '#ff3df2'; x.lineWidth = 8; x.strokeRect(10, 10, 236, 340); });
  ebene(poster, 2.6, 3.6, -3.2, 9.5, -5.8, g, { transparent: false });
  // Bett
  box(5, 1.4, 8, '#5a4030', -6, .7, 0, g); box(4.8, .6, 7.8, '#e9e3f5', -6, 1.6, 0, g); box(4.8, .65, 4, '#5f7cd8', -6, 1.65, 1.8, g); box(3, .6, 1.6, '#ffffff', -6, 2.1, -2.8, g);
  // Tisch mit Pizzakarton und Lampe
  box(6, .3, 3, '#a8784b', 2, 4, -3.6, g); for (const [x, z] of [[-.7, -4.8], [4.7, -4.8], [-.7, -2.4], [4.7, -2.4]]) box(.25, 4, .25, '#7a5533', x, 2, z, g);
  const karton = new T.Group(); karton.position.set(2, 4.25, -3.2); g.add(karton);
  const kt = leinwand(256, 256, (x) => { x.fillStyle = '#c99a5f'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#d6292d'; x.beginPath(); x.arc(128, 128, 80, 0, TAU); x.fill(); x.fillStyle = '#fff'; x.font = `52px ${FONT}`; x.textAlign = 'center'; x.fillText('PIZZA', 128, 146); });
  const deckel = new T.Mesh(new T.BoxGeometry(2.4, .22, 2.4), [M('#c99a5f'), M('#c99a5f'), new T.MeshStandardMaterial({ map: kt }), M('#c99a5f'), M('#c99a5f'), M('#c99a5f')]);
  karton.add(deckel); S.karton = deckel;
  zyl(.35, .45, .2, '#222', 4.3, 4.25, -4.2, g); zyl(.06, .06, 1.8, '#222', 4.3, 5.1, -4.2, g); zyl(.2, .6, .6, '#ffd27a', 4.1, 6, -3.9, g).rotation.z = .5;
  const lampe = new T.PointLight('#ffcf7a', 1.4, 14, 1.6); lampe.position.set(3.6, 5.8, -3); g.add(lampe);
  S.ben = ben(); S.ben.g.position.set(1.4, 0, -.9); S.ben.kh.visible = true; g.add(S.ben.g);
  S.notenTex = leinwand(128, 128, (x) => { x.fillStyle = '#ffde59'; x.font = `100px ${FONT}`; x.textAlign = 'center'; x.fillText('♪', 64, 100); });
  S.noten = [0, 1, 2, 3].map(() => sprite(S.notenTex, [.8, .8], g));
}

/* --- Mias Party --- */
{
  const S = neuesSet('mia'), g = S.g, r = rng(12);
  S.hemi = new T.HemisphereLight('#8a7dff', '#1a1030', .5); g.add(S.hemi);
  box(120, .1, 80, '#1f3d26', 0, -.05, 0, g);
  haus(g, 0, -22, 30, 12, '#e9d7c0', '#5a2d3e', '#ffd27a', rng(2));
  S.neon = ebene(schild("MIA'S PARTY", { farbe: '#ff4df0', groesse: 160 }), 14, 3.5, 0, 14.5, -17.8, g);
  haus(g, -32, -26, 14, 9, '#6e4bd8', '#2a2140', '#ff8bd8', r); haus(g, 32, -26, 14, 10, '#3a6fd8', '#2a2140', '#ffd27a', r);
  // Bühne
  box(16, 1.2, 7, '#2a2238', 0, .6, -11, g);
  const pult = new T.Group(); pult.position.set(0, 1.2, -9.6); g.add(pult);
  box(6, 2.4, 1.6, '#16121f', 0, 1.2, 0, pult); box(6.1, .25, .1, glow('#3ad7ff'), 0, 2.1, .82, pult);
  for (const x of [-1.6, 1.6]) { zyl(.65, .65, .12, '#0c0c0c', x, 2.47, 0, pult, 24); zyl(.2, .2, .14, '#e0262b', x, 2.5, 0, pult, 12); }
  S.pult = pult;
  const kein = leinwand(256, 160, (x) => { x.fillStyle = '#fffbe6'; x.fillRect(0, 0, 256, 160); x.strokeStyle = '#222'; x.lineWidth = 8; x.strokeRect(4, 4, 248, 152); x.font = `72px ${FONT}`; x.textAlign = 'center'; x.fillStyle = '#e0262b'; x.fillText('NO DJ', 128, 106); });
  S.keinDJ = ebene(kein, 2.2, 1.375, 0, 1.4, .86, pult, { transparent: false });
  for (const x of [-6.2, 6.2]) { const sp = box(2.4, 5, 2.2, '#111', x, 3.7, -11, g); for (const y of [-1.2, .9]) { const c = zyl(.8, .8, .1, '#2a2a2a', 0, y, 1.12, sp, 20); c.rotation.x = PI / 2; } }
  // Lichttraverse
  box(18, .4, .4, '#444', 0, 9.5, -11, g); for (const x of [-8.8, 8.8]) box(.4, 9.5, .4, '#444', x, 4.75, -11, g);
  S.strahlen = [];
  const sf = ['#ff3df2', '#3ad7ff', '#ffe14d', '#7dff6b', '#ff5a3d'];
  for (let i = 0; i < 5; i++) {
    const k = new T.Mesh(new T.ConeGeometry(2, 20, 16, 1, true), new T.MeshBasicMaterial({ color: sf[i], transparent: true, opacity: .13, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
    k.geometry.translate(0, -10, 0); const h = new T.Group(); h.position.set(-7 + i * 3.5, 9.3, -11); h.add(k); g.add(h); S.strahlen.push(h);
  }
  S.lichter = [new T.PointLight('#ff3df2', 2, 45, 1.5), new T.PointLight('#3ad7ff', 2, 45, 1.5), new T.PointLight('#ffe14d', 1.4, 40, 1.5)];
  S.lichter[0].position.set(-9, 8, -2); S.lichter[1].position.set(9, 8, -2); S.lichter[2].position.set(0, 8, 6); S.lichter.forEach(l => g.add(l));
  const kl = ['#ffde59', '#ff5ea8', '#5ee7ff', '#9dff6b'];
  S.kette = [...lichterkette(g, [-20, 10, -16], [-8.8, 9.6, -11], 14, 1.2, kl), ...lichterkette(g, [8.8, 9.6, -11], [20, 10, -16], 14, 1.2, kl), ...lichterkette(g, [-20, 10, 6], [20, 10, 6], 40, 2.2, kl)];
  S.spot = new T.SpotLight('#fff3d6', 0, 40, .28, .5, 1.2); S.spot.position.set(0, 22, 8); g.add(S.spot); g.add(S.spot.target);
  S.spotKegel = new T.Mesh(new T.ConeGeometry(4.2, 22, 24, 1, true), new T.MeshBasicMaterial({ color: '#fff3d6', transparent: true, opacity: .1, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
  g.add(S.spotKegel);
  S.leute = zuschauer(41, 20, [-12, 12, -5, 6], { becher: true }); for (const f of S.leute) g.add(f.g);
  S.mia = figur({ shirt: '#ff7bb0', hose: '#6d8fbf', haar: '#e8c36a', lang: true, gesicht: 'lachen' }); S.mia.g.position.set(-2.5, 0, 3); g.add(S.mia.g); S.leute.push(S.mia);
  for (const f of S.leute) f.heim = f.g.position.clone();
  S.ben = ben(); g.add(S.ben.g);
  S.pflanze = pflanze(pult, 2.4, 2.4, .2, .8);
  S.konfetti = konfetti(g, 260, [-14, 14, -8, 8]);
}

/* =================================================================
   SHOTS — jede Einstellung setzt ihre Figuren, Lichter und die Kamera
   ================================================================= */
const blick = new T.Vector3();
function kamera(pos, ziel, fov = 50) { cam.position.set(...pos); blick.set(...ziel); cam.fov = fov; }
function fahrt(p, a, b, za, zb, fa = 50, fb = fa) {
  const k = ease(p);
  kamera([lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)], [lerp(za[0], zb[0], k), lerp(za[1], zb[1], k), lerp(za[2], zb[2], k)], lerp(fa, fb, k));
}
function schauZu(f, ziel) { f.g.rotation.y = Math.atan2(ziel[0] - f.g.position.x, ziel[2] - f.g.position.z); }
function kettenFunkeln(list, t) { list.forEach((m, i) => { m.scale.setScalar(.8 + .4 * Math.abs(Math.sin(t * 2 + i))); }); }

const SHOTS = {
  strasse: { set: 'stadt', bg: 'nacht', run(t, lt, p) {
    const S = SETS.stadt; S.ben.g.visible = false; S.handy.visible = false; S.blase.visible = false;
    S.leute.forEach(f => tanz(f, t, f.seed, f.stil)); S.briefe.forEach(b => b.visible = false);
    kettenFunkeln(S.kette, t); S.lichter[0].intensity = 1.8 + hop(t) * 1.2;
    fahrt(p, [0, 13, 26], [0, 8, 19], [0, 5, -4], [0, 4, -2], 52, 48);
  } },
  bordstein: { set: 'stadt', bg: 'nacht', run(t, lt, p) {
    const S = SETS.stadt; S.handy.visible = false; S.blase.visible = false; S.briefe.forEach(b => b.visible = false);
    S.leute.forEach(f => tanz(f, t, f.seed, f.stil)); kettenFunkeln(S.kette, t);
    const b = S.ben; b.g.position.set(1.2, .5, 8.1); b.g.rotation.y = -.15; sitzen(b, t); b.gesicht('grummel'); b.brille.visible = false;
    // Seufzer
    b.hip.position.y = 1.05 + Math.sin(lt * 2.2) * .03;
    fahrt(p, [3.2, 4.4, 22], [2.4, 4.2, 19.5], [.9, 3.7, 6], [1, 3.7, 6], 44, 42);
  } },
  freunde: { set: 'park', bg: 'abend', run(t, lt, p) {
    const S = SETS.park; S.ben.g.visible = false; S.pflanze.g.visible = false;
    S.paare.forEach(([a, b, i]) => {
      const zeit = lt * BPS + i * .7, phase = (zeit % 2) / 2;
      for (const [f, s] of [[a, 1], [b, -1]]) {
        grund(f); f.gesicht('lachen');
        f.hip.position.y = 2 + Math.abs(Math.sin(zeit * PI)) * .4;
        if (i === 0) { const hoch = phase > .4 && phase < .7; seit(f, s < 0, hoch ? 2.6 : 1); vor(f, s < 0, .3); }          // High Five
        else if (i === 1) { vor(f, true, 1.4); vor(f, false, 1.4); seit(f, true, -.35); seit(f, false, -.35); f.hip.rotation.x = .1; }  // Umarmung
        else { vor(f, s < 0, 1.5 + Math.sin(zeit * PI) * .2); f.kopf.rotation.z = Math.sin(zeit * PI) * .15; }                  // Faust
      }
      const x0 = -7 + i * 7, zz = -2 - (i % 2) * 3, nah = i === 1 ? 1.05 : 1.55;
      a.g.position.set(x0 - nah, 0, zz); b.g.position.set(x0 + nah, 0, zz);
    });
    S.herzen.forEach((h, k) => { const i = k % 3, x0 = -7 + i * 7, zz = -2 - (i % 2) * 3, u = (lt * .8 + k * .33) % 1; h.visible = true; h.position.set(x0 + Math.sin(k * 3 + lt * 2) * .8, 6.2 + u * 3.5, zz); h.material.opacity = 1 - u; h.scale.setScalar(.6 + u * .6); });
    fahrt(p, [0, 7, 21], [0, 6, 17], [0, 3.5, -2], [0, 3.6, -2.5], 52, 50);
  } },
  pflanze: { set: 'park', bg: 'abend', run(t, lt, p) {
    const S = SETS.park; S.paare.forEach(([a, b]) => { a.g.visible = b.g.visible = false; }); S.herzen.forEach(h => h.visible = false);
    S.pflanze.g.visible = true; S.pflanze.brille.visible = false;
    const b = S.ben; grund(b); sitzen(b, t, 'gerade'); b.g.rotation.y = 0; b.hip.position.y = 1.15;
    // hält die Hand zum High Five hin … die Pflanze macht nichts
    const k = ease((lt - .3) / .6);
    seit(b, true, lerp(.1, 2.5, k)); vor(b, true, lerp(0, .4, k));
    b.kopf.rotation.y = lerp(0, .7, k); b.gesicht(lt > 2.2 ? 'traurig' : 'froh');
    if (lt > 2.2) { b.kopf.rotation.y = lerp(.7, 0, ease((lt - 2.2) / .4)); b.kopf.rotation.x = .18; }
    S.pflanze.blaetter.forEach((bl, i) => { bl.rotation.z = Math.sin(t * 1.5 + i) * .04; });
    fahrt(p, [0, 4.4, 19], [0, 4.2, 16.5], [0, 3.6, 4], [0, 3.6, 4], 44, 42);
  } },
  club: { set: 'club', bg: 'dunkel', run(t, lt, p) {
    const S = SETS.club, b = beat(t), bi = Math.floor(b);
    S.leute.forEach(f => { tanz(f, t, f.seed, f.stil); f.gesicht('lachen'); });
    tanz(S.dj, t, 0, 2, .6); seit(S.dj, true, 2.6); vor(S.dj, false, 1.4);
    const pal = ['#ff3df2', '#3ad7ff', '#ffe14d', '#7dff6b', '#8f5cff', '#ff5a3d'];
    S.fliesen.forEach(m => { const v = (m.ix + m.iz + bi) % 3 === 0 || (m.ix * m.iz + bi) % 5 === 0; m.material.color.set(v ? pal[(m.ix * 7 + m.iz * 3 + bi) % 6 + (m.ix * 7 + m.iz * 3 + bi < 0 ? 6 : 0)] || '#ff3df2' : '#16121f'); });
    S.kugel.rotation.y = t * .8;
    S.strahlen.forEach((h, i) => { h.rotation.z = Math.sin(t * 1.3 + i) * .6; h.rotation.x = Math.cos(t * 1.1 + i * 2) * .3 + .2; });
    S.lichter.forEach((l, i) => { l.intensity = 1.5 + 2.5 * Math.abs(Math.sin((b + i / 3) * PI)); });
    fahrt(p, [-6, 7, 22], [5, 6, 19], [0, 4, -2], [0, 4.5, -3], 50, 46);
  } },
  zimmer: { set: 'zimmer', bg: 'zimmer', run(t, lt, p) {
    const S = SETS.zimmer, b = S.ben, bt = beat(t);
    grund(b); b.g.rotation.y = .05; b.gesicht('genuss');
    b.kopf.rotation.x = .12 + Math.abs(Math.sin(bt * PI)) * .22;                // nickt im Takt
    b.hip.position.y = 2 - Math.abs(Math.sin(bt * PI)) * .1;
    vor(b, false, 1.55); b.armR.rotation.z = -.3 + Math.sin(bt * PI * 2) * .35;    // scratcht auf dem Pizzakarton
    vor(b, true, 1.3); b.armL.rotation.z = .55;                                  // hält den Kopfhörer
    S.karton.rotation.y = Math.sin(bt * PI * 2) * .25;
    S.noten.forEach((n, i) => { const u = (lt * .5 + i * .25) % 1; n.position.set(1.4 + Math.sin(i * 2 + lt) * 1.4, 7 + u * 4, -.5); n.material.opacity = 1 - u; });
    S.fensterLicht.intensity = .6 + hop(t) * .7;
    fahrt(p, [5, 6.6, 14], [4, 6.4, 11.5], [1.2, 4.6, -1.5], [1.2, 4.8, -1.5], 50, 48);
  } },
  einladung: { set: 'stadt', bg: 'nacht', run(t, lt, p) {
    const S = SETS.stadt; S.ben.g.visible = false; S.handy.visible = false; S.blase.visible = false; kettenFunkeln(S.kette, t);
    S.leute.forEach((f, i) => {
      const da = lt > .25 + i * .07;
      if (da) tanz(f, t, f.seed, 3, .8); else { stehen(f, t, f.seed); vor(f, true, 1.2); }
      f.gesicht(da ? 'lachen' : 'froh');
      const br = S.briefe[i]; br.visible = da; const k = easeOut((lt - .25 - i * .07) / .3);
      br.position.set(f.g.position.x, 7.2 + Math.sin(t * 4 + i) * .15 + f.hip.position.y - 2, f.g.position.z); br.scale.setScalar(1.5 * k);
    });
    fahrt(p, [-4, 8, 20], [3, 7, 17], [0, 4.5, -1], [0, 4.5, -1], 50, 48);
  } },
  handy: { set: 'stadt', bg: 'nacht', run(t, lt, p) {
    const S = SETS.stadt; S.briefe.forEach(b => b.visible = false); kettenFunkeln(S.kette, t);
    S.leute.forEach(f => tanz(f, t, f.seed, 3, .8));
    const b = S.ben; b.g.position.set(1.2, .5, 8.1); b.g.rotation.y = 0; sitzen(b, t, 'gerade'); b.brille.visible = false;
    vor(b, true, 1.25); b.armL.rotation.z = -.35; b.kopf.rotation.x = .28; b.kopf.rotation.y = .05;
    S.handy.visible = true; S.handy.rotation.set(-.4, 0, .35);
    b.gesicht(lt < 1.1 ? 'froh' : 'traurig');
    S.blase.visible = lt > .55; const k = easeOut((lt - .55) / .25);
    S.blase.position.set(.9, 7.3, 8.8); S.blase.scale.set(2.9 * k, .85 * k, 1);
    fahrt(p, [1.6, 5.2, 20.5], [1.4, 5, 18.5], [1.2, 4.9, 7], [1.2, 4.9, 7], 44, 42);
  } },
  mia: { set: 'mia', bg: 'nacht', run(t, lt, p) {
    const S = SETS.mia; miaGrund(S, t, true); S.ben.g.visible = false; S.keinDJ.visible = true;
    S.leute.forEach(f => { f.g.position.copy(f.heim); f.g.rotation.y = 0; tanz(f, t, f.seed, f.stil); f.gesicht('lachen'); });
    fahrt(p, [0, 16, 32], [0, 9, 23], [0, 5, -6], [0, 4, -5], 50, 48);
  } },
  keindj: { set: 'mia', bg: 'nacht', run(t, lt, p) {
    const S = SETS.mia; miaGrund(S, t, false); S.ben.g.visible = false; S.keinDJ.visible = true;
    S.leute.forEach((f, i) => { f.g.position.copy(f.heim); stehen(f, t, f.seed); schauZu(f, [0, 0, -10]); f.gesicht(lt < .4 ? 'schock' : 'traurig'); f.kopf.rotation.x = lt > 1 ? .2 : 0; });
    S.keinDJ.rotation.z = Math.sin(lt * 5) * .12 * Math.exp(-lt);
    fahrt(p, [0, 5.5, 2.5], [0, 5, .5], [0, 3.2, -9.6], [0, 3.4, -9.6], 45, 40);
  } },
  heimgehen: { set: 'mia', bg: 'nacht', run(t, lt, p) {
    const S = SETS.mia; miaGrund(S, t, false); S.ben.g.visible = false; S.keinDJ.visible = true;
    S.leute.forEach((f, i) => {
      const s = f.heim.x < 0 ? -1 : 1, start = (i % 5) * .12, w = Math.max(0, lt - start);
      gehen(f, t + i); f.gesicht('traurig'); f.g.rotation.y = s * PI / 2 + .2 * s;
      f.g.position.set(f.heim.x + s * w * 4.2, 0, f.heim.z + w * .8); f.kopf.rotation.x = .25;
    });
    S.hemi.intensity = lerp(.5, .3, p);
    fahrt(p, [0, 12, 30], [0, 12, 31], [0, 4, -2], [0, 4, -2], 52, 52);
  } },
  allein: { set: 'mia', bg: 'nacht', run(t, lt, p) {
    const S = SETS.mia; miaGrund(S, t, false); S.keinDJ.visible = true; S.leute.forEach(f => f.g.visible = false);
    S.hemi.intensity = .25; S.lichter.forEach(l => l.intensity = .3);
    const b = S.ben; grund(b); b.g.position.set(0, 0, 4); b.g.rotation.y = 0; stehen(b, t); b.gesicht('froh'); b.brille.visible = false;
    b.kopf.rotation.y = lerp(0, -.25, ease(lt / 1));
    S.spot.intensity = 1.6; S.spot.target.position.set(0, 0, 4); S.spotKegel.position.set(0, 11, 4); S.spotKegel.visible = true;
    fahrt(p, [0, 9, 22], [0, 7, 18], [0, 3.5, 3], [0, 3.5, 3], 46, 44);
  } },
  dj: { set: 'mia', bg: 'nacht', run(t, lt, p) {
    const S = SETS.mia; miaGrund(S, t, false); S.keinDJ.visible = false; S.leute.forEach(f => f.g.visible = false);
    const d = SHOT.t1 - SHOT.t0, bau = clamp(lt / d);
    S.hemi.intensity = .3; S.lichter.forEach((l, i) => l.intensity = .25 + 1.2 * bau * bau * Math.abs(Math.sin((beat(t) * (bau > .5 ? 2 : 1) + i / 3) * PI)));
    const b = S.ben; grund(b); b.g.position.set(0, 1.2, -11); b.g.rotation.y = 0; b.gesicht('cool');
    const fall = easeOut((lt - .25) / .45);
    b.brille.visible = true; b.brille.position.set(0, .86 + (1 - fall) * 3.2, .78);
    vor(b, true, lerp(.3, 1.45, ease((lt - .9) / .3))); vor(b, false, lerp(.3, 1.45, ease((lt - .9) / .3)));
    if (lt > 1.4) b.kopf.rotation.x = Math.abs(Math.sin(beat(t) * PI)) * .18 * bau;
    S.spot.intensity = .7; S.spot.target.position.set(0, 1.2, -11); S.spotKegel.position.set(0, 12, -11); S.spotKegel.visible = true;
    fahrt(p, [0, 6.8, 4], [0, 6.6, -1], [0, 5.4, -11], [0, 5.6, -11], 46, 44);
  } },
  finale: { set: 'mia', bg: 'nacht', run(t, lt, p) { partyRun(t, lt, p, 0); } },
  huss: { set: 'mia', bg: 'nacht', run(t, lt, p) { partyRun(t, lt, p, 1); } },
  frage: { set: 'mia', bg: 'nacht', run(t, lt, p) {
    partyRun(t, lt, p, 2);
    const b = SETS.mia.ben; b.kopf.rotation.y = lerp(0, .6, ease(lt / .5)); b.kopf.rotation.x = 0; b.gesicht('froh');
    fahrt(p, [-1.8, 6.8, -3.2], [-1.5, 6.6, -4], [0, 5.2, -11], [.2, 5.2, -11], 50, 48);
  } },
  pflanzedj: { set: 'mia', bg: 'nacht', run(t, lt, p) {
    partyRun(t, lt, p, 3);
    const S = SETS.mia, b = S.ben, pf = S.pflanze;
    pf.brille.visible = true; pf.g.position.y = 2.4 + Math.abs(Math.sin(beat(t) * PI)) * .25;
    pf.blaetter.forEach((bl, i) => { bl.rotation.z = Math.sin(beat(t) * PI * 2 + i) * .35; });
    b.kopf.rotation.y = .5; seit(b, true, lerp(1.2, 2.3, ease((lt - .2) / .4))); vor(b, true, .3); b.gesicht('lachen');
    pf.blaetter[1].rotation.z = lerp(0, -1.1, ease((lt - .2) / .4));
    fahrt(p, [3.2, 6.4, -2.6], [2.8, 6.2, -3.6], [1.1, 4.6, -10], [1.3, 4.6, -10], 50, 48);
  } },
  ende: { set: 'mia', bg: 'nacht', run(t, lt, p) {
    partyRun(t, lt, p, 4);
    fahrt(p, [0, 10, 26], [0, 16, 36], [0, 5, -4], [0, 6, -6], 50, 52);
  } },
};
function miaGrund(S, t, party) {
  S.hemi.intensity = .4; S.spot.intensity = 0; S.spotKegel.visible = false; S.konfetti.visible = false; S.pflanze.g.visible = false;
  S.leute.forEach(f => f.g.visible = true);
  kettenFunkeln(S.kette, t);
  S.strahlen.forEach((h, i) => { h.visible = party; h.rotation.z = Math.sin(t * 1.2 + i) * .5; h.rotation.x = .35 + Math.cos(t + i) * .2; });
  S.lichter.forEach((l, i) => { l.intensity = i === 2 ? .45 : party ? .6 + .9 * Math.abs(Math.sin((beat(t) + i / 3) * PI)) : .55; });
}
function partyRun(t, lt, p, modus) {
  const S = SETS.mia; miaGrund(S, t, true); S.keinDJ.visible = false;
  S.konfetti.visible = true; S.konfetti.zeit(t - ZP.drop);
  const zurueck = modus === 0 ? easeOut(lt / .7) : 1;
  S.leute.forEach((f, i) => {
    const s = f.heim.x < 0 ? -1 : 1;
    f.g.position.set(f.heim.x + s * (1 - zurueck) * 14, 0, f.heim.z);
    f.g.rotation.y = 0; tanz(f, t, f.seed, modus === 1 ? 3 : (i % 3 ? f.stil : 3)); f.gesicht('lachen');
    if ((modus === 2 || modus === 3) && f.heim.z < -1.5) f.g.visible = false;
  });
  const b = S.ben; b.g.visible = true; grund(b); b.g.position.set(0, 1.2, -11); b.g.rotation.y = 0; b.brille.visible = true; b.brille.position.set(0, .86, .78); b.gesicht('lachen');
  const bt = beat(t);
  if (modus === 1 || modus === 4) { seit(b, true, 2.8); seit(b, false, 2.8 - Math.abs(Math.sin(bt * PI)) * .4); b.hip.position.y = 2 + Math.abs(Math.sin(bt * PI)) * .5; }
  else { vor(b, false, 1.45); b.armR.rotation.z = Math.sin(bt * TAU) * .3; seit(b, true, 2.6); b.kopf.rotation.x = Math.abs(Math.sin(bt * PI)) * .2; }
  S.pflanze.g.visible = modus >= 3; S.pflanze.brille.visible = true;
  if (modus === 0) fahrt(p, [0, 7, 24], [0, 10, 28], [0, 4, -4], [0, 4.5, -4], 50, 52);
  if (modus === 1) fahrt(p, [-6, 5, 16], [6, 5, 16], [0, 4.5, -3], [0, 4.5, -3], 50, 50);
}


/* =================================================================
   NEUE STÜCKE: Autos, Roller, Geschenke, Polizei, Handys, Zzz
   ================================================================= */
function auto(farbe, polizei = false) {
  const g = new T.Group();
  box(6, 1.4, 3, polizei ? '#f2f2f2' : farbe, 0, 1.2, 0, g);
  box(3.4, 1.25, 2.8, polizei ? '#f2f2f2' : farbe, -.3, 2.5, 0, g);
  box(3.0, .85, 2.86, '#1d2b48', -.3, 2.6, 0, g); box(.1, .85, 2.4, '#1d2b48', 1.42, 2.6, 0, g);
  if (polizei) { box(3.2, .5, 3.04, '#1f3a93', 0, 1.15, 0, g); }
  for (const x of [-1.9, 1.9]) for (const z of [-1.5, 1.5]) { const r = zyl(.65, .65, .5, '#111', x, .65, z, g, 14); r.rotation.x = PI / 2; }
  for (const z of [-.95, .95]) { box(.1, .35, .6, glow('#fff6c0'), 3.02, 1.45, z, g); box(.1, .3, .5, glow('#ff2030'), -3.02, 1.45, z, g); }
  if (polizei) {
    g.rot = box(.8, .32, .7, glow('#ff1a2e'), -.7, 3.3, 0, g); g.blau = box(.8, .32, .7, glow('#1a5bff'), .1, 3.3, 0, g);
  } else {
    const u = new T.Mesh(new T.PlaneGeometry(6.6, 3.6), new T.MeshBasicMaterial({ color: farbe, transparent: true, opacity: .55, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }));
    u.rotation.x = -PI / 2; u.position.y = .06; g.add(u);
  }
  return g;
}
function polizist() { const f = figur({ shirt: '#1f3a93', hose: '#14214f', muetze: '#14214f', gesicht: 'grummel', langarm: true, brille: true, schuh: '#111' }); return f; }
const zTex = leinwand(128, 128, (x) => { x.font = `110px ${FONT}`; x.textAlign = 'center'; x.lineWidth = 12; x.strokeStyle = '#000'; x.strokeText('Z', 64, 108); x.fillStyle = '#bfe3ff'; x.fillText('Z', 64, 108); });

/* --- Stadt: Autos, Roller --- */
{
  const S = SETS.stadt, g = S.g;
  S.autos = ['#ff2bd6', '#2bd9ff', '#ffd400'].map(c => { const a = auto(c); g.add(a); return a; });
  const r = new T.Group(); g.add(r); S.roller = r;
  box(2.4, .2, .8, '#e0262b', 0, .45, 0, r);
  for (const x of [-1.05, 1.05]) { const w = zyl(.3, .3, .25, '#222', x, .3, 0, r, 12); w.rotation.x = PI / 2; }
  const st = zyl(.08, .08, 3.3, '#cfcfcf', 1.1, 2.05, 0, r, 8); st.rotation.z = -.12;
  box(.16, .16, 1.7, '#222', 1.32, 3.65, 0, r);
  S.alle = [...S.leute, S.ben];
  S.reset = () => {
    S.ben.g.visible = false; S.handy.visible = false; S.blase.visible = false; S.briefe.forEach(b => b.visible = false);
    S.autos.forEach(a => a.visible = false); S.roller.visible = false;
    S.leute.forEach(f => { f.g.visible = true; f.g.position.copy(f.heim); f.g.rotation.y = f.heimR; });
  };
}
/* --- Park, Club, Zimmer: wer bei HUSS mitmacht --- */
SETS.park.alle = [SETS.park.ben, ...SETS.park.paare.flatMap(([a, b]) => [a, b])];
SETS.club.alle = [...SETS.club.leute, SETS.club.dj];
{
  const S = SETS.zimmer, g = S.g;
  S.alle = [S.ben];
  const offen = new T.Group(); offen.position.set(-4.6, 1.95, 1.6); g.add(offen); S.offen = offen;
  box(2.2, .14, 2.2, '#c99a5f', 0, 0, 0, offen); zyl(.95, .95, .06, '#e8b04a', 0, .1, 0, offen, 24); zyl(.8, .8, .07, '#d6292d', 0, .12, 0, offen, 24);
  const deckel = box(2.2, 2.2, .12, '#c99a5f', 0, 1.1, -1.1, offen); deckel.rotation.x = -.15;
  const stueck = new T.Mesh(new T.ConeGeometry(.55, 1.3, 3), M('#f0b44a')); stueck.scale.z = .2; stueck.rotation.x = PI; stueck.position.set(0, -.2, .5);
  S.ben.handR.add(stueck); S.stueck = stueck;
  S.reset = () => { S.offen.visible = false; S.stueck.visible = false; S.ben.kh.visible = true; S.ben.g.position.set(1.4, 0, -.9); S.ben.g.rotation.y = .05; };
}
/* --- Mias Party: Geschenke, Handys, Polizei, Zzz --- */
{
  const S = SETS.mia, g = S.g;
  const farben = ['#ff3d6e', '#3ec1d3', '#ffd23f', '#8f5cff', '#2ecc71'];
  S.leute.forEach((f, i) => {
    const gb = new T.Group(); gb.position.set(0, 1.0, 1.25); f.hip.add(gb);
    box(1.3, 1.1, 1.1, farben[i % 5], 0, 0, 0, gb); box(1.34, .22, 1.14, '#ffffff', 0, 0, 0, gb); box(.22, 1.14, 1.14, '#ffffff', 0, 0, 0, gb);
    box(.5, .3, .2, '#ffffff', -.2, .7, 0, gb).rotation.z = .5; box(.5, .3, .2, '#ffffff', .2, .7, 0, gb).rotation.z = -.5;
    f.geschenk = gb;
    const h = box(.55, .95, .08, '#111', 0, .2, .55); box(.47, .84, .02, glow('#bfe8ff'), 0, 0, -.05, h); f.handL.add(h); f.selfieHandy = h;
  });
  S.polAuto = auto('#ffffff', true); g.add(S.polAuto);
  S.cops = [polizist(), polizist()]; S.cops.forEach(c => g.add(c.g));
  S.rot = new T.PointLight('#ff1a2e', 0, 50, 1.3); S.blau = new T.PointLight('#1a5bff', 0, 50, 1.3); g.add(S.rot); g.add(S.blau);
  S.zs = Array.from({ length: 12 }, () => { const z = sprite(zTex, [.9, .9], g); z.visible = false; return z; });
  S.alle = [...S.leute, S.ben, ...S.cops];
  S.reset = () => {
    S.polAuto.visible = false; S.cops.forEach(c => { c.g.visible = false; c.keinTanz = false; }); S.rot.intensity = 0; S.blau.intensity = 0;
    S.zs.forEach(z => z.visible = false);
    S.leute.forEach(f => { f.geschenk.visible = false; f.selfieHandy.visible = false; f.schlaf = false; if (f.becher) f.becher.visible = true; });
  };
}
function sirene(S, t, an = 1) {
  const w = Math.floor(t / .16) % 2;
  S.rot.intensity = w ? 2.6 * an : 0; S.blau.intensity = w ? 0 : 2.6 * an;
  S.rot.position.set(-8, 7, 6); S.blau.position.set(8, 7, 6);
  S.polAuto.rot.material = SIRENE[w ? 0 : 1]; S.polAuto.blau.material = SIRENE[w ? 2 : 3];
}
const SIRENE = [glow('#ff1a2e'), glow('#40070c'), glow('#0a1640'), glow('#1a5bff')];

/* 6-7: Unterarme nach vorn, Handflächen hoch, abwechselnd hoch und runter */
function hussFenster(t) {
  for (let i = 0; i < ZP.huss.length; i += 3) {
    const a = ZP.huss[i] - .04, b = ZP.huss[i + 2] + .6;
    if (t >= a && t <= b) return Math.min(1, (t - a) / .06, (b - t) / .1);
  }
  return 0;
}
function sechsSieben(f, t, k) {
  const s = Math.sin(t * TAU * 3.6);
  const mix = (o, w) => o + (w - o) * k;
  f.armL.rotation.x = mix(f.armL.rotation.x, -(1.25 + .55 * s)); f.armR.rotation.x = mix(f.armR.rotation.x, -(1.25 - .55 * s));
  f.armL.rotation.z = mix(f.armL.rotation.z, .12); f.armR.rotation.z = mix(f.armR.rotation.z, -.12);
  f.kopf.rotation.z = mix(f.kopf.rotation.z, -.12 * s); f.hip.rotation.y = mix(f.hip.rotation.y, .12 * s);
  if (f.becher) f.becher.rotation.set(-f.armL.rotation.x, 0, -f.armL.rotation.z);
}

Object.assign(SHOTS, {
  kleider: { set: 'stadt', bg: 'nacht', run(t, lt, p) {
    const S = SETS.stadt; kettenFunkeln(S.kette, t);
    S.leute.forEach(f => tanz(f, t, f.seed, f.stil));
    const laeufer = S.leute.slice(-4);
    laeufer.forEach((f, i) => { gehen(f, t * 1.15 + i * .4); f.g.rotation.y = 0; f.g.position.set(-4.8 + i * 3.2, 0, 4 + lt * 2.4); f.gesicht('cool'); f.kopf.rotation.y = Math.sin(t * 3 + i) * .15; f.armL.rotation.z = .25; f.armR.rotation.z = -.25; });
    fahrt(p, [0, 3.6, 21], [0, 3.8, 19], [0, 4.2, 4], [0, 4.2, 5], 50, 48);
  } },
  benkleid: { set: 'stadt', bg: 'nacht', run(t, lt, p) {
    const S = SETS.stadt; kettenFunkeln(S.kette, t);
    S.leute.forEach(f => tanz(f, t, f.seed, f.stil));
    const b = S.ben; grund(b); b.g.position.set(4.6, .5, 9.6); b.g.rotation.y = 0; b.brille.visible = false;
    b.kopf.rotation.x = .42; seit(b, true, .35); seit(b, false, .35); b.gesicht('traurig');
    fahrt(p, [5.4, 5.2, 20.5], [5, 5, 19], [4.6, 4.1, 9], [4.6, 4.1, 9], 46, 44);
  } },
  autos: { set: 'stadt', bg: 'nacht', run(t, lt, p) {
    const S = SETS.stadt; kettenFunkeln(S.kette, t); S.leute.forEach(f => f.g.visible = false);
    S.autos.forEach((a, i) => { a.visible = true; a.position.set(-26 + lt * 16 + i * 9 - (i === 1 ? 4 : 0), hop(t + i * .2) * .35, -2.5 + i * 2.6); a.rotation.z = Math.sin(beat(t) * PI + i) * .04; });
    fahrt(p, [0, 4.5, 22], [0, 4.2, 21], [0, 2.6, 0], [0, 2.6, 0], 50, 50);
  } },
  roller: { set: 'stadt', bg: 'nacht', run(t, lt, p) {
    const S = SETS.stadt; kettenFunkeln(S.kette, t);
    S.leute.forEach(f => tanz(f, t, f.seed, f.stil));
    const a = S.autos[0]; a.visible = true; a.position.set(-5, hop(t) * .35, -1); a.rotation.z = 0;
    const x = -1.5 + lt * .9, b = S.ben, r = S.roller;
    r.visible = true; r.position.set(x, .5, 9.4);
    grund(b); b.g.position.set(x - .2, .75, 9.4); b.g.rotation.y = PI / 2; b.gesicht('grummel'); b.brille.visible = false;
    vor(b, true, 1.25); vor(b, false, 1.25); b.beinL.rotation.x = -.08; b.beinR.rotation.x = .08;
    fahrt(p, [x + 1.5, 4.6, 21], [x + 1.2, 4.4, 19.5], [x, 3.9, 9], [x, 3.9, 9], 46, 44);
  } },
  geschenke: { set: 'mia', bg: 'nacht', run(t, lt, p) {
    const S = SETS.mia; miaGrund(S, t, true); S.ben.g.visible = false; S.keinDJ.visible = false;
    S.leute.forEach((f, i) => {
      f.g.position.copy(f.heim); f.g.rotation.y = 0; grund(f); f.gesicht('lachen');
      f.hip.position.y = 2 + Math.abs(Math.sin(beat(t) * PI + f.seed)) * .3;
      if (f === S.mia) { seit(f, true, 2.7); seit(f, false, 2.7); return; }
      f.geschenk.visible = true; if (f.becher) f.becher.visible = false; vor(f, true, 1.15); vor(f, false, 1.15);
    });
    fahrt(p, [0, 9, 25], [0, 8, 22], [0, 4, 0], [0, 4, 0], 50, 48);
  } },
  pizza: { set: 'zimmer', bg: 'zimmer', run(t, lt, p) {
    const S = SETS.zimmer, b = S.ben; S.offen.visible = true; S.stueck.visible = true; b.kh.visible = false;
    b.g.position.set(-6, 1.9, 2.6); b.g.rotation.y = .15; sitzen(b, t, 'gerade'); b.gesicht('traurig');
    vor(b, false, lerp(1.6, 2.5, .5 + .5 * Math.sin(lt * 5))); b.armR.rotation.z = -.35; b.kopf.rotation.x = .12;
    S.fensterLicht.intensity = .6 + hop(t) * .7;
    fahrt(p, [-2.4, 5.6, 14], [-3, 5.4, 12.5], [-5.6, 3.9, 2.6], [-5.6, 3.9, 2.6], 46, 44);
  } },
  warten: { set: 'mia', bg: 'nacht', run(t, lt, p) {
    const S = SETS.mia; miaGrund(S, t, true); S.ben.g.visible = false; S.keinDJ.visible = false;
    S.leute.forEach(f => { f.g.position.copy(f.heim); tanz(f, t, f.seed, 1, .7); schauZu(f, [0, 0, -11]); f.gesicht('lachen'); });
    fahrt(p, [0, 8.5, 17], [0, 8, 14.5], [0, 4.2, -9], [0, 4.2, -9], 50, 48);
  } },
  stopp: { set: 'mia', bg: 'nacht', run(t, lt, p) {
    const S = SETS.mia; miaGrund(S, t, false); S.ben.g.visible = false; S.keinDJ.visible = true;
    S.hemi.intensity = .3; S.lichter.forEach(l => l.intensity = .35);
    S.leute.forEach(f => { f.g.position.copy(f.heim); stehen(f, t, f.seed); f.g.rotation.y = 0; f.gesicht('schock'); seit(f, true, .5); seit(f, false, .5); });
    fahrt(p, [0, 6.2, 19], [0, 5.8, 16.5], [0, 4.2, 1], [0, 4.2, 1], 50, 46);
  } },
  selfie: { set: 'mia', bg: 'nacht', run(t, lt, p) {
    partyRun(t, lt, p, 1);
    const S = SETS.mia, b = S.ben; seit(b, true, 2.7); seit(b, false, .3); b.hip.position.y = 2; b.gesicht('cool');
    S.leute.forEach((f, i) => { if (f === S.mia) return; f.selfieHandy.visible = true; if (f.becher) f.becher.visible = false; grund(f); f.gesicht('lachen'); vor(f, true, 2.35); f.armL.rotation.z = .2; seit(f, false, i % 2 ? 2.7 : .2); f.kopf.rotation.z = (i % 2 ? .15 : -.15); f.hip.position.y = 2 + Math.abs(Math.sin(beat(t) * PI + f.seed)) * .15; });
    fahrt(p, [0, 7, 23], [0, 6.8, 21], [0, 4.6, -4], [0, 4.6, -4], 50, 48);
  }, nach(t, lt) { const k = Math.floor(lt * 6); if ([2, 9, 16].includes(k)) { X._blitz = .28; } } },
  polizei: { set: 'mia', bg: 'nacht', run(t, lt, p) {
    const S = SETS.mia; miaGrund(S, t, true); S.keinDJ.visible = false;
    const an = easeOut(lt / .8), x = lerp(-34, -7, an);
    S.polAuto.visible = true; S.polAuto.position.set(x, 0, 9); S.polAuto.rotation.y = 0; sirene(S, t);
    S.leute.forEach(f => { f.g.position.copy(f.heim); if (lt < .5) tanz(f, t, f.seed, f.stil); else { stehen(f, t, f.seed); schauZu(f, [x, 0, 9]); f.gesicht('schock'); seit(f, true, .6); seit(f, false, .6); } });
    S.cops.forEach((c, i) => { c.g.visible = lt > .85; stehen(c, t, i); c.g.position.set(-8.5 + i * 3.2, 0, 12); c.g.rotation.y = .4; c.armL.rotation.z = .5; c.armR.rotation.z = -.5; });
    const b = S.ben; b.g.visible = true; grund(b); b.g.position.set(0, 1.2, -11); b.brille.visible = true; b.brille.position.set(0, .86, .78); b.gesicht('cool'); vor(b, false, 1.45);
    fahrt(p, [2, 9, 30], [2, 8.5, 28], [-2, 3.5, 2], [-2, 3.5, 2], 50, 50);
  } },
  rennen: { set: 'mia', bg: 'nacht', run(t, lt, p) {
    const S = SETS.mia; miaGrund(S, t, false); S.keinDJ.visible = false; sirene(S, t);
    S.polAuto.visible = true; S.polAuto.position.set(-7, 0, 9);
    S.leute.forEach((f, i) => { const s = f.heim.x < 0 ? -1 : 1, w = Math.max(0, lt - (i % 4) * .05); gehen(f, t * 2.2 + i, 1); f.gesicht('schock'); seit(f, true, 2.6); seit(f, false, 2.6); f.g.rotation.y = s * PI / 2 + .3 * s; f.g.position.set(f.heim.x + s * w * 12, 0, f.heim.z - w * 3); });
    S.cops.forEach((c, i) => { c.g.visible = true; stehen(c, t, i); c.g.position.set(-8.5 + i * 3.2, 0, 12); c.g.rotation.y = .4; });
    const b = S.ben; b.g.visible = true; grund(b); b.g.position.set(0, 1.2, -11); b.brille.visible = true; b.brille.position.set(0, .86, .78); b.gesicht('cool'); vor(b, false, 1.45); b.armR.rotation.z = Math.sin(beat(t) * TAU) * .3;
    fahrt(p, [0, 10, 30], [0, 10.5, 31], [0, 4, -2], [0, 4, -2], 52, 52);
  } },
  weiter: { set: 'mia', bg: 'nacht', run(t, lt, p) {
    const S = SETS.mia; miaGrund(S, t, true); S.keinDJ.visible = false; sirene(S, t, .8); S.leute.forEach(f => f.g.visible = false);
    const b = S.ben; grund(b); b.g.position.set(0, 1.2, -11); b.brille.visible = true; b.brille.position.set(0, .86, .78); b.gesicht('cool');
    vor(b, false, 1.45); b.armR.rotation.z = Math.sin(beat(t) * TAU) * .3; seit(b, true, 2.6); b.kopf.rotation.x = Math.abs(Math.sin(beat(t) * PI)) * .2;
    S.cops.forEach((c, i) => { c.g.visible = true; c.keinTanz = true; stehen(c, t, i); c.g.position.set(-1.8 + i * 3.6, 0, -3.2); c.g.rotation.y = PI; c.armL.rotation.z = .5; c.armR.rotation.z = -.5; });
    fahrt(p, [-2.2, 7, 5], [-1.8, 6.8, 3.6], [0, 5, -11], [0, 5.1, -11], 48, 46);
  } },
  polparty: { set: 'mia', bg: 'nacht', run(t, lt, p) {
    const S = SETS.mia; miaGrund(S, t, true); S.keinDJ.visible = false; sirene(S, t, .9); S.leute.forEach(f => f.g.visible = false);
    S.konfetti.visible = true; S.konfetti.zeit(t - ZP.drop);
    S.polAuto.visible = true; S.polAuto.position.set(-7, hop(t) * .3, 9);
    S.cops.forEach((c, i) => { c.g.visible = true; tanz(c, t, i * 1.3, 3); c.gesicht('lachen'); c.g.position.set(-2 + i * 4, 0, 3); c.g.rotation.y = 0; });
    const b = S.ben; b.g.visible = true; grund(b); b.g.position.set(0, 1.2, -11); b.brille.visible = true; b.brille.position.set(0, .86, .78); b.gesicht('lachen'); seit(b, true, 2.8); seit(b, false, 2.8);
    fahrt(p, [0, 6.4, 22], [0, 6.2, 20], [0, 4.2, 0], [0, 4.2, 0], 50, 48);
  } },
  muede: { set: 'mia', bg: 'nacht', run(t, lt, p) {
    const S = SETS.mia; miaGrund(S, t, false); S.keinDJ.visible = false; S.hemi.intensity = .3; S.lichter.forEach(l => l.intensity = .4);
    S.leute.forEach((f, i) => { f.g.position.copy(f.heim); f.g.position.y = -.45; f.g.rotation.y = (f.seed - 5) * .2; sitzen(f, t, 'gerade'); f.schlaf = true; f.gesicht('schlaf'); f.kopf.rotation.z = (i % 2 ? .35 : -.35); f.kopf.rotation.x = .2; if (f.becher) f.becher.visible = false; });
    S.zs.forEach((z, i) => { const f = S.leute[i * 2 % S.leute.length], u = (lt * .7 + i * .37) % 1; z.visible = true; z.position.set(f.g.position.x + .8 + u * .8, 5.4 + u * 2.5, f.g.position.z); z.material.opacity = 1 - u; z.scale.setScalar(.6 + u * .6); });
    const b = S.ben; b.g.visible = true; grund(b); b.g.position.set(0, 1.2, -11); b.brille.visible = true; b.brille.position.set(0, .86, .78); b.gesicht('cool'); vor(b, false, 1.45); b.armR.rotation.z = Math.sin(beat(t) * TAU) * .3;
    fahrt(p, [0, 9, 25], [0, 8.6, 23], [0, 3, 0], [0, 3, 0], 50, 48);
  } },
  wach: { set: 'mia', bg: 'nacht', run(t, lt, p) {
    SHOTS.muede.run(t, lt, 1);
    const S = SETS.mia, b = S.ben; S.lichter.forEach((l, i) => l.intensity = i === 2 ? .35 : .5 + .6 * Math.abs(Math.sin((beat(t) + i / 3) * PI)));
    tanz(b, t, 0, 3); b.gesicht('lachen'); b.brille.visible = true;
    S.pflanze.g.visible = true; S.pflanze.brille.visible = true; S.pflanze.g.position.y = 2.4 + Math.abs(Math.sin(beat(t) * PI)) * .25;
    S.pflanze.blaetter.forEach((bl, i) => { bl.rotation.z = Math.sin(beat(t) * PI * 2 + i) * .35; });
    fahrt(p, [2.6, 7.4, 1.5], [2.2, 7.2, .2], [.6, 5.2, -11], [.6, 5.2, -11], 50, 48);
  } },
});

/* =================================================================
   TEXT-EBENE
   ================================================================= */
const out = document.getElementById('bild'); out.width = W; out.height = H;
const X = out.getContext('2d');
const HL = ['#ffd400', '#d94bff', '#ff2d2d', '#3ad7ff'];
function woerter(text) { return text.split(' ').filter(Boolean); }
function zeile(ctx, ws, y, groesse, farbeVon) {
  ctx.font = `${groesse}px ${FONT}`;
  const sp = groesse * .28, breite = ws.reduce((s, w) => s + ctx.measureText(w).width, 0) + sp * (ws.length - 1);
  let x = W / 2 - breite / 2;
  for (const w of ws) { const b = ctx.measureText(w).width; ctx.lineWidth = groesse * .2; ctx.strokeStyle = '#000'; ctx.strokeText(w, x, y); ctx.fillStyle = farbeVon(w); ctx.fillText(w, x, y); x += b + sp; }
}
function umbrechen(ctx, ws, groesse, max) {
  ctx.font = `${groesse}px ${FONT}`; const z = []; let cur = [];
  for (const w of ws) { const t = [...cur, w].join(' '); if (ctx.measureText(t).width > max && cur.length) { z.push(cur); cur = [w]; } else cur.push(w); }
  if (cur.length) z.push(cur); return z;
}
function untertitel(t) {
  for (const tx of ZP.texte) {
    if (t < tx.t0 || t >= tx.t1) continue;
    const age = t - tx.t0, ws = woerter(tx.text), dauer = Math.max(.4, (tx.t1 - tx.t0) * .62);
    const sichtbar = Math.min(ws.length, Math.floor(age / dauer * ws.length) + 1);
    const hl = new Set(tx.hl.map(s => s.toUpperCase())); let hi = 0;
    const farbe = (w) => { const k = w.replace(/[…!?.,]/g, ''); return hl.has(w) || hl.has(k) ? HL[(tx.text.length + hi) % HL.length] : '#ffffff'; };
    const groesse = ws.join(' ').length > 30 ? 96 : 116;
    const zeilen = umbrechen(X, ws, groesse, W - 120);
    let n = 0; const y0 = 300 - (zeilen.length - 1) * groesse * .55;
    X.save(); X.textBaseline = 'middle'; X.lineJoin = 'round';
    zeilen.forEach((z, i) => {
      const teil = z.filter(() => n++ < sichtbar);
      if (!teil.length) return;
      const pop = 1 + .18 * Math.exp(-age * 14);
      X.save(); X.translate(W / 2, y0 + i * groesse * 1.12); X.scale(pop, pop); X.translate(-W / 2, 0);
      // nur sichtbare Wörter, aber an ihrer endgültigen Stelle
      X.font = `${groesse}px ${FONT}`;
      const sp = groesse * .28, breite = z.reduce((s, w) => s + X.measureText(w).width, 0) + sp * (z.length - 1);
      let x = W / 2 - breite / 2;
      z.forEach((w, k) => {
        const b = X.measureText(w).width;
        if (k < teil.length) { X.lineWidth = groesse * .2; X.strokeStyle = '#000'; X.strokeText(w, x, 0); X.fillStyle = farbe(w); X.fillText(w, x, 0); }
        x += b + sp;
      });
      X.restore();
    });
    X.restore();
  }
}
function hussText(t) {
  const H3 = []; for (let i = 0; i < ZP.huss.length; i += 3) H3.push(ZP.huss.slice(i, i + 3));
  for (const grp of H3) {
    if (t < grp[0] - .02 || t > grp[2] + .75) continue;
    const farben = ['#ffffff', '#ff2020', '#ffffff'];
    X.save(); X.textBaseline = 'middle'; X.lineJoin = 'round'; X.font = `176px ${FONT}`;
    const breiten = ['HUSS', 'HUSS', 'HUSS'].map(w => X.measureText(w).width), sp = 34, gesamt = breiten.reduce((a, b) => a + b) + sp * 2;
    const sc = Math.min(1, (W - 150) / gesamt);
    let x = W / 2 - gesamt * sc / 2;
    grp.forEach((h, i) => {
      const age = t - h;
      if (age >= 0) {
        const pop = 1 + .35 * Math.exp(-age * 18);
        X.save(); X.translate(x + breiten[i] * sc / 2, 1560 + (i === 1 ? 30 : 0)); X.rotate(-.08); X.transform(1, 0, -.18, 1, 0, 0); X.scale(sc * pop, sc * pop);
        X.lineWidth = 30; X.strokeStyle = '#000'; X.strokeText('HUSS', -breiten[i] / 2, 0);
        X.fillStyle = farben[i]; X.fillText('HUSS', -breiten[i] / 2, 0);
        X.restore();
      }
      x += (breiten[i] + sp) * sc;
    });
    X.restore();
  }
}
const BEAT_S = 60 / ZP.bpm;
function letzteHuss(t) { let l = -99; for (const h of ZP.huss) if (h <= t) l = h; return t - l; }

/* =================================================================
   EIN BILD ZEICHNEN
   ================================================================= */
let SHOT = ZP.shots[0];
const vign = (() => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); const g = x.createRadialGradient(W / 2, H / 2, H * .25, W / 2, H / 2, H * .75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.55)'); x.fillStyle = g; x.fillRect(0, 0, W, H); return c; })();
const oben = (() => { const c = document.createElement('canvas'); c.width = W; c.height = 700; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, 700); g.addColorStop(0, 'rgba(0,0,0,.72)'); g.addColorStop(.6, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, W, 700); return c; })();
function zeichne(t) {
  t = clamp(t, 0, ZP.dauer - 1e-3);
  SHOT = ZP.shots.find(s => t >= s.t0 && t < s.t1) || ZP.shots[ZP.shots.length - 1];
  const def = SHOTS[SHOT.id], lt = t - SHOT.t0, p = clamp(lt / (SHOT.t1 - SHOT.t0));
  for (const k in SETS) SETS[k].g.visible = k === def.set;
  const bg = himmel[def.bg]; scene.background = bg; scene.fog = null;
  if (SETS[def.set].reset) SETS[def.set].reset();
  def.run(t, lt, p);
  const hw = hussFenster(t);
  if (hw > 0) for (const f of (SETS[def.set].alle || [])) if (f.g.visible && !f.schlaf && !f.keinTanz && !(def.ohne && def.ohne(f))) sechsSieben(f, t, hw);
  if (def.nach) def.nach(t, lt, p);
  // HUSS: Kamera-Stoß und Wackeln
  const seit = letzteHuss(t), stoss = seit < .5 ? Math.exp(-seit * 9) : 0;
  cam.fov -= stoss * 7;
  if (stoss) { const r = rng(Math.floor(t * 60)); cam.position.x += (r() - .5) * stoss * .5; cam.position.y += (r() - .5) * stoss * .5; }
  cam.aspect = W / H; cam.updateProjectionMatrix(); cam.lookAt(blick);
  if (stoss) cam.rotateZ((Math.floor(t / BEAT_S) % 2 ? 1 : -1) * stoss * .05);
  R.render(scene, cam);
  X.drawImage(glc, 0, 0, W, H);
  X.drawImage(vign, 0, 0); X.drawImage(oben, 0, 0);
  if (stoss) { X.fillStyle = `rgba(255,255,255,${stoss * .22})`; X.fillRect(0, 0, W, H); }
  // Blitz beim Drop
  const dd = t - ZP.drop; if (dd >= 0 && dd < .4) { X.fillStyle = `rgba(255,255,255,${(1 - dd / .4) * .8})`; X.fillRect(0, 0, W, H); }
  if (X._blitz) { X.fillStyle = `rgba(255,255,255,${X._blitz})`; X.fillRect(0, 0, W, H); X._blitz = 0; }
  untertitel(t); hussText(t);
  if (SHOT.id === 'ende') {
    const k = easeOut((t - SHOT.t0) / .5);
    X.save(); X.globalAlpha = k; X.textBaseline = 'middle'; X.lineJoin = 'round';
    X.font = `150px ${FONT}`; X.textAlign = 'center'; X.lineWidth = 28; X.strokeStyle = '#000';
    X.translate(W / 2, 560); X.scale(.6 + .4 * k, .6 + .4 * k); X.rotate(-.05);
    X.strokeText('HUSSHAUSEN', 0, 0); X.fillStyle = '#ff4df0'; X.fillText('HUSSHAUSEN', 0, 0);
    X.font = `84px ${FONT}`; X.lineWidth = 18; X.strokeText('THE END 😎', 0, 140); X.fillStyle = '#ffd400'; X.fillText('THE END 😎', 0, 140);
    X.restore();
  }
}

/* =================================================================
   ABSPIELEN, SPULEN, EXPORT
   ================================================================= */
window.HUSS = { zeichne, aufloesung, W, H, dauer: ZP.dauer };
