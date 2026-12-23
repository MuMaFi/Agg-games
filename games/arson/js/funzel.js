'use strict';
/* Funzel, die fliegende Notleuchte: Blechkasten mit Tragegriff, zwei schwenkbaren Strahlern und zwei Propellern. */
const FUNZEL = { g: new THREE.Group(), t: 0, ruhe: 0, lampen: [], prop: [], gesagt: {} };
(function () {
  const m = (c, e) => new THREE.MeshLambertMaterial({ color: c, emissive: e || '#000' }), t = (g, c, x, y, z, e) => { const o = new THREE.Mesh(g, m(c, e)); o.position.set(x, y, z); FUNZEL.g.add(o); return o; };
  t(new THREE.BoxGeometry(.62, .34, .26), '#b9bfbb', 0, 0, 0); t(new THREE.BoxGeometry(.66, .06, .3), '#2c3833', 0, -.17, 0); t(new THREE.BoxGeometry(.4, .16, .02), '#123', 0, -.01, .135); FUNZEL.mund = t(new THREE.BoxGeometry(.28, .03, .02), '#ff9a4a', 0, -.02, .15, '#ff9a4a');
  const gr = t(new THREE.TorusGeometry(.15, .025, 6, 12, Math.PI), '#2c3833', 0, .17, 0); gr.scale.y = .8;
  for (const s of [-1, 1]) { const l = new THREE.Group(); l.position.set(s * .2, .27, .06); const r = new THREE.Mesh(new THREE.CylinderGeometry(.1, .07, .13, 10), m('#2c3833')), v = new THREE.Mesh(new THREE.CircleGeometry(.085, 14), new THREE.MeshBasicMaterial({ color: '#fff6cf' })); r.rotation.x = Math.PI / 2; v.position.z = .068; l.add(r, v); FUNZEL.g.add(l); FUNZEL.lampen.push(l); t(new THREE.BoxGeometry(.2, .03, .05), '#2c3833', s * .4, 0, 0); const p = t(new THREE.BoxGeometry(.34, .012, .05), '#8fa39a', s * .52, .06, 0); FUNZEL.prop.push(p); t(new THREE.CylinderGeometry(.03, .03, .1, 8), '#3a3e3b', s * .52, .01, 0); }
  FUNZEL.g.position.set(1, 2, 0); szene.add(FUNZEL.g);
})();
function funk(text, einmal, wer = 'Funzel') { if (!S.touch) text = text.replace('Haken gedrückt halten', 'Rechte Maustaste halten').replace('Haken einfach gedrückt halten', 'Rechte Maustaste einfach halten'); if (einmal && FUNZEL.gesagt[einmal]) return; if (einmal) FUNZEL.gesagt[einmal] = 1; const e = document.getElementById('funk'); e.textContent = wer + ': ' + text; e.style.opacity = 1; FUNZEL.ruhe = 3.6; }
function funzelSchritt(dt, p, yaw) {
  const F = FUNZEL, g = F.g; F.t += dt; if (F.ruhe > 0 && (F.ruhe -= dt) <= 0) document.getElementById('funk').style.opacity = 0;
  const s = Math.sin(yaw), c = Math.cos(yaw), x = p.x - s * 4.2 - c * 1.7, z = p.z - c * 4.2 + s * 1.7, y = p.y + 2.1 + Math.sin(F.t * 2.2) * .12, k = 1 - Math.exp(-5 * dt); g.position.x += (x - g.position.x) * k; g.position.y += (y - g.position.y) * k; g.position.z += (z - g.position.z) * k;
  const redet = F.ruhe > 0, blick = redet ? Math.atan2(p.x - g.position.x, p.z - g.position.z) : Math.PI; let d = blick - g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); g.rotation.y += d * Math.min(1, 6 * dt); g.rotation.z = Math.sin(F.t * 1.7) * .06; g.rotation.x = redet ? 0 : .12;
  for (const q of F.prop) q.rotation.y += dt * 38; F.lampen.forEach((l, i) => { l.rotation.y = Math.sin(F.t * 1.3 + i * 2) * .25; }); F.mund.scale.set(1, redet ? 1 + Math.abs(Math.sin(F.t * 17)) * 2.6 : 1, 1);
  LV.hinweise.forEach(([wann, text], i) => { if (p.z < wann) funk(text, LV.name + i); });
}
