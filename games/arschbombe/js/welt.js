// Das Freibad: Gelände, Bauten, Wasser, Himmel, Kollision
const W = { size: 192, N: 160, lim: 87, solids: [], cells: new Map(), pads: [], rails: [], hoops: [], breaks: [], lamps: [], palms: [], CELL: 8, rip: [...Array(8)].map(() => new THREE.Vector4(0, 0, -9, 0)), ripI: 0 };
const BOWLS = [
  { k: 'r', x: -46, z: -6, hw: 18, hd: 30, d: 5, w: 5.5 },
  { k: 'u', c: [[37, 29, 17], [55, 46, 16.5]], x: 46, z: 37, d: 3.8, w: 11, water: -1.1 },
  { k: 'c', x: 40, z: -48, r: 15.5, d: 1.9, w: 8, water: -.6 }];
const MOUNDS = [[2, 70, 25, 7.5], [-68, 62, 27, 11], [77, -12, 19, 7], [74, 76, 20, 9], [-76, -72, 22, 9.5], [30, -82, 17, 5], [80, -76, 18, 8]];
const PLAETZE = [['r', -46, -4, 25, 41, 6], ['r', 2, 2, 27, 21, 9], ['c', 40, -48, 21.5], ['c', 37, 29, 22.5], ['c', 55, 46, 20], ['r', -33, 78, 12, 6, 3], ['r', -14, -62, 8, 8, 3], ['r', 7, 31, 10, 7, 4]];
const WEGE = [[-33, 78, -30, 50, 2.6], [-30, 50, -8, 26, 2.6], [-14, -58, -10, -20, 2.4], [16, -14, 30, -34, 2.6], [-6, -62, 24, -54, 2.4], [28, -2, 66, 4, 2.3], [66, 4, 60, 30, 2.3], [54, -52, 74, -44, 2.2], [74, -44, 70, 0, 2.2], [-60, -46, -54, -40, 3], [-60, -46, -84, -44, 2], [-34, 48, -70, 40, 2.2], [20, 60, 40, 66, 2.2]];
const SAND = [['c', 70, 38, 15], ['c', 62, 64, 11], ['r', 77, 27, 7, 11, 2], ['c', 24, -46, 6], ['c', 52, -64, 8]];
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const boxD = (x, z, hw, hd, r = 0) => { const dx = Math.abs(x) - hw + r, dz = Math.abs(z) - hd + r; return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0) - r; };
const bowlD = (b, x, z) => b.k === 'r' ? boxD(x - b.x, z - b.z, b.hw, b.hd, 2) : b.k === 'c' ? Math.hypot(x - b.x, z - b.z) - b.r : smin(Math.hypot(x - b.c[0][0], z - b.c[0][1]) - b.c[0][2], Math.hypot(x - b.c[1][0], z - b.c[1][1]) - b.c[1][2], 14);
const segD = (x, z, a, b, c, d) => { const u = c - a, v = d - b, t = clamp(((x - a) * u + (z - b) * v) / (u * u + v * v), 0, 1); return Math.hypot(x - a - u * t, z - b - v * t); };
const shapeD = (L, x, z) => { let m = 99; for (const s of L) m = Math.min(m, s[0] === 'r' ? boxD(x - s[1], z - s[2], s[3], s[4], s[5]) : Math.hypot(x - s[1], z - s[2]) - s[3]); return m; };
const deckD = (x, z) => { let m = shapeD(PLAETZE, x, z); for (const w of WEGE) m = Math.min(m, segD(x, z, w[0], w[1], w[2], w[3]) - w[4]); return m; };
function rawH(x, z) {
  let h = 0; for (const [mx, mz, r, a] of MOUNDS) { const q = 1 - ((x - mx) ** 2 + (z - mz) ** 2) / (r * r); if (q > 0) h += a * q * q; }
  for (const b of BOWLS) h -= b.d * sm(0, b.w, -bowlD(b, x, z)); return h + 6 * sm(82, 95, Math.max(Math.abs(x), Math.abs(z)));
}
function terrain(x, z) {
  const N = W.N, u = clamp((x / W.size + .5) * N, 0, N - .001), v = clamp((z / W.size + .5) * N, 0, N - .001), i = u | 0, j = v | 0, a = u - i, b = v - j, H = W.H, k = j * (N + 1) + i, p = H[k], q = H[k + 1], r = H[k + N + 1], s = H[k + N + 2];
  return a + b < 1 ? p + (q - p) * a + (r - p) * b : s + (r - s) * (1 - a) + (q - s) * (1 - b);
}
const waterAt = (x, z) => { for (const b of BOWLS) if (b.water !== undefined && bowlD(b, x, z) < -.6) return b.water; return -99; };

// ---------- Kollision ----------
function solid(s) {
  s.w = s.x1 - s.x0; s.d = s.z1 - s.z0; W.solids.push(s); const C = W.CELL;
  for (let i = Math.floor((s.x0 - 1) / C); i <= Math.floor((s.x1 + 1) / C); i++) for (let j = Math.floor((s.z0 - 1) / C); j <= Math.floor((s.z1 + 1) / C); j++) { const k = i * 1000 + j; if (!W.cells.has(k)) W.cells.set(k, []); W.cells.get(k).push(s); }
  return s;
}
const kiste = (x, z, w, d, y0, y1, o) => solid({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0, y1, ...o });
const NONE = [], near = (x, z) => W.cells.get(Math.floor(x / W.CELL) * 1000 + Math.floor(z / W.CELL)) || NONE;
const topOf = (s, x, z) => s.ax ? lerp(s.h0, s.h1, clamp(s.ax === 'x' ? (x - s.x0) / s.w : (z - s.z0) / s.d, 0, 1)) : s.y1;
let hitSolid = null;
function groundAt(x, z, y) { let h = terrain(x, z); hitSolid = null; for (const s of near(x, z)) if (!s.off && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) { const t = topOf(s, x, z); if (t <= y + .65 && t > h) { h = t; hitSolid = s; } } return h; }
function foeGround(x, z, y) { let h = terrain(x, z); for (const s of near(x, z)) if (!s.tree && !s.off && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 && s.y0 < y + 1.2) h = Math.max(h, topOf(s, x, z)); return h; }
const freeSpot = (x, z, m = 1.5) => !W.solids.some(s => !s.off && x > s.x0 - m && x < s.x1 + m && z > s.z0 - m && z < s.z1 + m) && !W.pads.some(p => Math.hypot(p.x - x, p.z - z) < 3);

