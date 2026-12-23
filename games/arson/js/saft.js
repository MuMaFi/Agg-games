'use strict';
/* Das Ziel: ein riesiges Glas Orangensaft mit Strohhalm. Berührt oder zerschlagen flutet es die Halle. */
const SAFT = { k: null, t: -1, o: [0, 0, 0], blasen: [], tropfen: new THREE.SphereGeometry(.13, 6, 5), welle: new THREE.Group() };
// Saftwelle: vorn überschlagender Kamm, dahinter steht die ganze Halle voll Saft
const WELLE = { nx: 30, nz: 17, H: 6.4 };
(function () {
  const g = new THREE.PlaneGeometry(24, 1, WELLE.nx, WELLE.nz), n = g.attributes.position.count, f = new Float32Array(n * 3), a = new THREE.Color('#e86c06'), b = new THREE.Color('#ffc766'), c = new THREE.Color(); for (let i = 0; i < n; i++) { const r = Math.floor(i / (WELLE.nx + 1)), u = r < 7 ? r / 6 : Math.max(.45, 1 - (r - 6) * .16); c.copy(a).lerp(b, u * u); f.set([c.r, c.g, c.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(f, 3));
  const o = new THREE.Mesh(g, new THREE.MeshPhongMaterial({ vertexColors: true, emissive: '#5a2200', specular: '#ffe9c0', shininess: 60, side: THREE.DoubleSide })); o.frustumCulled = false; WELLE.o = o; SAFT.welle.add(o);
  WELLE.gischt = new THREE.InstancedMesh(new THREE.SphereGeometry(.24, 7, 6), new THREE.MeshLambertMaterial({ color: '#fff0cf', emissive: '#7a5a28' }), 90); WELLE.gischt.frustumCulled = false; SAFT.welle.add(WELLE.gischt); SAFT.welle.visible = false; szene.add(SAFT.welle);
})();
const kammHoehe = (x, t) => WELLE.H * Math.min(1, t * 2.4) + Math.sin(x * .7 + t * 6) * .4 + Math.sin(x * 1.7 - t * 8) * .22;
function welleForm(t, lang) { // Reihe 0 = Fuß vorn, 6 = Kamm, danach die Oberfläche nach hinten
  const v = WELLE.o.geometry.attributes.position, M = WELLE.nx + 1; for (let r = 0; r <= WELLE.nz; r++) for (let i = 0; i < M; i++) { const x = -12 + 24 * i / WELLE.nx, H = kammHoehe(x, t); let y, z; if (r < 7) { const u = r / 6; y = H * Math.pow(u, .85); z = 2.6 * (1 - u) * (1 - u) - .9 * Math.sin(u * Math.PI) + 1.3 * u * u * u; } else { const u = (r - 6) / (WELLE.nz - 6); y = H * (1 - .5 * Math.min(1, u * 2.2)) + Math.sin(x * .9 + r * 1.3 + t * 5) * .18; z = 1.3 - u * lang; } v.setXYZ(r * M + i, x, y, z); } v.needsUpdate = true; WELLE.o.geometry.computeVertexNormals();
  const m = new THREE.Matrix4(); for (let i = 0; i < 90; i++) { const x = -11.7 + 23.4 * i / 89, q = (t * 1.7 + i * .618) % 1, g = .5 + (i * .37 % 1) * .9; m.makeScale(g, g, g); m.setPosition(x + Math.sin(i * 9) * .4, kammHoehe(x, t) + q * 1.3 - q * q * 2.4, 1.3 + q * 2.2); WELLE.gischt.setMatrixAt(i, m); } WELLE.gischt.instanceMatrix.needsUpdate = true;
}
const BLASE = new THREE.SphereGeometry(.13, 18, 13), SAFTVOLL = new THREE.MeshPhongMaterial({ color: '#ff9414', emissive: '#7a3200', specular: '#ffe2ae', shininess: 70 });
// Ein richtiges Saftglas: konisch, mit Eis, Orangenscheibe am Rand und Knickhalm. userData.saft und .oben lassen sich leertrinken.
const ORANGE = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), k = (r, f) => { g.fillStyle = f; g.beginPath(); g.arc(64, 64, r, 0, 7); g.fill(); }; k(64, '#f07a12'); k(57, '#fff0d2'); k(52, '#ff9d1f'); g.strokeStyle = '#ffe9c0'; g.lineWidth = 5; for (let i = 0; i < 5; i++) { const a = i * Math.PI / 5; g.beginPath(); g.moveTo(64 - Math.cos(a) * 52, 64 - Math.sin(a) * 52); g.lineTo(64 + Math.cos(a) * 52, 64 + Math.sin(a) * 52); g.stroke(); } k(6, '#ffe9c0'); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
function glasBild(h = 3.6, r = 1.3) {
  const G = new THREE.Group(), t = (f, m, x, y, z, s = true) => { const o = new THREE.Mesh(f, m); o.position.set(x, y, z); o.castShadow = s; G.add(o); return o; }, L = (c, e, mehr) => new THREE.MeshLambertMaterial({ color: c, emissive: e || '#000', ...mehr }), C = (a, b, l, n = 28, auf = false) => new THREE.CylinderGeometry(a, b, l, n, 1, auf);
  const saft = t(C(r * .97, r * .8, h * .84), L('#ff9414', '#8a3a00'), 0, h * .42 + .16, 0), oben = t(C(r * .965, r * .965, .05), L('#ffc05a', '#8a4a08'), 0, h * .84 + .17, 0, false);
  t(C(r * .86, r * .86, .18), L('#e9f3f1', '#3b4442'), 0, .09, 0); const rand = t(new THREE.TorusGeometry(r * 1.06, .05, 8, 36), L('#ffffff', '#6a7472'), 0, h + .12, 0, false); rand.rotation.x = Math.PI / 2;
  const huelle = t(C(r * 1.06, r * .88, h + .1, 28, true), new THREE.MeshPhongMaterial({ color: '#f4fffd', specular: '#ffffff', shininess: 140, transparent: true, opacity: .2, side: THREE.DoubleSide, depthWrite: false }), 0, h / 2 + .07, 0, false); huelle.renderOrder = 2;
  for (const [w, b, o] of [[.55, .16, .6], [.8, .06, .45]]) { const s = t(new THREE.CylinderGeometry(r * 1.075, r * .895, h * .8, 4, 1, true, w, b), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: o, side: THREE.DoubleSide, depthWrite: false }), 0, h * .5, 0, false); s.renderOrder = 3; }
  const eis = new THREE.MeshLambertMaterial({ color: '#f2fcff', emissive: '#5b7078', transparent: true, opacity: .72 }); G.userData.eis = [[-.42, .18, .3], [.3, .1, .52], [-.05, .22, -.4]].map(([x, y, z], i) => { const o = t(new THREE.BoxGeometry(.62, .62, .62), eis, x * r, h * .84 + y, z * r, false); o.rotation.set(i + .3, i * 2, .5); return o; });
  const s = t(C(.72, .72, .13, 30), [L('#f07a12', '#6a2c00'), L('#ffffff', '#4a3010', { map: ORANGE }), L('#ffffff', '#4a3010', { map: ORANGE })], -r * .98, h + .22, r * .3); s.rotation.set(Math.PI / 2, 0, .5);
  const halm = t(C(.1, .1, h * 1.12, 12), L('#f6f8f6', '#3a3f3c'), r * .28, h * .68, 0); halm.rotation.z = -.24; const o0 = [r * .28 + Math.sin(.24) * h * .56, h * .68 + Math.cos(.24) * h * .56]; for (let i = 0; i < 4; i++) { const q = t(C(.105, .105, .16, 12), L('#f0752a', '#6a2805'), o0[0] - Math.sin(.24) * (.25 + i * .32), o0[1] - Math.cos(.24) * (.25 + i * .32), 0, false); q.rotation.z = -.24; } const knick = t(C(.1, .1, .9, 12), L('#f6f8f6', '#3a3f3c'), o0[0] + .38, o0[1] + .12, 0); knick.rotation.z = -1.25;
  G.userData.deko = [s, halm, knick, rand]; G.userData.saft = saft; G.userData.oben = oben; G.userData.h = h; return G;
}
function saftWeg() { SAFT.k = null; SAFT.t = -1; SAFT.welle.visible = false; SAFT.blasen = []; }
function saftBaue(x, y, z) {
  const F = SAFT; F.t = -1; F.o = [x, y, z]; F.blasen = []; kasten(x - 1.7, y, z - 1.7, x + 1.7, y + .4, z + 1.7, 'dunkel'); F.k = kasten(x - 1.3, y + .4, z - 1.3, x + 1.3, y + 4, z + 1.3, 'saft'); GLAS.push(F.k);
  F.k.bild.visible = false; F.halm = glasBild(); F.halm.position.set(x, y + .4, z); LEVELG.add(F.halm);
  for (let i = 0; i < 14; i++) { const o = new THREE.Mesh(F.tropfen, new THREE.MeshBasicMaterial({ color: '#ffe2a0' })); { const w = Math.random() * 6.3; o.position.set(x + Math.cos(w) * 1.16, y + .6 + Math.random() * 3, z + Math.sin(w) * 1.16); } o.scale.setScalar(.3 + Math.random() * .5); LEVELG.add(o); F.blasen.push(o); }
}
// meldet genau einmal, dass das Glas offen ist
function saftSchritt(dt) {
  const F = SAFT, p = S.p, [x, y, z] = F.o; if (!F.k) return false; let auf = false;
  if (F.t < 0 && WELT.includes(F.k) && Math.abs(p.x - x) < 2.4 && Math.abs(p.z - z) < 2.4 && p.y > y - .5 && p.y < y + 5) zerbrich(F.k, [0, 0, 1]);
  if (F.t < 0) { for (const b of F.blasen) { b.position.y += dt * (.5 + b.scale.x); if (b.position.y > y + 3.4) b.position.y = y + .5; }
    if (!WELT.includes(F.k)) { auf = true; F.t = 0; for (const b of F.blasen) b.visible = false; const D = F.halm.userData;
      for (const o of [...D.eis, ...D.deko]) { szene.attach(o); SPLITTER.push({ o, v: [Math.random() * 9 - 4.5, 5 + Math.random() * 6, 3 + Math.random() * 8], t: 3 }); } F.halm.visible = false;
      const sp = (g, x0, y0, z0, v, t) => { const o = new THREE.Mesh(g > 1.6 ? BLASE : F.tropfen, SAFTVOLL); o.position.set(x0, y0, z0); o.scale.set(g, g * (.8 + Math.random() * .5), g); szene.add(o); SPLITTER.push({ o, v, t }); };
      for (let i = 0; i < 46; i++) { const w = Math.random() * 6.3, r = Math.sqrt(Math.random()) * .8, k = Math.random(); sp(3.4 + Math.random() * 3.6, x + Math.cos(w) * r, y + .8 + k * 2.5, z + Math.sin(w) * r, [Math.cos(w) * (2 + Math.random() * 5), 1 + k * 5, Math.sin(w) * 4 + 2 + Math.random() * 5], 2.6); }
      for (let i = 0; i < 90; i++) { const w = Math.random() * 6.3; sp(.35 + Math.random() * 1.3, x + Math.cos(w) * 1.1, y + .7 + Math.random() * 3, z + Math.sin(w) * 1.1, [Math.cos(w) * (4 + Math.random() * 8), Math.random() * 10, Math.sin(w) * 7 + 3 + Math.random() * 6], 2.6); } }
  } else { F.t += dt; const u = Math.max(0, F.t - .25), w = z + u * 27; F.welle.visible = u > 0 && w < Math.min(z + 130, LV.hallen[LV.hallen.length - 1].z1); F.welle.position.set(x, y - .1, w); if (F.welle.visible) welleForm(u, u * 27 + 3); }
  return auf;
}
