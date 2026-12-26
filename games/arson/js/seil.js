'use strict';
/* Seilhaken: das Seil schießt aus dem Werfer an der linken Hand, die Kralle beißt am Ring fest, dann schwingt man in einem Bogen darunter durch. */
const SEIL = { n: 26, m: 6, t: 0, an: false, weg: 0, spitze: new THREE.Vector3(), start: new THREE.Vector3(), ende: new THREE.Vector3() };
(function () {
  const { n, m } = SEIL, g = new THREE.BufferGeometry(), I = [], C = [], a = new THREE.Color('#ff7a14'), b = new THREE.Color('#1d2228'); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((n + 1) * m * 3), 3).setUsage(THREE.DynamicDrawUsage));
  for (let i = 0; i <= n; i++) for (let k = 0; k < m; k++) { const f = i % 4 === 0 ? a : b; C.push(f.r, f.g, f.b); if (i < n) { const p = i * m + k, q = i * m + (k + 1) % m; I.push(p, q, p + m, q, q + m, p + m); } } g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
  SEIL.o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true })); SEIL.o.frustumCulled = false; SEIL.o.visible = false; szene.add(SEIL.o);
  SEIL.kralle = netz(bau([[['z', .05, .07, .2, 8], '#2a2f36', 0, -.1], [['z', .06, .06, .04, 8], '#ff7a14', 0, -.02], ...[0, 2.094, 4.189].flatMap(w => [[['b', .035, .2, .05], '#c9d0d6', Math.sin(w) * .09, .06, Math.cos(w) * .09, 0, w, 0], [['b', .032, .12, .045], '#c9d0d6', Math.sin(w) * .07, .18, Math.cos(w) * .07, -.7, w, 0]])]), szene); SEIL.kralle.visible = false;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.strokeStyle = '#fff'; x.lineWidth = 9; for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(64, 64, 52, i * Math.PI / 2 + .25, (i + 1) * Math.PI / 2 - .25); x.stroke(); }
  SEIL.marke = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color: '#ff8a35', transparent: true, depthTest: false, depthWrite: false, fog: false })); SEIL.marke.layers.set(2); SEIL.marke.visible = false; szene.add(SEIL.marke);
})();
/* Schwungbahn unter dem Ring: erst heran, dann auf dem Kreisbogen durch den tiefsten Punkt und hinten wieder hoch */
const BAHN = 6.4, bahnHoehe = (ry, q) => ry - Math.sqrt(BAHN * BAHN - Math.min(q * q, BAHN * BAHN * .72)) - 1.2;
function schwung(dt, p, s, z) {
  const [rx, ry, rz] = z.v; if (!s.d) { const a = rx - p.x, c = rz - p.z, h = Math.hypot(a, c); s.d = h > 2 ? [a / h, c / h] : [-Math.sin(S.yaw), -Math.cos(S.yaw)]; s.frei = true; s.weit = -99; s.fest = 0; }
  const [dx, dz] = s.d, u = (p.x - rx) * dx + (p.z - rz) * dz, e = (p.x - rx) * -dz + (p.z - rz) * dx; if (u > s.weit + .05) { s.weit = u; s.fest = 0; } else if ((s.fest += dt) > .5) { p.seil = null; S.hakenP = .3; p.vy = Math.max(p.vy, 5); return; }
  if (u > 4.2) { p.seil = null; p.letzte = null; p.vx = dx * 16.5; p.vz = dz * 16.5; p.vy = 9.8; S.letztAnker = z.k; S.hakenP = .16; ton('rutschsprung'); return; } // oben am Bogen: loslassen
  const q = u < -4 ? -3 : u + 1.2, a = q - u, b = bahnHoehe(ry, q) - p.y, l = Math.hypot(a, b, e) || 1, v = 18 + 6 * Math.exp(-u * u / 14), w = Math.min(1, 11 * dt); p.boden = false; S.schwing = u < -4 ? 0 : u / 5;
  p.vx += ((dx * a + dz * e) / l * v - p.vx) * w; p.vz += ((dz * a - dx * e) / l * v - p.vz) * w; p.vy += (b / l * v - p.vy) * w + BEW.schwer * dt;
}
const SV = [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector3()), SQ = new THREE.Quaternion();
/* Seil zeichnen: Start ist die Mündung des Werfers in der Hand, umgerechnet von der Handkamera in die Halle */
function seilBild(echt) {
  const E = SEIL, s = S.p.seil, an = !!s && S.an && !FILM.art; if (an && E.von !== s) { E.von = s; E.t = 0; E.an = true; LINKS.stoss = 1; } if (!an && E.an) { E.an = false; E.weg = .13; } E.t += echt; E.weg -= echt; LINKS.stoss = (LINKS.stoss || 0) * Math.exp(-12 * echt);
  const z = an ? null : hakenZielJetzt(), M = E.marke; M.visible = !!(z && z.ring) && S.an && !FILM.art; if (M.visible) { const l = Math.hypot(z.v[0] - kam.position.x, z.v[1] - kam.position.y, z.v[2] - kam.position.z); M.position.set(z.v[0], z.v[1] - .15, z.v[2]); M.scale.setScalar(2 + l * .05 + Math.sin(performance.now() / 110) * .12); M.material.rotation += echt * 1.6; }
  if (an) E.ende.set(s.x, s.y, s.z); E.o.visible = E.kralle.visible = an || (E.weg > 0 && S.an && !FILM.art); if (!E.o.visible) return;
  const [a, b, d, r, h, v] = SV; kam.updateMatrixWorld(); if (an) { d.copy(E.ende).sub(kam.position).applyQuaternion(SQ.copy(kam.quaternion).invert()).normalize(); d.x *= ARME.seite; r.set(0, 1, 0); SQ.setFromUnitVectors(r, d); LINKS.g.quaternion.slerp(SQ, .85); LINKS.g.position.z += LINKS.stoss * .12; }
  LINKS.g.updateMatrixWorld(); a.set(0, .12, .088); LINKS.g.localToWorld(a); a.project(handKam); a.z = .5; a.unproject(kam).sub(kam.position).normalize().multiplyScalar(.75).add(kam.position);
  const f = an ? Math.min(1, E.t / .1) : Math.max(0, E.weg / .13); b.copy(a).lerp(E.ende, f); d.copy(b).sub(a); const lang = d.length() || 1; d.divideScalar(lang); r.set(-d.z, 0, d.x).normalize(); h.crossVectors(r, d).normalize();
  const welle = an ? (f < 1 ? .32 : .3 * Math.exp(-(E.t - .1) * 8)) : .3 * (1 - f), haengt = an ? .05 * lang * Math.exp(-E.t * 5) : .06 * lang, P = E.o.geometry.attributes.position, { n, m } = E;
  for (let i = 0; i <= n; i++) { const k = i / n, bauch = k * (1 - k) * 4, w = Math.sin(k * 15 - E.t * 46) * welle * bauch, y = Math.cos(k * 11 - E.t * 38) * welle * .6 * bauch - haengt * bauch, dick = .011 + .02 * k; v.copy(a).addScaledVector(d, lang * k).addScaledVector(r, w).addScaledVector(h, y); for (let j = 0; j < m; j++) { const t = j / m * 6.283, c = Math.cos(t) * dick, q = Math.sin(t) * dick; P.setXYZ(i * m + j, v.x + r.x * c + h.x * q, v.y + r.y * c + h.y * q, v.z + r.z * c + h.z * q); } } P.needsUpdate = true;
  E.kralle.position.copy(b); E.kralle.quaternion.setFromUnitVectors(r.set(0, 1, 0), d);
}