// ---------- Pfade: Rutschen und Seile ----------
class Pfad {
  constructor(P, o = {}) {
    Object.assign(this, { r: 0, art: 'seil' }, o); const c = new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(...p)), false, 'centripetal'), n = this.n = Math.max(6, Math.ceil(c.getLength() / .7)); this.len = c.getLength(); this.st = this.len / n; const q = c.getSpacedPoints(n), up = new THREE.Vector3(0, 1, 0);
    if (o.haengt) q.forEach((p, i) => { const u = i / n; p.y -= o.haengt * 4 * u * (1 - u); });
    this.p = q; this.t = q.map((p, i) => q[Math.min(n, i + 1)].clone().sub(q[Math.max(0, i - 1)]).normalize()); this.k = this.t.map((t, i) => { const a = this.t[Math.max(0, i - 2)], b = this.t[Math.min(n, i + 2)]; return clamp(angd(Math.atan2(b.x, b.z), Math.atan2(a.x, a.z)) / (this.st * 4), -.3, .3); });
    this.s = this.t.map(t => new THREE.Vector3().crossVectors(up, t).normalize()); this.u = this.t.map((t, i) => new THREE.Vector3().crossVectors(t, this.s[i])); // s zeigt nach links
    this.box = new THREE.Box3().setFromPoints(q).expandByScalar(3);
  }
  at(s, o = {}) { const f = clamp(s / this.st, 0, this.n - .001), i = f | 0, a = f - i, L = (A, k) => A[i][k] + (A[i + 1][k] - A[i][k]) * a; o.x = L(this.p, 'x'); o.y = L(this.p, 'y'); o.z = L(this.p, 'z'); o.tx = L(this.t, 'x'); o.ty = L(this.t, 'y'); o.tz = L(this.t, 'z'); o.sx = L(this.s, 'x'); o.sz = L(this.s, 'z'); o.ux = L(this.u, 'x'); o.uy = L(this.u, 'y'); o.uz = L(this.u, 'z'); o.k = lerp(this.k[i], this.k[i + 1], a); return o; }
  naechst(x, y, z) { if (!this.box.containsPoint(_v.set(x, y, z))) return null; let b = 1e9, bi = 0; for (let i = 0; i <= this.n; i++) { const p = this.p[i], d = (p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2; if (d < b) { b = d; bi = i; } } return { d: Math.sqrt(b), s: bi * this.st }; }
}
const _v = new THREE.Vector3();
/* Frei gebaute Geometrie mit Kacheltexturen: aT = u, v, Schicht; Farbe .5 = unverändert */
class Bauer {
  constructor() { this.P = []; this.T = []; this.C = []; this.I = []; }
  v(p, u, v, l, c = .5) { this.P.push(p.x, p.y, p.z); this.T.push(u, v, l); if (c.length) this.C.push(...c); else this.C.push(c, c, c); return this.P.length / 3 - 1; }
  quad(a, b, c, d) { this.I.push(a, b, c, a, c, d); }
  loft(pf, prof, l, c = .5, i0 = 0, i1 = pf.n, zu = true) { let L = null; for (let i = i0; i <= i1; i++) { const p = pf.p[i], s = pf.s[i], u = pf.u[i], R = prof.map(q => this.v({ x: p.x - s.x * q[0] + u.x * q[1], y: p.y - s.y * q[0] + u.y * q[1], z: p.z - s.z * q[0] + u.z * q[1] }, q[2], i * pf.st / 2, q[3] === undefined ? l : q[3], q[4] || c)); if (L) for (let k = 0; k < R.length - (zu ? 0 : 1); k++) { const m = (k + 1) % R.length; this.quad(L[k], R[k], R[m], L[m]); } L = R; } }
  rohr(a, b, r, l, n = 5, c = .5) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), t = B.clone().sub(A), len = t.length(); t.normalize(); const s = new THREE.Vector3(Math.abs(t.y) > .9 ? 1 : 0, Math.abs(t.y) > .9 ? 0 : 1, 0).cross(t).normalize(), u = t.clone().cross(s), q = []; for (let i = 0; i <= n; i++) { const w = i / n * TAU, o = s.clone().multiplyScalar(Math.cos(w) * r).addScaledVector(u, Math.sin(w) * r); q.push([this.v(o.clone().add(A), i / n * .5, 0, l, c), this.v(o.clone().add(B), i / n * .5, len / 2, l, c)]); } for (let i = 0; i < n; i++) this.quad(q[i][0], q[i + 1][0], q[i + 1][1], q[i][1]); }
  quader(x, y, z, w, h, d, l, c = .5) { const X = [x - w / 2, x + w / 2], Y = [y - h / 2, y + h / 2], Z = [z - d / 2, z + d / 2], f = (a, b, e, g, uu, vv) => this.quad(...[a, b, e, g].map((k, i) => this.v({ x: X[k[0]], y: Y[k[1]], z: Z[k[2]] }, [0, uu, uu, 0][i] / 2, [0, 0, vv, vv][i] / 2, l, c))); f([0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1], w, h); f([1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0], w, h); f([1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1], d, h); f([0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0], d, h); f([0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0], w, d); f([0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1], w, d); }
  dreieck(a, b, c, col) { const k = [a, b, c].map(p => this.v(p, .1, .1, 17, col)); this.I.push(k[0], k[1], k[2], k[0], k[2], k[1]); }
  geo() { const g = new THREE.BufferGeometry(), f = (k, a) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), 3)); f('position', this.P); f('aT', this.T); f('color', this.C); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.P.length).fill(.577), 3)); g.setIndex(this.I); return g; }
}

// ---------- Feste Modelle zusammenlegen, 48-m-Felder ----------
class Statik {
  constructor(S) { this.S = S; this.g = {}; this.L = new Map(); }
  geo(n) { return this.g[n] = this.g[n] || (() => { const g = unpackMesh(this.S.m[n]); return { p: g.attributes.position.array, uv: g.attributes.uv.array, i: g.index.array, h: this.S.m[n].bb[1][1] }; })(); }
  put(n, x, y, z, yaw = 0, s = 1, sy = s, sway = 0) { const k = Math.floor(x / 48) * 100 + Math.floor(z / 48); if (!this.L.has(k)) this.L.set(k, []); this.L.get(k).push([this.geo(n), x, y, z, Math.sin(yaw), Math.cos(yaw), s, sy, sway]); }
  build(scene, mat, shadow, up) {
    for (const L of this.L.values()) {
      let nv = 0, ni = 0; for (const [g] of L) { nv += g.p.length / 3; ni += g.i.length; } const P = new Float32Array(nv * 3), U = new Uint16Array(nv * 2), N = new Int8Array(nv * 4), A = new Float32Array(nv), I = new Uint32Array(ni); let v = 0, k = 0;
      for (const [g, x, y, z, sn, cs, s, sy, sw] of L) { for (let i = 0; i < g.i.length; i++) I[k++] = g.i[i] + v; U.set(g.uv, v * 2); for (let i = 0; i < g.p.length; i += 3) { const a = g.p[i] * s, b = g.p[i + 1], c = g.p[i + 2] * s; P[v * 3] = x + a * cs + c * sn; P[v * 3 + 1] = y + b * sy; P[v * 3 + 2] = z - a * sn + c * cs; A[v] = sw * Math.max(0, b / g.h - .2); v++; } }
      if (up) for (let i = 0; i < nv; i++) N[i * 4 + 1] = 127; else for (let i = 0; i < nv; i++) N[i * 4] = N[i * 4 + 1] = N[i * 4 + 2] = 73;
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(P, 3)); q.setAttribute('uv', new THREE.BufferAttribute(U, 2, true)); q.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); q.setAttribute('aS', new THREE.BufferAttribute(A, 1)); q.setIndex(new THREE.BufferAttribute(I, 1)); const m = new THREE.Mesh(q, mat); m.castShadow = shadow; m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m);
    }
  }
}
const WIND = 'transformed.x += sin(uT * 1.7 + position.x * .35 + position.z * .2) * aS; transformed.z += cos(uT * 1.3 + position.z * .3) * aS * .6;';

