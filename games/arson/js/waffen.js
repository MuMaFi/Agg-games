'use strict';
/* Drei Schusswaffen aus dem Werkzeuglager der Anlage. Leer werden sie geworfen. */
const WAFFEN = { nieter: { name: 'Nieter', voll: 14, takt: .15, zahl: 1, streu: .004, stoss: .6, ruck: .05 }, kies: { name: 'Kiesblaser', voll: 6, takt: .62, zahl: 9, streu: .075, stoss: 10.5, ruck: .16 }, korken: { name: 'Korkenwerfer', voll: 5, takt: .7, zahl: 0, streu: 0, stoss: 1.5, ruck: .12 } };
const WAFFE = { art: 'katana', hat: {}, t: 0, ruck: 0, blitz: 0, g: new THREE.Group(), bild: {} }, LIEGT = [], SPUREN = [], KORKEN = [], KNALLE = [];
const SPURFORM = new THREE.CylinderGeometry(.012, .012, 1, 4), KUGELFORM = new THREE.SphereGeometry(1, 16, 12), KORKFORM = new THREE.CylinderGeometry(.11, .14, .26, 10);
function waffenBild(art) {
  const g = new THREE.Group(), t = (f, c, x, y, z, rx = 0) => { const o = new THREE.Mesh(f, new THREE.MeshPhongMaterial({ color: c, specular: '#8a908d', shininess: 50 })); o.position.set(x, y, z); o.rotation.x = rx; g.add(o); }, B = (a, b, c) => new THREE.BoxGeometry(a, b, c), Z = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n), q = Math.PI / 2;
  t(B(.07, .2, .09), '#2b2f2d', 0, -.13, .1, -.25);
  if (art === 'nieter') { t(B(.09, .11, .4), '#c9cecb', 0, .02, -.05); t(B(.06, .04, .3), '#3a3e3b', 0, .09, -.06); t(Z(.025, .025, .14), '#3a3e3b', 0, .03, -.31, q); t(Z(.055, .055, .07), '#f0752a', 0, -.04, -.13); }
  if (art === 'kies') { for (const s of [-1, 1]) t(Z(.045, .055, .6), '#3a3e3b', s * .05, .03, -.26, q); t(B(.17, .13, .3), '#c9cecb', 0, 0, .05); t(Z(.11, .05, .17, 4), '#8f9592', 0, .15, .04); t(B(.18, .05, .14), '#f0752a', 0, -.05, -.27); }
  if (art === 'korken') { t(Z(.1, .09, .48), '#c9cecb', 0, .03, -.17, q); t(Z(.115, .115, .05), '#f0752a', 0, .03, -.4, q); t(Z(.13, .13, .13), '#3a3e3b', 0, -.02, .07, q); t(Z(.075, .085, .1), '#c79b62', 0, .03, -.42, q); }
  return g;
}
(function () { for (const a in WAFFEN) { const g = WAFFE.bild[a] = waffenBild(a), h = new THREE.Mesh(new THREE.BoxGeometry(.11, .12, .13), new THREE.MeshLambertMaterial({ color: '#e7ebe6' })), r = new THREE.Mesh(new THREE.CylinderGeometry(.055, .075, .5, 8), new THREE.MeshLambertMaterial({ color: '#5a605c' })); h.position.set(0, -.13, .11); r.position.set(.06, -.28, .33); r.rotation.x = -.95; g.add(h, r); WAFFE.g.add(g); } WAFFE.feuer = new THREE.Mesh(new THREE.OctahedronGeometry(.09), new THREE.MeshBasicMaterial({ color: '#ffc873' })); WAFFE.g.add(WAFFE.feuer); })();
function liegt(art, x, y, z) { const g = waffenBild(art); g.scale.setScalar(1.7); g.position.set(x, y + .8, z); LEVELG.add(g); LIEGT.push({ art, g, y: y + .8 }); }
function waffenWeg() { LIEGT.length = 0; for (const L of [SPUREN, KORKEN, KNALLE]) { for (const s of L) szene.remove(s.o); L.length = 0; } }
function waffenNeu() { WAFFE.hat = {}; WAFFE.t = 0; WAFFE.ruck = 0; waffeNimm('katana'); }
function waffeNimm(a) { const W = WAFFE; if (a !== 'katana' && W.hat[a] === undefined) return; W.art = a; W.ruck = .12; for (const k in W.bild) W.bild[k].visible = k === a; KATANA.g.visible = a === 'katana'; waffenZeile(); }
function waffeWeiter(r) { const L = ['katana', ...Object.keys(WAFFEN).filter(k => WAFFE.hat[k] !== undefined)]; waffeNimm(L[(L.indexOf(WAFFE.art) + r + L.length) % L.length]); }
function waffenZeile() { const W = WAFFE; el('waffe').textContent = W.art === 'katana' ? 'Katana' : WAFFEN[W.art].name + '  ' + (W.hat[W.art] || 'leer, werfen!'); }
function spur(a, b) { const m = new THREE.Mesh(SPURFORM, new THREE.MeshBasicMaterial({ color: '#ffb067', transparent: true })), v = new THREE.Vector3(...a), w = new THREE.Vector3(...b); m.position.copy(v).lerp(w, .5); m.scale.y = v.distanceTo(w); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), w.clone().sub(v).normalize()); szene.add(m); SPUREN.push({ o: m, t: .09 }); }
function bossBetaeuben(d) { const B = BOSS; if (!B.da || B.tot || B.starr > 0 || (B.pause || 0) > 0) return; B.starr = d; B.t = d + .4; B.pause = 4.5; funk('Betäubt! Das Ventil knackt nur dein Katana.', 'betaeubt'); }
function schuss(o, d) {
  const w = strahl(o, d, 90); let t = w ? w.t : 90, ziel = null; for (const k of LOESCHER) { if (!k.lebt) continue; const q = k.g.position, a = q.x - o[0], b = q.y + 1 - o[1], c = q.z - o[2], l = a * d[0] + b * d[1] + c * d[2]; if (l > 0 && l < t && Math.hypot(a - d[0] * l, (b - d[1] * l) * .55, c - d[2] * l) < .58) { t = l; ziel = k; } }
  if (ziel) umhauen(ziel, d[0] * 11, 5, d[2] * 11); else if (w && GLAS.includes(w.k) && w.k !== SAFT.k) zerbrich(w.k, d); else if (w && w.k === BOSS.k) bossBetaeuben(.9); return o.map((v, i) => v + d[i] * t);
}
// Touch: Schüsse rasten sanft auf den nächsten Gegner in Blickrichtung ein
function zielhilfe(o, d) { if (!S.touch) return d; let best = d, wert = .985; for (const k of LOESCHER) { if (!k.lebt) continue; const q = k.g.position, r = [q.x - o[0], q.y + 1 - o[1], q.z - o[2]], l = Math.hypot(...r), e = r.map(v => v / l), c = e[0] * d[0] + e[1] * d[1] + e[2] * d[2]; if (c > wert && l < 45 && !strahl(o, e, l - .6)) { wert = c; best = e; } } return best; }
function angriff() {
  const W = WAFFE, p = S.p; if (!S.an) return; if (W.art === 'katana') { if (hieb()) ton('hieb'); return; } if (W.t > 0) return; const A = WAFFEN[W.art], o = auge(), d = zielhilfe(o, blick()), c = Math.cos(S.yaw), s = Math.sin(S.yaw), rohr = [o[0] + c * .28 + d[0] * .8, o[1] - .2 + d[1] * .8, o[2] - s * .28 + d[2] * .8];
  if (!W.hat[W.art]) { const g = waffenBild(W.art); g.scale.setScalar(1.5); g.position.set(...rohr); szene.add(g); KORKEN.push({ o: g, v: d.map((x, i) => x * 27 + (i === 1 ? 1.5 : 0)), t: 2, wurf: true }); delete W.hat[W.art]; ton('wurf'); waffeNimm('katana'); return; }
  W.hat[W.art]--; W.t = A.takt; W.ruck = A.ruck * 2; W.blitz = .05; S.wackel = Math.max(S.wackel, A.ruck * 1.6); ton(W.art); for (let i = 0; i < A.zahl; i++) { const r = d.map(x => x + (Math.random() - .5) * 2 * A.streu), l = Math.hypot(...r); spur(rohr, schuss(o, r.map(x => x / l))); }
  if (W.art === 'korken') { const m = new THREE.Mesh(KORKFORM, new THREE.MeshLambertMaterial({ color: '#c79b62' })); m.position.set(...rohr); szene.add(m); KORKEN.push({ o: m, v: d.map((x, i) => x * 28 + (i === 1 ? 2 : 0)), t: 2.2 }); }
  p.vx -= d[0] * A.stoss; p.vz -= d[2] * A.stoss; if (A.stoss > 5 && d[1] < -.25) { p.vy = Math.max(p.vy, 0) - d[1] * A.stoss; p.boden = false; p.seit = 9; } waffenZeile();
}
function knall(x, y, z) {
  const m = new THREE.Mesh(KUGELFORM, new THREE.MeshBasicMaterial({ color: '#ff9a3c', transparent: true })); m.position.set(x, y, z); szene.add(m); KNALLE.push({ o: m, t: 0 }); ton('knall'); S.wackel = .5;
  for (const k of LOESCHER) { const q = k.g.position, a = q.x - x, b = q.y + 1 - y, c = q.z - z, l = Math.hypot(a, b, c) || 1; if (k.lebt && l < 5.2) umhauen(k, a / l * 12, 9, c / l * 12); }
  for (const k of [...GLAS]) if (k !== SAFT.k && WELT.includes(k) && [x, y, z].every((v, i) => v > k.a[i] - 3.5 && v < k.b[i] + 3.5)) zerbrich(k, [0, 0, -1]); if (BOSS.da && Math.hypot(BOSS.x - x, BOSS.z - z) < 5) bossBetaeuben(2);
  const p = S.p, a = p.x - x, b = p.y + 1 - y, c = p.z - z, l = Math.hypot(a, b, c) || 1; if (l < 5.5) { const f = 19 * (1 - l / 7.5); p.vx += a / l * f; p.vz += c / l * f; p.vy = Math.max(p.vy, 0) + Math.max(.45, b / l) * f; p.boden = false; p.seit = 9; p.letzte = null; }
}
function waffenSchritt(dt, p) {
  const W = WAFFE; W.t -= dt; W.blitz -= dt; W.ruck *= Math.exp(-11 * dt); if (BOSS.pause > 0) BOSS.pause -= dt; W.feuer.visible = W.blitz > 0; W.feuer.position.set(0, .03, W.art === 'kies' ? -.66 : -.5); W.feuer.rotation.z += 2; const s = p.boden ? 1 : .2; W.g.position.set(.31 + Math.sin(KATANA.wipp) * .014 * s, -.27 - Math.abs(Math.cos(KATANA.wipp)) * .018 * s, -.6 + W.ruck * .6); W.g.rotation.set(W.ruck * 1.5, .05, 0);
  for (let i = LIEGT.length; i--;) { const l = LIEGT[i], q = l.g.position; l.g.rotation.y += 1.8 * dt; q.y = l.y + Math.sin(performance.now() / 420 + i) * .1; if (Math.hypot(q.x - p.x, q.y - p.y - .8, q.z - p.z) < 1.7) { LEVELG.remove(l.g); LIEGT.splice(i, 1); W.hat[l.art] = (W.hat[l.art] || 0) + WAFFEN[l.art].voll; ton('auf'); waffeNimm(l.art); } }
  for (let i = SPUREN.length; i--;) { const x = SPUREN[i]; x.t -= dt; x.o.material.opacity = Math.max(0, x.t / .09); if (x.t <= 0) { szene.remove(x.o); x.o.material.dispose(); SPUREN.splice(i, 1); } }
  for (let i = KNALLE.length; i--;) { const x = KNALLE[i]; x.t += dt; x.o.scale.setScalar(.5 * (x.r ? .3 : 1) + (x.r || 4.6) * (1 - Math.exp(-13 * x.t))); x.o.material.opacity = Math.max(0, .8 - x.t * 2.4); if (x.t > .34) { szene.remove(x.o); x.o.material.dispose(); KNALLE.splice(i, 1); } }
  for (let i = KORKEN.length; i--;) { const k = KORKEN[i], q = k.o.position; k.t -= dt; k.v[1] -= 13 * dt; const l = Math.hypot(...k.v), n = strahl([q.x, q.y, q.z], k.v.map(v => v / l), l * dt + .15); let auf = k.t <= 0 || !!n; if (!n) { q.x += k.v[0] * dt; q.y += k.v[1] * dt; q.z += k.v[2] * dt; } k.o.rotation.x += 14 * dt; for (const z of LOESCHER) if (z.lebt && Math.hypot(z.g.position.x - q.x, (z.g.position.y + 1 - q.y) * .6, z.g.position.z - q.z) < 1) { auf = true; if (k.wurf) umhauen(z, k.v[0] * .4, 6, k.v[2] * .4); } if (auf) { szene.remove(k.o); KORKEN.splice(i, 1); if (k.wurf) { if (n && n.k === BOSS.k) bossBetaeuben(1); } else knall(q.x, q.y, q.z); } }
}
addEventListener('wheel', e => { if (S.an) waffeWeiter(e.deltaY > 0 ? 1 : -1); }, { passive: true }); addEventListener('keydown', e => { const i = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code); if (i >= 0) waffeNimm(['katana', 'nieter', 'kies', 'korken'][i]); });
