'use strict';
/* Katana in der Hand: drei Hiebe im Wechsel, jeder mit Ausholen, Schnitt und Nachschwung. */
// Stab zwischen zwei Punkten, für Finger und Ärmel
const stab = (a, b, r0, r1, farbe, n = 10) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())), m = A.add(B).multiplyScalar(.5); return [['z', r1, r0, d.length(), n], farbe, m.x, m.y, m.z, e.x, e.y, e.z]; };
const kette = (P, R, farbe, gelenk = farbe) => P.slice(1).flatMap((p, i) => [stab(P[i], p, R[i], R[i + 1], farbe), [['k', R[i + 1] * 1.03], gelenk, ...p]]), HF = { hand: '#2a3038', finger: '#343c46', gelenk: '#20252b', platte: '#e4e8ec', neon: '#2fb4ff!', stoff: '#d5dade', stoff2: '#aab2ba', dunkel: '#1b2026' };
// Faust um einen Griff, Griffachse ist y, der Daumen liegt links
const HANDSCHUH = bau([[['k', .058, .95, 1.12, .62], HF.hand, .012, 0, .04], [['b', .075, .1, .03], HF.hand, .008, -.002, .038], ...[0, 1, 2, 3].flatMap(i => { const y = .045 - i * .031, d = i === 3 ? .9 : 1; return kette([[.045, y, .03], [.062, y, -.012], [.03, y - .002, -.047 * d], [-.02, y - .003, -.05 * d], [-.043, y - .003, -.028]], [.0155 * d, .0155 * d, .0145 * d, .013 * d, .011 * d], HF.finger, HF.gelenk); }),
  ...kette([[-.022, -.012, .06], [-.054, .028, .034], [-.052, .055, -.006], [-.018, .06, -.036]], [.02, .0175, .015, .0125], HF.finger, HF.gelenk), [['b', .012, .1, .045], HF.platte, .062, 0, .026, 0, .35], [['b', .006, .075, .008], HF.neon, .0705, 0, .026, 0, .35], stab([.004, -.05, .045], [0, -.1, .05], .042, .038, HF.dunkel, 14)]);