// ---------- Boden malen ----------
const SP = 8, SN = 1536;
function malen() {
  const R = seeded(9), T = new Float32Array(65536).map(() => R()), nz = (x, z) => { const i = Math.floor(x), j = Math.floor(z); let a = x - i, b = z - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const q = (i & 255) + ((j & 255) << 8), r = ((i + 1) & 255) + ((j & 255) << 8), s = (i & 255) + (((j + 1) & 255) << 8), t = ((i + 1) & 255) + (((j + 1) & 255) << 8); return (T[q] * (1 - a) + T[r] * a) * (1 - b) + (T[s] * (1 - a) + T[t] * a) * b; };
  W.nz = nz; const G = 193, DK = new Float32Array(G * G), SA = new Float32Array(G * G), D = new Uint8Array(SN * SN * 4), BY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { DK[j * G + i] = deckD(i - 96, j - 96); SA[j * G + i] = shapeD(SAND, i - 96, j - 96); }
  const bi = (A, x, z) => { const u = clamp(x + 96, 0, 191.99), v = clamp(z + 96, 0, 191.99), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * G + i; return (A[k] * (1 - a) + A[k + 1] * a) * (1 - b) + (A[k + G] * (1 - a) + A[k + G + 1] * a) * b; };
  for (let j = 0, k = 0; j < SN; j++) for (let i = 0; i < SN; i++, k += 4) {
    const x = (i + .5) / SP - 96, z = (j + .5) / SP - 96, e = T[(i * 7 + j * 131 + (i * j & 1023)) & 65535], n2 = nz(x * .55, z * .55), n12 = nz(x * .085 + 40, z * .085); let l = 0, s = 1, d = 99, b = null;
    if (x < 0) { if (x > -72 && x < -20 && z > -44 && z < 32) { b = BOWLS[0]; d = bowlD(b, x, z); } } else if (z > 0) { b = BOWLS[1]; d = bowlD(b, x, z); } else { b = BOWLS[2]; d = bowlD(b, x, z); }
    const dk = bi(DK, x, z), wob = (n2 - .5) * 1.1 + (e - .5) * .55;
    if (d < 0) {
      l = 5; if (b.k === 'r') { const u = Math.abs(((x - b.x + 3.2 + 64) % 6.4) - 3.2), w = Math.abs(z - b.z); if (d < -5 && ((u < .32 && w < b.hd - 6) || (u < .95 && Math.abs(w - b.hd + 6.3) < .32))) l = 6; if (d > -1.1 && d < -.6) l = 6; const m = Math.hypot(x - b.x, z - b.z); if (m < 4.6) l = m > 4.1 || m < 2.2 ? 6 : 8; s = 1 - .12 * sm(-6.5, -4.6, d) * sm(-3, -5, d); } else { if (d > -1.3 && d < -.8) l = 6; if (-rawHq(b, d) > 2.4 + (e - .5) * .5) l = 6; } s *= .96 + n2 * .08;
    } else if (d < .56) { l = 8; if (d > .47) s = .8; } else if (d < 1.0) l = 9; else if (dk + wob * .42 < 0) {
      l = 3; s = .95 + n12 * .1; if (d < 3 + n2 * 5 && n2 + (e - .5) * .25 > .47) { l = 4; } if (dk + wob * .42 > -.22) s *= .78;
      if (Math.abs(x - 2) < 27 && Math.abs(z - 2) < 21) { const m = Math.hypot(x, z); if (m > 7.2 && m < 7.7 || m > 6.1 && m < 6.4) l = 8; else if (m <= 6.1) l = 5 + (Math.floor((Math.atan2(z, x) / TAU + .5) * 12) & 1); }
    } else {
      const sa = bi(SA, x, z); if (sa + wob * .9 < 0) { l = 7; s = .96 + n12 * .1; if (sa + wob * .9 > -.25) s *= .86; } else {
        const f = nz(x * .16 + 90, z * .16 + 7), t = nz(x * .06 + 11, z * .06 + 60); l = f > .66 ? 1 : t + (e - .5) * .16 > .62 ? 2 : 0; s = .86 + n12 * .24 + (Math.floor((x + z * .35) / 5) & 1 ? .045 : -.03) + (n2 - .5) * .08; if (dk + wob * .42 < .4) s *= .84; if (sa + wob * .9 < .3) s *= .88; }
    }
    D[k] = l; D[k + 1] = clamp(Math.floor(s * 127 / 7 + BY[(i & 3) + (j & 3) * 4] / 16) * 7, 0, 255); D[k + 3] = 255;
  }
  return D;
}
const rawHq = (b, d) => -b.d * sm(0, b.w, -d);
const layerAt = (x, z) => W.splat[(clamp((z + 96) * SP | 0, 0, SN - 1) * SN + clamp((x + 96) * SP | 0, 0, SN - 1)) * 4];
function schatten(x0, x1, z0, z1, r = .9, k = .45) { const D = W.splat; for (let j = Math.max(0, (z0 - r + 96) * SP | 0); j < Math.min(SN, (z1 + r + 96) * SP); j++) for (let i = Math.max(0, (x0 - r + 96) * SP | 0); i < Math.min(SN, (x1 + r + 96) * SP); i++) { const x = (i + .5) / SP - 96, z = (j + .5) / SP - 96, d = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)); if (d < r) { const q = (j * SN + i) * 4 + 1, u = Math.round((1 - d / r) * 4 + ((i + j) & 1 ? .3 : -.3)) / 4; D[q] = D[q] * (1 - k * clamp(u, 0, 1)); } } }
function licht(x, z, r) { const D = W.splat; for (let j = Math.max(0, (z - r + 96) * SP | 0); j < Math.min(SN, (z + r + 96) * SP); j++) for (let i = Math.max(0, (x - r + 96) * SP | 0); i < Math.min(SN, (x + r + 96) * SP); i++) { const d = Math.hypot((i + .5) / SP - 96 - x, (j + .5) / SP - 96 - z) / r; if (d < 1) { const q = (j * SN + i) * 4 + 2; D[q] = Math.max(D[q], Math.round((1 - d) * (1 - d) * 12 + ((i + j) & 1 ? .22 : -.22)) / 12 * 255); } } }
function kachelArray(im, n) { const c = document.createElement('canvas'); c.width = 64; c.height = 64 * n; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const t = new THREE.DataArrayTexture(new Uint8Array(g.getImageData(0, 0, 64, 64 * n).data.buffer), 64, 64, n); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.generateMipmaps = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; }

