'use strict';
/* Billy, der Kumpel: ein Kasten mit Bildschirmgesicht auf zwei Beinen. Läuft dir hinterher, lässt sich werfen und dient als Sprungfeder. */
const RUMPEL = { g: new THREE.Group(), k: null, art: 'folgt', t: 0, lauf: 0, platt: 0, klappe: 0, spruch: 0, beine: [] };
(function () {
  const t = (f, c, x, y, z, wo = RUMPEL.g) => { const o = new THREE.Mesh(f, typeof c === 'string' ? new THREE.MeshLambertMaterial({ color: c }) : c); o.position.set(x, y, z); o.castShadow = true; wo.add(o); return o; };
  t(new THREE.BoxGeometry(.8, .56, .56), '#c6ccd1', 0, .62, 0); t(new THREE.BoxGeometry(.72, .48, .02), '#3a4046', 0, .62, .275);
  const c = document.createElement('canvas'); c.width = 192; c.height = 128; RUMPEL.bild = c.getContext('2d'); RUMPEL.tafel = new THREE.CanvasTexture(c); RUMPEL.tafel.magFilter = THREE.NearestFilter; RUMPEL.tafel.colorSpace = THREE.SRGBColorSpace; t(new THREE.PlaneGeometry(.66, .42), new THREE.MeshBasicMaterial({ map: RUMPEL.tafel }), 0, .62, .29);
  for (const v of [-1, 1]) { const b = new THREE.Group(); b.position.set(v * .2, .38, 0); t(new THREE.BoxGeometry(.13, .34, .13), '#9ba2a8', 0, -.17, 0, b); t(new THREE.BoxGeometry(.18, .09, .27), '#b3bac0', 0, -.335, .05, b); RUMPEL.g.add(b); RUMPEL.beine.push(b); }
  szene.add(RUMPEL.g);
})();
// Bildschirmgesicht aus groben Leuchtpunkten, gerade von vorn: Augen links und rechts, Mund darunter. Feld 24 x 16
const MIENEN = { // [x, y, breit, hoch]
  froh: [[6, 3, 3, 4], [15, 3, 3, 4], [6, 9, 2, 2], [16, 9, 2, 2], [8, 11, 8, 2]],
  redet: [[6, 3, 3, 4], [15, 3, 3, 4], [6, 9, 12, 2], [7, 11, 10, 1], [8, 12, 8, 2]],
  schreck: [[6, 2, 3, 5], [15, 2, 3, 5], [10, 9, 4, 1], [9, 10, 1, 3], [14, 10, 1, 3], [10, 13, 4, 1]],
  zu: [[5, 5, 4, 1], [15, 5, 4, 1], [6, 9, 2, 2], [16, 9, 2, 2], [8, 11, 8, 2]],
  spuer: [[6, 3, 3, 4], [15, 5, 3, 2], [14, 2, 5, 1], [9, 11, 6, 2]],
  platt: [...[5, 15].flatMap(x => [[x, 3, 1, 1], [x + 3, 3, 1, 1], [x + 1, 4, 2, 2], [x, 6, 1, 1], [x + 3, 6, 1, 1]]), [7, 11, 2, 1], [9, 10, 2, 1], [11, 11, 2, 1], [13, 10, 2, 1], [15, 11, 2, 1]],
  stolz: [...[5, 15].flatMap(x => [[x, 5, 1, 2], [x + 1, 4, 2, 1], [x + 3, 5, 1, 2]]), [6, 9, 2, 2], [16, 9, 2, 2], [8, 11, 8, 2]] };
