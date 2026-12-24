// Kühlbox öffnen, in 3D: Die Welt hält an und wird dunkel, die Kamera fährt heran, Gegner weichen zurück und schauen zu.
// Box, Licht, Fundstücke und Figur stehen auf einer eigenen Bühne. Sie hat dieselbe Kamera, wird aber nach der Welt mit leerem
// Tiefenpuffer gezeichnet, damit nie etwas davor steht. Ablauf: an (Hopser zur Kamera), hit (auf, zu, auf, zu), walze, zack, ab.
const KLICHT = [0x9cc6ee, 0x3f9dff, 0xb557ff, 0xffa02c], KBUNT = [0xff3b4e, 0xff9420, 0xffe14d, 0x4fd35a, 0x35e0e8, 0x4a7dff, 0xc04cf5, 0xffffff];
const KBOGEN = 'vec3 bogen(float x) { vec3 c = clamp(.5 + .68 * cos(6.2832 * (x + vec3(0., .67, .33))), .02, 1.); return c * c; }\n';
/* Halb addieren, halb decken: Viele Schichten Licht übereinander bleiben so farbig und werden nicht weiß */
const KLUFT = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }, KAUS = 'gl_FragColor = vec4(k, 1.);\n#include <colorspace_fragment>\ngl_FragColor = vec4(gl_FragColor.rgb * a, a * .62);';
const weich = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

// Fundstücke zum Anfassen: Jedes Pixel des Symbols wird ein kleiner Klotz
const VOX = {
  n: 8, ids: [], g: {},
  async bauen() {
    const n = this.n, B = n * 32, c = lw(B), g = c.getContext('2d', { willReadFrequently: true }); this.ids = Object.keys(ITEMS);
    await Promise.all(this.ids.map((k, i) => new Promise(ok => { const m = new Image(); m.onload = () => { g.drawImage(m, i % n * 32, (i / n | 0) * 32); ok(); }; m.onerror = ok; m.src = PIX[k] || PIX.dmg; })));
    // Die dunkle Umrandung hilft flachen Symbolen, an einem Klotz stört sie
    const im = g.getImageData(0, 0, B, B), D = im.data, a = (x, y) => D[(y * B + x) * 4 + 3] > 128, weg = [];
    for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) { const o = (y * B + x) * 4, u = x & 31, v = y & 31; if (a(x, y) && D[o] === 27 && D[o + 1] === 36 && D[o + 2] === 54 && (!u || !v || u > 30 || v > 30 || !a(x - 1, y) || !a(x + 1, y) || !a(x, y - 1) || !a(x, y + 1))) weg.push(o); }
    for (const o of weg) D[o + 3] = 0; g.putImageData(im, 0, 0); this.a = new Uint8Array(B * B).map((_, i) => D[i * 4 + 3] > 128 ? 1 : 0);
    const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; /* transparent: wird erst nach dem Licht gezeichnet und steht dadurch klar davor */ this.mat = lambert({ map: t, alphaTest: .5, side: THREE.DoubleSide, transparent: true });
  },
  geo(id) {
    if (this.g[id]) return this.g[id]; const n = this.n, B = n * 32, i = Math.max(0, this.ids.indexOf(id)), ox = i % n * 32, oy = (i / n | 0) * 32, a = (x, y) => x >= 0 && y >= 0 && x < 32 && y < 32 && this.a[(oy + y) * B + ox + x], P = [], U = [], I = [], d = 2.7 / 32;
    let x0 = 32, x1 = 0, y0 = 32, y1 = 0; for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (a(x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); } const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, X = x => (x - mx) / 32, Y = y => (my - y) / 32;
    const q = (A, T) => { const k = P.length / 3; for (const p of A) P.push(...p); U.push(...T); I.push(k, k + 1, k + 2, k, k + 2, k + 3); }, u = x => (ox + x) / B, v = y => (oy + y) / B;
    for (const z of [d, -d]) q([[X(0), Y(32), z], [X(32), Y(32), z], [X(32), Y(0), z], [X(0), Y(0), z]], [u(0), v(32), u(32), v(32), u(32), v(0), u(0), v(0)]);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (a(x, y)) { const m = [u(x + .5), v(y + .5)], M4 = [...m, ...m, ...m, ...m], w = (p, r) => q([[X(p[0]), Y(p[1]), -d], [X(p[0]), Y(p[1]), d], [X(r[0]), Y(r[1]), d], [X(r[0]), Y(r[1]), -d]], M4); if (!a(x - 1, y)) w([x, y], [x, y + 1]); if (!a(x + 1, y)) w([x + 1, y], [x + 1, y + 1]); if (!a(x, y - 1)) w([x, y], [x + 1, y]); if (!a(x, y + 1)) w([x, y + 1], [x + 1, y + 1]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(P.length).fill(.577), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return this.g[id] = g;
  }
};

// Lichtkegel aus der Öffnung: Mantel und heller Kern. An den Rändern weich, weil dort der Blick nur streift
class Kegel {
  constructor(s) {
    const n = 28, P = [], K = [], I = []; for (let k = 0; k < 2; k++) for (let i = 0; i <= n; i++) for (let j = 0; j < 2; j++) { const a = i / n * TAU; P.push(Math.cos(a), j, Math.sin(a)); K.push(i / n, k); } for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) { const o = (k * (n + 1) + i) * 2; I.push(o, o + 1, o + 3, o, o + 3, o + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 2)); g.setIndex(I);
    this.u = { c: { value: new THREE.Color() }, I: { value: 0 }, b: { value: 0 }, t: PS1.time, lo: { value: 0 }, hi: { value: 0 }, r0: { value: new THREE.Vector2(.6, .36) }, r1: { value: new THREE.Vector2(1.6, 1.4) }, H: { value: 7 } };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...KLUFT, uniforms: this.u,
      vertexShader: 'attribute vec2 aK; uniform vec2 r0, r1; uniform float H; varying vec3 n, e; varying vec3 q; void main() { vec2 r = mix(r0, r1, position.y) * mix(1., .42, aK.y); vec4 m = modelViewMatrix * vec4(position.x * r.x, position.y * H, position.z * r.y, 1.); n = normalMatrix * vec3(position.x / r.x, -.16, position.z / r.y); e = -m.xyz; q = vec3(aK.x, position.y, aK.y); gl_Position = projectionMatrix * m; }',
      fragmentShader: `uniform vec3 c; uniform float I, b, t, lo, hi; varying vec3 n, e; varying vec3 q; ${KBOGEN} void main() { ${DITH}
        float w = dot(normalize(n), normalize(e)), h = q.y, x = q.x * 6.2832, a = pow(abs(w), 1.5) * (w > 0. ? .3 : 1.);
        a *= (1. - smoothstep(hi - .16, hi, h)) * smoothstep(lo - .01, lo + .1, h + .1 * step(lo, .001)) * (exp(-h * 3.4) * .85 + .15 * (1. - h));
        a *= .72 + .28 * sin(x * 9. + t * 2.6) * sin(x * 5. - t * 1.7) + .1 * sin(h * 42. - t * 16.); a *= I * mix(.62, .9, q.z); if (a < .012) discard;
        vec3 k = mix(c, bogen(h * 2.1 - t * .85 + q.x * .5), b); k = mix(k, vec3(1.), (q.z * .3 + exp(-h * 16.) * .35) * (1. - .75 * b)); a = min(1., floor(a * 14. + dt + .5) / 14.); ${KAUS} }` }));
    this.m.frustumCulled = false; this.m.renderOrder = 6; s.add(this.m);
  }
}
// Einzelne Strahlen: Jeder hat eine Richtung im Raum und dreht sich nur um seine eigene Achse zur Kamera
class Strahlen {
  constructor(s, R) {
    const D = [], A = [], I = []; R.forEach(([x, y, z, w], i) => { const l = Math.hypot(x, y, z), o = i * 4, ph = (i * .618) % 1; for (const [a, b] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { D.push(x / l, y / l, z / l); A.push(a, b, w, ph); } I.push(o, o + 1, o + 2, o, o + 2, o + 3); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(D, 3)); g.setAttribute('aA', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I);
    this.u = { c: { value: new THREE.Color() }, I: { value: 0 }, b: { value: 0 }, t: PS1.time, L: { value: 1 }, a: { value: 0 }, w0: { value: .05 } };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...KLUFT, uniforms: this.u,
      vertexShader: 'attribute vec4 aA; uniform float t, L, a, w0; varying vec3 q; void main() { float s = sin(a), k = cos(a), l = L * (.62 + .38 * sin(t * 2.1 + aA.w * 40.)) * aA.y; vec3 d = vec3(position.x * k + position.z * s, position.y, position.z * k - position.x * s); vec4 m = modelViewMatrix * vec4(d * l, 1.); vec3 x = normalize((modelViewMatrix * vec4(d, 0.)).xyz), y = cross(x, normalize(-m.xyz)); m.xyz += y / max(.05, length(y)) * aA.x * aA.z * (w0 + l * .17); q = vec3(aA.x, aA.y, aA.w); gl_Position = projectionMatrix * m; }',
      fragmentShader: `uniform vec3 c; uniform float I, b, t; varying vec3 q; ${KBOGEN} void main() { ${DITH} float a = (1. - abs(q.x)) * pow(1. - q.y, 1.25) * I; if (a < .012) discard; vec3 k = mix(mix(c, vec3(1.), .18), bogen(q.z + t * .5), b); a = min(1., floor(a * 14. + dt + .5) / 14.); ${KAUS} }` }));
    this.m.frustumCulled = false; this.m.renderOrder = 5; s.add(this.m);
  }
}

