'use strict';
/* Katana in der Hand: drei Hiebe im Wechsel, jeder mit Ausholen, Schnitt und Nachschwung. */
// Arbeitshandschuh mit Fingern um den Griff und Jackenärmel mit Leuchtstreifen
const HANDSCHUH = bau([[['b', .1, .13, .085], '#d8cdb8', .012, 0, .035], ...[0, 1, 2, 3].map(i => [['b', .105, .027, .05], i % 2 ? '#cfc3ac' : '#d8cdb8', -.004, .045 - i * .031, -.03]), [['b', .035, .075, .04], '#d8cdb8', -.052, .03, .015, 0, 0, .3], [['b', .115, .03, .1], '#a8452f', .012, -.07, .035]]);
const AERMEL = bau([[['z', .056, .062, .1, 10], '#39424a', 0, -.05], [['z', .064, .074, .2, 10], '#4b5660', 0, -.18], [['z', .076, .078, .04, 10], '#d9b44a', 0, -.29], [['z', .078, .09, .34, 10], '#4b5660', 0, -.47]]);
/* Linke Hand: hält den Haken, tastet beim Wandlauf und stützt beim Rutschen */
const LINKS = { g: new THREE.Group(), l: [-.4, -.95, -.5, 0, 0, 0] }, LAGE = { weg: [-.4, -.98, -.45, .4, 0, .2], haken: [-.27, -.2, -.62, -1.25, -.12, .1], wand: [-.5, -.06, -.5, -.5, .5, .7], rutsch: [-.42, -.3, -.45, -.2, .3, .8], jimmy: [-.42, -.36, -.62, -.9, -.2, .1] };
(function () { const o = netz(bau([[['b', .1, .1, .085], '#d8cdb8', 0, .04], ...[-.036, -.012, .012, .036].map((x, i) => [['b', .021, .085, .03], i % 2 ? '#cfc3ac' : '#d8cdb8', x, .125, .015, .25]), [['b', .03, .075, .035], '#d8cdb8', .062, .06, .01, 0, 0, -.6], [['b', .115, .03, .1], '#a8452f', 0, -.02]]), LINKS.g), a = netz(AERMEL, LINKS.g, 0, -.02); LINKS.werfer = netz(bau([[['b', .1, .2, .07], '#2b3032', 0, -.12, -.075], [['z', .022, .022, .2, 8], '#c9cecb', 0, -.02, -.085], [['z', .035, .035, .03, 8], '#f0752a', 0, .08, -.085]]), LINKS.g); o.castShadow = a.castShadow = false; })();
function linksSchritt(dt, p) { const L = LINKS, s = p.wand ? -Math.sign(p.wand[0] * Math.cos(S.yaw) - p.wand[1] * Math.sin(S.yaw)) : 0, z = LAGE[p.seil ? 'haken' : RUMPEL.art === 'hand' ? 'jimmy' : s > 0 ? 'wand' : p.rutscht && p.boden ? 'rutsch' : 'weg'], w = 1 - Math.exp(-(p.seil ? 26 : 13) * dt); for (let i = 0; i < 6; i++) L.l[i] += (z[i] - L.l[i]) * w; const b = Math.sin(performance.now() / 60) * (p.wand || p.rutscht ? .008 : 0); L.g.position.set(L.l[0], L.l[1] + b, L.l[2]); L.g.rotation.set(L.l[3], L.l[4], L.l[5]); }
const KATANA = { g: new THREE.Group(), t: 9, art: 0, traf: false, wipp: 0 };
(function () {
  const m = (c, o) => new THREE.MeshLambertMaterial({ color: c, ...o }), f = new THREE.Shape(); f.moveTo(0, 0); f.quadraticCurveTo(.03, .55, .11, 1.02); f.lineTo(.055, .97); f.quadraticCurveTo(-.03, .5, -.045, 0);
  const klinge = new THREE.Mesh(new THREE.ExtrudeGeometry(f, { depth: .008, bevelEnabled: true, bevelSize: .006, bevelThickness: .005, bevelSegments: 1, curveSegments: 10 }), new THREE.MeshPhongMaterial({ color: '#8d98a4', specular: '#ffffff', shininess: 90, emissive: '#141a20' }));
  const schneide = new THREE.Mesh(new THREE.ExtrudeGeometry(f, { depth: .003, bevelEnabled: false, curveSegments: 10 }), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.3, .3) })); schneide.position.set(.012, 0, .003);
  const blatt = new THREE.Mesh(new THREE.CylinderGeometry(.075, .075, .018, 6), m('#3a3e3b')), griff = new THREE.Mesh(new THREE.CylinderGeometry(.026, .03, .3, 8), m('#22332c')), hand = netz(HANDSCHUH), arm = netz(AERMEL);
  griff.position.y = -.16; hand.position.set(0, -.13, 0); arm.position.set(.02, -.17, .05); arm.rotation.set(-.95, 0, .1); for (let i = 0; i < 5; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(.029, .006, 4, 8), m('#3a3e3b')); r.rotation.x = Math.PI / 2; r.position.y = -.05 - i * .055; KATANA.g.add(r); }
  KATANA.g.add(klinge, schneide, blatt, griff, hand, arm);
  const b = new THREE.RingGeometry(.62, 1.4, 40, 1, 0, 2.5); KATANA.bogen = new THREE.Mesh(b, new THREE.ShaderMaterial({ uniforms: { o: { value: 0 } }, transparent: true, side: THREE.DoubleSide, depthWrite: false, depthTest: false, vertexShader: 'varying vec2 q; void main() { q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float o; varying vec2 q; void main() { float r = (length(q) - .62) / .78, a = atan(q.y, q.x) / 2.5, d = abs(r - .5) * 2., w = smoothstep(0., .18, a) * smoothstep(1., .93, a) * min(1., o * 3.), k = d / max(.02, w * (.35 + .65 * a)); if (k > 1.) discard; vec3 c = k < .62 ? vec3(3.2, 3.6, 4.) : k < .74 ? vec3(.7, 1.9, 4.) : vec3(.03, .12, 1.5); gl_FragColor = vec4(c, min(1., o * 4.)); #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`.replace('; #include', ';\n#include') }));
})();
// Lage: [x, y, z, rx, ry, rz] – Ruhe, Ausholen, Ende
const RUHE = [.34, -.34, -.62, -.35, .25, -.28], HIEBE = [[[.52, -.02, -.5, .1, .2, -1.2], [-.42, -.36, -.6, -1.25, .5, 1.35], -.5], [[-.46, -.2, -.55, -.5, -.3, 1.4], [.55, -.12, -.6, -1.1, -.2, -1.3], .25], [[.12, .2, -.5, .75, 0, -.1], [.08, -.5, -.72, -1.75, 0, .12], 1.5]];
const HIEBZEIT = .34, weich = x => x * x * (3 - 2 * x);
function hieb() { if (KATANA.t < HIEBZEIT * .72) return false; KATANA.art = KATANA.t < .8 ? (KATANA.art + 1) % 3 : 0; KATANA.t = 0; KATANA.traf = false; return true; }
function armSchritt(dt, p, tempo) {
  const K = KATANA; K.t += dt; if (p.boden && !p.rutscht) K.wipp += dt * tempo * 1.15; const [a, e, dreh] = HIEBE[K.art], L = [];
  for (let i = 0; i < 6; i++) { const x = K.t; L[i] = x < .06 ? RUHE[i] + (a[i] - RUHE[i]) * weich(x / .06) : x < .19 ? a[i] + (e[i] - a[i]) * weich((x - .06) / .13) : x < HIEBZEIT + .16 ? e[i] + (RUHE[i] - e[i]) * weich((x - .19) / (HIEBZEIT - .03)) : RUHE[i]; }
  const s = p.boden ? Math.min(1, tempo / 9) : .15; K.g.position.set(L[0] + Math.sin(K.wipp) * .018 * s, L[1] - Math.abs(Math.cos(K.wipp)) * .022 * s - Math.max(-.05, Math.min(.05, p.vy * .004)), L[2]); K.g.rotation.set(L[3], L[4], L[5]);
  const q = (K.t - .07) / .2; K.bogen.material.uniforms.o.value = q > 0 && q < 1 ? 1 - q : 0; K.bogen.visible = q > 0 && q < 1; K.bogen.position.set(0, -.1, -1.25); K.bogen.rotation.set(-.9, 0, dreh + q * .9);
  if (!K.traf && K.t > .09 && K.t < .25) { K.traf = true; return true; } return false;
}
