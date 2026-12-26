'use strict';
/* Billy, der Kumpel: ein Monitor mit Lächeln auf zwei langen Beinen. Läuft dir hinterher, lässt sich werfen und dient als Sprungfeder. */
const RUMPEL = { g: new THREE.Group(), k: null, art: 'folgt', t: 0, lauf: 0, platt: 0, klappe: 0, spruch: 0, beine: [] };
(function () {
  const t = (f, c, x, y, z, wo = RUMPEL.g) => { const o = new THREE.Mesh(f, typeof c === 'string' ? new THREE.MeshLambertMaterial({ color: c, emissive: new THREE.Color(c).multiplyScalar(.2) }) : c); o.position.set(x, y, z); o.castShadow = true; wo.add(o); return o; };
  // Röhrenmonitor auf langen Gelenkbeinen: Oberschenkel, dünnes Knie, Schienbein
  t(new THREE.BoxGeometry(.62, .62, .42), '#c9c7d8', 0, 1.03, 0); t(new THREE.BoxGeometry(.5, .5, .1), '#b5b3c6', 0, 1.03, -.24);
  const c = document.createElement('canvas'); c.width = 256; c.height = 216; RUMPEL.bild = c.getContext('2d'); RUMPEL.tafel = new THREE.CanvasTexture(c); RUMPEL.tafel.anisotropy = 4; RUMPEL.tafel.colorSpace = THREE.SRGBColorSpace; t(new THREE.PlaneGeometry(.51, .43), new THREE.MeshBasicMaterial({ map: RUMPEL.tafel }), 0, 1.045, .213);
  for (const v of [-1, 1]) { const b = new THREE.Group(), u = new THREE.Group(), q = (x, y, z, o, f, wo) => t(new THREE.BoxGeometry(x, y, z), f, 0, o, 0, wo); b.position.set(v * .255, .73, 0); u.position.set(0, -.41, 0); q(.165, .32, .17, -.17, '#b9b7ca', b); q(.05, .1, .05, -.36, '#8d8b9e', b); q(.095, .09, .1, 0, '#c9c7d8', u); q(.05, .09, .05, -.06, '#8d8b9e', u); q(.17, .22, .18, -.21, '#aeacc0', u); b.add(u); b.userData.u = u; RUMPEL.g.add(b); RUMPEL.beine.push(b); }
  szene.add(RUMPEL.g);
})();
// Bildschirmgesicht: runde Augen und ein breiter, weicher Mund auf dunklem Blau
const MIENEN = { // Augen und Mund als Zeichenanweisung; g = Leinwand 256 x 216
  auge: (g, x, h = 14, y = 80) => { g.beginPath(); g.ellipse(x, y, 11, h, 0, 0, 7); g.fill(); }, bogen: (g, x, y, r, a, b) => { g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); }, mund: g => MIENEN.bogen(g, 128, 38, 92, .72, 2.42),
  froh: (g, M) => { M.auge(g, 102); M.auge(g, 154); M.mund(g); }, redet: (g, M) => { M.auge(g, 102); M.auge(g, 154); g.beginPath(); g.moveTo(66, 100); g.quadraticCurveTo(128, 122, 190, 100); g.quadraticCurveTo(172, 170, 128, 170); g.quadraticCurveTo(84, 170, 66, 100); g.fill(); },
  schreck: (g, M) => { M.auge(g, 100, 19, 74); M.auge(g, 156, 19, 74); g.beginPath(); g.ellipse(128, 134, 15, 20, 0, 0, 7); g.stroke(); }, zu: (g, M) => { for (const x of [102, 154]) g.fillRect(x - 15, 78, 30, 7); M.mund(g); },
  spuer: (g, M) => { M.auge(g, 102); M.auge(g, 154, 8); g.fillRect(138, 54, 34, 8); g.fillRect(104, 130, 48, 13); }, platt: (g, M) => { g.lineWidth = 8; for (const x of [100, 156]) for (const v of [-1, 1]) { g.beginPath(); g.moveTo(x - 13, 80 - v * 13); g.lineTo(x + 13, 80 + v * 13); g.stroke(); } M.bogen(g, 128, 168, 44, 3.9, 5.5); },
  leer: () => {},
  boese: (g, M) => { M.schraeg(g); g.beginPath(); g.moveTo(58, 128); g.quadraticCurveTo(128, 112, 198, 128); g.quadraticCurveTo(178, 172, 128, 174); g.quadraticCurveTo(78, 172, 58, 128); g.fill(); M.zahn(g, 6, 124, 166); },
  wut: (g, M) => { M.schraeg(g); g.beginPath(); g.roundRect(66, 112, 124, 82, 26); g.fill(); M.zahn(g, 5, 114, 194, 74, 182); },
  schraeg: g => { for (const s of [-1, 1]) { g.beginPath(); g.moveTo(128 + s * 24, 88); g.lineTo(128 + s * 82, 46); g.quadraticCurveTo(128 + s * 88, 92, 128 + s * 56, 96); g.closePath(); g.fill(); } },
  zahn: (g, n, y0, y1, x0 = 70, x1 = 186) => { const a = g.strokeStyle; g.shadowBlur = 0; g.strokeStyle = '#1c0d12'; g.lineWidth = 6; const m = (y0 + y1) / 2, b = (x1 - x0) / n; g.beginPath(); g.moveTo(x0 - 6, m); for (let i = 0; i < n; i++) { g.lineTo(x0 + (i + .5) * b, m + 13); g.lineTo(x0 + (i + 1) * b, m - 13); } g.lineTo(x1 + 6, m); g.stroke(); g.strokeStyle = a; },
  stolz: (g, M) => { g.lineWidth = 9; for (const x of [102, 154]) M.bogen(g, x, 90, 15, 3.3, 6.1); g.lineWidth = 15; M.mund(g); } };