// Unterarm: Bündchen, Jacke mit leichten Falten, Leuchtstreifen
const AERMEL = bau([[['z', .046, .05, .05, 16], HF.dunkel, 0, -.04], [['z', .058, .062, .045, 16], HF.stoff2, 0, -.085], [['z', .059, .068, .1, 16], HF.stoff, 0, -.155], [['z', .066, .066, .012, 16], HF.stoff2, 0, -.205], [['z', .067, .076, .13, 16], HF.stoff, 0, -.275], [['z', .074, .074, .012, 16], HF.stoff2, 0, -.34], [['z', .076, .092, .34, 16], HF.stoff, 0, -.51], ...[-1, 1].map(q => [['b', .012, .24, .014], HF.neon, q * .066, -.235, .012, 0, 0, q * .06])]);
/* Linke Hand: Faust mit Seilwerfer auf dem Handgelenk, y zeigt nach vorn */
const LINKS = { g: new THREE.Group(), l: [-.4, -.95, -.5, 0, 0, 0] }, LAGE = { weg: [-.42, -1.02, -.45, .4, 0, .2], haken: [-.27, -.2, -.6, -1.25, -.12, .1], wand: [-.5, -.06, -.5, -.5, .5, .7], rutsch: [-.42, -.3, -.45, -.2, .3, .8], jimmy: [-.42, -.36, -.62, -.9, -.2, .1] };
(function () {
  const finger = [-.042, -.014, .014, .042].flatMap((x, i) => { const v = i === 0 || i === 3 ? .92 : 1; return kette([[x * .9, .05, .018], [x, .105 * v, .012], [x, .118 * v, -.03], [x, .078, -.056], [x * .9, .045, -.04]], [.017, .0165, .015, .0135, .012], HF.finger, HF.gelenk); });
  netz(bau([[['k', .055, 1, 1.05, .58], HF.hand, 0, .035, 0], [['b', .092, .08, .036], HF.hand, 0, .045, 0], ...finger, ...kette([[.045, .02, -.01], [.06, .062, -.034], [.02, .088, -.066]], [.02, .017, .013], HF.finger, HF.gelenk), stab([0, .0, 0], [0, -.05, 0], .04, .045, HF.dunkel, 14)]), LINKS.g);
  netz(AERMEL, LINKS.g, 0, -.01); LINKS.werfer = netz(bau([[['b', .075, .17, .045], HF.dunkel, 0, -.075, .078], [['b', .062, .12, .05], HF.platte, 0, -.085, .084], [['z', .04, .04, .05, 14], HF.stoff2, 0, -.115, .1, 0, 0, 1.571], [['z', .02, .024, .15, 12], '#59636e', 0, .035, .088], [['z', .028, .028, .025, 12], HF.dunkel, 0, .1, .088], [['r', .022, .005], HF.neon, 0, .113, .088, 1.571], ...[-1, 1].map(q => [['b', .006, .1, .012], HF.neon, q * .034, -.08, .1])]), LINKS.g);
})();
function linksSchritt(dt, p) {
  const L = LINKS, s = p.wand ? -Math.sign(p.wand[0] * Math.cos(S.yaw) - p.wand[1] * Math.sin(S.yaw)) : 0, z = LAGE[p.seil ? 'haken' : RUMPEL.art === 'hand' ? 'jimmy' : s > 0 ? 'wand' : p.rutscht && p.boden ? 'rutsch' : 'weg'], w = 1 - Math.exp(-(p.seil ? 26 : 13) * dt); for (let i = 0; i < 6; i++) L.l[i] += (z[i] - L.l[i]) * w; const b = Math.sin(performance.now() / 60) * (p.wand || p.rutscht ? .008 : 0); L.g.position.set(L.l[0], L.l[1] + b, L.l[2]); L.g.rotation.set(L.l[3], L.l[4], L.l[5]);
}
/* Beide Arme hängen an einem Gestell: es zieht der Drehung nach, wippt beim Laufen, sackt bei der Landung ein und lehnt sich in Wand und Schwung.
   seite = -1 spiegelt es: von Ring zu Ring wechseln sich die Arme ab */
