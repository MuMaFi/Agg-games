// Infinity: Jede Welt wird frisch gewürfelt, viermal so groß wie die festen Maps. Ein Raster aus 24 mal 24 Kacheln, jede mit eigener Höhe, dazwischen Rampen.
// Freibad: harte Kanten. Baggersee: dasselbe Raster, aber rund gebügelt. Winterbad: Eisklippen und Schneehügel gemischt.
const RN_ = 24, RB_ = 14.4, RH_ = 4, RR_ = RN_ * RB_ / 2, kNr = v => clamp(Math.floor((v + RR_) / RB_), 0, RN_ - 1), kMi = i => (i + .5) * RB_ - RR_;
const ART = {
  frei: { weich: 0, wand: [5, 8, RH_, .42], rand: 8, hoch: 3 },
  see: { weich: 1, wand: null, rand: 0, hoch: 3 },
  eis: { weich: .5, wand: [24, 22, RH_, .5], rand: 22, hoch: 3 }
};
// ---------- Grundriss: Höhen, feste Orte, Rampen ----------
function grundriss(R, key) {
  const n = RN_, N = n * n, L = new Int8Array(N), F = new Int8Array(N).fill(-1), RA = new Int8Array(N).fill(-1), D = [[1, 0], [-1, 0], [0, 1], [0, -1]], in_ = (i, j) => i >= 0 && j >= 0 && i < n && j < n, ri = (a, b) => a + (R() * (b - a + 1) | 0), feste = [];
  // Feste Orte brauchen ebenen Boden: das Becken mit Turm und Stöpsel, dazu je Map ein bis zwei weitere
  const setz = (w, d, k, mitte) => { for (let t = 0; t < 90; t++) { const i = mitte ? ri(8, 13) : ri(1, n - 1 - w), j = mitte ? ri(7, 12) : ri(1, n - 1 - d); let ok = 1; for (let b = j - 1; b <= j + d && ok; b++) for (let a = i - 1; a <= i + w; a++) if (in_(a, b) && F[b * n + a] >= 0) { ok = 0; break; } if (!ok) continue; const f = { i, j, w, d, k, x: (i + w / 2) * RB_ - RR_, z: (j + d / 2) * RB_ - RR_, hw: w * RB_ / 2, hd: d * RB_ / 2 }; for (let b = j; b < j + d; b++) for (let a = i; a < i + w; a++) F[b * n + a] = feste.length; feste.push(f); return f; } };
  setz(3, 4, 'becken', 1); for (const [w, d, k, m] of { frei: [[2, 2, 'plansch', 5]], see: [[4, 3, 'see', 3], [2, 2, 'feuer', 3]], eis: [[3, 2, 'bahn', 3], [2, 2, 'heiss', 3]] }[key]) for (let q = 0; q < m; q++) setz(w, d, k);
  // Plattformen übereinander stapeln
  const max = ART[key].hoch; for (let q = ri(74, 86); q--;) { const w = ri(2, 5), d = ri(2, 5), i = ri(0, n - w), j = ri(0, n - d); for (let b = j; b < j + d; b++) for (let a = i; a < i + w; a++) { const k = b * n + a; if (F[k] < 0) L[k] = Math.min(max, L[k] + 1); } }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (!i || !j || i === n - 1 || j === n - 1) L[j * n + i] = Math.min(1, L[j * n + i]);
  // Von wo kommt man wohin? Eben auf gleicher Höhe, sonst nur über Rampen
  const start = feste[0].j * n + feste[0].i, lauf = () => { const S = new Uint8Array(N), Q = [start]; S[start] = 1; while (Q.length) { const k = Q.pop(), i = k % n, j = k / n | 0; for (let d = 0; d < 4; d++) { const a = i + D[d][0], b = j + D[d][1]; if (!in_(a, b)) continue; const m = b * n + a; if (S[m]) continue; const u = RA[k], v = RA[m]; if (u < 0 && v < 0 ? L[k] === L[m] : u < 0 ? (d === v && L[k] === L[m]) || (d === (v ^ 1) && L[k] === L[m] + 1) : v < 0 && ((d === u && L[m] === L[k] + 1) || (d === (u ^ 1) && L[m] === L[k]))) { S[m] = 1; Q.push(m); } } } return S; };
  const kand = () => { const C = []; for (let k = 0; k < N; k++) if (RA[k] < 0 && F[k] < 0) for (let d = 0; d < 4; d++) { const i = k % n, j = k / n | 0, a = i + D[d][0], b = j + D[d][1], c = i - D[d][0], e = j - D[d][1]; if (!in_(a, b) || !in_(c, e)) continue; const h = b * n + a, o = e * n + c; if (RA[h] < 0 && RA[o] < 0 && F[h] < 0 && L[h] === L[k] + 1 && L[o] === L[k]) C.push([k, d, h, o]); } return C; };
  const zahl = S => S.reduce((a, b) => a + b, 0), nutz = new Uint8Array(N), bau = ([k, d, h, o], S) => { RA[k] = d; const T = lauf(); for (let q = 0; q < N; q++) if (S[q] && !T[q]) { RA[k] = -1; return 0; } nutz[h] = nutz[o] = 1; return T; };
  let S = lauf(); for (let t = 0; t < 1500 && zahl(S) < N; t++) {
    const C = kand().filter(c => !S[c[2]] !== !S[c[3]]); let T = 0; while (C.length && !T) T = bau(C.splice(R() * C.length | 0, 1)[0], S); if (T) { S = T; continue; }
    // Keine Rampe möglich: das unerreichbare Stück an den Nachbarn angleichen
    const U = []; for (let k = 0; k < N; k++) if (!S[k] && RA[k] < 0 && !nutz[k]) for (const [a, b] of D) { const i = k % n + a, j = (k / n | 0) + b, m = j * n + i; if (in_(i, j) && S[m] && RA[m] < 0) U.push([k, m]); } if (!U.length) break; const [k, m] = U[R() * U.length | 0]; L[k] = L[m]; S = lauf();
  }
  for (let t = 0; t < 160 && RA.filter(v => v >= 0).length < 72; t++) { const C = kand(); if (!C.length) break; const T = bau(C[R() * C.length | 0], S); if (T) S = T; }
  return { L, F, RA, D, feste, S, n };
}
// ---------- Eine ganze Welt ----------
function wuerfle(key, saat) {
  const O0 = ORTE[key], A = ART[key], R = seeded(saat * 31 + 7); let P; for (let t = 0; t < 8; t++) { P = grundriss(R, key); if (P.S.every(v => v)) break; }
  const { L, F, RA, D, feste, n } = P, kern = feste[0], TH = [], zahlen = [...Array(169)].map(() => R()), rausch = (x, z) => { const u = (x + 192) / 32, v = (z + 192) / 32, i = clamp(u | 0, 0, 11), j = clamp(v | 0, 0, 11), a = u - i, b = v - j, k = j * 13 + i, s = q => q * q * (3 - 2 * q); return lerp(lerp(zahlen[k], zahlen[k + 1], s(a)), lerp(zahlen[k + 13], zahlen[k + 14], s(a)), s(b)); };
  const hart = (x, z) => { const i = kNr(x), j = kNr(z), k = j * n + i, d = RA[k]; let h = L[k] * RH_; if (d >= 0) { const u = clamp((x + RR_) / RB_ - i, 0, 1), v = clamp((z + RR_) / RB_ - j, 0, 1); h += RH_ * (d === 0 ? u : d === 1 ? 1 - u : d === 2 ? v : 1 - v); } return h; };
  // Gebügelte Fassung derselben Höhen, dreimal in jede Richtung gemittelt
  const m = W.N + 1; let W0 = null; if (A.weich) { W0 = new Float32Array(m * m); for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) W0[j * m + i] = hart((i / W.N - .5) * W.size + .01, (j / W.N - .5) * W.size + .01); for (let q = 0; q < 6; q++) { const B = new Float32Array(m * m), r = 3, s = q & 1 ? m : 1; for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { let a = 0; for (let o = -r; o <= r; o++) a += W0[q & 1 ? clamp(j + o, 0, m - 1) * m + i : j * m + clamp(i + o, 0, m - 1)]; B[j * m + i] = a / (2 * r + 1); } W0 = B; } }
  const kd = (x, z, f) => boxD(x - f.x, z - f.z, f.hw, f.hd), eben = (x, z) => { let q = 1; for (const f of feste) q = Math.min(q, sm(-6, 6, kd(x, z, f))); return q; };
  const weich = (x, z) => { const u = clamp((x / W.size + .5) * W.N, 0, W.N - .001), v = clamp((z / W.size + .5) * W.N, 0, W.N - .001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * m + i; return ((W0[k] * (1 - a) + W0[k + 1] * a) * (1 - b) + (W0[k + m] * (1 - a) + W0[k + m + 1] * a) * b + (Math.sin(x * .13 + z * .05) + Math.sin(z * .11 - x * .04)) * .35) * eben(x, z); };
  const misch = A.weich === 1 ? () => 1 : A.weich ? (x, z) => sm(.5, .62, rausch(x, z)) : () => 0;
  const roh = (x, z) => { const q = misch(x, z); return q <= 0 ? hart(x, z) : q >= 1 ? weich(x, z) : lerp(hart(x, z), weich(x, z), q); }, hoehe = (x, z, h) => h + roh(x, z) * (1 - sm(W.h - 16, W.h - 3, Math.max(Math.abs(x), Math.abs(z))));

  // Becken und Teiche
  const bz = kern.z - 5.8, bx = kern.x, TZ = bz + 25, becken = [key === 'see' ? { k: 'c', x: bx, z: bz, r: 20, d: 5, w: 8 } : { k: 'r', x: bx, z: bz, hw: 16, hd: 20, d: 5, w: key === 'eis' ? 3 : 5.5 }], BE = new Int8Array(n * n).fill(-1), merk = (f, b) => { for (let j = f.j; j < f.j + f.d; j++) for (let i = f.i; i < f.i + f.w; i++) BE[j * n + i] = b; }; merk(kern, 0);
  for (const f of feste) if (f.k === 'see') { merk(f, becken.length); becken.push({ k: 'u', c: [[f.x - 11, f.z + 1, 14], [f.x + 4, f.z - 3, 15], [f.x + 14, f.z + 3, 11]], x: f.x, z: f.z, d: 4.6, w: 10, water: -.9 }); } else if (f.k === 'plansch') { merk(f, becken.length); becken.push({ k: 'c', x: f.x, z: f.z, r: 10.5, d: 1.9, w: 7, water: -.6 }); } else if (f.k === 'heiss') { merk(f, becken.length); becken.push({ k: 'c', x: f.x, z: f.z, r: 9, d: 2.4, w: 4, water: -.5 }); }
  // Themen in Flecken von etwa zwei mal zwei Kacheln
  const TL = { frei: ['wiese', 'wiese', 'deck', 'deck', 'strand', 'sport', 'haus', 'park'], see: ['camp', 'camp', 'camp', 'wald', 'wald', 'kies', 'wiese', 'wiese'], eis: ['schnee', 'schnee', 'wald', 'markt', 'markt', 'eis', 'sauna', 'iglu'] }[key], fl = [...Array(169)].map((_, i) => TL[(i * 5 + (R() * 3 | 0)) % TL.length]); for (let i = fl.length; --i;) { const j = R() * (i + 1) | 0; [fl[i], fl[j]] = [fl[j], fl[i]]; }
  for (let k = 0; k < n * n; k++) TH[k] = F[k] >= 0 ? feste[F[k]].k : RA[k] >= 0 ? 'rampe' : fl[(((k / n | 0) + (R() * 2 | 0)) >> 1) * 13 + ((k % n + (R() * 2 | 0)) >> 1)];
  if (key === 'frei') for (let k = 0; k < n * n; k++) if (TH[k] === 'sport' && (k + (k / n | 0)) % 2) TH[k] = R() < .6 ? 'wiese' : 'park';
  // Der höchste Punkt trägt die goldene Kühlbox, auf dem Freibad gibt es dazu ein paar Becken auf dem Dach
  const ober = []; for (let k = 0; k < n * n; k++) if (F[k] < 0 && RA[k] < 0 && k % n > 0 && k % n < n - 1 && k >= n && k < n * n - n) ober.push([L[k] * 100 + R() * 90, k]); ober.sort((a, b) => b[0] - a[0]); const gipfel = ober.length ? ober[0][1] : 0; TH[gipfel] = 'schatz'; const gold = [gipfel]; for (const [, k] of ober) { if (gold.length > 4) break; if (gold.every(g => Math.hypot(g % n - k % n, (g / n | 0) - (k / n | 0)) > 6)) { gold.push(k); TH[k] = 'schatz'; } } /* fünf goldene Kühlboxen auf den höchsten Plattformen */
  if (key === 'frei') for (const [, k] of ober.slice(1).filter(q => L[q[1]] > 0 && L[q[1]] < 3).sort(() => R() - .5).slice(0, 10)) { const x = kMi(k % n), z = kMi(k / n | 0); TH[k] = 'teich'; BE[k] = becken.length; becken.push({ k: 'c', x, z, r: 5.4, d: 1.8, w: 4, water: L[k] * RH_ - .55 }); }
  /* Kanten zwischen zwei Kacheln. (nx, nz) zeigt nach oben, lo und hi sind die Höhen */
  const KL = []; for (let k = 0; k < n * n; k++) for (const d of [0, 2]) { const i = k % n, j = k / n | 0, a = i + D[d][0], b = j + D[d][1]; if (a >= n || b >= n) continue; const q = b * n + a; if (RA[k] >= 0 || RA[q] >= 0 || L[k] === L[q]) continue; const s = L[q] > L[k] ? 1 : -1; KL.push({ x: (i + D[d][0] * .5 + .5) * RB_ - RR_, z: (j + D[d][1] * .5 + .5) * RB_ - RR_, nx: D[d][0] * s, nz: D[d][1] * s, lo: Math.min(L[k], L[q]), hi: Math.max(L[k], L[q]), u: s > 0 ? k : q, o: s > 0 ? q : k }); }
  const welt = { key, saat, P, TH, BE, KL, misch, roh, gold, kern, bx, bz, TZ, rausch, feuer: [], rauch: [] };
  const step = O0.step; return { ...O0, becken, huegel: [], plaetze: [], wege: [], sand: [], flaechen: {}, glatt: null, hart: A.weich < 1, wand: A.wand, hoehe, welt, turm: [bx, TZ], plug: [bx, bz - 6], boss: [bx, bz - 4], truhen: [[bx, 15, TZ + 1.5, PI, 1], ...gold.map(k => [kMi(k % n), null, kMi(k / n | 0), R() * TAU, 1])], leer: 1, teich: (x, z) => { const k = BE[kNr(z) * n + kNr(x)]; return k < 0 ? null : becken[k]; },
    boden: MALE[key](welt), nachmalen: () => kantenMalen(welt, hoehe, A), baue(k) { BAUE.alle(k, welt, this); BAUE[key](k, welt, this); O0.horizont(k); }, step: step && key !== 'frei' ? dt => qualm(dt, welt) : undefined };
}
// ---------- Boden ----------
// Bretter der Rampe: Streifen quer zur Laufrichtung, Rand an beiden Seiten
const quer = (w, k, u, v) => w.P.RA[k] < 2 ? [v, u] : [u, v];
const MALE = {
  frei: w => (x, z, c) => {
    const { e, n2, n12, nz } = c, k = kNr(z) * RN_ + kNr(x), t = w.TH[k], b = w.BE[k] >= 0 ? BOWLS[w.BE[k]] : null, d = b ? bowlD(b, x, z) : 99, u = x - kMi(k % RN_), v = z - kMi(k / RN_ | 0); let l = 0, s = 1;
    if (d < 0) { l = 5; if (b.k === 'r') { const q = Math.abs(((x - b.x + 3.2 + 64) % 6.4) - 3.2), r = Math.abs(z - b.z); if (d < -5 && ((q < .32 && r < b.hd - 6) || (q < .95 && Math.abs(r - b.hd + 6.3) < .32))) l = 6; if (d > -1.1 && d < -.6) l = 6; const m = Math.hypot(x - PLUG.x, z - PLUG.z); if (m < 4.6) l = m > 4.1 || m < 2.2 ? 6 : 8; s = 1 - .12 * sm(-6.5, -4.6, d) * sm(-3, -5, d); } else if (d > -1.3 && d < -.8 || d < -4 - e * .5) l = 6; s *= .96 + n2 * .08; }
    else if (d < .56) { l = 8; if (d > .47) s = .8; } else if (d < 1) l = 9;
    else if (t === 'rampe') { const [q] = quer(w, k, u, v); l = 10; s = .95 + n12 * .1; if (Math.max(Math.abs(u), Math.abs(v)) > 7.3) l = 3; else if (Math.abs(q) > 6.7) { l = 14; s = 1; } else if (Math.abs(q) > 6.55) s = .7; }
    else if (t === 'strand') { l = 7; s = .96 + n12 * .1; }
    else if (t === 'deck' || t === 'haus' || t === 'becken' || t === 'plansch' || t === 'teich' || t === 'schatz') { l = 3; s = .95 + n12 * .1; if (n2 > .78) l = 4; if (t === 'schatz') { const m = Math.hypot(u, v); if (m > 5.2 && m < 5.7 || m > 4.2 && m < 4.45) l = 8; else if (m < 4.2) l = 5 + (Math.floor((Math.atan2(v, u) / TAU + .5) * 12) & 1); } else if (Math.max(Math.abs(u), Math.abs(v)) > 7.05 && t !== 'becken') s *= .88; }
    else { const f = nz(x * .16 + 90, z * .16 + 7), g = nz(x * .06 + 11, z * .06 + 60); l = f > .66 ? 1 : g + (e - .5) * .16 > .62 ? 2 : 0; s = .86 + n12 * .24 + (Math.floor((x + z * .35) / 5) & 1 ? .045 : -.03) + (n2 - .5) * .08; if (t === 'sport' && Math.abs(Math.max(Math.abs(u), Math.abs(v)) - 6) < .14) { l = 8; s = 1; } }
    c.l = l; c.s = s;
  },
  see: w => (x, z, c) => {
    const { e, n2, n12, nz } = c, wx = x + (nz(x * .12 + 20, z * .12 + 70) - .5) * 7 + (n2 - .5) * 1.6 + (e - .5) * .5, wz = z + (nz(x * .12 + 60, z * .12 + 10) - .5) * 7 + (n2 - .5) * 1.6, k0 = kNr(z) * RN_ + kNr(x), b = w.BE[k0] >= 0 ? BOWLS[w.BE[k0]] : null, d = b ? bowlD(b, x, z) + (n2 - .5) * .8 : 99, k = kNr(wz) * RN_ + kNr(wx), t = w.TH[k]; let l = 33, s = 1;
    if (d < 0 && b.k === 'c') { l = 20; s = .95 + n2 * .1; if (d > -7.5) s *= Math.floor(d * .62 + n12 * 2) & 1 ? .84 : 1.04; else if (n12 + (e - .5) * .12 > .6) l = 18; if (d > -.5) s *= .72; const m = Math.hypot(x - PLUG.x, z - PLUG.z); if (m < 5) { l = 30; s = m > 4.4 ? .72 : m < 2.2 ? .8 : 1; } }
    else if (d < 0) { if (d > -4.500 - n2 * 3) { l = 7; s = d > -1 ? .82 : .92; } else { l = 35; s = 1.02 - .16 * sm(-2, -9, d) + (n2 - .5) * .14; } }
    else if (b && b.k === 'u' && d < 4 + n12 * 5) { l = 7; s = .92 + n12 * .1; if (d > 3.6 + n12 * 5) s *= .85; }
    else if (t === 'becken' || t === 'kies') { l = n2 + (e - .5) * .3 > .56 ? 19 : 18; s = .93 + n12 * .14; if (n12 > .66 && e > .3) l = 32; }
    else if (t === 'rampe') { l = 31; s = .95 + n12 * .1; const [q] = quer(w, k, x - kMi(k % RN_), z - kMi(k / RN_ | 0)); if (Math.abs(q) > 5.6) l = 33; else if (Math.abs(Math.abs(q) - 2) < .4 && n12 < .62) s *= .88; }
    else if (t === 'feuer') { const f = w.P.feste[w.P.F[k]]; l = Math.hypot(x - f.x, z - f.z) < 8 + n2 * 1.500 ? 31 : 33; s = .92 + n12 * .14; }
    else if (t === 'wald') { l = 21; s = .84 + n12 * .2; }
    else if (t === 'schatz') { const m = Math.hypot(x - kMi(k0 % RN_), z - kMi(k0 / RN_ | 0)); l = m < 4.6 ? m > 4.1 ? 19 : 36 : 33; s = m > 4.6 && m < 5 ? .75 : 1; }
    else { const f = nz(x * .16 + 90, z * .16 + 7), g = nz(x * .06 + 11, z * .06 + 60); if (t === 'camp') { l = g + (e - .5) * .2 > .6 ? 2 : f > .74 ? 1 : 0; s = .9 + n12 * .16; } else { l = f > .64 ? 34 : g + (e - .5) * .16 > .57 ? 32 : 33; s = .86 + n12 * .24 + (n2 - .5) * .1; } }
    c.l = l; c.s = s;
  },
  eis: w => (x, z, c) => {
    const { e, n2, n12, nz } = c, q = w.misch(x, z) * 5 + .6, k0 = kNr(z) * RN_ + kNr(x), wx = x + (nz(x * .14 + 20, z * .14 + 70) - .5) * q, wz = z + (nz(x * .14 + 60, z * .14 + 10) - .5) * q, k = kNr(wz) * RN_ + kNr(wx), t = w.TH[k0] === 'rampe' ? 'rampe' : w.TH[k] === 'rampe' ? 'schnee' : w.TH[k], b = w.BE[k0] >= 0 ? BOWLS[w.BE[k0]] : null, d = b ? bowlD(b, x, z) : 99, u = x - kMi(k0 % RN_), v = z - kMi(k0 / RN_ | 0); let l = 22, s = .94 + n12 * .1 + (n2 - .5) * .06;
    if (d < 0 && b.k === 'r') { l = 39; s = .9 + n2 * .1; if (d > -.5) { l = 30; s = .92; } else if (d > -3) s *= .84; else if (n12 + (e - .5) * .1 > .58) { l = 22; s = .94; } else if (n12 < .3) { l = 25; s = .96; } const m = Math.hypot(x - PLUG.x, z - PLUG.z); if (m < 5) { l = 30; s = m > 4.4 ? .7 : m < 2.2 ? .8 : 1; } }
    else if (b && b.k === 'c' && d < 4.500 + (n2 - .5) * 1.6) { l = d < 1.500 ? 19 : 28; s = .92 + n2 * .1; }
    else if (t === 'rampe') { const [g, r] = quer(w, k0, u, v), glatt = (k0 * 7 + (w.saat & 7)) % 5 < 2; l = glatt ? 24 : 38; s = 1; if (Math.abs(g) > 6.6) l = 22; else if (Math.abs(g) > 6.4) s = .72; else if (glatt && Math.abs(Math.abs(g) - 3) < .2) { l = 27; s = .7; } }
    else if (w.TH[k0] === 'bahn') { const f = w.P.feste[w.P.F[k0]], g = shapeD([['r', f.x, f.z, 18, 11, 8]], x, z); if (g < 0) { l = 24; s = 1; const p = x - f.x, o = z - f.z, m = Math.hypot(p, o); if (Math.abs(p) < .22) { l = 40; s = 1.1; } else if (Math.abs(Math.abs(p) - 6.5) < .22) { l = 27; s = .6; } else if (Math.abs(m - 3.8) < .18) { l = 27; s = .55; } else if (n2 > .74) l = 25; if (g > -.5) s *= .85; } }
    else if (t === 'eis') { l = n12 + (n2 - .5) * .4 > .52 ? 25 : 24; s = .93 + n2 * .1; }
    else if (t === 'markt' || t === 'sauna') { l = 28; s = .95 + n12 * .1; }
    else if (t === 'schatz') { const m = Math.hypot(u, v); if (m < 4.6) { l = m > 4 ? 30 : 40; s = 1; } }
    else if (n2 > .62 && nz(x * .09 + 30, z * .09 + 9) > .5) l = 23;
    c.l = l; c.s = s;
  }
};
// Oberkante bekommt einen Streifen, am Fuß der Wand wird es dunkler
function kantenMalen(w, hoehe, A) {
  if (A.weich === 1) return; const T = W.splat, n = RN_, lang = Math.floor(n * RB_ * SP), st = SP / 8, male = (x, z, l, s) => { const q = (clamp((z + W.h) * SP | 0, 0, SN - 1) * SN + clamp((x + W.h) * SP | 0, 0, SN - 1)) * 4; if (l >= 0) { T[q] = l; T[q + 1] = 127 * s; } else T[q + 1] *= s; };
  for (let a = 1; a < n; a++) for (let b = 0; b < lang; b++) for (const ax of [0, 1]) {
    const g = a * RB_ - RR_, t = (b + .5) / SP - RR_, H = v => ax ? hoehe(t, v, 0) : hoehe(v, t, 0), p = H(g - .05), q = H(g + .05); if (Math.abs(p - q) < .5) continue; const s = p < q ? -1 : 1; // s zeigt nach unten
    for (let i = 0; i < 11 * st; i++) { const o = (i + .5) / SP; ax ? male(t, g + s * o, -1, .55 + .45 * Math.min(1, (Math.floor(i / 2.2 / st) + (b & 1) * .4) / 5)) : male(g + s * o, t, -1, .55 + .45 * Math.min(1, (Math.floor(i / 2.2 / st) + (b & 1) * .4) / 5)); if (i < 4) ax ? male(t, g - s * o, i < 3 ? A.rand : -1, i < 3 ? 1 : .75) : male(g - s * o, t, i < 3 ? A.rand : -1, i < 3 ? 1 : .75); }
  }
}
// Lagerfeuer, Feuertonnen und Dampf
function qualm(dt, w) {
  if ((w.ft = (w.ft || 0) - dt) > 0) return; w.ft = .06; const nah = q => Math.hypot(cam.position.x - q[0], cam.position.z - q[2]) < 60, F = w.feuer.filter(nah), D = w.rauch.filter(nah);
  if (F.length) { const [x, y, z, s] = pick(F); P.add(x + rnd(-.5, .5) * s, y, z + rnd(-.5, .5) * s, rnd(-.4, .4), rnd(1.6, 3.6), rnd(-.4, .4), { s: rnd(.45, .9) * s, t: rnd(.3, .65), spr: 13, col: Math.random() < .4 ? 0xffe060 : 0xff8a28, g: -3 }); }
  if (D.length && Math.random() < .5) { const [x, y, z, s] = pick(D); P.add(x + rnd(-s, s), y, z + rnd(-s, s), rnd(-.3, .3), rnd(1, 2), rnd(-.3, .3), { s: rnd(.5, .9), t: rnd(1, 1.9), puff: 1, col: 0xf4faff, g: 0, w: .5 }); }
}
// ---------- Aufbau aus den Modellen der jeweiligen Map ----------
const BAUE = {
  // Überall: Turm am Becken, Rutschen, Seile, Geländer, Trampoline an den Klippen
  alle(K, w, O) {
    const { R, B, TX, TZ, turm, pad, bogen, rutsche, seil, wimpel, gel, flatter, frei } = K, { bx, bz, KL, P, key } = w, n = RN_, ri = (a, b) => a + R() * (b - a), weich = (x, z) => w.misch(x, z) > .2, misch = [...KL].sort(() => R() - .5), innen = (x, z, g = W.lim - 9) => Math.abs(x) < g && Math.abs(z) < g, fern = (x, z, r) => Math.hypot(x - TX, z - TZ) > r;
    turm(); pad(TX + 8, TZ + 2.5, 20.5); pad(TX - 8, TZ + 2.5, 32.5); bogen(TX, 15.4, TZ - 9, 0, 6, -13, 4, .2, .24); bogen(TX - 8, 1, TZ + 2.5, 0, 32.5, 0, 1, .7, 0); pad(bx, bz - 18, 26, 0, 7); pad(bx + 14.5, bz - 2, 25, -7, 0); pad(bx - 14.5, bz - 2, 25, 7, 0);
    // Rutschen von oben nach unten. Die Linie muss überall frei über dem Boden liegen
    const nah = (x, y, z, r, h) => W.rails.some(q => q.p.some((p, i) => i % 2 === 0 && Math.hypot(p.x - x, p.z - z) < r && Math.abs(p.y - y) < h)), RU = { frei: [[11, 'Rosa Schlange'], [12, 'Kamikaze'], [11, 'Rosa Schlange'], [12, 'Türkise Tante']], see: [[36, 'Waldrutsche'], [37, 'Kiesrutsche'], [36, 'Holzrutsche']], eis: [[27, 'Bobbahn'], [27, 'Eisrinne'], [27, 'Eiskanal']] }[key]; let nr = 0;
    for (let t = 0; t < 1600 && nr < 13; t++) {
      const k = misch[R() * misch.length | 0]; if (!k || k.hi < (t < 900 ? 2 : 1) || k.voll) continue; const s = weich(k.x, k.z) ? 5 : 1.3, tx = k.nz, tz = k.nx, q = ri(-4.5, 4.5), x0 = k.x + k.nx * s + tx * q, z0 = k.z + k.nz * s + tz * q, h0 = terrain(x0, z0) + .12, D = ri(26, 60), a = ri(-16, 16), x1 = x0 - k.nx * D + tx * a, z1 = z0 - k.nz * D + tz * a; if (!innen(x1, z1) || !innen(x0, z0) || w.BE[kNr(z1) * n + kNr(x1)] === 0) continue;
      const h1 = terrain(x1, z1) + .75; if (h0 - h1 < 2.4) continue; const A = ri(-6, 6), P6 = []; for (let i = 0; i <= 8; i++) { const u = i / 8, o = Math.sin(u * PI * 1.6) * A * Math.min(1, u * 3); P6.push([lerp(x0, x1, u) + tx * o, h1 + (h0 - h1) * (1 - u) ** 1.25, lerp(z0, z1, u) + tz * o]); }
      const pf = new Pfad(P6); let ok = 1; pf.p.forEach((p, i) => { const f = i / pf.n; if (!ok) return; if (!fern(p.x, p.z, 13) || (i * pf.st > 2.6 && f < .93 && p.y < terrain(p.x, p.z) + .5) || nah(p.x, p.y, p.z, 4, 3.4)) ok = 0; for (const d of [-1, 1]) if (i * pf.st > 3 && f < .9 && p.y < terrain(p.x + pf.s[i].x * d * 1.5, p.z + pf.s[i].z * d * 1.5) + .1) ok = 0; }); if (!ok) continue;
      const [l, name] = RU[nr++ % RU.length]; rutsche(P6, l, name, { pl: key === 'see' ? 36 : 13 }); k.voll = 1;
    }
    // Seile von den Plattformen herunter
    let ns = 0; for (let t = 0; t < 1200 && ns < 14; t++) {
      const k = misch[R() * misch.length | 0]; if (!k || k.hi < 1 || k.voll) continue; const tx = k.nz, tz = k.nx, x0 = k.x + k.nx * 2.4 + tx * ri(-4, 4), z0 = k.z + k.nz * 2.4 + tz * ri(-4, 4), D = ri(24, 50), a = ri(-14, 14), x1 = x0 - k.nx * D + tx * a, z1 = z0 - k.nz * D + tz * a; if (!innen(x1, z1) || w.BE[kNr(z1) * n + kNr(x1)] >= 0 || !frei(x0, z0, 1.4) || !frei(x1, z1, 1.4)) continue;
      const y0 = terrain(x0, z0) + 2.6, y1 = terrain(x1, z1) + 2.5; let ok = y0 - y1 > -1; for (let i = 1; i < 24 && ok; i++) { const u = i / 24, x = lerp(x0, x1, u), z = lerp(z0, z1, u), y = lerp(y0, y1, u) - 4.4 * u * (1 - u); if (y < terrain(x, z) + 1 || nah(x, y, z, 2.6, 2.6) || !fern(x, z, 11)) ok = 0; } if (!ok) continue; ns++; k.voll = 1;
      const pf = seil([[x0, y0, z0], [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], [x1, y1, z1]], { haengt: 1.1, l: 13, dick: .06, name: ns & 1 ? 'Seilbahn' : key === 'eis' ? 'Lichterkette' : 'Wimpelkette' }); for (const [x, y, z] of [[x0, y0, z0], [x1, y1, z1]]) { B.rohr([x, terrain(x, z) - .3, z], [x, y + .3, z], .14, key === 'frei' ? 14 : key === 'see' ? 36 : 38, 6); kiste(x, z, .5, .5, terrain(x, z), y, { tree: 1 }); } if (!(ns & 1)) { wimpel(pf); if (key === 'eis') for (let i = 1; i < pf.n; i += 3) W.lamps.push([pf.p[i].x, pf.p[i].y - .35, pf.p[i].z]); }
    }
    // Trampoline am Fuß der Klippen, stark genug für die nächste Ebene
    const PA = []; for (const k of misch) { if (PA.length >= 58) break; if (k.voll || w.BE[k.u] === 0) continue; const s = weich(k.x, k.z) ? 7.5 : 3.4, q = ri(-4, 4), x = k.x - k.nx * s + k.nz * q, z = k.z - k.nz * s + k.nx * q; if (!innen(x, z, W.lim - 5) || PA.some(p => Math.hypot(p[0] - x, p[1] - z) < 19) || !frei(x, z, 2) || (w.BE[k.u] > 0 && bowlD(BOWLS[w.BE[k.u]], x, z) < 1.5)) continue; const v = Math.sqrt(60 * ((k.hi - k.lo) * RH_ + 3.2)); PA.push([x, z]); k.pad = 1; pad(x, z, v, k.nx * 5.4, k.nz * 5.4); if (PA.length % 3 === 0) bogen(x, terrain(x, z) + .6, z, k.nx * 5.4, v, k.nz * 5.4, 2, .42, .26); }
    // Geländer an langen Oberkanten: zum Grinden
    if (O.hart) { let ng = 0; for (const k of misch) { if (ng >= 26) break; if (k.voll || k.gel || weich(k.x, k.z)) continue; const tx = Math.abs(k.nz), tz = Math.abs(k.nx), L = [k]; for (const s of [1, -1]) for (let i = 1; i < 4; i++) { const q = KL.find(q => !q.voll && !q.gel && q.nx === k.nx && q.nz === k.nz && q.hi === k.hi && !weich(q.x, q.z) && Math.abs(q.x - k.x - tx * RB_ * s * i) < .1 && Math.abs(q.z - k.z - tz * RB_ * s * i) < .1); if (!q) break; s > 0 ? L.push(q) : L.unshift(q); } if (L.length < 2 && ng < 16 && R() < .6) continue; for (const q of L) q.gel = 1; const a = L[0], b = L[L.length - 1], y = k.hi * RH_ + 1.05, g = [[a.x - tx * 5.8, a.z - tz * 5.8], [(a.x + b.x) / 2, (a.z + b.z) / 2], [b.x + tx * 5.8, b.z + tz * 5.8]].map(([x, z]) => [x + k.nx * .85, y, z + k.nz * .85]); if (g.some(p => !innen(p[0], p[2], W.lim - 3) || Math.abs(terrain(p[0], p[2]) - k.hi * RH_) > .4)) continue; ng++; key === 'eis' ? flatter(g, 'Beckenrand') : gel(g); } }
    // Ein paar Trampoline mit Ringen auf freier Fläche
    for (let t = 0, k = 0; t < 800 && k < 18; t++) { const g = W.lim - 13, x = ri(-g, g), z = ri(-g, g), i = kNr(z) * n + kNr(x), a = R() * TAU; if (P.RA[i] >= 0 || w.BE[i] >= 0 || w.TH[i] === 'schatz' || !frei(x, z, 3.2) || !eben_(x, z, 2.6)) continue; k++; pad(x, z, 25, Math.sin(a) * 4, Math.cos(a) * 4); bogen(x, terrain(x, z) + .8, z, Math.sin(a) * 4, 25, Math.cos(a) * 4, 3, .4, .3); }
  },
  frei(K, w) {
    const { R, r2, wahl, S, K: KL, HALB, stell, haus, pad, zerbrich, baum, lampe, frei } = K, viertel = () => (R() * 4 | 0) * HALB;
    const schirm = (x, z) => { const y = stell('schirm' + (R() * 5 | 0), x, z, R() * 3, 1.12); kiste(x, z, 4.2, 4.2, y + 2.9, y + 3.75, { one: 1, bounce: 17.5 }); for (const s of [-1, 1]) { const px = x + s * 1.9, pz = z + r2(.6); if (!eben_(px, pz, 1.2)) continue; if (R() < .6) zerbrich('liege' + (R() * 3 | 0), px, pz, R() * TAU, 1.1); else stell('tuch' + (R() * 6 | 0), px, pz, R() * TAU, 1.1, { a: 0, dy: .02 }); } }, holz = (x, z, L = ['baum0', 'baum1', 'baum2', 'pappel']) => { const m = wahl(L); baum(m, x, z, .85 + R() * .45, { wind: m === 'palme' ? .16 : .09 }); }, klein = (x, z) => zerbrich(wahl(['kasten', 'kasten', 'muell']), x, z, R() * 3, 1.2);
    const T = {
      wiese(e) { e(2.6, schirm); e(2.4, holz); if (R() < .6) e(1.4, klein); },
      deck(e) { e(2.6, schirm); if (R() < .55) e(2.6, schirm); e(1, (x, z) => lampe('lampe', x, z, 1.15, 5.4)); e(1.4, (x, z) => R() < .5 ? stell('bank', x, z, viertel(), 1.1, { a: .4 }) : klein(x, z)); if (R() < .5) e(1.2, klein); },
      strand(e) { e(2, (x, z) => holz(x, z, ['palme'])); e(2, (x, z) => R() < .5 ? stell('strandkorb', x, z, R() * TAU, 1.2, { k: { one: 1 } }) : schirm(x, z)); e(1.5, (x, z) => zerbrich('sandburg', x, z, R() * 3, .8 + R() * .5)); if (R() < .6) e(1.5, (x, z) => zerbrich('sandburg', x, z, R() * 3, .8 + R() * .5)); },
      sport(e, x, z) { if (R() < .5) stell('netz', x, z, viertel(), 1.1, { a: 0 }); else for (const s of [-1, 1]) stell('tischtennis', x + s * 2.8, z + r2(1.500), r2(.5), 1.15, { k: { one: 1 } }); e(1.4, klein); e(1, (x, z) => lampe('lampe', x, z, 1.15, 5.4)); },
      park(e) { e(2.6, holz); e(2.6, holz); e(2.4, holz); if (R() < .5) e(1, (x, z) => stell('bank', x, z, viertel(), 1.1, { a: .4 })); },
      haus(e, x, z, k) {
        const q = k % 5; if (!frei(x, z, 3)) return this.deck(e); if (q === 0) { const s = 1.4, y = stell('kiosk', x, z, PI, s, { a: 1.4 }); kiste(x, z, 9, 5.6, y, y + 4.1); kiste(x, z, 10, 6.7, y + 4.2, y + 4.5, { one: 1 }); kiste(x - 2.8, z + .84, 2.2, 1.8, y + 4.5, y + 6.3); }
        else if (q === 1) { const v = R() * 2 | 0, h = stell('kabinen0', x, z, v * HALB, .95, { dy: -.05, a: 1 }); kiste(x, z, v ? 2.2 : 12.6, v ? 12.6 : 2.2, h, h + 2.8); kiste(x, z, v ? 1.2 : 12.8, v ? 12.8 : 1.2, h + 2.7, h + 3.3, { one: 1 }); }
        else if (q === 2) { const y = stell('elefant', x, z, PI, 1.35); kiste(x, z + .5, 2.4, 4.4, y, y + 3.9); solid({ x0: x - .95, x1: x + .95, z0: z - 6, z1: z - 1.7, y0: y, y1: y + 3.2, ax: 'z', h0: y + .55, h1: y + 3.2, rutsch: 1 }); }
        else if (q === 3) { const y = stell('hochstuhl', x, z, viertel(), 1.25); kiste(x, z, 2.5, 2.5, y + 3.6, y + 3.95, { one: 1 }); }
        else stell('eiswagen', x, z, R() * TAU, 1.15, { k: true });
        e(1.4, klein); e(1, (x, z) => lampe('lampe', x, z, 1.15, 5.4)); if (R() < .5) e(1.2, (x, z) => stell('schild' + (R() * 4 | 0), x, z, R() * TAU, 1.15, { a: .35 }));
      }
    };
    for (const f of w.P.feste.filter(f => f.k === 'plansch')) { { S.put('pilz', f.x, -.3, f.z, .2, 1.35); kiste(f.x, f.z, 5.4, 5.4, 4, 5, { one: 1, bounce: 19 }); kiste(f.x, f.z, .9, .9, -2, 3.9, { tree: 1 }); for (const a of [.8, 2.4, 3.9, 5.500]) schirm(f.x + Math.sin(a) * 15.5 * .8, f.z + Math.cos(a) * 15.5 * .8); } }
    for (let i = 0; i < 5; i++) if (i !== 2) stell('startblock', w.bx + (i - 2) * 5.6, w.bz - 21.6, 0, 1, { k: true }); stell('uhr', w.bx + 19, w.bz + 12, -2.4, 1.2, { a: .5 }); for (const [a, b] of [[-19.4, 14], [19.4, -12], [-19.4, -14]]) lampe('lampe', w.bx + a, w.bz + b, 1.15, 5.4);
    felder(K, w, T); schatz(K, w, (x, z) => lampe('lampe', x, z, 1.1, 5.2));
    gruen(K, w, l => l < 3, 'busch', 60, 1700, l => l === 1);
  },
  see(K, w) {
    const { R, r2, wahl, S, E, K: KL, HALB, stell, haus, pad, zerbrich, baum, lampe, frei, streu, steg } = K, v4 = () => (R() * 4 | 0) * HALB;
    const WW = [[-2.7, 2.62, -1.1, 1.05, .3, 2.8], [-2.1, 2.1, 1.05, 3.1, 2.1, 2.5, { one: 1, bounce: 17, bn: 'Vorzelthüpfer' }]], BUS = [[-.95, .95, -2.25, 2.35, .2, 2.2], [-.7, .7, -1.6, 1.2, 2.2, 2.76, { one: 1 }]], ZE = [[-1.3, 1.3, -1.6, 1.6, .9, 1.62, { one: 1, bounce: 16.5, bn: 'Zelthüpfer' }]], KU = [[-1.5, 1.5, -1.5, 1.5, .8, 1.62, { one: 1, bounce: 18, bn: 'Zelthüpfer' }]], KI = [[-1.4, 1.4, -2.5, 1.0, .3, 2.2], [-1.1, 1.1, 1.0, 2.6, .3, 2.96]], RO = [[-1.95, 1.95, -1.6, 1.6, 0, 1.25], [-1.3, 1.3, -1.6, 1.6, 1.25, 2.5], [-.65, .65, -1.6, 1.6, 2.5, 3.7]], EIN = [[-1.0, 1.0, -.97, .97, 0, 1.16]], HO = [[-1.25, 1.25, -1.25, 1.25, 3.0, 3.32, { one: 1 }], [-1.5, 1.5, -1.5, 1.5, 4.9, 5.75, { one: 1 }], ...[-1, 1].flatMap(a => [-1, 1].map(b => [a * 1.2 - .1, a * 1.2 + .1, b * 1.2 - .1, b * 1.2 + .1, 0, 3, { tree: 1 }]))];
    const zelt = (x, z) => { const i = R() * 7 | 0; i < 4 ? haus('kuppel' + i % 3, x, z, v4(), 1.3, KU, { a: 1, dy: -.1 }) : haus('zelt' + i % 4, x, z, v4(), 1.2, ZE, { a: 1, dy: -.1 }); }, kram = (x, z) => zerbrich(wahl(['stuhl0', 'stuhl1', 'stuhl2', 'zwerg0', 'zwerg1', 'zwerg2', 'kasten', 'muell']), x, z, R() * 6, 1.2), holz = (x, z) => baum(wahl(['kiefer0', 'kiefer1', 'fichte0', 'fichte1']), x, z, .85 + R() * .4, { r: 1.9 }), licht_ = (x, z) => lampe('laterne', x, z, 1.25, 3.9, { yaw: R() * TAU, ax: .8 }), bau = (x, z) => zerbrich(wahl(['fass0', 'fass1', 'fass2', 'reifen', 'huetchen', 'absperr']), x, z, R() * 6, 1.2);
    const T = {
      camp(e, x, z, k) { const g = k % 3; if (g < 2) e(3.4, (x, z) => eben_(x, z, 2.6) ? g ? haus('bus', x, z, v4(), 1.3, BUS, { dy: -.12 }) : haus('wohnwagen', x, z, v4(), 1.25, WW, { dy: -.12 }) : zelt(x, z)); else e(2.4, zelt); e(2.2, zelt); e(1.2, kram); e(1.2, kram); if (R() < .5) e(1, licht_); },
      wald(e) { for (let i = 0; i < 3; i++) e(2.2, holz); if (R() < .3) e(2, (x, z) => haus('hochsitz', x, z, v4(), 1.25, HO, { a: 1 })); },
      kies(e, x, z, k) { if (frei(x, z, 3.4) && eben_(x, z, 2.6)) { if (k % 3 === 0) haus('kipper', x, z, v4(), 1.25, KI, { dy: -.1 }); else if (k % 3 === 1) haus('rohre', x, z, v4(), 1.1, RO, { dy: -.1 }); else haus('bauwagen', x, z, v4(), 1.1, [[-2.5, 2.5, -1.1, 1.1, .3, 3.4]], { dy: -.1 }); } e(1.6, (x, z) => haus('palette', x, z, v4(), 1.1, EIN)); e(1.2, bau); e(1.2, bau); if (R() < .4) e(1, licht_); },
      wiese(e) { e(2.4, (x, z) => R() < .6 ? baum('birke', x, z, .95 + R() * .3) : holz(x, z)); if (R() < .5) e(2, (x, z) => eben_(x, z, 1.5) ? haus('picknick', x, z, v4(), 1.2, [[-1.1, 1.1, -1, 1, .5, .88, { one: 1 }]]) : kram(x, z)); if (R() < .5) e(1.2, kram); },
    };
    // Lagerfeuer
    for (const f of w.P.feste.filter(f => f.k === 'feuer')) { { const { x, z } = f; stell('feuer', x, z, .4, 1.5, { a: 1.6 }); W.zonen.push({ x, y: 0, z, r: 2, k: 'feuer' }); W.lamps.push([x, 1.3, z]); licht(x, z, 17); w.feuer.push([x, .5, z, 1]); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .5, u = x + Math.sin(a) * 5, v = z + Math.cos(a) * 5; stell('stamm', u, v, a, 1.2, { a: .5 }); kiste(u, v, 2.4, 2.4, 0, .72, { one: 1 }); } for (const [a, b] of [[-9, 8], [9, 8], [-9, -8], [9, -9]]) zelt(x + a, z + b); } }
    // See mit Steg, Booten und Schilf
    for (const f of w.P.feste.filter(f => f.k === 'see')) { { const { x, z } = f, d = (a, b) => bowlD(BOWLS[w.BE[f.j * RN_ + f.i]], a, b); steg([x + 4, z + 13], [x + 4, z - 1], 2.8, -.02); steg([x - 11, z - 12], [x - 11, z + 1], 2.8, -.02); pad(x + 4, z + 1, 29, 0, -4, -.02); for (const [n, a, b, y] of [['boot0', 8, 3, .5], ['boot1', -7, -2, 1.8], ['boot0', -16, 4, 2.6]]) { stell(n, x + a, z + b, y, 1.15, { y: -.98, a: 0 }); kiste(x + a, z + b, 2.2, 2.6, -1.2, -.42, { one: 1 }); } for (const [a, b, y] of [[-2, -7, .4], [14, -2, 2.6]]) { stell('tretboot', x + a, z + b, y, 1.2, { y: -.95, a: 0 }); kiste(x + a, z + b, 2.8, 2.8, -1.2, -.2, { one: 1 }); kiste(x + a, z + b, 2.6, 2.6, 1.45, 1.86, { one: 1, bounce: 18, bn: 'Tretboothüpfer' }); }
      const um = (n, v, f_) => { for (let i = 0, k = 0; i < v && k < n; i++) if (f_(f.x + r2(30), f.z + r2(23)) !== false) k++; }; um(46, 700, (a, b) => { const q = d(a, b); if (q < -2.6 || q > .2 || !frei(a, b, 1.2)) return false; stell('schilf', a, b, R() * TAU, .85 + R() * .5, { y: Math.max(-1.5, terrain(a, b)), a: 0, wind: .16 }); }); um(12, 400, (a, b) => { const q = d(a, b); if (q < -7 || q > -2 || !frei(a, b, 1.6)) return false; stell('seerose', a, b, R() * TAU, .9 + R() * .5, { y: -.93, a: 0 }); }); } }
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + R() * .3, r = 22; if (Math.abs(Math.cos(a) - 1) < .3) continue; zerbrich(wahl(['absperr', 'huetchen', 'fass0']), w.bx + Math.sin(a) * r * .95, w.bz + Math.cos(a) * r, a, 1.2); } licht_(w.bx - 19, w.bz + 15); licht_(w.bx + 19, w.bz + 15);
    felder(K, w, T); schatz(K, w, licht_);
    streu(200, 9000, (x, z) => { if (layerAt(x, z) !== 21 || !frei(x, z, .8)) return false; stell('farn', x, z, R() * TAU, .7 + R() * .5, { a: .3, wind: .05 }); }, W.lim - 2); streu(70, 5200, (x, z) => { const l = layerAt(x, z); if (l < 18 || l > 20 || !frei(x, z, 1.4)) return false; const s = .6 + R() * .7, y = stell('fels' + (R() * 3 | 0), x, z, R() * TAU, s, { a: .5 }); if (s > .8) kiste(x, z, 1.9 * s, 1.7 * s, y - 1, y + 1.05 * s, { one: 1 }); }, W.lim - 2);
    gruen(K, w, l => l < 3 || l > 31 && l < 35, 'busch', 40, 1700, l => l === 34);
  },
  eis(K, w) {
    const { R, r2, wahl, S, E, B, HALB, stell, haus, pad, zerbrich, baum, lampe, frei, streu, flatter } = K, v4 = () => (R() * 4 | 0) * HALB;
    const BUDE = [[-2, 2, -1.2, 1.7, 0, 2.6], [-2.2, 2.2, -.9, .9, 2.6, 3.7]], SAU = [[-2.6, 2.6, -2, 2, 0, 2.7], [-3, 3, -1.5, 1.5, 2.7, 3.6], [-3, 3, -.7, .7, 3.6, 4.5]], FAS = [[-1.5, 1.5, -2.2, 2.2, 0, 3.2]], ZUB = [[-1.5, 1.5, -1.5, 1.5, 0, .95]], IGL = [[-1.9, 1.9, -1.9, 1.9, 0, 1.55], [-1.1, 1.1, -1.1, 1.1, 1.55, 2.3, { bounce: 18, bn: 'Igluhüpfer' }]], BLK = [[-.75, .75, -.75, .75, 0, 1.2]], STAP = [[-1.2, 1.2, -.6, .6, 0, 1.55]];
    const tanne = (x, z) => baum('tanne' + (R() * 3 | 0), x, z, .85 + R() * .4, { r: 1.9, wind: .03 }), licht_ = (x, z) => lampe('laterne', x, z, 1.15, 4.3, { r: 9 }), kram = (x, z) => zerbrich(wahl(['geschenk0', 'geschenk1', 'geschenk2', 'eimer', 'schlitten']), x, z, R() * 3, 1.15), kris = (x, z) => { const s = 1 + R() * .5, y = stell('kristall', x, z, R() * 6, s, { a: .6 }); kiste(x, z, .9 * s, .9 * s, y, y + 2.2 * s, { tree: 1 }); }, tonne = (x, z) => { const y = stell('tonne', x, z, R() * 6, 1.1, { a: .7 }); kiste(x, z, .9, .9, y, y + 1.2); W.lamps.push([x, y + 1.5, z]); licht(x, z, 7); w.feuer.push([x, y + 1.2, z, .5]); };
    /* Eisschollen: flache Klötze in verschiedenen Höhen, man springt von einem zum nächsten */
    const scholle = (x, z) => { const y = terrain(x, z), h = 1 + R() * 2.2, b = 2 + R() * 1.6; B.quader(x, y + h / 2 - .3, z, b, h + .6, b, 24); kiste(x, z, b, b, y - .6, y + h); schatten(x - b / 2, x + b / 2, z - b / 2, z + b / 2, .9, .3); };
    const T = {
      schnee(e) { e(1.8, (x, z) => R() < .5 ? stell('haufen', x, z, R() * TAU, 1 + R() * .8, { a: .3 }) : tanne(x, z)); e(1.8, (x, z) => { const s = .8 + R() * .5, y = stell('fels' + (R() * 3 | 0), x, z, R() * TAU, s, { a: .5 }); kiste(x, z, 1.9 * s, 1.7 * s, y - 1, y + 1.05 * s, { one: 1 }); }); if (R() < .5) e(1.2, kram); if (R() < .3) e(1.8, (x, z) => baum('kahl', x, z, .9 + R() * .4, { wind: .02 })); },
      wald(e) { for (let i = 0; i < 3; i++) e(2.2, tanne); if (R() < .4) e(1.4, (x, z) => haus('holzstapel', x, z, v4(), 1.1, STAP)); },
      markt(e, x, z, k) { if (k % 7 === 3 && frei(x, z, 3.4) && eben_(x, z, 2.4)) { const y = stell('pyramide', x, z, 0, 1.3, { a: 1.6 }); kiste(x, z, 4.6, 4.6, y, y + 3.1); kiste(x, z, 3.6, 3.6, y + 3.1, y + 5.7); kiste(x, z, 2.6, 2.6, y + 5.7, y + 9.2); K.dreh('fluegel', x, y + 10.8, z, 0, 1.35, [0, .9]); W.lamps.push([x, y + 4, z + 2.4], [x, y + 7, z + 1.8]); licht(x, z, 12); } else e(3.2, (x, z) => { const y = v4(), h = haus('bude' + (R() * 4 | 0), x, z, y, 1.2, BUDE, { a: 1.2, dy: -.08 }), u = x + Math.sin(y) * 2.6, v = z + Math.cos(y) * 2.6; W.lamps.push([u, h + 3, v]); licht(u, v, 8); }); e(1.4, tonne); e(1.2, kram); if (R() < .6) e(1.2, kram); if (R() < .5) e(1, licht_); },
      eis(e) { e(2.6, scholle); e(2.4, scholle); if (R() < .6) e(1.6, kris); if (R() < .5) e(1.4, (x, z) => haus('eisblock', x, z, v4(), 1.15, BLK, { a: .8 })); },
      sauna(e, x, z, k) { if (frei(x, z, 3.6) && eben_(x, z, 2.6)) { if (k & 1) { const y = haus('sauna', x, z, v4(), 1.15, SAU, { dy: -.08 }); w.rauch.push([x, y + 6.4, z, .3]); } else haus('fassauna', x, z, v4(), 1.15, FAS, { dy: -.08 }); } e(2, (x, z) => { const y = haus('zuber', x, z, 0, 1.15, ZUB); w.rauch.push([x, y + 1.2, z, .5]); W.zonen.push({ x, y: y + .4, z, r: 2.6, k: 'warm', v: .018 }); }); e(1.2, kram); e(1, licht_); },
      iglu(e, x, z) { if (frei(x, z, 2.6) && eben_(x, z, 2)) haus('iglu', x, z, v4(), 1.2, IGL, { a: 1.4, dy: -.05 }); e(1.6, kris); e(1.2, kram); if (R() < .5) e(1.8, tanne); },
    };
    for (const f of w.P.feste.filter(f => f.k === 'bahn')) { { const { x, z } = f, a = 18.4, b = 11.4, r = 8, eck = (sx, sz) => [0, 1, 2, 3, 4].map(i => { const q = i / 4 * HALB; return [x + sx * (a - r + Math.sin(q) * r), 1, z + sz * (b - r + Math.cos(q) * r)]; }); flatter([[x + 4, 1, z + b], ...eck(1, 1), ...eck(1, -1).reverse(), [x + 4, 1, z - b]], 'Bande'); flatter([[x - 4, 1, z - b], ...eck(-1, -1), ...eck(-1, 1).reverse(), [x - 4, 1, z + b]], 'Bande'); stell('tor', x - 14.8, z, HALB, 1.25, { a: .3 }); stell('tor', x + 14.8, z, -HALB, 1.25, { a: .3 }); haus('maschine', x + 5, z + 6, HALB, 1.2, [[-1, 1, -2, 2, 0, 1.6], [-.9, .9, -1.8, 1.8, 1.6, 2.4]]); } }
    for (const f of w.P.feste.filter(f => f.k === 'heiss')) { { const { x, z } = f; W.zonen.push({ x, y: -.8, z, r: 8, k: 'warm', v: .035 }); w.rauch.push([x, -.3, z, 6], [x, -.3, z, 6]); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + .2; if (i % 5 === 0) continue; const u = x + Math.cos(a) * 10.4, v = z + Math.sin(a) * 10.4, s = .8 + R() * .4; stell('fels' + i % 3, u, v, R() * 6, s, { a: .6 }); kiste(u, v, 1.9 * s, 1.7 * s, -1, 1.05 * s, { one: 1 }); } } }
    for (const [a, b] of [[-10, 8], [9, -12], [-9, -12]]) haus('eisblock', w.bx + a, w.bz + b, 0, 1.15, BLK, { a: 1 }); for (const [a, b] of [[-19.4, 14], [19.4, -12], [-19.4, -14]]) licht_(w.bx + a, w.bz + b);
    felder(K, w, T); schatz(K, w, licht_);
    streu(100, 4800, (x, z) => { if (layerAt(x, z) > 23 || !frei(x, z, 1.5) || w.BE[kNr(z) * RN_ + kNr(x)] >= 0) return false; stell('haufen', x, z, R() * TAU, .7 + R() * .9, { a: .25 }); }, W.lim - 2);
  }
};
// Ist es hier im Umkreis r ungefähr eben? Sonst stünden Sachen halb in der Luft
const eben_ = (x, z, r) => { const h = terrain(x, z); return [[r, 0], [-r, 0], [0, r], [0, -r], [r, r], [-r, r], [r, -r], [-r, -r]].every(([a, b]) => Math.abs(terrain(x + a, z + b) - h) < .9); };
// Jede Kachel bekommt die Sachen ihres Themas, verteilt auf die Ecken und die Mitte
function felder(K, w, T) {
  const { R, r2, frei } = K; for (let k = 0; k < RN_ * RN_; k++) { const f = T[w.TH[k]]; if (!f) continue; const cx = kMi(k % RN_), cz = kMi(k / RN_ | 0), L = [[-4.3, -4.3], [4.3, -4.3], [-4.3, 4.3], [4.3, 4.3], [0, 0]].sort(() => R() - .5); f.call(T, (m, g) => { while (L.length) { const [a, b] = L.pop(), x = cx + a + r2(.8), z = cz + b + r2(.8); if (Math.max(Math.abs(x), Math.abs(z)) < W.lim - 3 && frei(x, z, m) && eben_(x, z, Math.min(m, 1.6))) { g(x, z); return; } } }, cx, cz, k); }
}
function schatz(K, w, lampe_) { for (const g of w.gold) { const x = kMi(g % RN_), z = kMi(g / RN_ | 0); for (const [a, b] of [[-5.4, -5.4], [5.4, 5.4]]) if (K.frei(x + a, z + b, 1)) lampe_(x + a, z + b); } }
// Büsche und Grasbüschel dort, wo Wiese gemalt ist
function gruen(K, w, wiese, busch, nb, ng, blueht) {
  const { R, K: KL, stell, frei, streu } = K; streu(nb * 4, 6000, (x, z) => { if (!wiese(layerAt(x, z)) || !frei(x, z, 1.2) || !eben_(x, z, 1.3)) return false; stell(busch + (R() * 3 | 0), x, z, R() * TAU, .8 + R() * .7, { a: .4, wind: .03 }); }, W.lim - 2);
  streu(ng * 4, 26000, (x, z, k) => { const l = layerAt(x, z); if (!wiese(l) || (W.nz(x * .12 + 5, z * .12) < .42 && R() < .8)) return false; if (k % 3) return; if (blueht(l) && R() < .5) KL.put('blume', x, terrain(x, z) - .03, z, R() * TAU, .9 + R() * .5, 1, .1); else KL.put('buschel', x, terrain(x, z) - .03, z, R() * TAU, .8 + R() * .7, .7 + R() * .6, .12); }, W.lim);
}
