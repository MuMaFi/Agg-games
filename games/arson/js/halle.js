'use strict';
/* Testhalle: feste Kästen für Rechnung und Bild zugleich. */
const WELT = [], GLAS = [], SPLITTER = [], LEVELG = new THREE.Group();
const szene = new THREE.Scene(); szene.background = new THREE.Color('#d9dcda'); szene.fog = new THREE.Fog('#d9dcda', 40, 160); szene.add(LEVELG);
function plattenBild(grund, fuge, zahl) { // Platten mit Fuge und heller Kante
  const c = document.createElement('canvas'), n = 256; c.width = c.height = n; const g = c.getContext('2d'); let r = zahl * 7919 + 11; const z = () => (r = r * 16807 % 2147483647) / 2147483647;
  g.fillStyle = grund; g.fillRect(0, 0, n, n);
  for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { g.fillStyle = `rgba(${z() < .5 ? '0,20,10' : '255,255,255'},${.02 + z() * .06})`; g.fillRect(x * 128, y * 128, 128, 128); g.strokeStyle = fuge; g.lineWidth = 3; g.strokeRect(x * 128 + 1.5, y * 128 + 1.5, 125, 125); g.strokeStyle = '#ffffff66'; g.lineWidth = 1; g.strokeRect(x * 128 + 5, y * 128 + 5, 118, 118); }
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(20,40,30,${z() * .05})`; g.fillRect(z() * n, z() * n, 1 + z() * 5, 1 + z() * 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 2; return t;
}
const STOFF = { hell: ['#eceeec', '#b3b8b5', 1], dunkel: ['#8f9592', '#6d7370', 2], lauf: ['#b4bab7', '#7e8582', 3], holz: ['#474c49', '#2b2f2d', 4] };
for (const k in STOFF) STOFF[k] = new THREE.MeshLambertMaterial({ map: plattenBild(...STOFF[k]) });
Object.assign(STOFF, { licht: new THREE.MeshBasicMaterial({ color: '#ffffff' }), glas: new THREE.MeshLambertMaterial({ color: '#dfe9e6', transparent: true, opacity: .36 }), feder: new THREE.MeshLambertMaterial({ color: '#f0752a', emissive: '#7a2c05' }), saft: new THREE.MeshLambertMaterial({ color: '#ff9a1f', emissive: '#a84a00', transparent: true, opacity: .88 }), loch: new THREE.MeshBasicMaterial({ color: '#2d3230' }), fenster: new THREE.MeshBasicMaterial({ color: '#f7faf9' }) });
function kasten(x0, y0, z0, x1, y1, z1, stoff = 'hell', fest = true) {
  const w = x1 - x0, h = y1 - y0, d = z1 - z0, g = new THREE.BoxGeometry(w, h, d), u = g.attributes.uv, m = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < u.count; i++) { const f = m[i >> 2]; u.setXY(i, u.getX(i) * f[0] / 4, u.getY(i) * f[1] / 4); }
  const o = new THREE.Mesh(g, STOFF[stoff]); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); o.receiveShadow = stoff !== 'licht'; o.castShadow = fest && stoff !== 'glas'; LEVELG.add(o);
  const k = { a: [x0, y0, z0], b: [x1, y1, z1], bild: o, stoff }; if (fest) WELT.push(k); if (stoff === 'glas') GLAS.push(k); return k;
}
const himmelslicht = new THREE.HemisphereLight('#ffffff', '#a3a9a6', 1.9); szene.add(himmelslicht);
const sonne = new THREE.DirectionalLight('#fff4dc', 1.7); sonne.position.set(7, 22, 6); sonne.castShadow = false; sonne.shadow.mapSize.set(1024, 1024); Object.assign(sonne.shadow.camera, { left: -16, right: 16, top: 22, bottom: -22, far: 50 }); sonne.shadow.bias = -.002; szene.add(sonne, sonne.target);
function strahl(o, d, weit) { // erster Treffer eines Strahls
  let best = null, t0 = weit;
  for (const k of WELT) { let a = 0, b = t0; for (let i = 0; i < 3 && a <= b; i++) { if (Math.abs(d[i]) < 1e-7) { if (o[i] < k.a[i] || o[i] > k.b[i]) b = -1; continue; } let p = (k.a[i] - o[i]) / d[i], q = (k.b[i] - o[i]) / d[i]; if (p > q) [p, q] = [q, p]; a = Math.max(a, p); b = Math.min(b, q); } if (a <= b && a > 0 && a < t0) { t0 = a; best = k; } }
  return best && { k: best, t: t0, x: o[0] + d[0] * t0, y: o[1] + d[1] * t0, z: o[2] + d[2] * t0 };
}
function zerbrich(k, d) {
  WELT.splice(WELT.indexOf(k), 1); k.bild.visible = false; ton(k === SAFT.k ? 'platsch' : 'glas'); const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-.2, -.15, 0), new THREE.Vector3(.22, -.1, 0), new THREE.Vector3(.02, .24, 0)]); g.computeVertexNormals(); const s = STOFF.glas.clone(); s.side = THREE.DoubleSide; s.opacity = .7;
  for (let i = 0; i < 70; i++) { const o = new THREE.Mesh(g, s); o.position.set(...[0, 1, 2].map(j => k.a[j] + Math.random() * (k.b[j] - k.a[j]))); o.rotation.set(Math.random() * 6, Math.random() * 6, 0); o.scale.setScalar(.4 + Math.random() * 1.3); szene.add(o); SPLITTER.push({ o, v: [d[0] * 7 + Math.random() * 5 - 2.5, Math.random() * 5, d[2] * 7 + Math.random() * 5 - 2.5], t: 2.5 }); }
}
function splitterSchritt(dt) { for (let i = SPLITTER.length; i--;) { const s = SPLITTER[i]; s.t -= dt; if (s.t <= 0) { szene.remove(s.o); SPLITTER.splice(i, 1); continue; } s.v[1] -= 16 * dt; s.o.position.x += s.v[0] * dt; s.o.position.y += s.v[1] * dt; s.o.position.z += s.v[2] * dt; s.o.rotation.x += 6 * dt; s.o.rotation.y += 4 * dt; } }
function leere() { // altes Level restlos wegräumen
  WELT.length = GLAS.length = 0; for (const s of SPLITTER) szene.remove(s.o); SPLITTER.length = 0; const fest = new Set([...Object.values(STOFF), NETZSTOFF]);
  LEVELG.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && o.geometry !== SAFT.tropfen) o.geometry.dispose(); for (const m of [].concat(o.material || [])) if (!fest.has(m)) m.dispose(); }); LEVELG.clear();
}
