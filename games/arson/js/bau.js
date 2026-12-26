'use strict';
/* Baukasten: aus ein paar Formen wird ein einziges Netz mit Farben je Teil. Hält die Zahl der Zeichenaufrufe klein.
   Teil = [Form, Farbe, x, y, z, rx, ry, rz], Form = ['b', w, h, d] Kasten | ['z', rOben, rUnten, h, Ecken] Zylinder | ['k', r, sx, sy, sz] Kugel | ['r', r, dicke, Bogen] Ring | ['t', oben breit, oben tief, unten breit, unten tief, h] Keil | ['p', [[vor, hoch], ...], dicke] Umriss von der Seite, vorn ist -z | ['g', fertige Form] */
const NETZSTOFF = new THREE.MeshLambertMaterial({ vertexColors: true });
const FORMEN = { b: (w, h, d) => new THREE.BoxGeometry(w, h, d), z: (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n), k: (r, x = 1, y = 1, z = 1) => new THREE.SphereGeometry(r, 12, 8).scale(x, y, z), t: (a, b, c, d, h) => { const g = new THREE.BoxGeometry(1, h, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const o = p.getY(i) > 0; p.setX(i, p.getX(i) * (o ? a : c)); p.setZ(i, p.getZ(i) * (o ? b : d)); } g.computeVertexNormals(); return g; }, p: (L, d) => { const f = new THREE.Shape(L.map(([u, y]) => new THREE.Vector2(u, y))), e = Math.min(.006, d * .2); return new THREE.ExtrudeGeometry(f, { depth: d - 2 * e, bevelEnabled: true, bevelSize: e, bevelThickness: e, bevelSegments: 1, curveSegments: 4 }).translate(0, 0, e - d / 2).rotateY(Math.PI / 2); }, g: g => g.clone(), r: (r, d, w = 6.2832) => new THREE.TorusGeometry(r, d, 6, 16, w) };
function bau(teile) {
  const P = [], N = [], C = [], m = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(), eins = new THREE.Vector3(1, 1, 1), f = new THREE.Color();
  for (const [form, farbe, x = 0, y = 0, z = 0, a = 0, b = 0, c = 0] of teile) {
    const g0 = FORMEN[form[0]](...form.slice(1)), g = g0.toNonIndexed(); g.applyMatrix4(m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(a, b, c)), eins)); if (farbe.endsWith('!')) f.set(farbe.slice(0, -1)).multiplyScalar(5); else f.set(farbe); /* ! am Ende: leuchtet */
    P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) C.push(f.r, f.g, f.b); g0.dispose(); g.dispose();
  }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); G.computeBoundingSphere(); return G;
}
const netz = (g, wo, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, NETZSTOFF); o.position.set(x, y, z); o.castShadow = true; if (wo) wo.add(o); return o; };
const zufall = s => { let r = (s * 7919 + 13) % 2147483647; return () => (r = r * 16807 % 2147483647) / 2147483647; };
/* Sprechblasen über Köpfen: ein Zeichen, das kurz aufploppt */
const BLASEN = [], BLASBILD = {};
function blase(text, x, y, z, farbe = '#1b1f1d', dauer = .9) {
  const n = text + farbe; if (!BLASBILD[n]) { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 128; c.height = 96; g.font = '900 64px ui-monospace, Menlo, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 12; g.lineJoin = 'round'; g.strokeStyle = '#ffffff'; g.strokeText(text, 64, 50); g.fillStyle = farbe; g.fillText(text, 64, 50); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; BLASBILD[n] = t; }
  if (BLASEN.length > 14) return; const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: BLASBILD[n], transparent: true, depthWrite: false, fog: false })); o.position.set(x, y, z); o.scale.setScalar(.01); szene.add(o); BLASEN.push({ o, t: 0, d: dauer, y });
}
function blasenSchritt(dt) { for (let i = BLASEN.length; i--;) { const b = BLASEN[i]; b.t += dt; const u = b.t / b.d, s = u < .15 ? u / .15 * 1.25 : u < .25 ? 1.25 - (u - .15) * 2.5 : 1; b.o.scale.set(1.1 * s, .82 * s, 1); b.o.position.y = b.y + u * .5; b.o.material.opacity = Math.min(1, (1 - u) * 4); if (u >= 1) { szene.remove(b.o); b.o.material.dispose(); BLASEN.splice(i, 1); } } }