function gesicht(art) {
  const R = RUMPEL, g = R.bild, k = art + R.farbe; if (R.miene === k) return; R.miene = k; g.fillStyle = '#08140c'; g.fillRect(0, 0, 192, 128);
  g.fillStyle = R.farbe || '#8dffa2'; for (const [x, y, b, h] of MIENEN[art]) g.fillRect(x * 8, y * 8, b * 8, h * 8);
  g.fillStyle = 'rgba(0,0,0,.22)'; for (let y = 0; y < 128; y += 8) g.fillRect(0, y, 192, 2); R.tafel.needsUpdate = true;
}
// Billy redet nicht, er quietscht, und zwar sparsam: [Pause in Sekunden, Wahrscheinlichkeit]
const LAUNE = { hopp: [16, .3], packen: [5, .6], wurf: [0, 1], platt: [2.5, .8], treffer: [6, .7], feder: [4, .8], heim: [50, .6] };
function meckern(a) { const R = RUMPEL, j = performance.now() / 1000, L = LAUNE[a], z = R.zuletzt || (R.zuletzt = {}); R.klappe = .7; if (j - (z[a] || -99) < L[0] || Math.random() > L[1]) return; z[a] = j; jimmy(a === 'wurf' && j - (z.lang || -99) > 45 ? (z.lang = j, 'wurflang') : a); }
function rumpelNeu() { RUMPEL.k = { x: LV.start[0] - 1.5, y: LV.start[1], z: LV.start[2] + 1, vx: 0, vy: 0, vz: 0, h: .85, boden: false, aufprall: 0 }; RUMPEL.art = 'folgt'; RUMPEL.t = 0; }
function rumpelPack() { const R = RUMPEL, k = R.k, p = S.p; if (!S.an || R.art !== 'folgt') return false; R.art = 'hand'; meckern('packen'); return true; }
function rumpelWurf() { const R = RUMPEL, k = R.k, p = S.p; if (R.art !== 'hand') return; const o = auge(), d = blick(); const z = jimmyZiel(o, d); Object.assign(k, { x: p.x, y: o[1] - .5, z: p.z, boden: false }); if (z) { const a = z[0] - k.x, b = z[1] - k.y, c = z[2] - k.z, t = Math.hypot(a, b, c) / z[3]; k.vx = a / t; k.vy = b / t + 12 * t; k.vz = c / t; } else { k.vx = d[0] * 27 + p.vx * .6; k.vy = d[1] * 27 + 2.5; k.vz = d[2] * 27 + p.vz * .6; } R.art = 'flug'; R.t = 0; ton('wurf'); meckern('wurf'); }
// Zielhilfe für den Wurf: Saftglas, Waagen, Löscher [x, y, z, Tempo]
function jimmyZiel(o, d) { const L = []; if (SAFT.k && WELT.includes(SAFT.k)) L.push([SAFT.o[0], SAFT.o[1] + 2.2, SAFT.o[2], 46, .965, 62, 2]); for (const w of RAUM.waagen) if (!w.an) L.push([w.x, w.y + .3, w.z, 15, .84, 34, 4.5]); for (const k of LOESCHER) if (k.lebt) { const q = k.g.position; L.push([q.x, q.y + .7, q.z, 34, .95, 34, .6]); } let best = null, wert = 0; for (const z of L) { const r = [z[0] - o[0], z[1] - o[1], z[2] - o[2]], l = Math.hypot(...r), e = r.map(v => v / l), c = e[0] * d[0] + e[1] * d[1] + e[2] * d[2]; if (c < z[4] || l > z[5]) continue; const t = strahl(o, e, l - z[6]); if (t && !GLAS.includes(t.k)) continue; if (c > wert) { wert = c; best = z; } } return best; }
function rumpelSchritt(dt, p) {
  const R = RUMPEL, k = R.k, g = R.g; R.t += dt; R.spruch -= dt; R.klappe = Math.max(0, R.klappe - dt); R.platt *= Math.exp(-9 * dt); let tempo = Math.hypot(k.vx, k.vz);
  if (R.art === 'hand') { const s = Math.sin(S.yaw), c = Math.cos(S.yaw); g.position.set(p.x - s * 1.1 - c * .75, p.y + S.augen - 1.05, p.z - c * 1.1 + s * .75); g.rotation.set(.2, S.yaw + .5, Math.sin(R.t * 19) * .1); R.beine.forEach((b, i) => b.rotation.x = Math.sin(R.t * 24 + i * 3) * .9); }
  else {
    if (R.art === 'folgt') {
      const a = p.x + Math.cos(S.yaw) * 1.6 + Math.sin(S.yaw) - k.x, c = p.z - Math.sin(S.yaw) * 1.6 + Math.cos(S.yaw) - k.z, l = Math.hypot(a, c), ziel = l > .8 ? Math.min(15, l * 2.6) : 0, w = Math.min(1, (k.boden ? 9 : 3) * dt); k.vx += (a / (l || 1) * ziel - k.vx) * w; k.vz += (c / (l || 1) * ziel - k.vz) * w;
      if (k.boden && l > 1.4) { const n = Math.hypot(k.vx, k.vz) || 1, x = k.x + k.vx / n * .9, z = k.z + k.vz / n * .9; if (!stoesst(WELT, x, k.y - .6, z, .5, .2) || stoesst(WELT, x, k.y + .1, z, .6, .2)) { k.vy = 10.5; meckern('hopp'); } }
      if (p.boden && (k.y < p.y - 6 || Math.hypot(k.x - p.x, k.y - p.y, k.z - p.z) > 20)) { Object.assign(k, { x: p.x, y: p.y + .05, z: p.z, vx: 0, vy: 7, vz: 0 }); meckern('heim'); }
      // von oben draufspringen: Sprungfeder
      if (p.vy < -2 && Math.hypot(k.x - p.x, k.z - p.z) < .85 && p.y > k.y + .25 && p.y < k.y + 1.25) { p.vy = 14; p.boden = false; p.seit = 9; R.platt = .6; meckern('feder'); }
    } else {
      for (const q of LOESCHER) if (q.lebt && Math.hypot(q.g.position.x - k.x, q.g.position.y + .7 - k.y, q.g.position.z - k.z) < 1.25) { umhauen(q, k.vx * .6, 7, k.vz * .6); lob('Kopfnuss von Billy!'); k.vx *= -.25; k.vz *= -.25; k.vy = 6; meckern('treffer', true); }
      for (const q of [...GLAS]) if (WELT.includes(q) && [k.x, k.y + .4, k.z].every((v, i) => v > q.a[i] - .8 && v < q.b[i] + .8)) { const n = tempo || 1; if (q === SAFT.k) S.jimmysieg = true; zerbrich(q, [k.vx / n, 0, k.vz / n]); }
      if (k.boden && R.t > .35) { R.art = 'folgt'; R.platt = .4; meckern('platt', true); }
      else if (k.y < p.y - 9 || R.t > 4) R.art = 'folgt'; // in die Grube gefallen: gleich wieder zum Spieler
    }
    k.vy -= 24 * dt; const hoch = k.vy > 0; k.boden = schiebe(k, WELT, k.vx * dt, k.vy * dt, k.vz * dt) && !hoch; if (k.y < -40) k.y = -40;
    tempo = Math.hypot(k.vx, k.vz); g.position.set(k.x, k.y, k.z); R.lauf += tempo * dt * 3.2; const s = Math.min(1, tempo / 6); R.beine.forEach((b, i) => b.rotation.x = Math.sin(R.lauf + i * Math.PI) * .8 * s);
    if (R.art === 'flug') { g.rotation.x += 13 * dt; g.rotation.z += 5 * dt; } else { const w = tempo > .6 ? Math.atan2(k.vx, k.vz) : Math.atan2(p.x - k.x, p.z - k.z); let d = w - g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); g.rotation.set(s * .18, g.rotation.y + d * Math.min(1, 9 * dt), Math.sin(R.lauf) * .13 * s); }
  }
  g.scale.set(1 + R.platt * .5, 1 - R.platt * .7, 1 + R.platt * .5);
  gesicht(R.art !== 'folgt' ? 'schreck' : R.platt > .12 ? 'platt' : S.ketteT > 0 && S.kette > 2 ? 'stolz' : R.wittert && R.t % 1.4 < .7 ? 'spuer' : R.klappe > 0 && Math.sin(R.t * 18) > 0 ? 'redet' : R.t % 3.4 < .13 ? 'zu' : 'froh');
}
