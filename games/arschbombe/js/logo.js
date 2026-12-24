// Schriftzug im Hauptmenü: Körper aus wenigen Flächen, wie auf alten 3D-Konsolen. Er wird in das Bild der Spielwelt gezeichnet,
// und zwar genau dort, wo im HTML die Überschrift steht. So folgt er dem Layout und fährt mit dem Menü hinaus.
const GELB = 0xffcc00; // knallig, aber warm: heller statt grüner
const LG = {
  // Umrisse auf einem Feld von 100 Höhe: [Außenform, Löcher ...]. Rundungen sind absichtlich eckig
  FORM: {
    A: [[[0, 0], [27, 0], [32, 17], [57, 17], [62, 0], [89, 0], [61, 100], [28, 100]], [[38, 38], [51, 38], [47, 63], [42, 63]]],
    R: [[[0, 0], [28, 0], [28, 29], [37, 29], [52, 0], [85, 0], [65, 35], [77, 44], [83, 58], [83, 76], [75, 92], [58, 100], [0, 100]], [[28, 53], [48, 53], [55, 60], [55, 70], [48, 77], [28, 77]]],
    S: [[[0, 10], [10, 0], [62, 0], [84, 18], [84, 42], [64, 58], [34, 64], [30, 70], [36, 75], [74, 75], [82, 88], [70, 100], [22, 100], [0, 82], [0, 58], [20, 42], [50, 36], [54, 30], [48, 25], [8, 25]]],
    C: [[[82, 21], [62, 0], [24, 0], [0, 22], [0, 78], [24, 100], [62, 100], [82, 79], [63, 62], [52, 74], [37, 74], [28, 65], [28, 35], [37, 26], [52, 26], [63, 38]]],
    H: [[[0, 0], [28, 0], [28, 36], [55, 36], [55, 0], [83, 0], [83, 100], [55, 100], [55, 62], [28, 62], [28, 100], [0, 100]]],
    B: [[[0, 0], [58, 0], [78, 11], [85, 28], [79, 44], [68, 52], [77, 60], [81, 74], [75, 90], [56, 100], [0, 100]], [[28, 21], [50, 21], [56, 27], [56, 34], [50, 40], [28, 40]], [[28, 60], [46, 60], [52, 65], [52, 73], [46, 79], [28, 79]]],
    M: [[[0, 0], [27, 0], [27, 50], [42, 20], [58, 20], [73, 50], [73, 0], [100, 0], [100, 100], [73, 100], [50, 56], [27, 100], [0, 100]]],
    E: [[[0, 0], [73, 0], [73, 25], [28, 25], [28, 38], [63, 38], [63, 61], [28, 61], [28, 75], [73, 75], [73, 100], [0, 100]]],
    '!': [[[7, 41], [28, 41], [37, 100], [-2, 100]]]
  },
  // Buchstabe, Farbe, Größe, Neigung
  WORT: [['A', GELB, 1.1, .1], ['R', GELB, .98, -.05], ['S', GELB, 1.03, .06], ['C', GELB, .97, -.06], ['H', GELB, 1.04, .05], ['B', GELB, 1.08, .05], ['O', 0xffffff, 1.06, 0], ['M', GELB, 1, -.04], ['B', GELB, .98, .05], ['E', GELB, 1.02, -.06], ['!', GELB, 1.14, .1]],
  s: null, L: [], t: 0, glanz: { value: -9 },
  // Nach oben hell, nach unten satt; Kanten heller, Seiten dunkler; jede Fläche einen Hauch anders, damit man die Polygone sieht
  faerben(g, farbe, z = seeded(3)) {
    if (g.index) g = g.toNonIndexed(); const p = g.attributes.position, C = new Float32Array(p.count * 3), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), k = new THREE.Color(), hell = new THREE.Color(0xffffff), tief = new THREE.Color(0xd24a00);
    for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); n.crossVectors(b.sub(a), c.sub(a)).normalize(); const vorn = Math.abs(n.z) > .95, kante = !vorn && Math.abs(n.z) > .2, j = (z() - .5) * (vorn ? .03 : .05); for (let v = 0; v < 3; v++) { const y = p.getY(i + v); k.set(typeof farbe === 'function' ? farbe(p.getX(i + v), y, p.getZ(i + v), i) : farbe); if (kante) k.lerp(hell, .34); else if (!vorn && farbe === GELB) k.lerp(tief, .72); const h = vorn ? .06 - .13 * (1 - clamp(y, 0, 1)) : 0; h > 0 ? k.lerp(hell, h) : k.lerp(tief, -h); k.multiplyScalar((1 + j) * (farbe === GELB ? vorn ? 1.42 : 1.2 : 1)); C.set([k.r, k.g, k.b], (i + v) * 3); } }
    g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(.577), 3)); return g;
  },
  bauen() {
    const s = this.s = new THREE.Scene(), alle = this.alle = new THREE.Group(); s.add(alle); this.cam = new THREE.PerspectiveCamera(24, 2, .5, 80); s.add(new THREE.HemisphereLight(0xffffff, 0x7f86c8, 1.7)); const l = new THREE.DirectionalLight(0xfff4da, 2.5), r = new THREE.DirectionalLight(0x7fd8ff, 1.1); l.position.set(-3, 5, 6); r.position.set(6, -2, 3); s.add(l, r);
    const u = { uG: this.glanz }, mat = ps1(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), { nosnap: 1, key: 'logo', uniforms: u, head: ['varying vec2 vL;\n', 'uniform float uG; varying vec2 vL;\n'], begin: 'vL = (modelMatrix * vec4(position, 1.)).xy;', color: 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.3), .55 * smoothstep(.24, .0, abs(vL.x + vL.y * .45 - uG)));' }), rand = new THREE.MeshBasicMaterial({ color: 0x141b30, side: THREE.BackSide, fog: false });
    const T = .3, D = .06, flaeche = P => P.reduce((q, [x, y], i) => { const [u, v] = P[(i + 1) % P.length]; return q + x * v - u * y; }, 0);
    // Kontur um d nach innen schieben (d < 0: nach außen). Außen läuft links herum, Löcher rechts herum
    const rueck = (P, d) => P.map((p, i) => { const v = P[(i + P.length - 1) % P.length], n = P[(i + 1) % P.length], N = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y); return [-y / l, x / l]; }, a = N(v, p), b = N(p, n), k = d / Math.max(.35, 1 + a[0] * b[0] + a[1] * b[1]); return [p[0] + (a[0] + b[0]) * k, p[1] + (a[1] + b[1]) * k]; });
    const zieh = (F, plus) => {
      const O = F.map((P, i) => { const q = P.map(([x, y]) => [x / 100, y / 100]); if (flaeche(q) > 0 !== !i) q.reverse(); return plus ? rueck(q, -plus) : q; }), I = O.map(P => rueck(P, .045)), z0 = T / 2 + plus * .5, z1 = z0 + D, V = [], tri = (a, b, c) => V.push(...a, ...b, ...c), vier = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); }, p = ([x, y], z) => [x, y, z];
      const v2 = I.map(P => P.map(q => new THREE.Vector2(...q))), alle = I.flat(); for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(v2[0], v2.slice(1))) { const A = alle[a], B = alle[b], C = alle[c], q = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) > 0 ? [A, B, C] : [A, C, B]; tri(p(q[0], z1), p(q[1], z1), p(q[2], z1)); tri(p(q[0], -z1), p(q[2], -z1), p(q[1], -z1)); }
      O.forEach((P, k) => P.forEach((a, i) => { const j = (i + 1) % P.length, b = P[j], c = I[k][i], d = I[k][j]; vier(p(a, z0), p(b, z0), p(d, z1), p(c, z1)); vier(p(a, -z0), p(b, -z0), p(b, z0), p(a, z0)); vier(p(c, -z1), p(d, -z1), p(b, -z0), p(a, -z0)); }));
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); return g;
    };
    this.L = this.WORT.map(([b, farbe, gr, dreh], i) => {
      const g = new THREE.Group(), innen = new THREE.Group(), z = seeded(i * 7 + 1); g.add(innen); let w = 0, G = [];
      if (b === 'O') { // Rettungsring
        w = .98; const ring = (r, q) => new THREE.TorusGeometry(r, q, 7, 16), n = 16; const a = this.faerben(ring(.345, .165), (x, y) => 0xffffff, z), p = a.attributes.position, C = a.attributes.color; for (let k = 0; k < p.count; k += 3) { const x = (p.getX(k) + p.getX(k + 1) + p.getX(k + 2)) / 3, y = (p.getY(k) + p.getY(k + 1) + p.getY(k + 2)) / 3, f = Math.floor((Math.atan2(y, x) / TAU + 1) * 8 + .5) & 1 ? [.95, .16, .2] : [1, 1, 1], j = 1 + (z() - .5) * .08; for (let v = 0; v < 3; v++) C.set(f.map(q => q * j), (k + v) * 3); } G = [[a, mat], [ring(.345, .165 + .05), rand]]; innen.position.set(0, .5, 0);
      } else {
        const F = this.FORM[b], X = F[0].map(p => p[0] / 100), x0 = Math.min(...X), x1 = Math.max(...X); w = x1 - x0; const m = -(x0 + x1) / 2; for (const [plus, stoff] of [[0, mat], [.05, rand]]) { let q = zieh(F, plus); q.translate(m, 0, 0); if (!plus) q = this.faerben(q, farbe, z); G.push([q, stoff]); }
        if (b === '!') { const ball = q => new THREE.IcosahedronGeometry(.17 + q, 1), o = this.ball = new THREE.Group(), a = this.faerben(ball(0), () => 0xffd400, z); const kern = new THREE.Mesh(a, mat); o.add(kern, new THREE.Mesh(ball(.05), rand)); o.position.set(.005, .06, 0); innen.add(o); this.kern = kern; }
      }
      for (const [q, stoff] of G) { const e = new THREE.Mesh(q, stoff); e.frustumCulled = false; innen.add(e); } alle.add(g); return { b, g, innen, w: w * gr, gr, dreh, y: 0, v: 0, sq: 0, sv: 0, dr: 0, dv: 0, da: 0, start: 0 };
    });
    el('mlogo').addEventListener('pointerdown', e => { const r = el('mlogo').getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / this.px, y = (r.top + r.height / 2 - e.clientY) / this.px; let b = null, d = .8; for (const q of this.L) { const a = Math.hypot(q.zx - x, q.zy + .5 * q.gr - y); if (a < d) { d = a; b = q; } } if (b) this.hops(b); });
  },
  hops(q) { Snd.init(); Snd.play('plopp'); vib(8); q.v = 4.6; q.sv += 6; q.dv = q.b === 'O' ? 0 : TAU; },
  // Zeilen setzen: eine, wenn wenig Höhe da ist, sonst zwei
  setzen(zwei) {
    if (this.zwei === zwei) return; this.zwei = zwei; const Z = zwei ? [this.L.slice(0, 5), this.L.slice(5)] : [this.L]; let W0 = 0; const luft = .045;
    Z.forEach((z, k) => { const b = z.reduce((a, q) => a + q.w + luft, -luft); W0 = Math.max(W0, b); let x = -b / 2; for (const q of z) { q.zx = x + q.w / 2; x += q.w + luft; const u = q.zx / (b / 2); q.zy = zwei ? k ? -1.02 - .1 * (1 - u * u) : .06 - .12 * u * u : -.5 - .1 * u * u; q.zz = (zwei && k ? .2 : 0) + (z.indexOf(q) & 1) * .11; /* versetzt, damit sich Nachbarn nicht durchdringen */ q.rz = -q.dreh * .8 - (zwei ? (k ? -.03 : .07) : .05) * u; } });
    this.W0 = W0 + (zwei ? .3 : .55); this.H0 = zwei ? 2.5 : 1.45;
  },
  // Auftritt: Die Buchstaben fallen nacheinander herunter und federn nach
  auftritt() { this.L.forEach((q, i) => { q.y = 4 + i * .15; q.v = 0; q.da = 0; q.start = .1 + i * .055; q.sq = q.sv = 0; }); this.t = 0; },
  step(dt) {
    const h = el('mlogo'); if (!this.s || mode !== 'menu' && !el('menu').classList.contains('weg') || el('menu').hidden) { this.r = null; this.da = 0; return; } const r = this.r = h.getBoundingClientRect(); if (!r.width) return; this.setzen(r.width / r.height < 4); if (!this.da) { this.da = 1; this.auftritt(); } this.t += dt; const t = this.t;
    for (let i = 0; i < this.L.length; i++) { const q = this.L[i]; if (t < q.start) { q.g.visible = false; continue; } q.g.visible = true;
      for (let k = 0, n = Math.ceil(dt / .008), d = dt / n; k < n; k++) { q.v -= 30 * d; q.y += q.v * d; if (q.y < 0) { q.y = 0; if (q.v < -1.5) q.sv += q.v * .85; q.v = q.v < -5 ? -q.v * .28 : 0; } q.sv += (-q.sq * 260 - q.sv * 13) * d; q.sq = clamp(q.sq + q.sv * d, -.38, .38); } if (q.dv > 0) { q.dr += dt * 9; if (q.dr >= TAU) q.dr = q.dv = 0; }
      const w = Math.sin(t * 1.5 - i * .5), sy = 1 + q.sq, sx = 1 - q.sq * .5; q.g.position.set(q.zx, q.zy + q.y + (q.y ? 0 : Math.max(0, w) * .035), q.zz); q.g.rotation.set(0, Math.sin(t * .9 - i * .35) * .3 + q.dr, q.rz + Math.sin(t * 1.1 + i) * .02); q.g.scale.set(q.gr * sx, q.gr * sy, q.gr * sx); }
    const ring = this.L[6]; ring.innen.rotation.z = Math.sin(t * .7) * .6 + (ring.y > 0 ? t * 3 : 0); { const b = Math.abs(Math.sin(t * 2.6)); this.ball.position.y = .05 + b * .05; this.ball.scale.set(1 + (1 - b) ** 6 * .12, 1 - (1 - b) ** 6 * .16, 1); this.kern.rotation.set(t * .8, t * 1.3, .4); }
    this.alle.rotation.set(-.06 + Math.sin(t * .5) * .03, Math.sin(t * .42) * .07, 0); const g = (t - 1.6) % 5.2; this.glanz.value = t < 1.6 ? -9 : -this.W0 / 2 - 1 + g * 5.5;
  },
  malen() {
    const r = this.r; if (!r || !r.width || r.bottom < 0) return; const M = .3, px = this.px = Math.min(r.width / this.W0, r.height / this.H0), mx = Math.max(r.height * M, 30), x = r.left - mx, w = r.width + 2 * mx, h = r.height + 2 * mx, y = VH - r.bottom - mx, c = this.cam; c.aspect = w / h; c.position.set(0, 0, h / px / (2 * Math.tan(12 * PI / 180))); c.updateProjectionMatrix();
    const a = renderer.autoClear; renderer.autoClear = false; renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); renderer.setScissorTest(true); renderer.clearDepth(); renderer.render(this.s, c); renderer.setScissorTest(false); renderer.setViewport(0, 0, VW, VH); renderer.autoClear = a;
  }
};
