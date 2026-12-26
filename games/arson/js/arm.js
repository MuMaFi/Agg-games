'use strict';
/* Katana in der Hand: drei Hiebe im Wechsel, jeder mit Ausholen, Schnitt und Nachschwung. */
// Stab zwischen zwei Punkten, für gebogene Teile
const stab = (a, b, r0, r1, farbe, n = 10) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())), m = A.add(B).multiplyScalar(.5); return [['z', r1, r0, d.length(), n], farbe, m.x, m.y, m.z, e.x, e.y, e.z]; };
/* Seilwerfer: schwebt links ins Bild, solange das Seil draußen ist. y zeigt nach vorn */
const LINKS = { g: new THREE.Group(), l: [-.4, -.95, -.5, 0, 0, 0] }, LAGE = { weg: [-.42, -.95, -.45, .4, 0, .2], haken: [-.27, -.24, -.6, -1.25, -.12, .1] };
netz(bau([[['b', .085, .2, .06], '#1b2026', 0, -.07, .07], [['b', .07, .15, .06], '#e4e8ec', 0, -.075, .08], [['z', .046, .046, .06, 16], '#aab2ba', 0, -.12, .098, 0, 0, 1.571], [['z', .03, .03, .066, 16], '#ff7a14', 0, -.12, .098, 0, 0, 1.571], [['z', .021, .026, .17, 14], '#59636e', 0, .035, .088], [['z', .03, .03, .03, 14], '#1b2026', 0, .1, .088], [['r', .024, .005], '#2fb4ff!', 0, .116, .088, 1.571], [['b', .04, .045, .1], '#1b2026', 0, -.12, .01, -.25], ...[-1, 1].map(q => [['b', .006, .13, .013], '#2fb4ff!', q * .038, -.07, .098])]), LINKS.g);
function linksSchritt(dt, p) { const L = LINKS, z = LAGE[p.seil ? 'haken' : 'weg'], w = 1 - Math.exp(-(p.seil ? 26 : 13) * dt); for (let i = 0; i < 6; i++) L.l[i] += (z[i] - L.l[i]) * w; L.g.visible = L.l[1] > -.9; L.g.position.set(L.l[0], L.l[1], L.l[2]); L.g.rotation.set(L.l[3], L.l[4], L.l[5]); }
/* Alles in der Hand hängt an einem Gestell: es zieht der Drehung nach, wippt beim Laufen, sackt bei der Landung ein und lehnt sich in Wand und Schwung. Arme sieht man keine */
const ARME = { g: new THREE.Group(), x: 0, y: 0, vx: 0, vy: 0, yaw: 0, pitch: 0, dip: 0, roll: 0 };
function armeSchritt(dt, p) {
  const A = ARME; if (dt <= 0) return; let a = S.yaw - A.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); const b = S.pitch - A.pitch; A.yaw = S.yaw; A.pitch = S.pitch; const c = Math.cos(S.yaw), s = Math.sin(S.yaw), quer = p.vx * c - p.vz * s;
  // Feder: Zielauslenkung aus Drehtempo und Seitwärtslauf
  const zx = Math.max(-.11, Math.min(.11, a / dt * .012 - quer * .0035)), zy = Math.max(-.09, Math.min(.09, -b / dt * .012 - p.vy * .0035)), n = Math.min(3, Math.ceil(dt / .012)); for (let i = 0; i < n; i++) { const h = dt / n; A.vx += ((zx - A.x) * 190 - A.vx * 19) * h; A.vy += ((zy - A.y) * 190 - A.vy * 19) * h; A.x += A.vx * h; A.y += A.vy * h; }
  A.dip += ((S.dip || 0) * .5 - A.dip) * Math.min(1, 16 * dt); A.roll += ((p.wand ? S.roll * .6 : 0) + (p.rutscht ? -.12 : 0) + (S.schwing || 0) * .16 - A.roll) * Math.min(1, 9 * dt); const atem = Math.sin(performance.now() / 900) * .004;
  A.g.position.set(A.x, A.y - A.dip + atem + (p.rutscht ? .03 : 0), Math.abs(A.x) * .25); A.g.rotation.set(A.y * .8, A.x * .7, A.roll - A.x * 1.2);
}
const KATANA = { g: new THREE.Group(), k: new THREE.Group(), um: 0, zug: 0, t: 9, art: 0, traf: false, wipp: 0 };
(function () {
  // Klinge: Rücken, Grat, Härtelinie und Schneide als vier Flächen je Seite, vorn zur Spitze hochgezogen
  const P = [], C = [], n = 26, F = ['#5d6771', '#9aa5b0', '#f4f8fb'].map(c => new THREE.Color(c)), ring = i => { const t = i / n, y = t * 1.06, k = -.03 * t - .055 * t * t, w = .066 - .014 * t, v = Math.max(0, (t - .9) / .1), sp = k - w / 2, sch = k + w / 2 - (w - .002) * v * v, dick = 1 - .35 * t - .5 * v, q = f => sp + (sch - sp) * f; return [[sp, y, .0055 * dick], [q(.3), y, .0105 * dick], [q(.72), y, .006 * dick], [sch, y, 0]]; };
  for (let i = 0; i < n; i++) { const a = ring(i), b = ring(i + 1); for (const s of [1, -1]) for (let f = 0; f < 3; f++) { const e = [a[f], a[f + 1], b[f + 1], a[f], b[f + 1], b[f]]; for (const p of s > 0 ? e : e.reverse()) { P.push(p[0], p[1], p[2] * s); C.push(...F[f].toArray()); } } const r = [[a[0][0], a[0][1], -a[0][2]], a[0], b[0], [a[0][0], a[0][1], -a[0][2]], b[0], [b[0][0], b[0][1], -b[0][2]]]; for (const p of r) { P.push(...p); C.push(...F[0].toArray()); } }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); G.computeVertexNormals(); const klinge = new THREE.Mesh(G, new THREE.MeshPhongMaterial({ vertexColors: true, specular: '#ffffff', shininess: 120, emissive: '#20262c', side: THREE.DoubleSide }));
  // LED-Streifen auf beiden Seiten, von der Zwinge bis in die Spitze
  const NP = [], NI = [], nn = 40; for (const s of [1, -1]) for (let i = 0; i <= nn; i++) { const t = .02 + i / nn * .975, a = ring(t * n), sp = a[0][0], w = a[3][0] - sp, m = sp + w * .36, b = Math.min(.0085, w * .3); for (const q of [-b, b]) NP.push(m + q, a[0][1], (Math.max(a[1][2], .001) + .0018) * s); if (i < nn) { const e = NP.length / 3 - 2; NI.push(e, e + 1, e + 2, e + 1, e + 3, e + 2); } }
  const NG = new THREE.BufferGeometry(); NG.setAttribute('position', new THREE.Float32BufferAttribute(NP, 3)); NG.setIndex(NI); const neon = new THREE.Mesh(NG, new THREE.MeshBasicMaterial({ color: new THREE.Color(.25, 2.6, 5.5), side: THREE.DoubleSide }));
  // Zwinge, Stichblatt, gewickelter Griff mit Rauten, Knauf
  const griff = netz(bau([[['b', .068, .045, .026], '#2b8be0', 0, .02], [['z', .088, .088, .014, 20], '#1c2025', 0, -.007], [['r', .088, .009], '#2b8be0', 0, -.007, 0, 1.571], ...[0, 1, 2, 3].map(i => [['k', .011], '#2b8be0', Math.sin(i * 1.571 + .785) * .06, .001, Math.cos(i * 1.571 + .785) * .06]), [['z', .03, .033, .03, 14], '#2b8be0', 0, -.03], [['z', .028, .031, .29, 12], '#23303f', 0, -.185], ...[0, 1, 2, 3, 4, 5, 6].flatMap(i => [0, 1.571, 3.142, 4.712].map(w => [['b', .024, .024, .012], '#ece5d3', Math.sin(w) * .026, -.066 - i * .04, Math.cos(w) * .026, 0, w, .785])), [['z', .035, .03, .035, 14], '#2b8be0', 0, -.345], [['k', .024], '#1c2025', 0, -.365]]));
  for (const o of [klinge, neon, griff]) o.position.y = .165; KATANA.k.position.y = -.165; KATANA.k.add(klinge, neon, griff); KATANA.g.add(KATANA.k);
})();
/* Neonzug: merkt sich, wo die Klinge eben war (gegen die Blickdrehung gerechnet), und spannt dazwischen ein leuchtendes Band. An der Klinge so lang wie die Klinge, nach hinten läuft es zu einem dünnen Faden aus */
const ZUG = { P: [], n: 72 };
(function () {
  const g = new THREE.BufferGeometry(), n = ZUG.n, I = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('l', new THREE.BufferAttribute(new Float32Array(n * 4), 2).setUsage(THREE.DynamicDrawUsage)); for (let i = 0; i < n - 1; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(I);
  ZUG.o = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec2 l; varying vec2 q; void main() { q = l; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 q; void main() { float a = q.x, u = q.y, rand = smoothstep(0., .06, u) * smoothstep(1., .95, u), kern = exp(-pow((u - .9) / .07, 2.)), band = .3 + .7 * u; vec3 c = vec3(.06, .7, 2.1) * band + vec3(.8, 2.4, 3.6) * kern * a; gl_FragColor = vec4(c * a * rand, a * rand); }' })); ZUG.o.frustumCulled = false; ZUG.o.renderOrder = -1; ZUG.o.visible = false;
})();
const ZV = [0, 1, 2, 3].map(() => new THREE.Vector3());
function zugSchritt(echt) {
  const Z = ZUG, P = Z.P, jetzt = (Z.t = (Z.t || 0) + echt); while (P.length && jetzt - P[0].t > .2) P.shift(); const da = KATANA.g.visible && S.an && !FILM.art;
  if (da) { KATANA.k.updateWorldMatrix(true, false); const a = KATANA.k.localToWorld(ZV[0].set(0, .2, 0)), b = KATANA.k.localToWorld(ZV[1].set(-.085, 1.21, 0)), v = P[P.length - 1]; a.applyQuaternion(kam.quaternion); b.applyQuaternion(kam.quaternion); const weit = v ? b.distanceTo(v.b) / Math.max(.004, jetzt - v.t) : 0; if (!v || jetzt > v.t) P.push({ t: jetzt, a: a.clone(), b: b.clone(), k: Math.min(1, Math.max(0, (weit - 1.6) / 5)) }); } else P.length = 0;
  Z.o.visible = P.length > 2 && P.some(p => p.k > .02); if (!Z.o.visible) return; const q = kam.quaternion.clone().invert(), N = Z.n, A = Z.o.geometry.attributes, m = P.length - 1, cr = (f, i, u, out) => { const p0 = P[Math.max(0, i - 1)][f], p1 = P[i][f], p2 = P[Math.min(m, i + 1)][f], p3 = P[Math.min(m, i + 2)][f], k = (a, b, c, d) => .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u); return out.set(k(p0.x, p1.x, p2.x, p3.x), k(p0.y, p1.y, p2.y, p3.y), k(p0.z, p1.z, p2.z, p3.z)); };
  for (let i = 0; i < N; i++) { const w = i / (N - 1) * m, j = Math.min(m - 1, Math.floor(w)), u = w - j, a = cr('a', j, u, ZV[2]).applyQuaternion(q), b = cr('b', j, u, ZV[3]).applyQuaternion(q), t = P[j].t + (P[j + 1].t - P[j].t) * u, alt = Math.min(1, (jetzt - t) / .2); a.lerp(b, 1 - Math.pow(1 - alt, 4) * .985); const k = (P[j].k + (P[j + 1].k - P[j].k) * u) * Math.pow(1 - alt, .7); A.position.setXYZ(i * 2, a.x, a.y, a.z); A.position.setXYZ(i * 2 + 1, b.x, b.y, b.z); A.l.setXY(i * 2, k, 0); A.l.setXY(i * 2 + 1, k, 1); } A.position.needsUpdate = A.l.needsUpdate = true;
}
// Lage: [x, y, z, rx, ry, rz] – Ruhe, Ausholen, Ende
// SCHWUNG: umgedreht in der Faust, solange das Seil zieht
const SCHWUNGLAGE = [.34, -.15, -.52, 1.1, .35, -.5], RUHE = [.34, -.34, -.62, -.35, .25, -.28], HIEBE = [[[.52, -.02, -.5, .1, .2, -1.2], [-.42, -.36, -.6, -1.25, .5, 1.35], -.5], [[-.46, -.2, -.55, -.5, -.3, 1.4], [.55, -.12, -.6, -1.1, -.2, -1.3], .25], [[.12, .2, -.5, .75, 0, -.1], [.08, -.5, -.72, -1.75, 0, .12], 1.5]];
const HIEBZEIT = .34, weich = x => x * x * (3 - 2 * x);
function hieb() { if (KATANA.t < HIEBZEIT * .72) return false; KATANA.art = KATANA.t < .8 ? (KATANA.art + 1) % 3 : 0; KATANA.t = 0; KATANA.traf = false; return true; }
function armSchritt(dt, p, tempo) {
  const K = KATANA; K.t += dt; if (p.boden && !p.rutscht) K.wipp += dt * tempo * 1.15; const [a, e, dreh] = HIEBE[K.art], L = [];
  for (let i = 0; i < 6; i++) { const x = K.t; L[i] = x < .06 ? RUHE[i] + (a[i] - RUHE[i]) * weich(x / .06) : x < .19 ? a[i] + (e[i] - a[i]) * weich((x - .06) / .13) : x < HIEBZEIT + .16 ? e[i] + (RUHE[i] - e[i]) * weich((x - .19) / (HIEBZEIT - .03)) : RUHE[i]; }
  // am Seil: Katana dreht sich in der Hand um und legt sich an den Arm
  K.zug += ((p.seil && K.t > HIEBZEIT ? 1 : 0) - K.zug) * Math.min(1, 11 * dt); const u = weich(Math.min(1, K.zug * 1.05)); for (let i = 0; i < 6; i++) L[i] += (SCHWUNGLAGE[i] - L[i]) * u; const ziel = p.seil && K.t > HIEBZEIT ? 1 : 0; K.um += Math.max(-dt * 4.4, Math.min(dt * 4.4, ziel - K.um)); K.k.rotation.x = -weich(K.um) * Math.PI * 2.9; K.hol = Math.max(0, (K.hol || 0) - dt * 4.2);
  const s = p.boden ? Math.min(1, tempo / 9) : .15, h = K.hol * K.hol; K.g.position.set(L[0] + Math.sin(K.wipp) * .02 * s, L[1] - Math.abs(Math.cos(K.wipp)) * .024 * s - h * .5, L[2]); K.g.rotation.set(L[3] - h * .9, L[4] + Math.sin(K.wipp) * .03 * s, L[5] + h * .5);
  if (!K.traf && K.t > .09 && K.t < .25) { K.traf = true; return true; } return false;
}
