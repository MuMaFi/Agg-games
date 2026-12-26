'use strict';
/* Zeug: alles, was in der Anlage herumsteht und sich umrennen, zerhacken, zerschießen oder mit Billy abräumen lässt. */
const ST = '#c9cecb', DU = '#2b3032', WS = '#eef0ec', GE = '#d9b44a';
// Name: [Radius, Höhe, Klang, Teile]
const ZEUGE = {
  huetchen: [.35, .7, 'plopp', [[['b', .55, .06, .55], DU, 0, .03], [['z', .05, .2, .6, 10], '#d9683a', 0, .35], [['z', .1, .15, .16, 10], WS, 0, .36]]],
  reifen: [.55, 1, 'plumps', [[['r', .38, .15], DU, 0, .15, 0, 1.57], [['r', .38, .15], '#373d40', .04, .43, .02, 1.57], [['r', .38, .15], DU, -.03, .71, 0, 1.57]]],
  fass: [.45, 1, 'blech', [[['z', .38, .38, 1, 16], '#5d7d86', 0, .5], [['r', .38, .03], DU, 0, .32, 0, 1.57], [['r', .38, .03], DU, 0, .68, 0, 1.57], [['b', .34, .2, .02], GE, 0, .5, .38], [['z', .06, .06, .05, 8], ST, .18, 1.02, .1]]],
  kiste: [.6, 1, 'holz', [[['b', .94, .94, .94], '#e3e7ea', 0, .5], [['b', 1, .12, 1], '#ff7a14', 0, .06], [['b', 1, .12, 1], '#ff7a14', 0, .94], ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => [['b', .12, .8, .12], '#ff7a14', x * .44, .5, y * .44])]],
  kistenturm: [.7, 1.8, 'holz', [[['b', 1.1, 1.1, 1.1], '#3f9ad6', 0, .55], [['b', 1.14, .1, 1.14], DU, 0, .55], [['b', .7, .7, .7], '#e3e7ea', .08, 1.45, 0, 0, .3], [['b', .74, .1, .74], '#ff7a14', .08, 1.45, 0, 0, .3]]]
};
const ZEUG = { L: [], netze: new Map(), flug: [], form: {} };
const zeugForm = a => ZEUG.form[a] || (ZEUG.form[a] = bau(ZEUGE[a][3]));
function zeugWeg() { ZEUG.L.length = 0; ZEUG.netze.clear(); for (const f of ZEUG.flug) szene.remove(f.o); ZEUG.flug.length = 0; for (const b of BLASEN) szene.remove(b.o); BLASEN.length = 0; }
function zeug(art, x, y, z, dreh = 0) { ZEUG.L.push({ art, x, y, z, dreh, r: ZEUGE[art][0], h: ZEUGE[art][1], da: true }); }
// alles Hingestellte je Sorte und 70-m-Stück in einem Rutsch zeichnen
function zeugFertig() {
  const T = new Map(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), auf = new THREE.Vector3(0, 1, 0), eins = new THREE.Vector3(1, 1, 1);
  for (const k of ZEUG.L) { const n = k.art + '/' + Math.floor(k.x / 50) + '/' + Math.floor(k.z / 50); if (!T.has(n)) T.set(n, []); T.get(n).push(k); }
  for (const A of T.values()) { const o = new THREE.InstancedMesh(zeugForm(A[0].art), NETZSTOFF, A.length); o.castShadow = true; A.forEach((k, i) => { k.netz = o; k.i = i; o.setMatrixAt(i, m.compose(new THREE.Vector3(k.x, k.y, k.z), q.setFromAxisAngle(auf, k.dreh), eins)); }); o.computeBoundingSphere(); LEVELG.add(o); }
}
const NULLM = new THREE.Matrix4().makeScale(0, 0, 0);
let zeugKlangT = 0;
function umwerfen(k, vx, vy, vz) {
  if (!k.da) return; k.da = false; if (k.netz) { k.netz.setMatrixAt(k.i, NULLM); k.netz.instanceMatrix.needsUpdate = true; } const [, h, klang] = ZEUGE[k.art];
  if (ZEUG.flug.length > 18) { const a = ZEUG.flug.shift(); szene.remove(a.o); }
  const o = new THREE.Mesh(zeugForm(k.art), NETZSTOFF), g = new THREE.Group(); o.position.y = -h / 2; o.castShadow = true; g.add(o); g.position.set(k.x, k.y + h / 2, k.z); g.rotation.y = k.dreh; szene.add(g);
  ZEUG.flug.push({ o: g, h, v: [vx + (Math.random() - .5) * 2.4, (vy + Math.random() * 2), vz + (Math.random() - .5) * 2.4], d: [(Math.random() - .5) * 11, (Math.random() - .5) * 8, (Math.random() - .5) * 11], t: 5, n: 0 });
  const jetzt = performance.now(); if (jetzt - zeugKlangT > 45) { zeugKlangT = jetzt; ton(klang); }
  S.wackel = Math.max(S.wackel, .08);
}
// räumt alles im Umkreis ab, Richtung weg von der Mitte
function abraeumen(x, y, z, r, kraft) { for (const k of ZEUG.L) if (k.da && Math.abs(k.z - z) < r + 2 && Math.abs(k.y - y) < r + 3) { const a = k.x - x, b = k.y + k.h / 2 - y, c = k.z - z, l = Math.hypot(a, b, c); if (l < r + k.r * .6) umwerfen(k, a / (l || 1) * kraft, kraft * .6, c / (l || 1) * kraft); } }
function zeugHieb(o, d) { for (const k of ZEUG.L) { if (!k.da || Math.abs(k.z - o[2]) > 4.5) continue; const a = k.x - o[0], b = Math.max(k.y, Math.min(k.y + k.h, o[1])) - o[1], c = k.z - o[2], l = Math.hypot(a, b, c); if (l < 2.9 + k.r * .5 && (a * d[0] + b * d[1] + c * d[2]) / (l || 1) > .45) umwerfen(k, d[0] * 9, 4, d[2] * 9); } }
function zeugSchuss(o, d, weit) { let best = null, t0 = weit; for (const k of ZEUG.L) { if (!k.da) continue; const a = k.x - o[0], c = k.z - o[2], t = (a * d[0] + c * d[2]) / (d[0] * d[0] + d[2] * d[2] || 1); if (t <= 0 || t > t0) continue; const y = o[1] + d[1] * t; if (Math.hypot(a - d[0] * t, c - d[2] * t) < k.r * .8 && y > k.y - .05 && y < k.y + k.h + .1) { best = k; t0 = t; } } if (best) umwerfen(best, d[0] * 7, 3, d[2] * 7); }
function zeugSchritt(dt, p) {
  const v = Math.hypot(p.vx, p.vz), J = RUMPEL.k, jv = RUMPEL.art === 'flug' ? Math.hypot(J.vx, J.vz) : 0;
  for (const k of ZEUG.L) { if (!k.da) continue; const c = k.z - p.z; if (c > -3 && c < 3 && v > 2.2 && p.y < k.y + k.h && p.y + p.h > k.y && Math.hypot(k.x - p.x, c) < k.r + .42) { umwerfen(k, p.vx * .95, 2.5 + v * .22, p.vz * .95); continue; }
    if (jv > 3 && Math.abs(k.z - J.z) < 3 && Math.hypot(k.x - J.x, k.z - J.z) < k.r + .5 && J.y < k.y + k.h && J.y + 1 > k.y) umwerfen(k, J.vx * .5, 5, J.vz * .5); }
  for (let i = ZEUG.flug.length; i--;) {
    const f = ZEUG.flug[i], q = f.o.position; f.t -= dt; if (f.t <= 0) { szene.remove(f.o); ZEUG.flug.splice(i, 1); continue; } if (f.t < .4) f.o.scale.setScalar(f.t / .4); if (f.liegt) continue;
    f.v[1] -= 22 * dt; const x = q.x + f.v[0] * dt, y = q.y + f.v[1] * dt, z = q.z + f.v[2] * dt, r = Math.min(.35, f.h * .4);
    if (stoesst(WELT, x, q.y - r * .5, z, r, .15)) { f.v[0] *= -.35; f.v[2] *= -.35; } else { q.x = x; q.z = z; }
    if (f.v[1] < 0 && stoesst(WELT, q.x, y - r, q.z, r, .1)) { f.n++; f.v[1] *= -.38; f.v[0] *= .6; f.v[2] *= .6; for (let j = 0; j < 3; j++) f.d[j] *= .5; if (f.n > 4) f.liegt = true; } else q.y = y;
    f.o.rotation.x += f.d[0] * dt; f.o.rotation.y += f.d[1] * dt; f.o.rotation.z += f.d[2] * dt;
  }
}
