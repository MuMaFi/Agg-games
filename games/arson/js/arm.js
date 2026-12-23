'use strict';
/* Katana in der Hand: drei Hiebe im Wechsel, jeder mit Ausholen, Schnitt und Nachschwung. */
const KATANA = { g: new THREE.Group(), t: 9, art: 0, traf: false, wipp: 0 };
(function () {
  const m = (c, o) => new THREE.MeshLambertMaterial({ color: c, ...o }), f = new THREE.Shape(); f.moveTo(0, 0); f.quadraticCurveTo(.03, .55, .11, 1.02); f.lineTo(.055, .97); f.quadraticCurveTo(-.03, .5, -.045, 0);
  const klinge = new THREE.Mesh(new THREE.ExtrudeGeometry(f, { depth: .008, bevelEnabled: true, bevelSize: .006, bevelThickness: .005, bevelSegments: 1, curveSegments: 10 }), new THREE.MeshPhongMaterial({ color: '#c9d2d6', specular: '#ffffff', shininess: 70, emissive: '#30383c' }));
  const schneide = new THREE.Mesh(new THREE.ExtrudeGeometry(f, { depth: .003, bevelEnabled: false, curveSegments: 10 }), new THREE.MeshBasicMaterial({ color: '#ff7a2a' })); schneide.position.set(.012, 0, .003);
  const blatt = new THREE.Mesh(new THREE.CylinderGeometry(.075, .075, .018, 6), m('#3a3e3b')), griff = new THREE.Mesh(new THREE.CylinderGeometry(.026, .03, .3, 8), m('#22332c')), hand = new THREE.Mesh(new THREE.BoxGeometry(.1, .13, .11), m('#e7ebe6')), arm = new THREE.Mesh(new THREE.CylinderGeometry(.055, .075, .5, 8), m('#5a605c'));
  griff.position.y = -.16; hand.position.y = -.13; arm.position.set(.05, -.34, .2); arm.rotation.x = -.95; for (let i = 0; i < 5; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(.029, .006, 4, 8), m('#3a3e3b')); r.rotation.x = Math.PI / 2; r.position.y = -.05 - i * .055; KATANA.g.add(r); }
  KATANA.g.add(klinge, schneide, blatt, griff, hand, arm);
  const b = new THREE.RingGeometry(.75, 1.35, 28, 1, 0, 2.3); KATANA.bogen = new THREE.Mesh(b, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
})();
// Lage: [x, y, z, rx, ry, rz] – Ruhe, Ausholen, Ende
const RUHE = [.34, -.34, -.62, -.35, .25, -.28], HIEBE = [[[.52, -.02, -.5, .1, .2, -1.2], [-.42, -.36, -.6, -1.25, .5, 1.35], -.5], [[-.46, -.2, -.55, -.5, -.3, 1.4], [.55, -.12, -.6, -1.1, -.2, -1.3], .25], [[.12, .2, -.5, .75, 0, -.1], [.08, -.5, -.72, -1.75, 0, .12], 1.5]];
const HIEBZEIT = .34, weich = x => x * x * (3 - 2 * x);
function hieb() { if (KATANA.t < HIEBZEIT * .72) return false; KATANA.art = KATANA.t < .8 ? (KATANA.art + 1) % 3 : 0; KATANA.t = 0; KATANA.traf = false; return true; }
function armSchritt(dt, p, tempo) {
  const K = KATANA; K.t += dt; if (p.boden && !p.rutscht) K.wipp += dt * tempo * 1.15; const [a, e, dreh] = HIEBE[K.art], L = [];
  for (let i = 0; i < 6; i++) { const x = K.t; L[i] = x < .06 ? RUHE[i] + (a[i] - RUHE[i]) * weich(x / .06) : x < .19 ? a[i] + (e[i] - a[i]) * weich((x - .06) / .13) : x < HIEBZEIT + .16 ? e[i] + (RUHE[i] - e[i]) * weich((x - .19) / (HIEBZEIT - .03)) : RUHE[i]; }
  const s = p.boden ? Math.min(1, tempo / 9) : .15; K.g.position.set(L[0] + Math.sin(K.wipp) * .018 * s, L[1] - Math.abs(Math.cos(K.wipp)) * .022 * s - Math.max(-.05, Math.min(.05, p.vy * .004)), L[2]); K.g.rotation.set(L[3], L[4], L[5]);
  const q = (K.t - .07) / .2; K.bogen.material.opacity = q > 0 && q < 1 ? .5 * (1 - q) : 0; K.bogen.position.set(0, -.1, -1.25); K.bogen.rotation.set(-.9, 0, dreh + q * .9);
  if (!K.traf && K.t > .09 && K.t < .25) { K.traf = true; return true; } return false;
}