const KS = {
  an: 0, k: 0, c: null, ph: '', ruhig: matchMedia('(prefers-reduced-motion: reduce)').matches, v: new THREE.Vector3(), w: new THREE.Vector3(), f: new THREE.Color(), pu: [], R: [], E: [],
  bauen() {
    const s = this.s = new THREE.Scene(), add = (g, m, eltern, ro = 0) => { const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = ro; eltern.add(q); return q; };
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x8899bb, 1.2); this.key = new THREE.DirectionalLight(0xffffff, 2.2); this.lampe = new THREE.PointLight(0xffffff, 0, 14, 1.5); s.add(this.hemi, this.key, this.key.target, this.lampe);
    // Box: Das Modell ist massiv. Hier fehlt ihm die Deckfläche, dafür bekommt es Rand, Innenwände und Boden
    const box = this.box = new THREE.Group(), mat = lambert({ map: KLTEX, alphaTest: .5 }); s.add(box); this.arten = [['kuehlbox', 'deckel'], ['goldbox', 'golddeckel']].map(([a, b]) => { const g = unpackMesh(M_KLEIN.m[a]), p = g.attributes.position, I = [...g.index.array], J = []; for (let i = 0; i < I.length; i += 3) if (Math.min(p.getY(I[i]), p.getY(I[i + 1]), p.getY(I[i + 2])) < .6) J.push(I[i], I[i + 1], I[i + 2]); g.setIndex(J); const k = add(g, mat, box), d = add(unpackMesh(M_KLEIN.m[b]), mat, box); d.position.set(0, .62, -.42); return [k, d]; });
    { const e = (x, z, y) => [[-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]], A = e(.655, .425, .638), B = e(.55, .32, .638), C = e(.5, .27, .14), bau = (Q, F) => { const P = [], V = [], I = []; Q.forEach((q, i) => { q.forEach((p, j) => { P.push(...p); const h = F[i][j]; V.push(h, h, h); }); const o = i * 4; I.push(o, o + 1, o + 2, o, o + 2, o + 3); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(P.length).fill(.577), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(V, 3)); g.setIndex(I); return g; }, r = [0, 1, 2, 3];
      this.rand = add(bau(r.map(i => [A[i], A[(i + 1) % 4], B[(i + 1) % 4], B[i]]), r.map(() => [1, 1, 1, 1])), lambert({ color: 0xf2f7fa, side: THREE.DoubleSide }), box); this.innen = add(bau([...r.map(i => [B[i], B[(i + 1) % 4], C[(i + 1) % 4], C[i]]), C], [...r.map(i => i & 1 ? [.5, .5, .85, .85] : [.62, .62, 1, 1]), [1, 1, 1, 1]]), ps1(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })), box); }
    this.eis = new Schar(s, { geo: new THREE.BoxGeometry(1, 1, 1), mat: lambert({ color: 0xc4efff, emissive: 0x1f5878 }) }, 64); const z = seeded(4); this.lage = [...Array(9)].map((_, i) => [(i % 3 - 1) * .3 + (z() - .5) * .1, .36 + z() * .12, ((i / 3 | 0) - 1) * .17 + (z() - .5) * .06, z() * 6, z() * 6, .17 + z() * .06]);
    this.stk = [...Array(4)].map(() => add(new THREE.BufferGeometry(), VOX.mat, s, 10)); this.ding = add(new THREE.BufferGeometry(), VOX.mat, s, 10);
    this.kg = [new Kegel(s), new Kegel(s)]; this.pu = [{}, {}]; this.st = new Strahlen(s, [...Array(18)].map((_, i) => { const a = i * 2.4, w = .16 + (i % 6) * .11; return [Math.sin(a) * w, 1, Math.cos(a) * w, .5 + (i % 3) * .3]; }));
    this.sn = new Strahlen(s, [...Array(34)].map((_, i) => { const y = 1 - (i + .5) / 17, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.sin(a) * r, y, Math.cos(a) * r, .55 + (i % 4) * .22]; }));
    // Lichtschein am Boden
    this.bu_ = { c: { value: this.f }, R: { value: 3 }, I: { value: 0 }, b: { value: 0 }, t: PS1.time }; { const g = new THREE.PlaneGeometry(2, 2, 20, 20); g.rotateX(-PI / 2); this.schein = add(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, blending: THREE.AdditiveBlending, uniforms: this.bu_, vertexShader: 'uniform float R; varying vec2 q; varying float s; void main() { s = 1. - smoothstep(.35, 1.1, abs(position.y)); q = position.xz * 4.6 / R; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x * 4.6, position.y, position.z * 4.6, 1.); }', fragmentShader: `uniform vec3 c; uniform float I, b, t; varying vec2 q; varying float s; ${KBOGEN} void main() { ${DITH} float r = length(q), a = max(0., 1. - r); a = a * a * I * s * (.86 + .14 * sin(atan(q.y, q.x) * 9. + t * 1.4)); a = min(1., floor(a * 12. + dt + .5) / 12.); if (a < .01) discard; gl_FragColor = vec4(mix(c, bogen(r * 1.2 - t * .7), b), a);\n#include <colorspace_fragment>\n}` }), scene, 72); this.schein.visible = false; }
    this.M = new Marken(scene, 28); this.M.m.renderOrder = 71;
    // Abdunkeln: liegt als letztes über der Welt, rund um die Box bleibt es heller
    this.d_ = { k: { value: 0 }, f: { value: 0 }, m: { value: new THREE.Vector2() }, v: { value: new THREE.Vector2(1, 1) }, c: { value: this.f }, l: { value: 0 } }; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.dunkel = add(g, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: this.d_, vertexShader: 'varying vec2 u; void main() { u = position.xy; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `uniform float k, f, l; uniform vec2 m, v; uniform vec3 c; varying vec2 u; void main() { ${DITH} float r = length((u - m) * v), g = 1. - smoothstep(.15, 1.25, r + dt * .1); vec3 o = mix(vec3(.012, .018, .06), c * .2, g * l * .7); float a = k * mix(.86, .5, g); gl_FragColor = vec4(mix(o, vec3(1.), f), max(a, f));\n#include <colorspace_fragment>\n}` }), scene, 70); this.dunkel.visible = false;
  },
  // Einmal unsichtbar zeichnen, damit beim ersten Öffnen nichts stockt
  warm() { if (!this.s) return; const h = hero.root, g = this.stk.map(m => m.geometry); for (const m of [...this.stk, this.ding]) m.geometry = VOX.geo('flip'); this.eis.m.count = 1; this.s.add(h); const a = renderer.autoClear; renderer.autoClear = false; renderer.render(this.s, cam); renderer.autoClear = a; scene.add(h); this.stk.forEach((m, i) => m.geometry = g[i]); },

  // ---------- Ablauf ----------
  los(c, q, id, fertig) {
    if (this.an) this.weg(); const p = G.p; c = c || { x: p.x - Math.sin(yaw) * 2, y: p.y, z: p.z - Math.cos(yaw) * 2, yaw };
    Object.assign(this, { an: 1, k: 0, c, q, id, fertig, ph: 'an', t: 0, zeit: 0, n: 0, hi: 0, r: 0, li: 0, bu: 0, y: 0, vy: 6, sq: 0, sv: -5, lw: 0, lv: 0, lz: 0, wk: 0, fk: 0, off: 0, sterne: 0, jubel: 0, bl: 0, dreh: 0, hk: 0, hy: 0, art: 0, gf: cam.fov, s0: c.free ? 1.55 : 1.35, y0: c.yaw, yaw: c.yaw, plan: [], j: 0 });
    for (let r = 0; r <= q; r++) for (let h = 0; h < (r ? 2 : 3); h++) this.plan.push({ r, rauf: r > 0 && !h }); this.f.set(KLICHT[0]); this.R.length = this.E.length = 0; for (const b of this.pu) b.an = 0; this.platz(); this.dy = angd(this.a + .42, c.yaw);
    const g = c.free || c.gold ? 1 : 0; this.arten.forEach((A, i) => A.forEach(m => m.visible = i === g)); this.deckel = this.arten[g][1]; this.ding.visible = false; for (const m of this.stk) m.visible = false;
    // Licht der Tageszeit mitnehmen, aber so, dass man auch nachts etwas sieht
    this.hemi.color.copy(W.hemi.color).lerp(_lc.set(0xffffff), .35); this.hemi.groundColor.copy(W.hemi.groundColor); this.hemi.intensity = clamp(W.hemi.intensity * .55, .7, 1); this.key.color.copy(W.sun.color).lerp(_lc.set(0xffffff), .4); this.key.intensity = this.ki = clamp(W.sun.intensity * .6, 1.5, 1.9); this.hm = this.hemi.intensity;
    { const A = this.schein.geometry.attributes.position; for (let i = 0; i < A.count; i++) A.setY(i, clamp(groundAt(c.x + A.getX(i) * 4.6, c.z + A.getZ(i) * 4.6, c.y + .9) - c.y, -2.5, 2.5) + .05); A.needsUpdate = true; this.schein.position.set(c.x, c.y, c.z); this.schein.visible = true; }
    Z.L = Z.L.filter(q => q.t.startsWith('GEHT')); hero.root.traverse(o => { if (o.material === SCHEMEN) o.visible = false; }); this.s.add(hero.root, P.m, Z.m); el('hud').classList.add('kino');
  },
  // Blickrichtung mit freier Sicht suchen, möglichst nah an der jetzigen Kamera. Danach ein Platz für die Figur links oder rechts der Box
  platz() {
    const c = this.c, port = VH > VW, D = port ? 8.2 : 6.4, e = .2, ce = Math.cos(e), se = Math.sin(e); let b = null; for (let i = 0; i < 24; i++) { const o = (i + 1 >> 1) * .27 * (i & 1 ? 1 : -1), a = yaw + o; let f = 9; for (const w of [-.22, 0, .22]) f = Math.min(f, kamHindernis(c.x, c.y + 1.4, c.z, Math.sin(a + w) * ce, se, Math.cos(a + w) * ce, D) / D); const w = f - Math.abs(o) * .07; if (!b || w > b.w) b = { a, w, f }; }
    this.a = b.a; this.D = Math.max(3.6, D * b.f); this.weit = D / this.D; const s = Math.sin(b.a), k = Math.cos(b.a); this.sp = null;
    for (const [l, h] of port ? [[1.52, .5], [-1.52, .5], [1.45, .95], [-1.45, .95]] : [[1.75, .35], [1.75, -.4], [-1.75, .35], [-1.75, -.4], [1.4, 1.1], [-1.4, 1.1]]) { const x = c.x - k * l - s * h, z = c.z + s * l - k * h, y = groundAt(x, z, c.y + .6); if (Math.abs(y - c.y) > 1.05 || waterAt(x, z) > y + .3 || near(x, z).some(q => !q.off && !q.tree && x > q.x0 - .3 && x < q.x1 + .3 && z > q.z0 - .3 && z < q.z1 + .3 && q.y0 < c.y + 1.4 && q.y1 > c.y + .8)) continue; this.sp = { x, y, z, l }; break; }
  },
  hit() {
    const T = this, q = T.plan[T.hi++]; if (!q) return T.walze(); const n = T.n++; Object.assign(T, { ph: 'hit', t: 0, r: q.r, zu: 0, lz: q.rauf ? 1.85 : 1.35, vy: q.rauf ? 5.6 : 3, d: Math.max(.2, .29 - n * .012) + (q.rauf ? .13 : 0), dreh: q.rauf ? 1 : 0, fk: q.rauf ? 1 : .5 }); T.sv += 5; T.hy = q.rauf ? 1 : .5; T.puls(.85 + n * .05); T.wuerfel(3 + (n >> 1)); T.funken(q.rauf ? 26 : 8 + n * 2, q.rauf ? 1.3 : 1); vib(12 + n * 5); Snd.hoch('auf', n);
    if (q.rauf) { Snd.hoch('stufe', q.r); Z.L = Z.L.filter(z => !z.ks); Z.add(RAR[q.r].n + '!', T.c.x, T.c.y + 2.75, T.c.z, KLICHT[q.r], 2, .9, .7); Z.L.at(-1).ks = 1; T.ring(4.6, .5, .22); hero.squash(5); hero.face('yeah', .5); }
  },
  // Der Deckel knallt zu
  knall() { const T = this; if (T.ph !== 'hit') return; T.sv -= 4.6; T.wk = Math.max(T.wk, .2 + T.n * .035); T.ring(1.7 + T.n * .16, .3, .3); Snd.hoch('kiste', T.n - 1); const c = T.c; for (let i = 0; i < 5; i++) { const a = rnd(TAU); P.add(c.x + Math.sin(a) * .8, c.y + .15, c.z + Math.cos(a) * .7, Math.sin(a) * 2.6, rnd(.3, 1), Math.cos(a) * 2.6, { s: rnd(.3, .55), t: rnd(.25, .4), puff: 1, col: 0xdfe9f5, g: 0, br: 3, w: 1 }); } },
  // Fundstücke schießen aus der Box nach oben, werden langsamer, und das letzte bleibt stehen
  walze() {
    const T = this, A = VOX.ids.filter(k => k !== T.id).sort(() => Math.random() - .5).slice(0, 7); Object.assign(T, { ph: 'walze', t: 0, lz: 2.05, vy: 4, N: 14 + T.q * 4, dauer: 1.05 + T.q * .24, p: -1.2, tk: -9, fk: 1, hy: 1 }); T.sv += 7; T.L = Array.from({ length: T.N + 1 }, (_, i) => i === T.N ? T.id : A[i % A.length]); T.puls(1.15); T.wuerfel(9); T.funken(30, 1.4); Snd.hoch('auf', T.n); vib(30);
  },
  zack() {
    const T = this; if (!T.an || T.ph === 'zack' || T.ph === 'ab') return; const w = T.ph === 'walze'; if (!w) { T.k = Math.max(T.k, .01); T.puls(1.15); T.yaw = T.y0 + T.dy; } Object.assign(T, { ph: 'zack', t: 0, r: T.q, lz: 2.05, dreh: 0, sterne: 1, bl: T.ruhig ? 0 : .4 + T.q * .08, wk: .45 + T.q * .18, fk: -1.6, jubel: 1, hy: 1.2 }); for (const m of T.stk) m.visible = false; T.ding.geometry = VOX.geo(T.id); T.ding.visible = true; T.sv += 6;
    T.ring(5 + T.q, .55, .3); T.ring(3.2, .4, .2); T.wuerfel(6 + T.q * 3); const y = T.c.y + T.fh(); for (let i = 0, n = 34 + T.q * 22; i < n; i++) { const a = rnd(TAU), v = rnd(2.5, 9), h = rnd(-1, 1); P.add(T.c.x, y, T.c.z, Math.sin(a) * v, 2.4 + h * 5, Math.cos(a) * v, { s: rnd(.12, .27), t: rnd(.7, 1.6), spr: i % 4 ? 0 : 3, col: pick(KBUNT), g: 7, br: 1.4 }); } hero.face('yeah', 2.4); hero.squash(7);
  },
  // Zurück ins Spiel: Kamera fährt heim, das Fundstück fliegt zur Figur oder verpufft
  ende(nehmen) {
    const T = this; if (!T.an || T.ph === 'ab') return; if (T.ph !== 'zack') { T.weg(); return; } Object.assign(T, { ph: 'ab', t: 0, art: nehmen, k0: T.k }); T.frei(); T.iy = T.ding.position.clone(); if (!nehmen) { T.ding.visible = false; for (let i = 0; i < 9; i++) P.add(T.iy.x + rnd(-.4, .4), T.iy.y + rnd(-.4, .4), T.iy.z + rnd(-.4, .4), rnd(-2, 2), rnd(-1, 2), rnd(-2, 2), { s: rnd(.5, 1), t: rnd(.3, .5), puff: 1, col: 0x8d99a8, g: 0, br: 2 }); }
  },
  frei() { hero.root.traverse(o => { if (o.material === SCHEMEN) o.visible = true; }); scene.add(hero.root, P.m, Z.m); el('hud').classList.remove('kino'); },
  weg() { const T = this; if (!T.an) return; if (T.ph !== 'ab') T.frei(); T.an = T.k = 0; T.dunkel.visible = T.schein.visible = false; T.M.begin(); T.M.end(); cam.fov = T.gf; cam.updateProjectionMatrix(); P.u.uH.value = VH * renderer.getPixelRatio() * .9; T.c.yaw = T.yaw; T.c.auf = Math.max(T.c.auf || 0, .35); T.c = null; },

  // ---------- Kleinkram ----------
  fh() { return 2.15 * (this.s0 > 1.4 ? 1.06 : 1); },
  puls(I) { const b = this.pu[this.j ^= 1]; Object.assign(b, { an: 1, lo: 0, hi: 0, I, zu: 0 }); this.akt = b; },
  ring(r, d, w) { this.R.push({ r, d, t: d, w, col: this.ph === 'zack' ? 0xffffff : KLICHT[this.r] }); },
  funken(n, v = 1) { const c = this.c, y = c.y + this.y + .62 * this.s0; for (let i = 0; i < n; i++) { const a = rnd(TAU), k = rnd(.3, 2.3) * v; P.add(c.x + rnd(-.4, .4), y, c.z + rnd(-.3, .3), Math.sin(a) * k, rnd(4, 9.5) * v, Math.cos(a) * k, { s: rnd(.14, .34), t: rnd(.35, .8), spr: i % 3 ? 3 : 0, col: this.ph === 'walze' || this.r > 1 && i % 2 ? pick(KBUNT) : i % 3 ? KLICHT[this.r] : 0xffffff, g: 13, br: .8 }); } },
  wuerfel(n) { const c = this.c; for (let i = 0; i < n && this.E.length < 50; i++) { const a = rnd(TAU), v = rnd(.8, 2.8); this.E.push({ x: c.x + rnd(-.3, .3), y: c.y + this.y + .6 * this.s0, z: c.z + rnd(-.2, .2), vx: Math.sin(a) * v, vy: rnd(4, 7.5), vz: Math.cos(a) * v, a: rnd(6), b: rnd(6), va: rnd(-14, 14), vb: rnd(-14, 14), s: rnd(.12, .22), t: rnd(.8, 1.3) }); } },
  // Gegner weichen im Kreis zurück, werden angeleuchtet und hüpfen mit. Nur gezeichnet, ihre echte Position bleibt
  foe(e, fx, fz) {
    const c = this.c, x = e.x, y = e.y, z = e.z, dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz) || .01, A = 17, R = Math.min(A - 2, (VH > VW ? 6.4 : 7.4) + e.r); if (d < A) { const w = lerp(d, R + d * (A - R) / A, this.kz); e.x = c.x + dx / d * w; e.z = c.z + dz / d * w; e.y += groundAt(e.x, e.z, y + 1.5) - groundAt(x, z, y + .5); if (this.jubel > 0) e.y += Math.abs(Math.sin(this.zeit * 9 + x * 3)) * .4 * this.jubel; else if (this.hy > 0) e.y += this.hy * .12; } malGegner(e, fx, fz); e.x = x; e.y = y; e.z = z;
  },
  glanz(x, z) { const d = Math.hypot(x - this.c.x, z - this.c.z); return clamp(1.25 - d / 13, 0, 1) * this.li * this.k * 1.5; },

  step(dt) {
    const T = this; if (!T.an) return; T.gf = cam.fov; const c = T.c, port = VH > VW, s = T.s0, p = G.p; T.t += dt; T.zeit += dt; T.wk = Math.max(0, T.wk - dt * 2.4); T.fk = damp(T.fk, 0, 7, dt); T.hy = Math.max(0, T.hy - dt * 5); T.bl = Math.max(0, T.bl - dt * 2.6); if (T.t > .5) T.jubel = Math.max(0, T.jubel - dt * .55);
    if (T.ph === 'an') { T.k = weich(T.t / .4); T.yaw = T.y0 + T.dy * weich(T.t / .33); if (T.t >= .4) { T.yaw = T.y0 + T.dy; T.hit(); } }
    else if (T.ph === 'hit') { T.k = Math.min(1, T.k + dt * 4); T.dreh = T.dreh && Math.max(1e-4, 1 - T.t / .33); if (!T.zu && T.t > T.d * .5) { T.zu = 1; T.lz = 0; } if (T.t >= T.d) T.hit(); }
    else if (T.ph === 'walze') { T.dreh = 0; const u = Math.min(1, T.t / T.dauer), v = (1 - u) ** 1.4; T.p = -1.2 + (1 - (1 - u) ** 2.4) * (T.N + 1.2); const i = Math.round(T.p); if (i !== T.tk && i >= 0) { T.tk = i; Snd.hoch('walze', T.n * .5 + i / T.N * 19); vib(5); T.funken(2, .7 + u * .5); T.sv += .6; } T.wk = Math.max(T.wk, .1 + .1 * v); if (T.t > T.dauer + .16) T.fertig(); }
    else if (T.ph === 'zack') { T.k = Math.min(1, T.k + dt * 4); T.off = damp(T.off, 1, 5, dt); T.sterne = damp(T.sterne, .5, 2, dt); if (Math.random() < dt * (10 + T.q * 8)) { const a = rnd(TAU), r = rnd(.2, .9); P.add(c.x + Math.sin(a) * r, c.y + s * .7, c.z + Math.cos(a) * r, 0, rnd(1.4, 3.2), 0, { s: rnd(.16, .32), t: rnd(.8, 1.3), spr: 3, col: T.q > 2 ? pick(KBUNT) : KLICHT[T.q], g: -.6 }); } }
    else { T.k = T.k0 * (1 - weich(T.t / .36)); if (T.t >= .36) return T.weg(); } T.kz = weich(T.k * 1.15);
    // Deckel, Hopser und Quetschen als Federn, in kleinen Schritten
    for (let i = 0, n = Math.ceil(dt / .008), h = dt / n; i < n; i++) { T.lv += ((T.lz - T.lw) * (T.lz ? 820 : 1900) - T.lv * (T.lz ? 25 : 16)) * h; T.lw += T.lv * h; if (T.lw < 0) { T.lw = 0; if (T.lv < -6) T.knall(); T.lv *= -.18; } T.vy -= 34 * h; T.y += T.vy * h; if (T.y < 0) { T.y = 0; if (T.vy < -2.5) T.sv += T.vy * .9; T.vy = 0; } T.sv += (-T.sq * 480 - T.sv * 19) * h; T.sq = clamp(T.sq + T.sv * h, -.34, .34); }
    // Helligkeit folgt dem Deckel. Zwischen den Hits bleibt es nie ganz dunkel, das flackert sonst
    const offen = clamp(T.lw / 1.1, 0, 1), lz = (offen * (.8 + T.n * .045) + (T.n ? .2 + T.n * .02 : 0)) * (T.ph === 'ab' ? T.k : 1); T.li = damp(T.li, lz, lz > T.li ? 24 : 7, dt); T.bu = damp(T.bu, T.ph === 'walze' ? 1 : T.ph === 'zack' && T.q > 2 ? .55 : 0, 8, dt); T.f.lerp(_lc.set(KLICHT[T.r]), 1 - Math.exp(-18 * dt)); if (T.bu > .5 && T.ph === 'walze') T.f.lerp(_lc.setHSL(T.zeit * 1.1 % 1, .95, .6), .5);
    const zt = T.ph === 'walze' ? .028 * (1 - T.t / (T.dauer + .3)) : 0, bx = c.x + rnd(-zt, zt), bz = c.z + rnd(-zt, zt), by = c.y + T.y; T.box.position.set(bx, by, bz); T.box.rotation.y = T.yaw + weich(1 - T.dreh) * TAU * (T.dreh ? 1 : 0); T.box.scale.set(s * (1 - T.sq * .5), s * (1 + T.sq), s * (1 - T.sq * .5)); T.deckel.rotation.x = -T.lw;
    T.innen.material.color.copy(T.f).multiplyScalar(.25 + T.li * 1.1); if (T.bu > .4) T.innen.material.color.lerp(_lc.set(0xffffff), .3); T.lampe.color.copy(T.f); T.lampe.intensity = 5.5 * T.li; { const h = 1 - .5 * Math.min(1, T.li) * (.5 + .5 * T.bu); T.key.intensity = T.ki * h; T.hemi.intensity = T.hm * h; } /* je heller die Box, desto weniger Licht von außen */ T.lampe.position.set(c.x + Math.sin(T.a) * .25, by + s * 1.02, c.z + Math.cos(T.a) * .25); T.bu_.I.value = Math.min(1.15, T.li * .85); T.bu_.b.value = T.bu; T.bu_.R.value = 3 + T.li * 1.4;
    const oy = by + .56 * s * (1 + T.sq); T.pu.forEach((b, i) => { const u = T.kg[i].u, m = T.kg[i].m; if (b.an) { if (b === T.akt && !b.zu && T.lz === 0) b.zu = 1; else if (b !== T.akt) b.zu = 1; b.hi = Math.min(1.2, b.hi + dt * 6.5); if (b.zu) { b.lo += dt * 2.6; b.I -= dt * 2.4; if (b.I <= 0) b.an = 0; } } m.visible = !!b.an; if (!b.an) return; m.position.set(bx, oy, bz); m.rotation.y = T.box.rotation.y; const w = .75 + T.n * .055 + T.bu * .35; u.r0.value.set(.52 * s, .3 * s); u.r1.value.set(1.55 * w, 1.35 * w); u.lo.value = b.lo; u.hi.value = b.hi; u.I.value = b.I * (T.ph === 'ab' ? T.k * .6 : T.ph === 'zack' ? .6 + .4 * Math.exp(-3 * T.t) : 1); u.b.value = T.bu; u.c.value.copy(T.f); });
    { const u = T.st.u, m = T.st.m; m.position.set(bx, oy - .1, bz); u.a.value = T.zeit * .5; u.L.value = 2.2 + T.li * 2.6; u.I.value = clamp(offen * T.li * .42, 0, .6); u.b.value = T.bu; u.c.value.copy(T.f); u.w0.value = .06; m.visible = u.I.value > .02; }
    // Fundstücke
    const fy = c.y + T.fh(), blick = T.a + Math.sin(T.zeit * .6) * .14; if (T.ph === 'walze') { const b = Math.floor(T.p) - 1; for (let i = 0; i < 4; i++) { const k = b + i, m = T.stk[(k % 4 + 4) % 4], o = T.p - k; if (k < 0 || k > T.N || o < -1.25 || o > 1.5) { m.visible = false; continue; } m.visible = true; m.geometry = VOX.geo(T.L[k]); const g = sm(-1.25, -.15, o) * (1 - sm(.35, 1.45, o)) * (port ? 1.15 : 1.3); m.scale.set(g, g * (1 + (1 - Math.min(1, T.t / T.dauer)) * .3), g); m.position.set(c.x, fy + .08 + o * 1.45, c.z); m.rotation.set(0, blick + o * 2.6, o * .25); } }
    else if (T.ph === 'zack') { const t = T.t, S1 = port ? 1.7 : 1.85, m = T.ding; m.scale.setScalar(S1 * (1 + 1.15 * Math.exp(-7 * t) * Math.cos(17 * t))); m.position.set(c.x, fy + .22 * weich(t * 4) + Math.sin(T.zeit * 2.3) * .06, c.z); m.rotation.set(0, blick - Math.exp(-2.6 * t) * 9 + Math.sin(t * 1.25) * .75 * (1 - Math.exp(-t * 1.5)), 0); }
    else if (T.ph === 'ab' && T.ding.visible) { const u = weich(T.t / .34), m = T.ding, h = hero.root.position; m.position.lerpVectors(T.iy, T.v.set(h.x, h.y + 1, h.z), u); m.position.y += Math.sin(u * PI) * .8; m.scale.setScalar((port ? 1.7 : 1.85) * (1 - u * .88)); m.rotation.y += dt * 22; P.add(m.position.x, m.position.y, m.position.z, rnd(-1, 1), rnd(-1, 1), rnd(-1, 1), { s: .3, t: .3, spr: 3, col: KLICHT[T.q], g: 0 }); }
    { const u = T.sn.u, m = T.sn.m; m.visible = T.ph === 'zack' || T.ph === 'ab' && T.ding.visible; if (m.visible) { m.position.copy(T.ding.position); u.a.value = T.zeit * .7; u.L.value = (1.6 + T.q * .35) * (T.ph === 'ab' ? T.k : 1 - Math.exp(-14 * T.t)) * (1 + T.sterne * .5); u.I.value = T.sterne * (.4 + T.q * .08) * (T.ph === 'ab' ? T.k : 1); u.b.value = T.bu; u.c.value.copy(T.f); u.w0.value = .02; } }
    // Eiswürfel: neun liegen drin, die anderen fliegen heraus und hüpfen über den Boden
    T.eis.begin(); { const sn = Math.sin(T.box.rotation.y), cn = Math.cos(T.box.rotation.y); if (T.lw > .02) for (const [x, y, z, a, b, g] of T.lage) { const h = T.hy * .1 * Math.sin(a * 9 + T.zeit * 20); T.eis.put(bx + (x * cn + z * sn) * s, by + (y + h) * s, bz + (z * cn - x * sn) * s, a + T.box.rotation.y, b, 0, g * s); } }
    for (let i = T.E.length - 1; i >= 0; i--) { const e = T.E[i]; e.t -= dt; if (e.t <= 0) { T.E.splice(i, 1); continue; } e.vy -= 20 * dt; e.x += e.vx * dt; e.y += e.vy * dt; e.z += e.vz * dt; e.a += e.va * dt; e.b += e.vb * dt; if (e.y < c.y + e.s * .5) { e.y = c.y + e.s * .5; e.vy *= -.45; e.vx *= .6; e.vz *= .6; e.va *= .5; e.vb *= .5; } T.eis.put(e.x, e.y, e.z, e.a, e.b, 0, e.s * Math.min(1, e.t * 4)); } T.eis.end();
    // Figur: springt neben die Box, wippt mit und tanzt am Ende
    const r = hero.root, S1 = T.sp; T.hk = Math.min(1, T.hk + dt / .42); if (T.ph === 'ab') { if (S1) { const u = weich(1 - T.t / .3), e = T.v.set(S1.x, S1.y, S1.z); r.position.lerp(e, u); } } else if (S1) { const u = weich(T.hk), fb = Math.atan2(c.x - S1.x, c.z - S1.z), tanz = T.ph === 'zack' && T.t < 2.6; r.visible = true; r.position.set(lerp(p.x, S1.x, u), lerp(p.y, S1.y, u) + 4 * u * (1 - u) * .8 + Math.sin(Math.min(1, T.hy) * PI) * .16, lerp(p.z, S1.z, u)); r.rotation.set(0, lerp(0, 1, u) * angd(T.a + angd(fb, T.a) * .5, p.face) + p.face, 0, 'YXZ'); hero.pose({ mode: T.hk < 1 ? 'air' : tanz ? 'dance' : 'ground', sp: 0, run: 0, vy: T.hk < .5 ? 7 : -5, turn: 0, flip: 0 }, dt); } else r.visible = false;
    // Schatten und Ringe am Boden
    T.M.begin(); if (T.ph !== 'ab') { T.M.put(5, c.x, c.y, c.z, s * .78 * (1 - T.y * .25), 0, .5 * T.k, 0x05070f, T.yaw, s * .56 * (1 - T.y * .25)); if (S1) T.M.put(5, r.position.x, S1.y, r.position.z, .5, 0, .45 * T.k, 0x05070f); } for (let i = T.R.length - 1; i >= 0; i--) { const q = T.R[i]; q.t -= dt; if (q.t <= 0) { T.R.splice(i, 1); continue; } const k = 1 - q.t / q.d, e = 1 - (1 - k) ** 3; T.M.put(0, c.x, c.y + .02, c.z, Math.max(.1, q.r * e), q.w * (1 - k * .75) + .02, Math.min(1, (1 - k) * 2.2), q.col); } T.M.end();
    T.kamera(port);
  },
  // Spielkamera und Bühnenkamera mischen. Der Weg läuft im Bogen um die Box, nicht hindurch
  kamera(port) {
    const T = this, c = T.c, k = T.k, pos = cam.position, tq = T.q0 = T.q0 || new THREE.Quaternion(); tq.copy(cam.quaternion); const g = { a: Math.atan2(pos.x - c.x, pos.z - c.z), r: Math.hypot(pos.x - c.x, pos.z - c.z), y: pos.y }, D = T.D * (1 - T.off * (port ? 0 : .08)), a = T.a + Math.sin(T.zeit * .6) * .14, el_ = .2 + .03 * Math.sin(T.zeit * .43), quer = port ? (T.sp ? -Math.sign(T.sp.l) * .36 : 0) : clamp((VW / VH - 1.1) * 1.5, 0, 1.35) * T.off, ty = c.y + (port ? lerp(1, .55, T.off) : 1.5), A = g.a + angd(a, g.a) * k, R = lerp(g.r, D * Math.cos(el_), k), y = lerp(g.y, ty + D * Math.sin(el_), k);
    pos.set(c.x + Math.sin(A) * R, y, c.z + Math.cos(A) * R); const ka = Math.cos(a), sa = Math.sin(a); cam.lookAt(c.x + ka * quer, ty, c.z - sa * quer); cam.quaternion.slerp(tq, 1 - k); const w = T.wk * T.wk * .22 * SAVE.opt.shake * k * (T.ruhig ? 0 : 1); pos.x += rnd(-w, w); pos.y += rnd(-w, w); pos.z += rnd(-w, w);
    const fv = 2 * Math.atan(Math.tan((port ? 52 : 42) * PI / 360) * T.weit) * 180 / PI - T.fk * 2.2; cam.fov = lerp(T.gf, fv, k); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); P.u.uH.value = VH * renderer.getPixelRatio() * .9 * lerp(1, .59 / Math.tan(cam.fov * PI / 360), k);
    // Licht von schräg oben neben der Kamera, damit Box und Fundstück immer ein helles Gesicht haben
    T.v.copy(W.sun.position).normalize(); T.w.set(Math.sin(a + .7), 1.05, Math.cos(a + .7)).normalize(); T.v.lerp(T.w, k).normalize(); T.key.target.position.set(c.x, c.y, c.z); T.key.position.set(c.x + T.v.x * 10, c.y + T.v.y * 10, c.z + T.v.z * 10);
    T.v.set(c.x, c.y + 1.2, c.z).project(cam); const u = T.d_; T.dunkel.visible = k > .01 || T.bl > .01; u.k.value = k; u.f.value = T.bl; u.m.value.set(T.v.x, T.v.y); u.v.value.set(Math.max(1, VW / VH), Math.max(1, VH / VW)); u.l.value = Math.min(1, T.li);
  },
  malen() { if (!this.an) return; const a = renderer.autoClear; renderer.autoClear = false; renderer.clearDepth(); renderer.render(this.s, cam); renderer.autoClear = a; }
};
