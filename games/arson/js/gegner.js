'use strict';
/* Löscher: durchgedrehte Löschroboter. Stehender Tank auf einer Walze, Manometer als Gesicht, Schaumdüse als Arm. */
const LOESCHER = [], SCHAUM = [], SCHAUMSTOFF = new THREE.MeshLambertMaterial({ color: '#f4fbff', emissive: '#5d7078' }), SCHAUMFORM = new THREE.IcosahedronGeometry(.2, 1);
function loescher(x, y, z, fliegt) {
  let k0 = null; const g = new THREE.Group(), t = (f, c, a, b, d, e) => { const o = new THREE.Mesh(f, new THREE.MeshLambertMaterial({ color: c, emissive: e || '#000' })); o.position.set(a, b, d); o.castShadow = true; g.add(o); return o; };
  const w = t(new THREE.CylinderGeometry(.24, .24, .56, 12), '#26302c', 0, .24, 0); w.rotation.z = Math.PI / 2;
  t(new THREE.CylinderGeometry(.34, .38, 1, 12), '#c9cecb', 0, .98, 0); t(new THREE.CylinderGeometry(.385, .385, .12, 12), '#f2f4ee', 0, .72, 0); t(new THREE.SphereGeometry(.34, 12, 6, 0, 6.3, 0, 1.57), '#c9cecb', 0, 1.48, 0); t(new THREE.CylinderGeometry(.08, .1, .16, 8), '#26302c', 0, 1.86, 0);
  const m = t(new THREE.CylinderGeometry(.24, .24, .07, 16), '#f8f6e8', 0, 1.3, .34, '#4a4a40'); m.rotation.x = Math.PI / 2; const nadel = t(new THREE.BoxGeometry(.035, .2, .02), '#c2331d', 0, 1.34, .39, '#c2331d');
  const d = t(new THREE.CylinderGeometry(.05, .11, .5, 8), '#26302c', .44, 1.05, .25); d.rotation.x = Math.PI / 2; t(new THREE.TorusGeometry(.2, .035, 6, 10, 3.4), '#26302c', .42, 1.2, -.02).rotation.y = 1.57;
  if (fliegt) { w.visible = false; k0 = t(new THREE.BoxGeometry(1.7, .03, .14), '#3a3e3b', 0, 2.02, 0); t(new THREE.CylinderGeometry(.3, .12, .3, 10), '#f0752a', 0, .36, 0); }
  g.position.set(x, y, z); LEVELG.add(g); const k = { g, nadel, start: [x, y, z], fliegt, rotor: k0, lebt: true, t: 1.2, v: null }; LOESCHER.push(k); return k;
}
function gegnerWeg() { LOESCHER.length = 0; for (const s of SCHAUM) szene.remove(s.o); SCHAUM.length = 0; }
function schaumschuss(o, r, von, tempo) { const m = new THREE.Mesh(SCHAUMFORM, SCHAUMSTOFF); m.position.set(...o); szene.add(m); SCHAUM.push({ o: m, v: r.map(x => x * tempo), von, t: 3, zurueck: false }); if (Math.random() < .4) ton('spritz'); }
function umhauen(k, dx, dy, dz) { if (!k.lebt) return; k.lebt = false; ton('treffer'); S.umgehauen = (S.umgehauen || 0) + 1; S.p.flow = Math.min(1, S.p.flow + .3); truemmer(k, dx, dz); if (!k.fliegt && LOESCHER.indexOf(k) % 3 === 1) liegt('nieter', k.g.position.x, k.g.position.y, k.g.position.z); if (WAFFE.hat.nieter !== undefined) { WAFFE.hat.nieter += 2; waffenZeile(); } k.v = [dx, dy, dz]; k.dreh = [Math.random() * 10 - 5, Math.random() * 6 - 3, Math.random() * 14 - 7]; S.wackel = Math.max(S.wackel, .3); if (LOESCHER.every(q => !q.lebt)) funk('Alle Löscher platt. Sauber!'); }
// Löscher zerplatzt in Blech und Schaum
const BLECH = [new THREE.BoxGeometry(.3, .22, .05), new THREE.BoxGeometry(.16, .3, .05), new THREE.TetrahedronGeometry(.17)], BLECHFARBE = ['#c9cecb', '#f2f4ee', '#26302c'].map(c => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }));
function truemmer(k, dx, dz) { const q = k.g.position; puff(q.x, q.y + 1, q.z, 1.5); for (let i = 0; i < 13; i++) { const o = new THREE.Mesh(BLECH[i % 3], i % 5 === 4 ? FLASCHE.rot : BLECHFARBE[i % 3]); o.position.set(q.x + Math.random() * .6 - .3, q.y + .3 + Math.random() * 1.3, q.z + Math.random() * .6 - .3); szene.add(o); SPLITTER.push({ o, v: [dx * .7 + Math.random() * 8 - 4, 2 + Math.random() * 7, dz * .7 + Math.random() * 8 - 4], t: 1.6 }); } }
function gegnerHieb(o, d) { bossHieb(o); const p = S.p; for (const k of LOESCHER) { if (!k.lebt) continue; const q = k.g.position, a = q.x - o[0], b = q.y + 1 - o[1], c = q.z - o[2], l = Math.hypot(a, b, c); if (l < 3.4 && (a * d[0] + b * d[1] + c * d[2]) / l > .35) { umhauen(k, d[0] * 13, 6, d[2] * 13); if (!p.boden) { p.vy = Math.max(p.vy, 8.5); p.letzte = null; } } } }
function gegnerSchritt(dt, p) {
  const mitte = p.y + p.h * .6;
  for (const k of LOESCHER) {
    const g = k.g, q = g.position; if (!k.lebt) { if (!g.visible) continue; k.v[1] -= 22 * dt; q.x += k.v[0] * dt; q.y += k.v[1] * dt; q.z += k.v[2] * dt; g.rotation.x += k.dreh[0] * dt; g.rotation.y += k.dreh[1] * dt; g.rotation.z += k.dreh[2] * dt; if (q.y < -25) g.visible = false; continue; }
    const a = p.x - q.x, c = p.z - q.z, l = Math.hypot(a, c); if (k.fliegt) { q.y = k.start[1] + Math.sin(performance.now() / 700 + k.start[2]) * .35; k.rotor.rotation.y += 30 * dt; } if (l > 32 || (!LV.rundum && c < -4)) continue;
    let w = Math.atan2(a, c) - g.rotation.y; w = Math.atan2(Math.sin(w), Math.cos(w)); g.rotation.y += w * Math.min(1, 7 * dt); k.t -= dt; k.nadel.rotation.z = 1.2 - Math.max(0, k.t) * 1.4;
    { const v = Math.hypot(p.vx, p.vz); if (l < 1.35 && Math.abs(p.y - q.y) < 1.5 && (p.rutscht || v > 10.6)) { umhauen(k, p.vx * 1.1, 7, p.vz * 1.1); if (!p.rutscht) { lob(['Umgerannt!', 'Platz da!', 'Durchgeschmettert!'][Math.floor(Math.random() * 3)]); S.zlFrei = Math.max(S.zlFrei, .12); } continue; } }
    if (k.t <= 0) { const o = [q.x, q.y + 1.1, q.z], b = mitte - o[1], n = Math.hypot(a, b, c), r = [a / n, b / n, c / n]; k.t = S.kammer ? .85 : 2.2; if (strahl(o, r, n)) { k.t = .3; continue; } const m = new THREE.Mesh(SCHAUMFORM, SCHAUMSTOFF); m.position.set(o[0] + r[0] * .6, o[1], o[2] + r[2] * .6); szene.add(m); SCHAUM.push({ o: m, v: r.map(x => x * 13.5), von: k, t: 3, zurueck: false }); ton('spritz'); }
  }
  for (let i = SCHAUM.length; i--;) {
    const s = SCHAUM[i], q = s.o.position; q.x += s.v[0] * dt; q.y += s.v[1] * dt; q.z += s.v[2] * dt; s.t -= dt; s.o.rotation.x += 9 * dt; let weg = s.t <= 0; const l = Math.hypot(q.x - p.x, q.y - mitte, q.z - p.z);
    if (!s.zurueck && KATANA.t < .26 && l < 2.8) { const z = s.von.g.position, a = z.x - q.x, b = z.y + 1 - q.y, c = z.z - q.z, n = Math.hypot(a, b, c) || 1; s.v = [a / n * 34, b / n * 34, c / n * 34]; s.zurueck = true; s.t = 3; ton('parade'); funk('Zurück an den Absender!', 'parade'); }
    else if (!s.zurueck && l < .75) { S.nass++; ton('nass'); p.vx *= .5; p.vz *= .5; S.wackel = .35; weg = true; }
    if (s.zurueck) for (const k of LOESCHER) if (k.lebt && Math.hypot(k.g.position.x - q.x, k.g.position.y + 1 - q.y, k.g.position.z - q.z) < .9) { umhauen(k, s.v[0] * .4, 6, s.v[2] * .4); weg = true; break; }
    if (!weg) for (const k of WELT) if (q.x > k.a[0] && q.x < k.b[0] && q.y > k.a[1] && q.y < k.b[1] && q.z > k.a[2] && q.z < k.b[2]) { weg = true; break; }
    if (weg) { szene.remove(s.o); SCHAUM.splice(i, 1); }
  }
  S.nass = Math.max(0, S.nass - dt * .22); el('schaum').style.opacity = Math.min(.85, S.nass * .32); return S.nass > 3.5;
}