function malGesicht(g, art, farbe, grund = '#222b40') { g.shadowBlur = 0; g.fillStyle = grund; g.fillRect(0, 0, 256, 216); g.fillStyle = g.strokeStyle = farbe; g.lineWidth = 15; g.lineCap = 'butt'; g.shadowColor = '#0a2a08'; g.shadowBlur = 7; MIENEN[art](g, MIENEN); g.shadowBlur = 0; }
function gesicht(art) { const R = RUMPEL, k = art + R.farbe; if (R.miene === k) return; R.miene = k; malGesicht(R.bild, art, R.farbe || '#66e048'); R.tafel.needsUpdate = true; }
// Schritt: Hüfte schwingt, das Knie knickt beim Vorholen ein
function beinGang(t, kraft) { RUMPEL.beine.forEach((b, i) => { const p = t + i * Math.PI; b.rotation.x = Math.sin(p) * .75 * kraft; b.userData.u.rotation.x = Math.max(0, Math.cos(p)) * 1.1 * kraft; }); }
// Billy redet nicht, er quietscht, und zwar sparsam: [Pause in Sekunden, Wahrscheinlichkeit]
const LAUNE = { hopp: [16, .3], packen: [5, .6], wurf: [0, 1], platt: [2.5, .8], treffer: [6, .7], feder: [4, .8], heim: [50, .6] };
function meckern(a) { const R = RUMPEL, j = performance.now() / 1000, L = LAUNE[a], z = R.zuletzt || (R.zuletzt = {}); R.klappe = .7; if (j - (z[a] || -99) < L[0] || Math.random() > L[1]) return; z[a] = j; jimmy(a === 'wurf' && j - (z.lang || -99) > 45 ? (z.lang = j, 'wurflang') : a); }
function rumpelNeu() { RUMPEL.k = { x: LV.start[0] - 1.5, y: LV.start[1], z: LV.start[2] + 1, vx: 0, vy: 0, vz: 0, h: .85, boden: false, aufprall: 0 }; RUMPEL.art = 'folgt'; RUMPEL.t = 0; }
function rumpelPack() { const R = RUMPEL, k = R.k, p = S.p; if (!S.an || R.art !== 'folgt') return false; R.art = 'hand'; meckern('packen'); return true; }
function rumpelWurf() { const R = RUMPEL, k = R.k, p = S.p; if (R.art !== 'hand') return; const o = auge(), d = blick(); const z = jimmyZiel(o, d); Object.assign(k, { x: p.x, y: o[1] - .5, z: p.z, boden: false }); if (z) { const a = z[0] - k.x, b = z[1] - k.y, c = z[2] - k.z, t = Math.hypot(a, b, c) / z[3]; k.vx = a / t; k.vy = b / t + 12 * t; k.vz = c / t; } else { k.vx = d[0] * 27 + p.vx * .6; k.vy = d[1] * 27 + 2.5; k.vz = d[2] * 27 + p.vz * .6; } R.art = 'flug'; R.t = 0; ton('wurf'); meckern('wurf'); }
// Zielhilfe für den Wurf: Saftglas, Waagen, Löscher [x, y, z, Tempo]
function jimmyZiel(o, d) { const L = []; if (SAFT.da && SAFT.t < 0) L.push([SAFT.o[0], SAFT.o[1] + 1.4, SAFT.o[2], 46, .965, 62, 1]); for (const w of RAUM.waagen) if (!w.an) L.push([w.x, w.y + .3, w.z, 15, .84, 34, 4.5]); for (const k of LOESCHER) if (k.lebt) { const q = k.g.position; L.push([q.x, q.y + .7, q.z, 34, .95, 34, .6]); } let best = null, wert = 0; for (const z of L) { const r = [z[0] - o[0], z[1] - o[1], z[2] - o[2]], l = Math.hypot(...r), e = r.map(v => v / l), c = e[0] * d[0] + e[1] * d[1] + e[2] * d[2]; if (c < z[4] || l > z[5]) continue; const t = strahl(o, e, l - z[6]); if (t && !GLAS.includes(t.k)) continue; if (c > wert) { wert = c; best = z; } } return best; }
function rumpelSchritt(dt, p) {
  const R = RUMPEL, k = R.k, g = R.g; R.t += dt; R.spruch -= dt; R.klappe = Math.max(0, R.klappe - dt); R.platt *= Math.exp(-9 * dt); let tempo = Math.hypot(k.vx, k.vz);
  if (R.art === 'hand') { const s = Math.sin(S.yaw), c = Math.cos(S.yaw); g.position.set(p.x - s * 1.1 - c * .75, p.y + S.augen - 1.45, p.z - c * 1.1 + s * .75); g.rotation.set(.2, S.yaw + .5, Math.sin(R.t * 19) * .1); beinGang(R.t * 24, 1.1); }
  else {
    if (R.art === 'folgt') {
      const a = p.x + Math.cos(S.yaw) * 1.6 + Math.sin(S.yaw) - k.x, c = p.z - Math.sin(S.yaw) * 1.6 + Math.cos(S.yaw) - k.z, l = Math.hypot(a, c), ziel = l > .8 ? Math.min(15, l * 2.6) : 0, w = Math.min(1, (k.boden ? 9 : 3) * dt); k.vx += (a / (l || 1) * ziel - k.vx) * w; k.vz += (c / (l || 1) * ziel - k.vz) * w;
      if (k.boden && l > 1.4) { const n = Math.hypot(k.vx, k.vz) || 1, x = k.x + k.vx / n * .9, z = k.z + k.vz / n * .9; if (!stoesst(WELT, x, k.y - .6, z, .5, .2) || stoesst(WELT, x, k.y + .1, z, .6, .2)) { k.vy = 10.5; meckern('hopp'); } }
      R.fern = l > 3 || Math.abs(k.y - p.y) > 2.2 ? (R.fern || 0) + dt : 0; if (p.boden && (aufGlut(k) || R.fern > 2.2 || k.y < p.y - 6 || Math.hypot(k.x - p.x, k.y - p.y, k.z - p.z) > 20)) { Object.assign(k, { x: p.x, y: p.y + .05, z: p.z, vx: 0, vy: 7, vz: 0 }); R.fern = 0; meckern('heim'); }
      // von oben draufspringen: Sprungfeder
      if (p.vy < -2 && Math.hypot(k.x - p.x, k.z - p.z) < .85 && p.y > k.y + .25 && p.y < k.y + 1.5) { p.vy = 14; p.boden = false; p.seit = 9; R.platt = .6; meckern('feder'); }
    } else {
      for (const q of LOESCHER) if (q.lebt && Math.hypot(q.g.position.x - k.x, q.g.position.y + .7 - k.y, q.g.position.z - k.z) < 1.25) { umhauen(q, k.vx * .6, 7, k.vz * .6); lob('Kopfnuss von Billy!'); k.vx *= -.25; k.vz *= -.25; k.vy = 6; meckern('treffer', true); }
      for (const q of [...GLAS]) if (WELT.includes(q) && [k.x, k.y + .4, k.z].every((v, i) => v > q.a[i] - .8 && v < q.b[i] + .8)) { const n = tempo || 1; zerbrich(q, [k.vx / n, 0, k.vz / n]); }
      if (k.boden && R.t > .35) { R.art = 'folgt'; R.platt = .4; meckern('platt', true); }
      else if (k.y < p.y - 9 || R.t > 4) R.art = 'folgt'; // in die Grube gefallen: gleich wieder zum Spieler
    }
    k.vy -= 24 * dt; const hoch = k.vy > 0; k.boden = schiebe(k, WELT, k.vx * dt, k.vy * dt, k.vz * dt) && !hoch; if (k.y < -40) k.y = -40;
    tempo = Math.hypot(k.vx, k.vz); g.position.set(k.x, k.y, k.z); R.lauf += tempo * dt * 3.2; const s = Math.min(1, tempo / 6); beinGang(R.lauf, s);
    if (R.art === 'flug') { g.rotation.x += 13 * dt; g.rotation.z += 5 * dt; } else { const w = tempo > .6 ? Math.atan2(k.vx, k.vz) : Math.atan2(p.x - k.x, p.z - k.z); let d = w - g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); g.rotation.set(s * .18, g.rotation.y + d * Math.min(1, 9 * dt), Math.sin(R.lauf) * .13 * s); }
  }
  g.scale.set(1 + R.platt * .5, 1 - R.platt * .7, 1 + R.platt * .5);
  gesicht(R.art !== 'folgt' ? 'schreck' : R.platt > .12 ? 'platt' : S.ketteT > 0 && S.kette > 2 ? 'stolz' : R.wittert && R.t % 1.4 < .7 ? 'spuer' : R.klappe > 0 && Math.sin(R.t * 18) > 0 ? 'redet' : R.t % 3.4 < .13 ? 'zu' : 'froh');
}