const ARME = { g: new THREE.Group(), x: 0, y: 0, vx: 0, vy: 0, yaw: 0, pitch: 0, dip: 0, roll: 0, seite: 1, weg: 0, n: 0 };
function armeSchritt(dt, p) {
  const A = ARME; if (dt <= 0) return; let a = S.yaw - A.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); const b = S.pitch - A.pitch; A.yaw = S.yaw; A.pitch = S.pitch; const c = Math.cos(S.yaw), s = Math.sin(S.yaw), quer = p.vx * c - p.vz * s;
  // Feder: Zielauslenkung aus Drehtempo und Seitwärtslauf
  const zx = Math.max(-.11, Math.min(.11, a / dt * .012 - quer * .0035)), zy = Math.max(-.09, Math.min(.09, -b / dt * .012 - p.vy * .0035)), n = Math.min(3, Math.ceil(dt / .012)); for (let i = 0; i < n; i++) { const h = dt / n; A.vx += ((zx - A.x) * 190 - A.vx * 19) * h; A.vy += ((zy - A.y) * 190 - A.vy * 19) * h; A.x += A.vx * h; A.y += A.vy * h; }
  A.dip += ((S.dip || 0) * .5 - A.dip) * Math.min(1, 16 * dt); A.roll += ((p.wand ? S.roll * .6 : 0) + (p.rutscht ? -.12 : 0) + (S.schwing || 0) * .16 - A.roll) * Math.min(1, 9 * dt); A.weg = Math.max(0, A.weg - dt * 6); const atem = Math.sin(performance.now() / 900) * .004;
  A.g.position.set(A.x, A.y - A.dip + atem - A.weg * .1 + (p.rutscht ? .03 : 0), Math.abs(A.x) * .25); A.g.rotation.set(A.y * .8, A.x * .7, A.roll - A.x * 1.2); A.g.scale.x = A.seite;
}
const KATANA = { g: new THREE.Group(), k: new THREE.Group(), um: 0, zug: 0, t: 9, art: 0, traf: false, wipp: 0 };
(function () {
  // Klinge: Rücken, Grat, Härtelinie und Schneide als vier Flächen je Seite, vorn zur Spitze hochgezogen
  const P = [], C = [], n = 26, F = ['#5d6771', '#9aa5b0', '#f4f8fb'].map(c => new THREE.Color(c)), ring = i => { const t = i / n, y = t * 1.06, k = -.03 * t - .055 * t * t, w = .066 - .014 * t, v = Math.max(0, (t - .9) / .1), sp = k - w / 2, sch = k + w / 2 - (w - .002) * v * v, dick = 1 - .35 * t - .5 * v, q = f => sp + (sch - sp) * f; return [[sp, y, .0055 * dick], [q(.3), y, .0105 * dick], [q(.72), y, .006 * dick], [sch, y, 0]]; };
  for (let i = 0; i < n; i++) { const a = ring(i), b = ring(i + 1); for (const s of [1, -1]) for (let f = 0; f < 3; f++) { const e = [a[f], a[f + 1], b[f + 1], a[f], b[f + 1], b[f]]; for (const p of s > 0 ? e : e.reverse()) { P.push(p[0], p[1], p[2] * s); C.push(...F[f].toArray()); } } const r = [[a[0][0], a[0][1], -a[0][2]], a[0], b[0], [a[0][0], a[0][1], -a[0][2]], b[0], [b[0][0], b[0][1], -b[0][2]]]; for (const p of r) { P.push(...p); C.push(...F[0].toArray()); } }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); G.computeVertexNormals(); const klinge = new THREE.Mesh(G, new THREE.MeshPhongMaterial({ vertexColors: true, specular: '#ffffff', shininess: 120, emissive: '#20262c', side: THREE.DoubleSide }));
  // Neonstreifen auf beiden Seiten der Klinge
  const NP = [], NI = []; for (const s of [1, -1]) for (let i = 0; i <= n; i++) { const t = .035 + i / n * .875, a = ring(t * n), x = a[0][0] + (a[3][0] - a[0][0]) * .36; for (const q of [-.0052, .0052]) NP.push(x + q, a[0][1], (a[1][2] + .0016) * s); if (i < n) { const e = NP.length / 3 - 2; NI.push(e, e + 1, e + 2, e + 1, e + 3, e + 2); } }
  const NG = new THREE.BufferGeometry(); NG.setAttribute('position', new THREE.Float32BufferAttribute(NP, 3)); NG.setIndex(NI); const neon = new THREE.Mesh(NG, new THREE.MeshBasicMaterial({ color: new THREE.Color(.25, 2.6, 5.5), side: THREE.DoubleSide }));
  // Zwinge, Stichblatt, gewickelter Griff mit Rauten, Knauf
  const griff = netz(bau([[['b', .068, .045, .026], '#2b8be0', 0, .02], [['z', .088, .088, .014, 20], '#1c2025', 0, -.007], [['r', .088, .009], '#2b8be0', 0, -.007, 0, 1.571], ...[0, 1, 2, 3].map(i => [['k', .011], '#2b8be0', Math.sin(i * 1.571 + .785) * .06, .001, Math.cos(i * 1.571 + .785) * .06]), [['z', .03, .033, .03, 14], '#2b8be0', 0, -.03], [['z', .028, .031, .29, 12], '#23303f', 0, -.185], ...[0, 1, 2, 3, 4, 5, 6].flatMap(i => [0, 1.571, 3.142, 4.712].map(w => [['b', .024, .024, .012], '#ece5d3', Math.sin(w) * .026, -.066 - i * .04, Math.cos(w) * .026, 0, w, .785])), [['z', .035, .03, .035, 14], '#2b8be0', 0, -.345], [['k', .024], '#1c2025', 0, -.365]])), hand = netz(HANDSCHUH), arm = netz(AERMEL);
  for (const o of [klinge, neon, griff]) o.position.y = .165; KATANA.k.position.y = -.165; KATANA.k.add(klinge, neon, griff); hand.position.set(0, -.15, 0); arm.position.set(.02, -.19, .05); arm.rotation.set(-.95, 0, .1); KATANA.g.add(KATANA.k, hand, arm);
})();
/* Neonzug: merkt sich, wo die Klinge eben war (gegen die Blickdrehung gerechnet), und spannt dazwischen ein leuchtendes Band */
const ZUG = { P: [], n: 72 };
(function () {
  const g = new THREE.BufferGeometry(), n = ZUG.n, I = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('l', new THREE.BufferAttribute(new Float32Array(n * 4), 2).setUsage(THREE.DynamicDrawUsage)); for (let i = 0; i < n - 1; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(I);
  ZUG.o = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec2 l; varying vec2 q; void main() { q = l; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 q; void main() { float a = q.x, u = q.y, kern = exp(-pow((u - .93) / .05, 2.)), band = smoothstep(0., .8, u) * .9; vec3 c = vec3(.05, .55, 1.6) * band + vec3(1.2, 3.4, 5.) * kern * a; gl_FragColor = vec4(c * a, a * (band * .6 + kern)); }' })); ZUG.o.frustumCulled = false; ZUG.o.renderOrder = -1; ZUG.o.visible = false;
})();
const ZV = [0, 1, 2, 3].map(() => new THREE.Vector3());
function zugSchritt(echt) {
  const Z = ZUG, P = Z.P, jetzt = (Z.t = (Z.t || 0) + echt); while (P.length && jetzt - P[0].t > .2) P.shift(); const da = KATANA.g.visible && S.an && !FILM.art;
  if (da) { KATANA.k.updateWorldMatrix(true, false); const a = KATANA.k.localToWorld(ZV[0].set(-.01, .36, 0)), b = KATANA.k.localToWorld(ZV[1].set(-.085, 1.21, 0)), v = P[P.length - 1]; a.applyQuaternion(kam.quaternion); b.applyQuaternion(kam.quaternion); const weit = v ? b.distanceTo(v.b) / Math.max(.004, jetzt - v.t) : 0; if (!v || jetzt > v.t) P.push({ t: jetzt, a: a.clone(), b: b.clone(), k: Math.min(1, Math.max(0, (weit - 1.6) / 5)) }); } else P.length = 0;
  Z.o.visible = P.length > 2 && P.some(p => p.k > .02); if (!Z.o.visible) return; const q = kam.quaternion.clone().invert(), N = Z.n, A = Z.o.geometry.attributes, m = P.length - 1, cr = (f, i, u, out) => { const p0 = P[Math.max(0, i - 1)][f], p1 = P[i][f], p2 = P[Math.min(m, i + 1)][f], p3 = P[Math.min(m, i + 2)][f], k = (a, b, c, d) => .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u); return out.set(k(p0.x, p1.x, p2.x, p3.x), k(p0.y, p1.y, p2.y, p3.y), k(p0.z, p1.z, p2.z, p3.z)); };
  for (let i = 0; i < N; i++) { const w = i / (N - 1) * m, j = Math.min(m - 1, Math.floor(w)), u = w - j, a = cr('a', j, u, ZV[2]).applyQuaternion(q), b = cr('b', j, u, ZV[3]).applyQuaternion(q), t = P[j].t + (P[j + 1].t - P[j].t) * u, k = (P[j].k + (P[j + 1].k - P[j].k) * u) * Math.pow(Math.max(0, 1 - (jetzt - t) / .2), 1.3); A.position.setXYZ(i * 2, a.x, a.y, a.z); A.position.setXYZ(i * 2 + 1, b.x, b.y, b.z); A.l.setXY(i * 2, k, 0); A.l.setXY(i * 2 + 1, k, 1); } A.position.needsUpdate = A.l.needsUpdate = true;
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