const KTEX = pixTex(M_KACHELN.tex), HTEX = pixTex(M_KACHELN.himmel), GTEX = pixTex(M_GROSS.tex, { mip: true }), KLTEX = pixTex(M_KLEIN.tex, { mip: false }); HTEX.wrapS = THREE.RepeatWrapping; HTEX.colorSpace = THREE.NoColorSpace;
function baueWelt(scene) {
  const N = W.N, R = seeded(23), r2 = a => (R() * 2 - 1) * a, wahl = a => a[R() * a.length | 0]; W.H = new Float32Array((N + 1) ** 2);
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) W.H[j * (N + 1) + i] = rawH((i / N - .5) * W.size, (j / N - .5) * W.size);
  W.splat = malen(); W.arr = kachelArray(KTEX.image, M_KACHELN.n); const S = new Statik(M_GROSS), K = new Statik(M_KLEIN), B = new Bauer();
  const HALB = PI / 2, bb = (n, x, y, z, yaw, s) => { const [a, b] = M_GROSS.m[n].bb, c = Math.cos(yaw), q = Math.sin(yaw), X = [], Z = []; for (const i of [a[0], b[0]]) for (const k of [a[2], b[2]]) { X.push(x + (i * c + k * q) * s); Z.push(z + (-i * q + k * c) * s); } return { x0: Math.min(...X), x1: Math.max(...X), z0: Math.min(...Z), z1: Math.max(...Z), y0: y + a[1] * s, y1: y + b[1] * s }; };
  /* stellt ein Modell auf den Boden. o.k: Kollisionskiste, o.a: Bodenschatten */
  const stell = (n, x, z, yaw = 0, s = 1, o = {}) => { const y = o.y ?? terrain(x, z) + (o.dy || 0); S.put(n, x, y, z, yaw, s, s, o.wind || 0); const q = bb(n, x, y, z, yaw, s); if (o.k) solid({ ...q, ...(o.k === true ? {} : o.k) }); if (o.a !== 0) schatten(q.x0 + .1, q.x1 - .1, q.z0 + .1, q.z1 - .1, o.a || .7); return y; };
  const pad = (x, z, v, dx = 0, dz = 0) => { W.pads.push({ x, z, y: terrain(x, z), v, dx, dz, r: 1.75, t: 0 }); schatten(x - 1, x + 1, z - 1, z + 1, .9); };
  const zerbrich = (n, x, z, yaw, s = 1, hp = 1) => { const y = terrain(x, z), q = bb(n, x, y, z, yaw, s); W.breaks.push({ n, x, y, z, yaw, s, hp, r: Math.max(q.x1 - q.x0, q.z1 - q.z0) / 2, h: q.y1 - y }); schatten(q.x0 + .1, q.x1 - .1, q.z0 + .1, q.z1 - .1, .5); };
  const bogen = (x, y, z, vx, vy, vz, n, t0, dt) => { for (let i = 0; i < n; i++) { const t = t0 + i * dt; W.hoops.push({ x: x + vx * t, y: y + vy * t - 15 * t * t, z: z + vz * t, yaw: Math.atan2(vx, vz), pit: 0, t: 0 }); } };

  // Sprungturm am leeren Sportbecken
  const TX = -46, TZ = 29, TS = 1.25; S.put('turm', TX, 0, TZ, PI, TS); for (const q of [-1, 1]) kiste(TX + q * 1.75 * TS, TZ + 2.6 * TS, .9, 1.7, 0, 15, { tree: 1 }); schatten(TX - 2.7, TX + 2.7, TZ + 1.5, TZ + 6, 1.6);
  for (const [y, l] of [[3.6, 6.2], [7.6, 8.2], [12, 10.6]]) kiste(TX, TZ + (4.2 - l / 2) * TS, 4.6 * TS, l * TS, (y - .42) * TS, y * TS, { one: 1 });
  pad(-38, 31.5, 20.5); pad(-54, 31.5, 32.5); for (let i = 0; i < 5; i++) if (i !== 2) stell('startblock', -46 + (i - 2) * 6.4, -37.7, 0, 1, { k: true });
  for (const [x, z, y] of [[-65.2, -20, HALB], [-65.2, 10, HALB], [-26.8, -26, -HALB], [-26.8, 16, -HALB]]) stell('leiter', x, z, y + PI, 1, { a: 0 });
  // Rutschenturm: rosa Schlange zum Planschbecken, türkise Kamikaze zur Mitte
  const RX = -14, RZ = -62, RH = 13; for (const a of [-1, 1]) for (const b of [-1, 1]) { B.rohr([RX + a * 2.5, -.3, RZ + b * 2.5], [RX + a * 2.5, RH + 3.4, RZ + b * 2.5], .22, 14, 6); for (let h = 0; h < 3; h++) { B.rohr([RX + a * 2.5, h * 4.2 + .3, RZ - b * 2.5], [RX + a * 2.5, h * 4.2 + 4.2, RZ + b * 2.5], .08, 13, 4); B.rohr([RX - b * 2.5, h * 4.2 + .3, RZ + a * 2.5], [RX + b * 2.5, h * 4.2 + 4.2, RZ + a * 2.5], .08, 13, 4); } }
  B.quader(RX, RH - .2, RZ, 6, .4, 6, 10); kiste(RX, RZ, 6, 6, RH - .4, RH, { one: 1 }); schatten(RX - 2.6, RX + 2.6, RZ - 2.6, RZ + 2.6, 1.6, .5); S.put('schirm3', RX, RH + 2.6, RZ, .39, 1.75, 1.3); for (const [a, b, c, d] of [[-3, -3, 3, -3], [-3, -3, -3, 3]]) { B.rohr([RX + a, RH + 1, RZ + b], [RX + c, RH + 1, RZ + d], .06, 13, 4); B.rohr([RX + a, RH + .5, RZ + b], [RX + c, RH + .5, RZ + d], .05, 13, 4); }
  const U = (l, R0 = 1.35) => { const q = []; for (let i = 0; i <= 8; i++) { const a = (i / 8 * 2 - 1) * 1.72; q.push([Math.sin(a) * R0, R0 - Math.cos(a) * R0, i / 8 * 2, l, .5]); } const ro = R0 + .13; for (let i = 6; i >= 0; i--) { const a = (i / 6 * 2 - 1) * 1.72; q.push([Math.sin(a) * ro, R0 - Math.cos(a) * ro, i / 6 * 2 + .2, l, .4]); } return q; };
  const rutsche = (P, l, name) => { const pf = new Pfad(P, { art: 'rutsche', r: 1.35, l, name }); B.loft(pf, U(l), l); W.rails.push(pf); for (let i = 9; i < pf.n - 5; i += 11) { const p = pf.p[i], t = terrain(p.x, p.z); if (p.y - t > 1.2 && !pf.p.some((q, k) => Math.abs(k - i) > 12 && Math.hypot(q.x - p.x, q.z - p.z) < 1.9 && q.y < p.y)) { B.rohr([p.x, t - .3, p.z], [p.x, p.y - .1, p.z], .17, 13, 6); kiste(p.x, p.z, .5, .5, t - 1, p.y - 1, { tree: 1 }); schatten(p.x, p.x, p.z, p.z, .8); } } return pf; };
  rutsche([[-10.8, RH, -62], [-3, 12.4, -61.4], [6, 11.3, -64], [10, 10.2, -71.5], [5, 9.1, -79], [-4, 8, -79.5], [-9, 6.9, -73], [-4.5, 5.7, -66], [5, 4.5, -57.5], [15, 3.1, -51], [21, 1.6, -49.4], [25.4, .75, -48.8], [28.5, .75, -48.4]], 11, 'Rosa Schlange');
  rutsche([[-14, RH, -58.8], [-14, 12.6, -56], [-14, 9.6, -50.5], [-14, 5.2, -44], [-14, 2, -37.6], [-14, .75, -32], [-14, 1.2, -27.4], [-14, 3, -23.6]], 12, 'Kamikaze'); pad(-20, -62, 30.5); pad(-7, -55.5, 30.5); bogen(-14, 3.4, -22, 0, 12, 22, 4, .16, .19);
  // Seile: Schwimmleinen, Seilbahn, Wimpelketten, Geländer
  const seil = (P, o = {}) => { const pf = new Pfad(P, { haengt: 0, ...o }), r = o.dick || .07, q = []; for (let i = 0; i < 6; i++) q.push([Math.cos(-i / 6 * TAU) * r, Math.sin(-i / 6 * TAU) * r, i / 6 * .5]); B.loft(pf, q, o.l ?? 14); W.rails.push(pf); if (o.pf) for (const p of P) B.rohr([p[0], terrain(p[0], p[2]) - .3, p[2]], [p[0], p[1] + .25, p[2]], .11, 14, 6); return pf; };
  const wimpel = pf => { const F = [0xff3f52, 0xffc928, 0x2f8ff0, 0xff6fae, 0x22c3c9, 0xffffff].map(h => new THREE.Color(h)).map(c => [c.r / 2, c.g / 2, c.b / 2]); for (let i = 2, k = 0; i < pf.n - 1; i += 2, k++) { const a = pf.p[i], b = pf.p[i + 1]; B.dreieck({ x: a.x, y: a.y - .05, z: a.z }, { x: b.x, y: b.y - .05, z: b.z }, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - .75, z: (a.z + b.z) / 2 }, F[k % 6]); } };
  seil([[24, -.95, 41], [38, -.95, 33.5], [52, -.95, 24]], { dick: .17, name: 'Schwimmleine' }); seil([[42, -.95, 57], [54, -.95, 44], [68, -.95, 34]], { dick: .17, name: 'Schwimmleine' });
  seil([[-42.5, 17.4, 24], [-24, 10.6, 16], [-7, 5.6, 7]], { haengt: 1.4, l: 13, dick: .06, name: 'Seilbahn' }); B.rohr([-7, 0, 7], [-7, 5.9, 7], .16, 14, 6); kiste(-7, 7, .6, .6, 0, 5.6, { tree: 1 }); B.rohr([-42.5, 15, 24], [-42.5, 17.7, 24], .1, 14, 5);
  wimpel(seil([[14, 6.3, 29], [22, 5, 10], [27, 4.2, 1]], { haengt: .9, l: 13, dick: .05, pf: 1, name: 'Wimpelkette' })); wimpel(seil([[-18, 4.6, 24], [-9, 5.2, 27], [1, 6.3, 30]], { haengt: .7, l: 13, dick: .05, pf: 1, name: 'Wimpelkette' })); wimpel(seil([[24, 4.8, -16], [14, 5.2, -21], [0, 4.6, -23]], { haengt: .8, l: 13, dick: .05, pf: 1, name: 'Wimpelkette' }));
  const gel = P => { const pf = seil(P, { l: 13, dick: .08, name: 'Geländer' }); for (let i = 0; i <= pf.n; i += 4) { const p = pf.p[i]; B.rohr([p.x, terrain(p.x, p.z) - .2, p.z], [p.x, p.y, p.z], .06, 13, 4); } }; gel([[-66.6, 1.05, 20], [-66.6, 1.05, -8], [-66.6, 1.05, -32]]); gel([[-60, 1.05, -39.2], [-46, 1.05, -39.6], [-32, 1.05, -39.2]]); gel([[62, 1.05, -48], [59.5, 1.05, -58], [52, 1.05, -66.2], [41, 1.05, -69.5]]);
  bogen(-46, 15.4, 20, 0, 6, -13, 4, .2, .24); bogen(-54, 1, 31.5, 0, 32.5, 0, 1, .7, 0); bogen(-20, 1, -62, 0, 30.5, 0, 1, .7, 0);

  // Kiosk, Kabinen, Eingang
  { const s = 1.5, x = 7, z = 32; S.put('kiosk', x, 0, z, PI, s); kiste(x, z, 9.6, 6, 0, 4.4); kiste(x, z, 10.7, 7.2, 4.5, 4.83, { one: 1 }); kiste(x - 3, z + .9, 2.4, 1.9, 4.83, 6.8); schatten(x - 4.8, x + 4.8, z - 4, z + 3, 1.6, .5); pad(-1.5, 35.5, 19); }
  for (const [x, z, y] of [[29, -5, 1], [-20, 20, 0], [4, -23.5, 2], [68, 10, 3], [-38, -80, 0], [-82, 34, 1]]) { const q = y * HALB; const h = stell('kabinen0', x, z, q, 1.1, { dy: -.1, a: 1.2 }); const v = y % 2; kiste(x, z, v ? 2.4 : 14.4, v ? 14.4 : 2.4, h, h + 3.15); kiste(x, z, v ? 1.2 : 14.6, v ? 14.6 : 1.2, h + 3, h + 3.75, { one: 1 }); }
  { const x = -33, z = 80; stell('eingang', x, z, 0, 1.25, { a: 1.4 }); for (const q of [-1, 1]) kiste(x + q * 6.5, z, 6.2, 5.6, 0, 5.4); kiste(x, z + 1, 11.6, .6, 5.6, 9.2); }
  // Aufsicht, Uhr, Lampen, Schilder
  for (const [x, z, y] of [[-23.4, -8, -HALB], [16.5, 41, HALB + .001], [66.5, 25, -HALB], [-69.8, -22, HALB]]) { stell('hochstuhl', x, z, y, 1.25); const t = terrain(x, z); kiste(x, z, 2.5, 2.5, t + 3.6, t + 3.95, { one: 1 }); }
  stell('uhr', 17, 14, -2.4, 1.2, { a: .5 }); stell('uhr', -28, 34, 2.2, 1.2, { a: .5 });
  for (const [x, z] of [[-11, 15], [13, -13], [-13, -13], [13, 17], [-27.6, 4], [-27.6, -28], [-70, -6], [-70, 24], [26, -28], [56, -34], [62, 2], [20, 20], [30, 56], [73, 57], [-36, 60], [-28, 70], [-4, -48], [-24, -48], [16, -66], [72, -34]]) { stell('lampe', x, z, 0, 1.15, { a: .5 }); const y = terrain(x, z); W.lamps.push([x, y + 5.4, z]); licht(x, z, 9.5); kiste(x, z, .4, .4, y, y + 5, { tree: 1 }); }
  [[-24.8, 8, 1.4, 0], [15, 27, -.4, 1], [28.5, 14, .5, 2], [-41, 25.8, 2.8, 3], [22, -34, .3, 1], [-68.6, 2, 1.5, 0], [24, 52, .4, 2], [-8, -26, .2, 3]].forEach(([x, z, y, i]) => stell('schild' + i, x, z, y, 1.15, { a: .35 }));
  // Planschbecken, Spielwiese, Strand
  S.put('pilz', 40, -.3, -48, .2, 1.35); kiste(40, -48, 5.4, 5.4, 4, 5, { one: 1, bounce: 19 }); kiste(40, -48, .9, .9, -2, 3.9, { tree: 1 }); { const x = 43, z = -29.6; stell('elefant', x, z, PI, 1.35); kiste(x, z + .5, 2.4, 4.4, 0, 3.9); solid({ x0: x - .95, x1: x + .95, z0: z - 6, z1: z - 1.7, y0: 0, y1: 3.2, ax: 'z', h0: .55, h1: 3.2, rutsch: 1 }); }
  stell('netz', 77, 27, 0, 1.1, { a: 0 }); for (const [x, z, y] of [[-14, 42, .3], [-19, 47, 1.2], [58, -22, .8]]) stell('tischtennis', x, z, y, 1.15, { k: { one: 1 } }); for (const [x, z, y] of [[-10, 20, 2.4], [25, 6, -1.1], [-24, -40, .6], [70, 18, -1.8]]) stell('eiswagen', x, z, y, 1.15, { k: true });
  for (const [x, z, y] of [[72, 44, -2.2], [76, 40, -1.9], [66, 62, -2.6], [61, 67, -3], [74, 49, -2.4], [55, 69, 3]]) stell('strandkorb', x, z, y, 1.2, { k: { one: 1 } });
  for (const [x, z, y] of [[-10, 9.5, 2.4], [10, 10, -2.4], [-10, -9.5, .7], [10, -9.5, -.7], [-25.6, -18, -1.57], [18, 36, .6], [30, -31, .3], [60, -40, -.9], [-46, 38, 3.14], [-64, 38, 2.6]]) stell('bank', x, z, y, 1.1, { a: .4 });
  // Hüpfschirme mit Liegen
  [[-13, 8], [15, 11], [-14, -9], [16, -13], [-24, 40], [-6, 47], [16, 45], [58, -30], [26, -38], [24, 64], [70, 58], [-78, 14], [-76, -14], [-46, 56], [82, 34], [62, -62], [2, -40], [-52, -48], [-54, 66], [76, 52], [-74, 52], [80, 66], [10, 60], [-28, -72], [72, -20]].forEach(([x, z], i) => { const y = stell('schirm' + i % 5, x, z, R() * 3, 1.12); kiste(x, z, 4.2, 4.2, y + 2.9, y + 3.75, { one: 1, bounce: 17.5 }); for (const s of [-1, 1]) { const a = R() * TAU, px = x + s * 2, pz = z + r2(.6); if (deckD(px, pz) < -1 || R() < .5) zerbrich('liege' + (i % 3), px, pz, a, 1.1); else stell('tuch' + (R() * 6 | 0), px, pz, a, 1.1, { a: 0, dy: .02 }); } });
  for (const [x, z] of [[71, 34], [71.5, 39.5], [78, 36], [66, 60], [58, 65], [80, 22], [74, 31], [23, -47], [53, -63], [49, -66], [23, -38.5], [73, 54]]) zerbrich('sandburg', x, z, R() * 3, .8 + R() * .5, 1);
  for (const [x, z] of [[0, 27], [1.4, 26.4], [13.5, 27.5], [-11, 24], [28, 5], [-22, -36], [-20, 44], [58, -26], [66, 16], [20, 58], [-40, 74], [-28, -82], [62, 70], [-12, -56], [-80, 26]]) zerbrich('kasten', x, z, R() * 3, 1.25, 1);
  for (const [x, z] of [[-9, 12], [12, 8], [-8, -12], [9, -11], [-26, -2], [-26, 28], [18, -30], [21, 10], [58, 0], [-34, 52], [32, 62], [-22, -54], [70, -38], [-68, 40]]) zerbrich('muell', x, z, R() * 6, 1.2, 1);
  pad(24, 3, 17); pad(46, -29, 24); pad(60, 66, 27); pad(-72, 34, 27); pad(18, 62, 24); pad(74, -30, 25); pad(-80, -50, 25); pad(-46, 22.5, 26, 0, -7); pad(-46, -34, 26, 0, 7);
  // Bäume, Büsche, Wiese
  let n = 0; for (let i = 0; i < 900 && n < 74; i++) { const x = r2(87), z = r2(87); if (BOWLS.some(b => bowlD(b, x, z) < 7) || Math.hypot(x, z) < 34 || deckD(x, z) < 1.6 || !freeSpot(x, z, 3) || W.rails.some(r => r.p.some((p, k) => k % 3 === 0 && Math.hypot(p.x - x, p.z - z) < 4)) || W.breaks.some(b => Math.hypot(b.x - x, b.z - z) < 2.4) || W.hoops.some(b => Math.hypot(b.x - x, b.z - z) < 4)) continue; n++; const sd = shapeD(SAND, x, z) < 7, s = .85 + R() * .5, m = sd ? 'palme' : R() < .2 ? 'pappel' : 'baum' + (R() * 3 | 0), y = stell(m, x, z, R() * TAU, s, { dy: -.15, a: 0, wind: m === 'palme' ? .16 : .09 }); schatten(x - .2, x + .2, z - .2, z + .2, 1.6, .4); kiste(x, z, .9, .9, y, y + 6, { tree: 1 }); }
  for (const [x, z] of [[21, -41], [55, -70], [82, 44], [60, 22], [23, -53], [84, 18], [72, 66], [58, -58]]) { const y = stell('palme', x, z, R() * TAU, 1 + R() * .3, { dy: -.1, a: 0, wind: .16 }); schatten(x, x, z, z, 1.4, .4); kiste(x, z, .8, .8, y, y + 5, { tree: 1 }); }
  for (let i = 0, k = 0; i < 700 && k < 70; i++) { const x = r2(86), z = r2(86), d = deckD(x, z); if (d < .7 || (d > 3 && R() < .7) || !freeSpot(x, z, 1) || layerAt(x, z) > 2) continue; k++; stell('busch' + (R() * 3 | 0), x, z, R() * TAU, .8 + R() * .7, { a: .4, wind: .03 }); }
  for (let i = 0, k = 0; i < 6000 && k < 1900; i++) { const x = r2(88), z = r2(88), l = layerAt(x, z); if (l > 2 || (W.nz(x * .12 + 5, z * .12) < .42 && R() < .8)) continue; k++; if (k % 3) { const bl = l === 1 && R() < .5; R(); R(); if (!bl) R(); continue; } if (l === 1 && R() < .5) K.put('blume', x, terrain(x, z) - .03, z, R() * TAU, .9 + R() * .5, 1, .1); else K.put('buschel', x, terrain(x, z) - .03, z, R() * TAU, .8 + R() * .7, .7 + R() * .6, .12); }
  // Hecke und Stadt dahinter
  for (let i = -92; i <= 92; i += 4) for (const s of [-1, 1]) { if (!(s > 0 && Math.abs(i + 33) < 9)) S.put('hecke', i, 5.1 + R() * .5, s * 92.6, (R() < .5) * PI, 1, .9 + R() * .25); S.put('hecke', s * 92.6, 5.1 + R() * .5, i, HALB + (R() < .5) * PI, 1, .9 + R() * .25); }
  const HZ = (a, r) => 4.5 + sm(100, 240, r) * (16 + 12 * Math.sin(a * 3 + 1) + 7 * Math.sin(a * 7)); for (let i = 0; i < 46; i++) { const a = i * TAU / 46 + r2(.04), r = 122 + R() * 26, x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.max(Math.abs(x), Math.abs(z)) < 104) continue; const y = HZ(a, r) - .6; if (i % 3 === 1) S.put('haus' + (R() * 3 | 0), x, y, z, Math.round(Math.atan2(-x, -z) / .4) * .4, 1.5); else S.put(R() < .4 ? 'pappel' : 'baum' + (R() * 3 | 0), x, y - .5, z, R() * TAU, 1.8 + R() * .8, 1.8 + R() * .8); } S.put('kirche', -72, HZ(3.6, 150) - 1, -128, .5, 1.35); S.put('haus2', 118, 6, -98, -.8, 1.6);

  // Netze bauen
  const uA = { value: W.arr }, uS = { value: null }, sp = new THREE.DataTexture(W.splat, SN, SN, THREE.RGBAFormat); sp.needsUpdate = true; uS.value = sp; W.uN = { value: 0 }; W.uP = { value: new THREE.Vector3() }; W.uC = { value: new THREE.Vector3() };
  W.gmat = ps1(new THREE.MeshLambertMaterial({ flatShading: true }), { key: 'boden', head: ['varying vec3 vW;\n', 'precision highp sampler2DArray; uniform sampler2DArray uArr; uniform sampler2D uS; uniform float uN; uniform vec3 uP; varying vec3 vW;\n'], begin: 'vW = position;', uniforms: { uArr: uA, uS, uN: W.uN, uP: W.uP }, color: 'ivec2 ti = ivec2(floor((vW.xz + 96.) * 8.)); vec3 sp = ti.x < 0 || ti.y < 0 || ti.x > 1535 || ti.y > 1535 ? vec3(0., .5, 0.) : texelFetch(uS, ti, 0).rgb; diffuseColor.rgb *= texture(uArr, vec3(vW.xz * .5, floor(sp.r * 255. + .5))).rgb * sp.g * 2.; vec2 hp = (floor(vW.xz * 8.) + .5) / 8. - uP.xz; diffuseColor.rgb *= 1. + uN * (sp.b * vec3(4.6, 3.3, 1.5) + vec3(.9, 1., 1.2) * floor(12. * max(0., 1. - length(hp) / 13.) + mod(float(ti.x + ti.y), 2.) * .4) / 12.);' });
  const Q = 40, m = (N + 1); W.ground = new THREE.Group(); for (let cj = 0; cj < N; cj += Q) for (let ci = 0; ci < N; ci += Q) { const P = new Float32Array((Q + 1) ** 2 * 3), I = []; for (let j = 0, k = 0; j <= Q; j++) for (let i = 0; i <= Q; i++, k += 3) { P[k] = ((ci + i) / N - .5) * W.size; P[k + 1] = W.H[(cj + j) * m + ci + i]; P[k + 2] = ((cj + j) / N - .5) * W.size; if (i < Q && j < Q) { const a = j * (Q + 1) + i, b = a + 1, c = a + Q + 1, d = c + 1; I.push(a, c, b, b, c, d); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(P.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(I); const q = new THREE.Mesh(g, W.gmat); q.receiveShadow = true; W.ground.add(q); }
  { const P = [], I = [], RR = [90, 100, 125, 160, 210, 270], A = 56; RR.forEach((r, j) => { for (let i = 0; i <= A; i++) { const a = i / A * TAU, c = Math.cos(a), s = Math.sin(a), k = j ? 1 : 1 / Math.max(Math.abs(c), Math.abs(s)) * (94 / 90), q = j === 1 ? Math.max(r, 95 / Math.max(Math.abs(c), Math.abs(s))) : r * k; P.push(c * q, j ? HZ(a, r) : 5.2, s * q); if (j && i) { const e = j * (A + 1) + i; I.push(e, e - 1, e - A - 2, e, e - A - 2, e - A - 1); } } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(I); const mt = W.gmat; const q = new THREE.Mesh(g, mt); q.material.side = THREE.DoubleSide; W.ground.add(q); } scene.add(W.ground);
  const GUCK = { head: ['attribute float aS; varying vec3 vL;\n', 'uniform vec3 uP, uC; varying vec3 vL;\n'], begin: WIND + ' vL = transformed;', uniforms: { uP: W.uP, uC: W.uC }, color: '{ vec3 ga = uP + vec3(0., 1., 0.) - uC; float gl = length(ga); ga /= gl; vec3 gw = vL - uC; float gt = dot(gw, ga); vec2 pg = mod(floor(gl_FragCoord.xy / 2.), 2.); float gd = (pg.x + pg.y * 2. - 2. * pg.x * pg.y) / 3.; if ((gt < gl - 1.3 && length(gw - ga * gt) < (.45 + 1.15 * max(0., gt) / gl) * (.72 + .28 * gd)) || length(gw) < 3.4 + gd * 1.1) discard; }' };
  W.smat = lambert({ map: GTEX, alphaTest: .5 }, { key: 'stat', ...GUCK }); S.build(scene, W.smat, true); W.kmat = ps1(new THREE.MeshLambertMaterial({ map: KLTEX, alphaTest: .5 }), { key: 'gras', ...GUCK }); K.build(scene, W.kmat, false, true);
  W.bmat = lambert({ vertexColors: true }, { arr: W.arr }); const bm = new THREE.Mesh(B.geo(), W.bmat); bm.castShadow = bm.receiveShadow = true; scene.add(bm);
  // Zerbrechliches
  const all = {}; for (const b of W.breaks) (all[b.n] = all[b.n] || []).push(b); W.bs = Object.entries(all).map(([k, L]) => ({ L, h: new Schar(scene, M_GROSS.m[k], L.length, { map: GTEX, tint: false }) }));
  W.padH = new Schar(scene, M_GROSS.m.trampolin, W.pads.length, { map: GTEX, tint: false }); W.hoopH = new Schar(scene, M_KLEIN.m.ring_, W.hoops.length, { map: KLTEX }); for (const q of [...W.bs.map(b => b.h), W.padH]) q.m.receiveShadow = true;

  // Wasser auf dem Raster des Geländes: Tiefe je Eckpunkt ergibt Ufer und Schaum
  { const P = [], A = [], I = [], id = new Map(); for (const b of BOWLS) if (b.water !== undefined) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const C = [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]], X = C.map(c => (c[0] / N - .5) * W.size), Z = C.map(c => (c[1] / N - .5) * W.size), h = C.map(c => W.H[c[1] * m + c[0]]); if (Math.min(...h) > b.water || Math.min(...C.map((c, q) => bowlD(b, X[q], Z[q]))) > 0) continue; const v = C.map((c, q) => { const k = c[1] * m + c[0]; if (!id.has(k)) { id.set(k, P.length / 3); P.push(X[q], b.water, Z[q]); A.push(b.water - h[q]); } return id.get(k); }); I.push(v[0], v[2], v[1], v[1], v[2], v[3]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(A, 1)); g.setIndex(I); W.uW = { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, c: { value: new THREE.Color() } };
    W.wmat = ps1(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }), { key: 'wasser', head: ['attribute float aD; varying float vD; varying vec3 vW;\n', 'uniform float uT; uniform vec4 uR[8]; uniform vec3 wa, wb, wc; varying float vD; varying vec3 vW;\n'], begin: 'vD = aD; vW = position;', uniforms: { uR: { value: W.rip }, wa: W.uW.a, wb: W.uW.b, wc: W.uW.c },
      color: `vec2 w = floor(vW.xz * 8.) / 8.; float t = floor(uT * 12.) / 12.; if (vD < 0.) discard; vec2 q = w * .62 + .45 * vec2(sin(w.y * .8 + t * .9) + .5 * sin(w.y * 2.3 - t), cos(w.x * .7 - t * .8) + .5 * cos(w.x * 2.1 + t)); float k = min(abs(sin(q.x * 1.9 + sin(q.y * 1.6 + t * .5) * 1.1)), abs(sin(q.y * 2.1 + sin(q.x * 1.7 - t * .4) * 1.2)));
      vec2 pd = mod(floor(vW.xz * 8.), 2.); float dt = (pd.x + pd.y * 2. - 2. * pd.x * pd.y) / 3. - .5; float dp = floor(clamp(vD / 3., 0., 1.) * 5. + dt * .8 + .5) / 5.; vec3 co = mix(wa, wb, dp); float al = mix(.5, .84, dp); float li = k < .075 ? 1. : k < .16 ? .4 : 0.; co = mix(co, wc, li * .75); al = mix(al, .92, li * .7);
      float fo = .16 + .07 * sin(w.x * 1.7 + t * 2.) + .06 * sin(w.y * 2.3 - t * 1.6); if (vD < fo || (vD < fo + .3 && vD > fo + .2 && dt > -.2)) { co = wc; al = .95; }
      for (int i = 0; i < 8; i++) { float a = uT - uR[i].z; if (a > 0. && a < 1.6) { float d = length(w - uR[i].xy), r = a * (3.5 + uR[i].w * 5.); if (abs(d - r) < .13 + .3 * uR[i].w * (1. - a / 1.6) || (uR[i].w > .5 && abs(d - r * .62) < .14)) { if (a < .9 || dt > 0.) { co = wc; al = .95; } } else if (d < r && a < .5) { co = mix(co, wc, .35); } } }
      if (fract(sin(dot(w, vec2(12.98, 78.2)) + floor(uT * 3.)) * 4375.5) > .9975) { co = vec3(1.); al = 1.; } diffuseColor = vec4(co, al);` }); W.wmat.side = THREE.DoubleSide; const wm = new THREE.Mesh(g, W.wmat); wm.renderOrder = 1; scene.add(wm); }

  // Himmel
  W.sky = {}; for (const k of ['a', 'b', 'cl', 'cs', 'su']) W.sky[k] = { value: new THREE.Color() }; W.sky.s = { value: new THREE.Vector3() }; W.sky.n = W.uN; W.sky.uT = PS1.time; W.sky.map = { value: HTEX };
  W.skyM = new THREE.Mesh(new THREE.SphereGeometry(420, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: W.sky, vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `uniform vec3 a, b, cl, cs, su, s; uniform float n, uT; uniform sampler2D map; varying vec3 d;
    void main() { vec3 v = normalize(d); vec2 pp = mod(floor(gl_FragCoord.xy / 2.), 2.); float dt = (pp.x + pp.y * 2. - 2. * pp.x * pp.y) / 3. - .5; float el = asin(clamp(v.y, -1., 1.)); vec3 o = mix(b, a, floor(smoothstep(-.02, .85, el) * 14. + dt + .5) / 14.);
      vec3 z = normalize(s), x = normalize(cross(vec3(0., 1., 0.), z)), y = cross(z, x); float f = dot(v, z); vec2 q = floor(vec2(dot(v, x), dot(v, y)) / max(f, .01) * 150.) / 150.; float r = f > 0. ? length(q) : 9.;
      if (n > .5) { vec2 g = floor(vec2(atan(v.z, v.x) * 90. * max(.3, cos(el)), el * 90.)); float h = fract(sin(dot(g, vec2(127.1, 311.7))) * 43758.5); if (h > .9965 && el > .05) o += vec3(.55, .6, .75) * step(.3, fract(h * 977. + uT * .15)); if (r < .085) o = length(q - vec2(.035, .02)) < .07 ? mix(o, su, .12) : su; else o += su * .16 * floor(smoothstep(.34, .08, r) * 4. + dt + .5) / 4.; }
      else { if (r < .062) o = vec3(1., .99, .9); else o += su * .5 * floor(smoothstep(.42, .06, r) * 5. + dt + .5) / 5.; }
      vec4 c = texture2D(map, vec2(atan(v.z, v.x) / 3.14159265 + uT * .0011, (el + .015) / .62)); if (el > -.015 && el < .6 && c.g > .5) o = mix(cs, cl, c.r) ; o = mix(o, b, floor(smoothstep(.16, -.02, el) * 6. + dt + .5) / 6. * .75); gl_FragColor = vec4(o, 1.);
      #include <colorspace_fragment>
      gl_FragColor.rgb = floor(gl_FragColor.rgb * 31. + (dt + .5) * .75 + .12) / 31.; }` })); W.skyM.renderOrder = -9; W.skyM.frustumCulled = false; scene.add(W.skyM);
  // Lampenschein bei Nacht
  { const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d'); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const r = Math.hypot(x - 7.5, y - 7.5) / 8, q = Math.round(clamp(1 - r, 0, 1) ** 1.6 * 5 + ((x + y) & 1 ? .25 : -.25)) / 5; g.fillStyle = `rgba(255,255,255,${clamp(q, 0, 1)})`; g.fillRect(x, y, 1, 1); } const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; W.glowT = t; const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(W.lamps.flat(), 3)); W.glow = new THREE.Points(G, new THREE.PointsMaterial({ map: t, size: 5.5, color: 0xffd98a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .75 })); W.glow.visible = false; scene.add(W.glow); }
  W.sun = new THREE.DirectionalLight(0xffffff, 3); W.sun.castShadow = true; W.sun.shadow.mapSize.set(1024, 1024); const sc = W.sun.shadow.camera; sc.left = sc.bottom = -100; sc.right = sc.top = 100; sc.near = 1; sc.far = 330; W.sun.shadow.normalBias = .25; W.sun.shadow.bias = -.0008; scene.add(W.sun); W.hemi = new THREE.HemisphereLight(0xffffff, 0x88aa77, 1.6); scene.add(W.hemi); scene.fog = new THREE.Fog(0xffffff, 40, 190);
}
const welle = (x, z, s = .3) => { W.rip[W.ripI].set(x, z, PS1.time.value, s); W.ripI = (W.ripI + 1) & 7; };
const LICHT = [
  { top: 0x2a86ee, bot: 0xbfeaff, cl: 0xffffff, cs: 0x93bfe6, sun: 0xfff0c8, si: 3.0, dir: [60, 95, 48], hs: 0xdcefff, hg: 0xb7b98c, hi: 1.9, fog: 0xbfe6f8, wa: 0x4fe0ea, wb: 0x1577d8, wc: 0xf2ffff, n: 0 },
  { top: 0x4a3f9e, bot: 0xffb069, cl: 0xffd9a0, cs: 0xb7588a, sun: 0xffa24a, si: 3.4, dir: [-90, 42, 34], hs: 0xffcdb8, hg: 0xa07a8a, hi: 1.75, fog: 0xf5a878, wa: 0xf7a48a, wb: 0x7a3f9e, wc: 0xfff0c8, n: 0 },
  { top: 0x070c2e, bot: 0x31479a, cl: 0x6b82cc, cs: 0x222e6c, sun: 0xbfd0ff, si: 1.5, dir: [-50, 80, -64], hs: 0x8fa4f0, hg: 0x4a5590, hi: 1.55, fog: 0x26367c, wa: 0x3ff0e0, wb: 0x1565d0, wc: 0xd8fff8, n: 1 }];
// Stimmungen, die weich über das Rundenlicht gemischt werden: b = Boss (Himmel zieht zu), a = Nachspielzeit (alles glüht rot)
const LBOSS = [
  { top: 0x27408f, bot: 0x93add8, cl: 0xb4c3e4, cs: 0x4f6098, sun: 0xffdf9e, hs: 0xb4c4ee, hg: 0x8f8f86, fog: 0x90a8d0 },
  { top: 0x24124a, bot: 0xd9542f, cl: 0xe89a7a, cs: 0x6a2a5a, sun: 0xff8a3a, hs: 0xe8a8a8, hg: 0x7a5a70, fog: 0xc9623f },
  { top: 0x0a0520, bot: 0x2a6474, cl: 0x4f8494, cs: 0x182a4c, sun: 0xb0f4ff, hs: 0x80c4d0, hg: 0x3e4e78, fog: 0x1e4358 }],
  LALARM = { top: 0x7a1f3c, bot: 0xff8a5a, cl: 0xffc0a0, cs: 0xa03a50, sun: 0xff9a60, hs: 0xffb8a8, hg: 0xa0706a, fog: 0xe8805f }, LM = { a: 0, b: 0 }, _lc = new THREE.Color();
function stimmung(scene, i, a, b) {
  if (Math.abs(a - LM.a) + Math.abs(b - LM.b) < .003) return; LM.a = a; LM.b = b; const s = LICHT[i], B = LBOSS[i], q = W.sky, m = (z, k) => { z.set(s[k]); if (b > .004) z.lerp(_lc.set(B[k]), b); if (a > .004) z.lerp(_lc.set(LALARM[k]), a * (i === 2 ? .5 : .72)); };
  m(q.a.value, 'top'); m(q.b.value, 'bot'); m(q.cl.value, 'cl'); m(q.cs.value, 'cs'); m(q.su.value, 'sun'); m(scene.fog.color, 'fog'); m(W.sun.color, 'sun'); m(W.hemi.color, 'hs'); m(W.hemi.groundColor, 'hg');
}
function lichtAn(scene, renderer, i) {
  LM.a = LM.b = 0;
  const s = LICHT[i], q = W.sky; q.a.value.set(s.top); q.b.value.set(s.bot); q.cl.value.set(s.cl); q.cs.value.set(s.cs); q.su.value.set(s.sun); q.s.value.set(...s.dir).normalize(); W.uN.value = s.n; scene.fog.color.set(s.fog);
  W.sun.color.set(s.sun); W.sun.intensity = s.si; W.sun.position.set(...s.dir).normalize().multiplyScalar(160); W.hemi.color.set(s.hs); W.hemi.groundColor.set(s.hg); W.hemi.intensity = s.hi; W.uW.a.value.set(s.wa); W.uW.b.value.set(s.wb); W.uW.c.value.set(s.wc); W.glow.visible = !!s.n; renderer.shadowMap.needsUpdate = true;
}
function weltStep(dt, cam) {
  W.skyM.position.copy(cam.position); W.uC.value.copy(cam.position); W.padH.begin(); for (const p of W.pads) { p.t = Math.max(0, p.t - dt * 2.6); W.padH.put(p.x, p.y + .02, p.z, 0, 0, 0, 1.12, 1.12 * (1 - .55 * Math.sin(p.t * 9) * p.t)); } W.padH.end();
  W.hoopH.begin(); const t = PS1.time.value; for (const h of W.hoops) { h.t = Math.max(0, h.t - dt); const k = h.t > 0 ? Math.max(0, 1 - (h.t0 - h.t) * 4) : 1; const c = W.uC.value, nk = clamp((Math.hypot(h.x - c.x, h.y - c.y, h.z - c.z) - 4.2) / 2.2, 0, 1); if (k <= 0 || !nk) continue; const i = W.hoopH.put(h.x, h.y + Math.sin(t * 2 + h.x) * .12, h.z, h.yaw, PI / 2 + (h.pit || 0), t * 1.2, (3.6 + (1 - k) * 4) * nk); if (h.t > 0) W.hoopH.tint(i, 3 * k, 3 * k, 3 * k); } W.hoopH.end();
  if (W.bd !== false) { for (const b of W.bs) { b.h.begin(); for (const o of b.L) if (o.hp > 0) b.h.put(o.x, o.y, o.z, o.yaw, 0, 0, o.s); b.h.end(); } W.bd = false; }
}
