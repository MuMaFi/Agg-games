'use strict';
/* Vierzehn Level aus Bausteinen, Maße in Metern, gelaufen wird nach vorn in Richtung -z und in Querhallen seitlich. */
let LV = null;
// Hülle um alle Abschnitte: LV.hallen = [{ z1, z0, x0, x1 }], von vorn nach hinten aneinandergereiht
function buendeln(ab) {
  const fest = new Set(WELT.map(k => k.bild)), T = new Map();
  for (const o of LEVELG.children.slice(ab)) { if (fest.has(o)) continue; const k = o.material.uuid + Math.floor(o.position.z / 56); if (!T.has(k)) T.set(k, []); T.get(k).push(o); }
  for (const L of T.values()) {
    const P = [], N = [], U = [], I = [], v = new THREE.Vector3(); let n = 0;
    for (const o of L) { o.updateMatrix(); const g = o.geometry, p = g.attributes.position, q = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrix); P.push(v.x, v.y, v.z); v.fromBufferAttribute(q, i).transformDirection(o.matrix); N.push(v.x, v.y, v.z); U.push(u.getX(i), u.getY(i)); } for (let i = 0; i < g.index.count; i++) I.push(g.index.getX(i) + n); n += p.count; LEVELG.remove(o); g.dispose(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); LEVELG.add(new THREE.Mesh(g, L[0].material));
  }
}
// Alles, was sich nie bewegt, wird je Anstrich und 40 Meter ein einziges Netz. Gerechnet wird weiter mit den Kästen in WELT
function verschmelzen() {
  const frei = new Set([...GLAS, BOSS.k, ...RAUM.tische.map(t => t.k), ...RAUM.waagen.map(w => w.k), ...RAUM.tore.map(t => t.k), ...RAUM.fahrer.map(f => f.k), ...RAUM.pressen.map(p => p.k), ...[LIFT.A, LIFT.E].flatMap(C => [...C.vorn, ...C.hinten].map(t => t.k))].filter(Boolean).map(k => k.bild)), S = new Set(['hell', 'plat', 'bodenp', 'lauf', 'dunkel', 'holz', 'streif', 'rahmen', 'pfeilb', 'schau', 'fenster', 'feder', 'glas'].map(k => STOFF[k])), T = new Map();
  for (const o of LEVELG.children) { if (!o.isMesh || o.isInstancedMesh || frei.has(o) || o.children.length || !S.has(o.material) || !o.geometry.index) continue; const k = o.material.uuid + Math.floor(o.position.z / 40); if (!T.has(k)) T.set(k, []); T.get(k).push(o); }
  for (const L of T.values()) {
    let nv = 0, ni = 0; for (const o of L) { nv += o.geometry.attributes.position.count; ni += o.geometry.index.count; } const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = new Uint32Array(ni), v = new THREE.Vector3(); let n = 0, j = 0;
    for (const o of L) { o.updateMatrix(); const g = o.geometry, p = g.attributes.position, q = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < g.index.count; i++) I[j++] = g.index.getX(i) + n; for (let i = 0; i < p.count; i++, n++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrix).toArray(P, n * 3); v.fromBufferAttribute(q, i).transformDirection(o.matrix).toArray(N, n * 3); U[n * 2] = u.getX(i); U[n * 2 + 1] = u.getY(i); } LEVELG.remove(o); g.dispose(); }
    const g = new THREE.BufferGeometry(), m = L[0].material; g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(I, 1)); const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.castShadow = [STOFF.plat, STOFF.lauf, STOFF.dunkel, STOFF.holz].includes(m); o.matrixAutoUpdate = false; LEVELG.add(o);
  }
}
// Stirnwand mit Durchgang zum Fahrstuhl in der Mitte; s: auf welcher Seite die Kabine liegt
function torwand(h, z, y0, y1, s) { const m = (h.x0 + h.x1) / 2, v = s > 0 ? z : z + 1; kasten(h.x0, y0, z, m - 1.3, y1, z + 1); kasten(m + 1.3, y0, z, h.x1, y1, z + 1); kasten(m - 1.3, 2.55, z, m + 1.3, y1, z + 1); kasten(m - 1.3, y0, z, m + 1.3, 0, z + 1); for (const q of [-1, 1]) kasten(m + q * 1.36 - .09, 0, v - .1, m + q * 1.36 + .09, 2.7, v + .1, 'rahmen', false); kasten(m - 1.45, 2.55, v - .1, m + 1.45, 2.73, v + .1, 'rahmen', false); }
function huelle(y0, y1, saat) {
  const ab = LEVELG.children.length;
  const H = LV.hallen, zA = H[0].z1, zE = H[H.length - 1].z0; lichtHalle(zE, zA, y0, y1, H); let r = saat * 7919 + 3; const z = () => (r = r * 16807 % 2147483647) / 2147483647;
  H.forEach((h, i) => {
    kasten(h.x0 - 1, y0, h.z0, h.x0, y1, h.z1); kasten(h.x1, y0, h.z0, h.x1 + 1, y1, h.z1); kasten(h.x0, y0 - 1, h.z0, h.x1, y0, h.z1, 'glut', false); kasten(h.x0, y1, h.z0, h.x1, y1 + 1, h.z1, 'hell').bild.castShadow = false;
    if (!i) torwand(h, h.z1, y0, y1, 1); const n = H[i + 1]; if (!n) { torwand(h, h.z0 - 1, y0, y1, -1); return; }
    const breit = h.x1 - h.x0 > n.x1 - n.x0, w = breit ? h : n, e = breit ? n : h, a = breit ? h.z0 - 1 : h.z0; if (e.x0 - 1 > w.x0) kasten(w.x0, y0, a, e.x0 - 1, y1, a + 1); if (w.x1 > e.x1 + 1) kasten(e.x1 + 1, y0, a, w.x1, y1, a + 1);
  });
  for (let q = zA - 8; q > zE; q -= 14) { const h = H.find(k => q <= k.z1 && q > k.z0), m = (h.x0 + h.x1) / 2, b = (h.x1 - h.x0) / 2 - 7; kasten(m - b, y1 - .15, q - 1.2, m + b, y1 - .02, q + 1.2, 'licht', false); for (const s of [-1, 1]) { const x = s < 0 ? h.x0 + 1.3 : h.x1 - 1.3; kasten(x - .3, 13.25, q - 7.3, x + .3, 13.5, q - 6.7, 'holz', false); kasten(x - .22, 13.2, q - 7.22, x + .22, 13.25, q - 6.78, 'licht', false); kasten(Math.min(x, x + s * 1.3), 13.32, q - 7.05, Math.max(x, x + s * 1.3), 13.42, q - 6.95, 'holz', false); } }
  // kaputte Platten, Rohre und Beobachtungsfenster
  for (const h of H) for (let q = h.z1 - 5, n = 0; q > h.z0 + 6; q -= 7, n++) { const s = z() < .5 ? -1 : 1, x = d => s > 0 ? [h.x1 - d, h.x1] : [h.x0, h.x0 + d], y = Math.floor((y0 + 6 + z() * (y1 - y0 - 11)) / 2) * 2, L = (d, a, b, c, e, m) => kasten(x(d)[0], a, c, x(d)[1], b, e, m, false);
    if (n % 3 === 2) { L(.08, y, y + 2, q - 3.5, q + 3.5, 'fenster'); for (const v of [y - .08, y + 2]) L(.2, v - .06, v + .14, q - 3.7, q + 3.7, 'rahmen'); for (const v of [q - 3.7, q + 3.5]) L(.2, y - .14, y + 2.14, v, v + .2, 'rahmen'); }
    else { L(.03, y, y + 2, q - 2, q + (z() < .5 ? 0 : 2), 'loch'); L(.34, y + .5, y + .68, q - 2, q, 'dunkel'); L(.28, y + 1.2, y + 1.3, q - 2, q, 'holz'); const k = L(.1, y - 1.5, y + .5, q - 2, q, 'hell'); k.bild.rotation.z = s * (.25 + z() * .3); k.bild.position.x -= s * .35; } }
  buendeln(ab);
}
/* Räume: jede Bodenfläche wird ein geschlossener Raum mit Decke, Fenstern und Glasfronten vorn und hinten. Durch die Fronten geht es mit Tempo oder am Haken */
const hochBei = g => !g ? 0 : ['haken', 'zick', 'schleuder', 'arena'].includes(g.art) || g.sub === 'haken' ? 12 : g.art === 'wand' || g.art === 'quer' ? 9.2 : 6.6;
const licht = (x, y, z, b = 1.8) => { kasten(x - b, y - .06, z - .35, x + b, y, z + .35, 'licht', false); };
// Tür in einer Wand: fliegt auf, sobald du dagegenrennst, schießt oder schlägst
function tuerblatt(x, z, b = 1.2, h = 3) { const k = kasten(x - b, 0, z - .07, x + b, h, z + .07, 'tuer'); GLAS.push(k); const t = (a, c, e, f, d, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(e - a, f - c, d), STOFF[m]); o.position.set((a + e) / 2, (c + f) / 2 - h / 2, 0); k.bild.add(o); }; t(-.55, 1.75, .55, 2.5, .17, 'schirm'); t(b - .42, 1.1, b - .16, 1.24, .32, 'dunkel'); t(-b + .1, .12, b - .1, .5, .16, 'dunkel'); for (const s of [-1, 1]) kasten(x + s * b - .09, 0, z - .24, x + s * b + .09, h + .16, z + .24, 'rahmen', false); kasten(x - b, h, z - .24, x + b, h + .16, z + .24, 'rahmen', false); return k; }
function glasfront(x, z, b, h) { // Loch von Wand zu Wand voller Scheiben, darum herum alles dicht
  const n = Math.round(b / 2), w = 2 * b / n, m = h * .52, d = .06; if (b < 12) for (const s of [-1, 1]) kasten(x + (s < 0 ? -12 : b), -14, z - .2, x + (s < 0 ? -b : 12), 18, z + .2); kasten(x - b, h, z - .2, x + b, 18, z + .2); kasten(x - b, -14, z - .2, x + b, -1, z + .2);
  for (let i = 0; i < n; i++) { const a = x - b + i * w; kasten(a, 0, z - d, a + w, m, z + d, 'glas'); kasten(a, m, z - d, a + w, h, z + d, 'glas'); if (i) kasten(a - .07, 0, z - .13, a + .07, h, z + .13, 'rahmen', false); }
  kasten(x - b, m - .07, z - .13, x + b, m + .07, z + .13, 'rahmen', false); kasten(x - b, h - .22, z - .27, x + b, h, z + .27, 'rahmen', false); for (const s of [-1, 1]) kasten(x + s * b - (s > 0 ? .22 : 0), 0, z - .27, x + s * b + (s < 0 ? .22 : 0), h, z + .27, 'rahmen', false);
}
function raeume() {
  const P = LV.plan, innen = g => g && (g.art === 'boden' && g.a - g.b >= 10 || g.art === 'raum'), weit = g => g && (['haken', 'zick', 'schleuder'].includes(g.art) || g.sub === 'haken');
  P.forEach((g, i) => { if (innen(g) && !g.zimmer) g.h = Math.max(hochBei(P[i - 1]), hochBei(P[i + 1]), g.art === 'raum' ? g.weg.some(w => w.a === 'presse') ? 12 : 9.2 : g.br > 6 ? 8 : 0, LOESCHER.some(k => k.fliegt && k.start[2] < g.a + 8 && k.start[2] > g.b - 8) ? 11 : 0); });
  // Lücken, Laufwände und Hakenstrecken werden Schächte mit Wänden und Decke
  P.forEach((g, i) => {
    if (innen(g)) return; const h = Math.max(hochBei(g), (P[i - 1] || {}).h || 0, (P[i + 1] || {}).h || 0); if (g.art === 'arena') { glasfront(g.x, g.a - .3, 12, 12); return; }
    if (g.art === 'quer') { const [a, b] = [g.x0, g.x1].sort((p, q) => p - q); kasten(a - 7, h, g.b, b + 7, h + .3, g.a); kasten(a - 7, -14, g.b, a - 6.3, h, g.a); kasten(b + 6.3, -14, g.b, b + 7, h, g.a); for (let x = a; x <= b; x += 7) licht(x, h, g.m); return; }
    const b = { fahrt: 7.4, seit: 6.8 }[g.art] || 6, l = g.a - g.b; if (g.art === 'boden') { g.h = h; } for (const s of [-1, 1]) { kasten(g.x + (s < 0 ? -b - .4 : b), -14, g.b, g.x + (s < 0 ? -b : b + .4), h, g.a); if (l > 6) kasten(g.x + s * (b - .03) - .03, h - 1.5, g.b, g.x + s * (b - .03) + .03, h - 1.36, g.a, 'streif', false); } kasten(g.x - b, h, g.b, g.x + b, h + .3, g.a); for (let z = g.a - 3; z > g.b + 1; z -= 7) licht(g.x, h, z);
  });
  P.forEach((g, i) => {
    if (!innen(g) || g.zimmer) return; const b = g.br || 12, x = g.x, h = g.h, v = P[i - 1], n = P[i + 1];
    if (g.kam) for (const z of [g.a - 1, g.b + 1]) kasten(x - 12, 8, z - .2, x + 12, 18, z + .2);
    else { if (i && !innen(v)) glasfront(x, g.a - .3, b, h); if (n && !(innen(n) && n.kam)) glasfront(x, g.b + (innen(n) ? 0 : .22), innen(n) ? Math.min(b, n.br || 12) : b, innen(n) ? Math.min(h, n.h) : h); }
    kasten(x - b, h, g.b, x + b, h + .3, g.a); for (let z = g.a - 3.5; z > g.b + 2; z -= 7) for (const s of b > 6 ? [-1, 1] : [0]) licht(x + s * 6, h, z);
    if (b > 6) return; const l = g.a - g.b, N = Math.max(2, Math.round(l / 4.5)), w = l / N;
    for (const s of [-1, 1]) { const K = (y0, y1, z0, z1, m, f = true, t = .3) => kasten(s > 0 ? x + b : x - b - t, y0, z0, s > 0 ? x + b + t : x - b, y1, z1, m, f); K(-1, 1.2, g.b, g.a, 'hell'); K(h - 2.4, h, g.b, g.a, 'hell');
      for (let j = 0; j < N; j++) { const z = g.b + j * w, zu = (j + i + (s > 0 ? 1 : 0)) % 3 === 0; if (zu) { K(1.2, h - 2.4, z, z + w, 'hell'); continue; } K(1.2, h - 2.4, z, z + .35, 'hell'); K(1.2, h - 2.4, z + w - .35, z + w, 'hell'); const k = K(1.2, h - 2.4, z + .35, z + w - .35, 'glas', true, .1); GLAS.splice(GLAS.indexOf(k), 1); k.stoff = 'panzer'; for (const y of [1.2, h - 2.5]) kasten(x + s * (b - .04) - .05, y, z + .35, x + s * (b - .04) + .05, y + .1, z + w - .35, 'rahmen', false); } }
  });
}
const feder = (x, y, z, hoch, br = 1.2) => { kasten(x - br, y, z - 1.2, x + br, y + .12, z + 1.2, 'feder').hoch = !!hoch; };
const wandMitTuer = (x, z, br, h) => { kasten(x - br, 0, z - .2, x - 3, h, z); kasten(x + 3, 0, z - .2, x + br, h, z); kasten(x - 3, 4, z - .2, x + 3, h, z); kasten(x - 3, 0, z - .15, x + 3, 4, z - .05, 'glas'); };
const ANKERFORM = bau([[['z', .62, .5, .12, 8], '#2a2f36', 0, -.06], [['r', .78, .09], '#ff7a14', 0, -.2, 0, 1.571], [['r', .78, .035], '#ff7a14!', 0, -.29, 0, 1.571], ...[0, 1, 2, 3].map(i => [['b', .1, .1, .5], '#8f99a3', Math.sin(i * 1.571) * .5, -.17, Math.cos(i * 1.571) * .5, .12, i * 1.571]), [['z', .16, .1, .2, 10], '#8f99a3', 0, -.2], [['k', .1], '#ff7a14!', 0, -.33]]); // Hakenplatte: Teller, Leuchtring und Öse in der Mitte
function anker(x, y, z) { kasten(x - .5, y, z - .5, x + .5, y + .6, z + .5, 'holz'); kasten(x - .06, y + .6, z - .06, x + .06, 18, z + .06, 'dunkel', false); netz(ANKERFORM, LEVELG, x, y, z).castShadow = false; }
function pfeil(x, y, z, s) { for (const v of [-1, 1]) { const k = kasten(x - 1.1, y - .22, z, x + 1.1, y + .22, z + .12, 'feder', false); k.bild.position.y += v * .66; k.bild.rotation.z = -s * v * .75; } }
/* Laufwand: weiß mit orangen Pfeilen in Laufrichtung, auf beiden Seiten. dx, dz: Richtung */
STOFF.schirm = new THREE.MeshBasicMaterial({ color: '#1b2026' });
STOFF.pfeilb = (() => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 128; g.fillStyle = '#fff'; g.beginPath(); for (const [i, [x, y]] of [[24, 10], [66, 10], [112, 64], [66, 118], [24, 118], [70, 64]].entries()) i ? g.lineTo(x, y) : g.moveTo(x, y); g.fill(); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color('#ff6a10').multiplyScalar(1.5), alphaTest: .5, polygonOffset: true, polygonOffsetFactor: -2 }); })();
const PFEILFORM = [false, true].map(m => { const g = new THREE.PlaneGeometry(1.7, 1.7), u = g.attributes.uv; if (m) for (let i = 0; i < u.count; i++) u.setX(i, 1 - u.getX(i)); return g; });
function laufwand(x0, y0, z0, x1, y1, z1, dx, dz) {
  const k = kasten(x0, y0, z0, x1, y1, z1, 'lauf'), quer = !!dx, L = quer ? x1 - x0 : z1 - z0, n = Math.max(2, Math.round(L / 3.2)); for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const w = (i + .5) / n * L, links = quer ? s * dx < 0 : s * dz > 0, o = new THREE.Mesh(PFEILFORM[links ? 1 : 0].clone(), STOFF.pfeilb); o.position.set(quer ? x0 + w : s > 0 ? x1 + .015 : x0 - .015, 2.7, quer ? s > 0 ? z1 + .015 : z0 - .015 : z0 + w); o.rotation.y = quer ? s > 0 ? 0 : Math.PI : s * Math.PI / 2; LEVELG.add(o); } return k;
}
// Jeder Baustein hängt sich vorn an; c.z ist die aktuelle Kante, c.x die Mitte der Bahn. plan merkt sich die Abschnitte für die Prüfung.
function strecke(z) {
  const c = { z, x: 0, b: 6, hz: z }, merk = (art, l, s, mehr) => { LV.plan.push({ art, a: c.z, b: c.z - l, s, x: c.x, ...mehr }); c.z -= l; return c; };
  const halle = () => { LV.hallen.push({ z1: c.hz, z0: c.z, x0: c.x - 12, x1: c.x + 12 }); c.hz = c.z; };
  c.boden = (l, b = 6) => { c.b = b; LV.marken.push([c.x, .05, c.z - 2, 0, b + 1]); kasten(c.x - b, -1, c.z - l, c.x + b, 0, c.z, 'bodenp'); return merk('boden', l, 0, { br: b }); };
  c.leer = l => merk('leer', l);
  c.wand = (s, l) => { const x = c.x + s * 3.9; laufwand(x - .5, -4, c.z - l + 1, x + .5, 9, c.z - .5, 0, -1); return merk('wand', l, s); };
  c.zick = (s, n) => { for (let i = 0; i < n; i++) { const x = c.x + (i % 2 ? -s : s) * 2.8, a = c.z - .5 - i * 12; laufwand(x - .5, -4, a - 15, x + .5, 10, a, 0, -1); } return merk('zick', n * 12 + 5, s); };
  c.seit = n => { for (let i = 0; i < n; i++) { const x = c.x + (i % 2 ? 3 : -3), a = c.z - 3 - i * 9.5; kasten(x - 3.1, -1, a - 7.2, x + 3.1, 0, a + .1, 'plat'); } return merk('seit', n * 9.5 + 3); };
  c.haken = n => { for (let i = 0; i < n; i++) anker(c.x + (i % 2 ? 1.5 : -1.5), 10, c.z - 12 - i * 17); return merk('haken', 25 + (n - 1) * 17); };
  c.schleuder = (l = 15) => { feder(c.x, 0, c.z + 1.6, false, c.b - .4); return merk('schleuder', l); };
  // Seitwärts: 16 m tiefe Querhalle, s = Richtung, art = wand | platten | haken
  c.quer = (s, art, n = 1) => {
    halle(); const m = c.z - 8, L = art === 'wand' ? 17 : art === 'platten' ? n * 9.5 + 3 : 25 + (n - 1) * 17, x0 = c.x, x1 = c.x + s * (12 + L), K = (a, b, z0, z1, y0, y1, st) => kasten(Math.min(x0 + s * a, x0 + s * b), y0, z0, Math.max(x0 + s * a, x0 + s * b), y1, z1, st);
    kasten(x0 - 6, -1, c.z - 16, x0 + 6, 0, c.z, 'bodenp'); kasten(x1 - 6, -1, c.z - 16, x1 + 6, 0, c.z, 'bodenp'); LV.marken.push([x0, .05, m + 3, -s * Math.PI / 2, 6], [x1, .05, m, 0, 6]);
    if (art === 'wand') laufwand(Math.min(x0 + s * 6.5, x0 + s * (5 + L)), -4, m - 4.4, Math.max(x0 + s * 6.5, x0 + s * (5 + L)), 9, m - 3.4, s, 0); if (art === 'platten') for (let i = 0; i < n; i++) { const q = m + (i % 2 ? 2.6 : -2.6); K(8.8 + i * 9.5, 16.1 + i * 9.5, q - 3.2, q + 3.2, -1, 0, 'plat'); } if (art === 'haken') for (let i = 0; i < n; i++) anker(x0 + s * (18 + i * 17), 10, m + (i % 2 ? 1.2 : -1.2));
    for (let i = 0; i < 3; i++) pfeil(x0 + s * (i * 2.6 - 2.6), 3.4, c.z - 16, s); LV.hallen.push({ z1: c.z, z0: c.z - 16, x0: Math.min(x0, x1) - 12, x1: Math.max(x0, x1) + 12 }); merk('quer', 16, s, { sub: art, n, x0, x1, m }); c.x = x1; c.hz = c.z; c.b = 6; return c;
  };
  c.sperre = d => { kasten(c.x - 12, 1.15, c.z + d - 2, c.x + 12, 8, c.z + d, 'dunkel'); return c; };
  c.tuer = (d, b = 6) => { wandMitTuer(c.x, c.z + d, b, 8); return c; };
  c.g = (x, d) => { loescher(c.x + x, 0, c.z + d); return c; }; c.f = (x, y, d) => { loescher(c.x + x, y, c.z + d, true); return c; }; c.l = (art, x, d) => { liegt(art, c.x + x, 0, c.z + d); return c; };
  c.m = (...L) => { for (const [q, d] of L) { const x = c.x + q; kasten(x - 1.8, 0, c.z + d - .8, x + 1.8, 1.15, c.z + d + .8, 'plat'); } return c; };
  // Räume über die ganze Hallenbreite. weg = Wegpunkte [x, Abstand, Aktion] für die automatische Prüfung
  const raum = (l, weg) => { c.b = 12; LV.marken.push([c.x, .05, c.z - 2, 0, 13]); kasten(c.x - 12, -1, c.z - l, c.x + 12, 0, c.z, 'bodenp'); return merk('raum', l, 0, { weg: weg.map(([x, d, a]) => ({ x: c.x + x, z: c.z - d, a })) }); };
  const mauer = (d, l0, l1, h = 6, y = 0) => kasten(c.x + Math.min(l0, l1), y, c.z - d - .2, c.x + Math.max(l0, l1), h, c.z - d + .2), glas = (d, l0, l1, h = 4, y = 0) => kasten(c.x + l0, y, c.z - d - .06, c.x + l1, h, c.z - d + .06, 'glas'), L = (x, d) => loescher(c.x + x, 0, c.z - d), F = (x, y, d) => loescher(c.x + x, y, c.z - d, true);
  // Schlange: hin und her durch Zwischenwände, manche haben eine Scheibe als Abkürzung
  c.schlange = (n, s0 = 1, fenster = []) => { const W = []; for (let i = 0; i < n; i++) { const s = i % 2 ? -s0 : s0, d = 7 + i * 10; if (fenster.includes(i)) { mauer(d, -s * 12, -s * 5); mauer(d, -s * 5, s * 1, 7, 4); glas(d, Math.min(-s * 5, s), Math.max(-s * 5, s)); mauer(d, s * 1, s * 6); } else mauer(d, -s * 12, s * 6); for (let q = 0; q < 2; q++) pfeil(c.x + s * (q * 2.2 + (fenster.includes(i) ? 2.2 : 1)), 2.6, c.z - d + .21, s); W.push([s * 9, d - 2.5], [s * 9, d + 2.5]); if (i < n - 1) L(-s * 7, d + 5); L(s * 3, d + 4); } return raum(n * 10 + 6, [...W, [0, n * 10 + 4]]); };
  // Flaschentisch in der Engstelle, dahinter wartet eine ganze Versammlung
  c.tischsaal = (n = 7) => { mauer(8, -12, -3, 8); mauer(8, 3, 12, 8); mauer(8, -3, 3, 8, 3.2); tisch(c.x, c.z - 8, 5.9, Math.max(6, n)); for (let i = 0; i < n; i++) { const w = (i / Math.max(1, n - 1) - .5) * 2; L(w * 9.5, 21 + (i % 2) * 5 - Math.abs(w) * 3); } return raum(36, [[0, 4], [0, 12], [0, 34]]); };
  // Waage hoch oben an der Seite, Tor voraus: Billy muss fliegen
  c.waagensaal = (s = 1, n = 2) => { kasten(c.x + Math.min(s * 8.4, s * 12), 0, c.z - 18, c.x + Math.max(s * 8.4, s * 12), 3, c.z - 12, 'dunkel'); const T = tor(c.x, c.z - 25); waage(c.x + s * 10.2, 3, c.z - 15, T); mauer(25, -12, -3, 9); mauer(25, 3, 12, 9); mauer(25, -3, 3, 9, 5); for (let i = 0; i < n; i++) L((i % 2 ? 5 : -5) * (i > 1 ? .5 : 1), 18 + i * 1.5); return raum(32, [[0, 6], [0, 8, 'jimmy'], [0, 22], [0, 30]]); };
  // Kleine Zimmer hintereinander, jedes mit einer Tür an anderer Stelle und oft einer Scheibe daneben. voll = Löscher je Zimmer
  c.zimmer = (voll, s = 1) => { const n = voll.length, l = n * 9 + .4, W = [], Z = [], X = [0, 2.6 * s, -2.6 * s, 0, 2.6 * s], K = (a, b, d, y0, y1, st) => kasten(c.x + a, y0, c.z - d - .2, c.x + b, y1, c.z - d + .2, st);
    for (let i = 0; i <= n; i++) { const d = .2 + i * 9, x = X[i % 5], f = i % n ? (x > 0 ? -2.3 : 2.3) : 0; K(-12, 12, d, 4.4, 18); K(-12, 12, d, -14, -1); K(-12, x - 1.2, d, f < 0 ? 2.9 : 0, 4.4); K(x + 1.2, 12, d, f > 0 ? 2.9 : 0, 4.4); K(x - 1.2, x + 1.2, d, 3, 4.4);
      if (f) { const u = f < 0 ? [-12, f - 1.2, f + 1.2, x - 1.2] : [x + 1.2, f - 1.2, f + 1.2, 12]; K(u[0], u[1], d, 0, 2.9); K(u[2], u[3], d, 0, 2.9); K(f - 1.2, f + 1.2, d, 0, .9); kasten(c.x + f - 1.2, .9, c.z - d - .05, c.x + f + 1.2, 2.9, c.z - d + .05, 'glas'); for (const y of [.86, 2.86]) kasten(c.x + f - 1.25, y, c.z - d - .24, c.x + f + 1.25, y + .1, c.z - d + .24, 'rahmen', false); }
      tuerblatt(c.x + x, c.z - d); W.push([x, d - 1.4], [x, d + 1.2]); if (i === n) break; Z.push({ z: c.z - d, ecke: c.x + (X[(i + 1) % 5] > 0 ? -4 : 4) }); licht(c.x, 4.4, c.z - d - 4.5, 1.4); for (let q = 0; q < voll[i]; q++) L(voll[i] === 1 ? -x * .5 : q % 2 ? 2 : -2, d + 5.6 + (q >> 1) * 1.6); }
    for (const q of [-1, 1]) { kasten(c.x + (q < 0 ? -5.4 : 5), -1, c.z - l, c.x + (q < 0 ? -5 : 5.4), 4.4, c.z); kasten(c.x + q * 4.98 - .02, 3.5, c.z - l, c.x + q * 4.98 + .02, 3.62, c.z, 'streif', false); } kasten(c.x - 5.4, 4.4, c.z - l, c.x + 5.4, 4.7, c.z); LV.marken.push([c.x, .05, c.z - 2, 0, 5.4]); kasten(c.x - 5.4, -1, c.z - l, c.x + 5.4, 0, c.z, 'bodenp');
    return merk('raum', l, 0, { br: 5, kam: 1, zimmer: Z, weg: W.map(([x, d]) => ({ x: c.x + x, z: c.z - d })) }); };
  // Zeitkammer: Glastüren an beiden Enden, innen steht die Zeit, wenn du stehst
  c.kammer = (l, G, M = [], pressen = 0) => { for (const d of [1, l - 1]) { mauer(d, -12, -3, 8); mauer(d, 3, 12, 8); mauer(d, -3, 3, 8, 4); glas(d, -3, 3); } schrift('ZEITKAMMER', c.x, 5.7, c.z - .78, 9, 0, '#d9621c', .9); kammer(c.x - 12, c.z - 1, c.x + 12, c.z - l + 1); for (const [x, d] of G) L(x, d); for (const [x, d] of M) { kasten(c.x + x - 1.8, 0, c.z - d - .8, c.x + x + 1.8, 1.15, c.z - d + .8, 'plat'); } const W = [[0, 4]]; for (let i = 0; i < pressen; i++) { const d = l / 2 + (i - (pressen - 1) / 2) * 9; presse(c.x, c.z - d, 24, i * .4); W.push([0, d - 3.4, 'presse'], [0, d + 3]); } raum(l, [...W, [0, l - 3]]); LV.plan[LV.plan.length - 1].kam = 1; return c; };
  // Pressen: durchrennen, wenn sie hochfahren
  c.pressen = n => { schrift('VORSICHT PRESSE', c.x - 11.93, 3, c.z - 7, 8, Math.PI / 2, '#d9621c', .8); schrift('VORSICHT PRESSE', c.x + 11.93, 3, c.z - 7, 8, -Math.PI / 2, '#d9621c', .8); const W = [[0, 3]]; for (let i = 0; i < n; i++) { presse(c.x, c.z - 8 - i * 8.5, 24, i * .37 % 1); W.push([0, 8 + i * 8.5 - 3.4, 'presse'], [0, 8 + i * 8.5 + 2.6]); } return raum(n * 8.5 + 8, W); };
  c.band = (l, v = 7, G = []) => { band(c.x - 5, c.z - 1, c.x + 5, c.z - l + 1, v); for (const [x, d] of G) L(x, d); return c.boden(l, 6); };
  // Fahrende Plattformen über dem Schacht
  c.fahrt = n => { const K = []; for (let i = 0; i < n; i++) { const a = c.z - 3.2 - i * 9.2; K.push(fahrer(kasten(c.x - 3.5, -.8, a - 6.8, c.x + 3.5, 0, a + .1, 'plat'), 0, 3.2, 5.5, i * .33)); } return merk('fahrt', n * 9.2 + 3.2, 0, { K }); };
  // Sprung durch eine Scheibe mitten über der Lücke
  c.scheibe = (l = 6.5) => { kasten(c.x - 6, -.5, c.z - l / 2 - .06, c.x + 6, 5, c.z - l / 2 + .06, 'glas'); kasten(c.x - 12, -4, c.z - l / 2 - .2, c.x - 6, 8, c.z - l / 2 + .2); kasten(c.x + 6, -4, c.z - l / 2 - .2, c.x + 12, 8, c.z - l / 2 + .2); kasten(c.x - 6, 5, c.z - l / 2 - .2, c.x + 6, 8, c.z - l / 2 + .2); return merk('leer', l); };
  c.sag = (text, d = 10) => { LV.hinweise.push([c.z + d, text]); return c; };
  c.zu = (saat, l = 0) => { c.z -= l; halle(); huelle(-14, 18, saat); LIFT.A = kabine(0, 10 + KAB.t); LIFT.E = kabine(c.x, c.z - 1 - KAB.t); liftSchild(LIFT.E, false); return c; };
  c.ziel = saat => { c.boden(22); saftBaue(c.x, 0, c.z + 7); return c.zu(saat); };
  return c;
}
// Der Boss kommt ganz zuletzt. saat hält Einrichtung und Fundorte fest
const LEVELS = [
  { saat: 0, name: 'Probelauf', motto: 'Laufen, springen, rutschen', ziel: 85, baue() { const c = strecke(9);
    c.boden(22).sag('Vor dir ist ein Loch im Boden. Spring einfach drüber.').leer(4.5).boden(11).leer(5).boden(16).g(0, 4).l('banane', -2, 11).sag('Der Rote da ist ein Roboter. Mit genug Schwung kannst du ihn umrennen.', 14).wand(1, 14).boden(14).sag('An Wänden mit orangen Pfeilen kannst du entlanglaufen.', 30);
    c.boden(26).sperre(16).tuer(5).sag('Unter der Sperre durchrutschen, dann durch die Scheibe. Die ist versichert.', 24).zimmer([0, 1, 1], -1).sag('Rutsch unter dem Tisch durch. Die Flaschen darauf stehen unter Druck.', 3).tischsaal(5).boden(16).sag('Orange Platten schleudern dich nach vorn.', 14).schleuder().boden(20).sag('Hier geht es um die Ecke. Folge den Pfeilen.', 8).quer(1, 'wand').boden(20).l('kies', 2, 8).l('nieter', -2, 8).sag('Haken gedrückt halten, dann schwingst du am Ring über das Loch.', 12).haken(1).boden(20).g(-3, 6);
    c.zimmer([1, 2], 1).sag('Das Tor hängt an der orangen Waage da oben. Wirf Billy drauf. Er macht das gern.', 0).waagensaal(1, 1).boden(14).zick(1, 2).boden(18).g(0, 6).zimmer([1, 1, 2], -1).sag('Den Pfeilen nach. Oder durch die Scheibe, wenn du es eilig hast.', 4).schlange(2, 1, [1]).boden(14).seit(3).boden(16).scheibe().boden(20).sag('Da vorn steht dein Orangensaft. Ohne den fährt der Fahrstuhl nicht.', 10).leer(6).ziel(1); } },
  { saat: 7, name: 'Nachprüfung', motto: 'Dasselbe, nur schneller', ziel: 75, baue() { const c = strecke(9);
    c.boden(20).leer(5).boden(16).g(0, 4).l('banane', -2, 10).wand(-1, 14).boden(14).zick(1, 2).boden(26).f(0, 5, 14).f(3, 6, 4).sag('Haken gedrückt halten, dann ziehst du dich auch an fliegende Roboter ran.', 18).sag('Danach bist du kurz in der Luft und alles wird langsam. Genug Zeit für den nächsten.', 6).leer(5).boden(16).g(-3, 6).g(3, 6);
    c.quer(-1, 'wand').boden(16).seit(3).boden(16).sperre(10).scheibe().boden(16).haken(2).boden(20).g(0, 8).zimmer([1, 2], 1).schlange(2, -1, [0]).boden(14).schleuder().boden(20).g(-3, 6).zimmer([1, 1, 2], -1).tischsaal(6).boden(16).wand(1, 16).boden(26).f(-3, 5, 16).f(3, 6, 8).g(0, 5).leer(6).ziel(8); } },
  { saat: 1, name: 'Wandlauf', motto: 'Fast alles an der Wand', ziel: 105, baue() { const c = strecke(9);
    c.boden(20).wand(1, 16).boden(12).g(0, 3).wand(-1, 18).boden(16).l('kies', 0, 10).sag('Von Wand zu Wand springen. Und nicht runterschauen.').zick(1, 3).boden(20).g(-3, 7).g(3, 4).quer(-1, 'wand').boden(16).fahrt(2).boden(14).zimmer([1, 1, 2], -1).sag('Hin und her, oder einfach mitten durch die Scheibe.', 4).schlange(3, 1, [1]);
    c.boden(14).schleuder().boden(24).g(-3, 6).l('korken', 3, 14).zick(-1, 4).boden(24).g(0, 6).f(0, 5, -6).sag('Zieh dich an den fliegenden Roboter ran. Das schaltet ihn aus.', 12).haken(2).boden(20).quer(1, 'platten', 3).boden(18).g(0, 5).wand(1, 18).boden(14).scheibe().tischsaal(6);
    c.boden(14).schleuder().boden(20).g(-3, 8).g(3, 8).quer(1, 'wand').boden(16).wand(-1, 16).boden(14).zick(1, 3).boden(18).g(0, 6).haken(2).boden(20).g(-3, 8).scheibe().waagensaal(-1, 2).ziel(2); } },
  { saat: 8, name: 'Dauerlauf', motto: 'Lang und ohne Pause', ziel: 100, baue() { const c = strecke(9);
    c.boden(20).zick(-1, 3).boden(16).l('kies', 0, 8).haken(2).boden(20).g(-3, 7).g(3, 7).wand(-1, 16).boden(12).wand(1, 16).boden(26).f(-3, 5, 18).f(3, 6, 10).f(0, 7, 2).sag('Drei hintereinander. Erst wieder landen, wenn alle aus sind.', 24).quer(1, 'platten', 2).boden(16).fahrt(2).boden(16);
    c.schleuder().boden(20).g(0, 6).zick(1, 4).boden(20).l('korken', 0, 12).g(-3, 5).g(3, 5).scheibe().boden(16).haken(3).boden(20).quer(-1, 'haken', 2).boden(16).zimmer([2, 1], 1).schlange(3, -1, [1]).boden(14).seit(3).boden(16).wand(-1, 18).boden(14).zimmer([0, 2, 1], -1).waagensaal(1, 2).ziel(9); } },
  { saat: 2, name: 'Volles Haus', motto: 'Viele Roboter auf einmal', ziel: 115, baue() { const c = strecke(9);
    c.boden(48, 12).l('banane', 0, 40).m([-7, 32], [4, 28], [-2, 18], [7, 12], [-8, 8]).g(-4, 24).g(6, 20).g(0, 11).g(-6, 4).sag('Hier stehen viele. Umrennen, schießen oder Billy werfen. Such dir was aus.', 42).zimmer([0, 2, 1], -1).schlange(4, -1, [1, 2]).tischsaal(8).boden(20, 12).g(-5, 8).g(5, 8).quer(1, 'platten', 2);
    c.boden(16).zimmer([0, 1, 1], 1).sag('In diesem Raum steht die Zeit, solange du stehst. Frag nicht, wozu wir das gebaut haben.', 8).kammer(36, [[-6, 14], [0, 18], [6, 14], [-8, 24], [8, 24], [0, 28]], [[-4, 10], [5, 20]]).boden(14).wand(-1, 16).boden(46, 12).l('korken', 0, 38).m([-5, 28], [6, 24], [0, 16]).g(-5, 24).g(6, 20).g(-2, 12).g(3, 8).f(0, 5, 10);
    c.waagensaal(-1, 3).quer(-1, 'wand').boden(16).zimmer([1, 2], -1).tischsaal(9).boden(16).wand(1, 16).boden(14).kammer(34, [[-6, 12], [6, 12], [0, 17], [-8, 24], [8, 24], [-3, 29], [3, 29]], [[0, 9]]).boden(14).seit(3).boden(16).zimmer([1, 1, 2], 1).schlange(3, 1, [0, 2]).boden(30, 12).m([-7, 20], [7, 20]).g(-7, 14).g(7, 14).f(4, 5, 8).leer(6).ziel(3); } },
  { saat: 9, name: 'Luftpost', motto: 'Fliegende Roboter', ziel: 95, baue() { const c = strecke(9);
    c.boden(30, 12).l('nieter', 0, 22).m([-6, 18], [6, 14]).g(-5, 12).g(5, 9).g(0, 5).zimmer([0, 1, 1], 1).tischsaal(8).boden(16).wand(-1, 16).boden(46, 12).l('kies', 0, 38).m([-7, 30], [5, 26], [-3, 16], [7, 12]).g(-5, 26).g(6, 20).g(0, 13).f(-5, 5, 18).f(4, 6, 10).f(0, 6, 3).sag('Drei fliegende auf einmal. Von einem zum nächsten, ohne zu landen.', 36);
    c.schlange(3, -1, [0, 1]).quer(-1, 'platten', 2).boden(16).zimmer([1, 2], -1).kammer(36, [[-6, 13], [6, 13], [0, 19], [-8, 25], [8, 25], [0, 30]], [[-4, 9], [4, 21]]).boden(14).zick(1, 2).boden(18).g(0, 6).zimmer([1, 1, 2], 1).waagensaal(1, 3).boden(16).fahrt(2).boden(30, 12).m([-7, 20], [7, 20]).g(-6, 15).g(6, 15).f(0, 5, 8).zimmer([2, 1], -1).tischsaal(9).boden(16).scheibe().boden(16).leer(6).ziel(10); } },
  { saat: 3, name: 'Hangelstrecke', motto: 'Von Ring zu Ring', ziel: 85, baue() { const c = strecke(9);
    c.boden(20).sag('Haken einfach gedrückt halten, dann schwingst du von Ring zu Ring.').haken(2).boden(26).g(0, 8).l('banane', 3, 14).haken(4).boden(26).g(-3, 9).g(3, 6).wand(1, 16).boden(12).sag('Zur Seite drehen und den nächsten Ring greifen.', 4).quer(1, 'haken', 2).boden(16).fahrt(3).boden(16).haken(3).boden(20).zimmer([1, 2], -1).schlange(2, 1, [0, 1]);
    c.boden(20).l('kies', 0, 14).g(0, 6).zick(-1, 3).boden(20).schleuder().boden(24).f(0, 5, 2).haken(5).boden(28).g(-3, 10).g(3, 8).quer(-1, 'haken', 3).boden(16).scheibe().boden(16).zimmer([1, 1, 2], 1).waagensaal(1, 2).boden(14).haken(3).boden(26).wand(-1, 16).ziel(4); } },
  { saat: 10, name: 'Tiefschacht', motto: 'Ringe über dem Abgrund', ziel: 100, baue() { const c = strecke(9);
    c.boden(20).haken(3).boden(20).g(0, 7).l('nieter', 3, 12).wand(-1, 16).boden(12).quer(-1, 'haken', 2).boden(16).haken(4).boden(26).f(-3, 5, 18).f(3, 6, 9).g(0, 5).zick(1, 3).boden(16).fahrt(3).boden(16).l('kies', 0, 8).schleuder().boden(24).g(-3, 8).g(3, 6);
    c.haken(2).boden(20).zimmer([1, 1, 2], 1).pressen(2).boden(14).haken(5).boden(26).f(0, 5, 14).f(-4, 6, 6).quer(1, 'wand').boden(16).zimmer([2, 1], -1).schlange(2, -1, [0]).boden(14).seit(3).boden(16).quer(1, 'haken', 3).boden(16).scheibe().boden(16).haken(3).boden(20).ziel(11); } },
  { saat: 4, name: 'Standzeit', motto: 'Die Zeit läuft nur mit dir', ziel: 120, baue() { const c = strecke(9);
    c.boden(20).zimmer([2, 1], -1).sag('Auch hier läuft die Zeit nur, wenn du läufst.', 6).kammer(30, [[-5, 14], [5, 14], [0, 20]], [[0, 10]]).boden(14).l('nieter', 0, 8).wand(1, 16).boden(14).zimmer([0, 2, 1], 1).sag('Pressen in Zeitlupe. Stehen bleiben, schauen, los.', 4).kammer(40, [[-8, 34], [8, 34]], [], 3).boden(16).haken(2).boden(20).quer(1, 'platten', 2);
    c.boden(14).kammer(44, [[-8, 12], [8, 12], [-3, 18], [3, 18], [-9, 26], [9, 26], [0, 30], [-5, 36], [5, 36]], [[-5, 9], [5, 9], [0, 24]]).boden(14).scheibe().boden(14).zick(1, 3).boden(16).fahrt(2).boden(16).quer(-1, 'wand').boden(14).zimmer([0, 1, 1], -1).tischsaal(7);
    c.boden(14).wand(-1, 16).boden(14).fahrt(3).boden(16).g(0, 6).zimmer([1, 2], 1).kammer(36, [[-9, 10], [9, 10], [-6, 17], [6, 17], [0, 20], [-9, 27], [9, 27], [0, 31]], [[0, 13]], 0).boden(16).schleuder().boden(20).ziel(5); } },
  { saat: 11, name: 'Zeitlupe', motto: 'Pressen und stehende Zeit', ziel: 125, baue() { const c = strecke(9);
    c.boden(20).wand(1, 16).boden(14).zimmer([0, 2, 1], 1).kammer(34, [[-6, 12], [6, 12], [0, 18], [-8, 25], [8, 25]], [[0, 9]]).boden(14).l('kies', 0, 8).haken(2).boden(20).g(0, 6).zimmer([0, 1, 1], -1).kammer(40, [[-8, 34], [8, 34], [0, 35]], [], 3).boden(16).fahrt(3).boden(16).quer(-1, 'platten', 3).boden(16).zick(-1, 3).boden(26).f(-3, 5, 16).f(3, 6, 8);
    c.schleuder().boden(20).g(-3, 6).g(3, 6).kammer(44, [[-8, 12], [8, 12], [0, 18], [-5, 24], [5, 24], [-9, 31], [9, 31], [0, 37]], [[-5, 9], [5, 9], [0, 28]]).boden(14).seit(3).boden(16).scheibe().boden(14).quer(1, 'wand').boden(14).zimmer([1, 2], 1).waagensaal(-1, 2).boden(14).zimmer([1, 1, 2], -1).pressen(3).boden(14).wand(-1, 16).boden(20).ziel(12); } },
  { saat: 5, name: 'Presswerk', motto: 'Förderbänder und Pressen', ziel: 105, baue() { const c = strecke(9);
    c.boden(16).zimmer([0, 1, 1], -1).sag('Das Band läuft in deine Richtung. Nimm den Schwung mit.', 4).band(30, 7, [[0, 20], [-3, 26]]).leer(8).boden(16).sag('Lauf los, sobald die Presse hochfährt. Nicht vorher.', 4).pressen(3).boden(14).zimmer([1, 2], 1).waagensaal(-1, 2).boden(14).fahrt(3).boden(16).l('korken', 0, 8).quer(1, 'platten', 3).boden(14).tischsaal(9);
    c.band(26, 8, [[2, 16]]).leer(9).boden(18).zimmer([1, 1, 2], -1).pressen(4).boden(14).wand(1, 18).boden(14).schlange(3, 1, [2]).boden(14).quer(-1, 'haken', 2).boden(16).zimmer([2, 1], 1).waagensaal(1, 4).band(24, 8).schleuder(17).boden(22).g(-3, 8).g(3, 8).scheibe().tischsaal(8).leer(6).ziel(6); } },
  { saat: 12, name: 'Fließband', motto: 'Alles bewegt sich', ziel: 115, baue() { const c = strecke(9);
    c.boden(16).pressen(2).boden(14).zimmer([1, 2], 1).band(26, 7, [[-3, 14], [3, 20]]).leer(8).boden(16).l('nieter', 0, 8).waagensaal(1, 3).boden(14).zick(-1, 3).boden(26).f(-3, 5, 18).f(3, 6, 10).f(0, 6, 3).quer(-1, 'platten', 3).boden(14).zimmer([1, 1, 2], -1).band(30, 8, [[0, 14], [-2, 24]]).schleuder(17).boden(22).g(-3, 8).g(3, 8).tischsaal(9);
    c.boden(16).fahrt(3).boden(16).l('korken', 0, 8).zimmer([2, 1], 1).pressen(4).boden(14).haken(2).boden(20).schlange(3, -1, [0, 2]).boden(14).quer(1, 'wand').boden(16).zimmer([0, 2, 1], -1).band(26, 8, [[2, 14]]).leer(9).boden(18).scheibe().tischsaal(8).boden(16).waagensaal(-1, 4).ziel(13); } },
  { saat: 13, name: 'Unter Druck', motto: 'Von allem etwas', ziel: 120, baue() { const c = strecke(9);
    c.boden(20).l('banane', -2, 10).haken(2).boden(20).g(-3, 7).g(3, 7).zimmer([1, 1, 2], -1).pressen(3).boden(14).wand(1, 18).boden(14).zick(-1, 3).boden(26).f(0, 5, 18).f(-4, 6, 10).f(4, 6, 4).zimmer([2, 1], 1).tischsaal(8).boden(16).l('korken', 0, 8).quer(1, 'haken', 2).boden(16).fahrt(3).boden(16);
    c.kammer(36, [[-6, 12], [6, 12], [0, 18], [-9, 25], [9, 25], [0, 31]], [[0, 9]]).boden(14).schleuder().boden(20).g(0, 6).schlange(3, 1, [1]).boden(14).quer(-1, 'wand').boden(14).zimmer([0, 2, 1], -1).pressen(2).boden(14).seit(3).boden(16).l('kies', 0, 8).haken(4).boden(26).g(-3, 9).g(3, 9).f(0, 5, 5).zimmer([0, 1, 1], 1).waagensaal(1, 3).boden(14).scheibe().tischsaal(9).ziel(14); } },
  { saat: 6, name: 'Willy', motto: 'Ganz unten', ziel: 120, baue() { const c = strecke(9);
    c.boden(20).l('nieter', 2, 10).wand(1, 16).boden(14).g(0, 5).haken(2).boden(26).g(-3, 8).g(3, 6).quer(1, 'wand').boden(18).zimmer([2, 1], 1).pressen(2).zimmer([0, 2, 1], -1).tischsaal(7).boden(14).haken(3).boden(20).g(-3, 8).g(3, 8).fahrt(2).boden(16).zick(1, 3).boden(20).g(0, 8).quer(-1, 'wand').boden(14).zimmer([0, 1, 1], 1).kammer(34, [[-6, 12], [6, 12], [0, 18], [-8, 25], [8, 25]], [[0, 9]]).boden(14).seit(3).boden(16).sag('Hörst du die Schritte? Das ist er.').schleuder(); const zo = c.z - 7;
    LV.marken.push(Object.assign([0, .05, zo + 3, 0, 7], { boss: true })); LV.plan.push({ art: 'arena', a: zo + 7, b: zo - 40, x: 0 }); kasten(-12, -1, zo - 40, 12, 0, zo + 7, 'bodenp'); LV.hinweise.push([zo + 6, 'Das ist Willy. Der rote Knopf auf seinem Kopf schaltet ihn aus. Schieß drauf, oder zieh dich hoch.'], [zo + 1, 'Schlag seinen Schaum zurück, dann ist er kurz betäubt.']);
    for (const s of [-1, 1]) { for (const d of [-4, -20, -36]) feder(s * 9, 0, zo + d, true); kasten(s * 9 - 1.5, 6, zo - 14, s * 9 + 1.5, 6.5, zo - 9); kasten(s * 9 - 1.5, 6, zo - 30, s * 9 + 1.5, 6.5, zo - 25); } liegt('kies', -5, 0, zo - 2); liegt('korken', 5, 0, zo - 2); bossBaue(zo); c.zu(5, 47); } }
];
const stock = i => '−' + (i + 1); // jedes Level liegt ein Stockwerk tiefer
for (const l of LEVELS) Object.assign(l, { start: [0, .05, 10 + KAB.t], tief: -13 });
function ladeLevel(i) { ortWeg(); leere(); ortLicht(); gegnerWeg(); saftWeg(); bossWeg(); waffenWeg(); raumWeg(); LV = LEVELS[i]; LV.hinweise = []; LV.marken = []; LV.plan = []; LV.hallen = []; LV.baue(); raeume(); sorten(LV.saat, i); einrichten(LV.saat, i);
  verschmelzen(); funkenWeg(); punkteBauen(); }
