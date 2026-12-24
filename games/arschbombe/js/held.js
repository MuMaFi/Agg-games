// Spielfigur: Skelett aus starren Teilen (wie damals) und rechnerische Animation
// SCHL: rastet eine Schwingung auf ihre beiden Endlagen ein
const SCHL = x => (Math.floor(x / PI) + .5) * PI;
const HPAR = { head: 'torso', oaL: 'torso', oaR: 'torso', uaL: 'oaL', uaR: 'oaR', obL: 'body', obR: 'body', usL: 'obL', usR: 'obR', torso: 'body' };
const heroCache = {};
// Silhouette: nur sichtbar, wo etwas mindestens .7 m vor der Figur steht (Gegnerpulk, Schirm, Wand). Wird vor der Figur gezeichnet, damit sie sich nicht selbst verdeckt.
const SCHEMEN = new THREE.ShaderMaterial({ depthFunc: THREE.GreaterDepth, depthWrite: false, uniforms: { a: { value: new THREE.Color(0x9ff6ff) }, b: { value: new THREE.Color(0x14407c) } },
  vertexShader: 'void main() { vec4 m = modelViewMatrix * vec4(position, 1.); vec4 p = projectionMatrix * m, q = projectionMatrix * vec4(m.xy, min(m.z + .7, -.2), 1.); gl_Position = vec4(p.xy, q.z / q.w * p.w, p.w); }',
  fragmentShader: 'uniform vec3 a, b; void main() { vec2 g = mod(floor(gl_FragCoord.xy / 2.), 2.); gl_FragColor = vec4(g.x == g.y ? a : b, 1.);\n#include <colorspace_fragment>\n}' });
// Waffe in der rechten Hand: [Modell, Lage, Drehung, Größe, Farbe]. Die Längsachse +z zeigt bei angewinkeltem Arm nach oben
const HAND = { uwe: ['stab', [0, 0, 0], [0, -.22, 0], [1, 1, 1]], gerda: ['nudel', [.1, 0, -.3], [0, -.4, 0], [.92, .92, 1.45], 0xff78b4], kalle: ['schale', [0, -.03, .07], [PI / 2, 0, 0], [.95, .95, .95]], ronny: ['hantel', [0, 0, .01], [0, 0, 0], [1, 1, 1]], mia: ['band', [0, 0, 0], [0, -.35, 0], [1, 1, 1]], dieter: ['beil', [0, 0, .03], [0, -.62, -PI / 2], [1.1, 1.1, 1.1]], schorsch: ['gewehr', [0, 0, 0], [PI / 2, 0, 0], [1, 1, 1]], olga: ['eis', [-.4, 0, .74], [0, -.5, PI / 2], [1.9, 1.9, 1.9]] };
class Hero {
  constructor(id, welt = 'frei') {
    const d = M_HELDEN[id], C = heroCache[id] = heroCache[id] || { tex: pixTex(d.tex), g: Object.fromEntries(Object.entries(d.parts).map(([k, p]) => [k, unpackMesh(p)])) };
    const T = schneider(id, welt, C), stoff = T && lambert({ map: T.tex }); this.id = id; this.welt = welt; this.root = new THREE.Group(); this.tilt = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.tilt); this.tilt.add(this.body); this.body.position.y = .6; this.root.scale.setScalar(d.scale); this.scale = d.scale;
    this.mat = lambert({ map: C.tex }); this.j = { body: this.body }; const o = { body: [0, .6, 0] };
    for (const k of ['torso', 'head', 'oaL', 'oaR', 'uaL', 'uaR', 'obL', 'obR', 'usL', 'usR']) { const z0 = T?.zeig[k], m = new THREE.Mesh(z0 ? ausschnitt(C.g[k], z0) : C.g[k].clone(), this.mat), p = HPAR[k]; if (z0 === 0) m.geometry.setIndex([]); m.geometry.faces = C.g[k].faces; o[k] = d.parts[k].o; m.position.set(o[k][0] - o[p][0], o[k][1] - o[p][1], o[k][2] - o[p][2]); this.j[p].add(m); this.j[k] = m; m.frustumCulled = false; m.renderOrder = 2; const z = new THREE.Mesh(m.geometry, SCHEMEN); z.frustumCulled = false; z.renderOrder = 1; m.add(z); if (T?.teile[k]) for (const [f, n] of [[stoff, 2], [SCHEMEN, 1]]) { const q = new THREE.Mesh(T.teile[k], f); q.frustumCulled = false; q.renderOrder = n; m.add(q); } }
    const H = HAND[id]; if (H) { const w = this.hand = new THREE.Mesh(unpackMesh(M_KLEIN.m[H[0]]), lambert({ map: KLTEX, alphaTest: .5, color: H[4] || 0xffffff })); w.position.set(H[1][0] - .01, H[1][1] - .275, H[1][2] + .03); w.rotation.set(...H[2]); w.scale.set(...H[3]); w.frustumCulled = false; w.renderOrder = 2; this.j.uaR.add(w); }
    // Skater: Dose in der Hand, das Brett hängt an der Figur, nicht am Körper
    if (d.parts.dose) { const w = this.hand = new THREE.Mesh(C.g.dose, this.mat); w.position.set(-.01, -.275, .05); w.frustumCulled = false; w.renderOrder = 2; this.j.uaR.add(w); }
    if (d.parts.brett) { const b = this.brett = new THREE.Mesh(C.g.brett, lambert({ map: C.tex, side: THREE.DoubleSide })); if (welt === 'eis') { const g = b.geometry = ausschnitt(C.g.brett, [0, 27]), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i), P.getY(i) - .1, P.getZ(i) * 1.14); this.flach = .1; } /* im Winter ein Snowboard ohne Rollen */ this.root.add(b); b.rotation.order = 'YXZ'; b.frustumCulled = false; b.renderOrder = 2; this.bq = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 }; }
    this.hieb = 0; this.hs = 1; this.flex = 0; this.c = {}; this.ph = 0; this.t = rnd(9); this.sq = 0; this.sv = 0; this.faceT = 0; this.blink = 2; this.hurt = 0; this.spin = 0; this.wurf = 0; this.sa = 1; this.vc = {}; this.n = 0; this.sh = this.sw = this.su = 0;
  }
  face(k, dur = 0) { this.want = k; this.faceT = dur; }
  squash(v) { this.sv += v < 0 ? v * .3 : v * .6; }
  _face(k) { if (this.cur === k) return; this.cur = k; const g = this.j.head.geometry; g.setAttribute('uv', g.faces[k] || g.faces.n); }
  // Fahren statt laufen: seitlich auf dem Brett, ab und zu anschieben, im Sprung ein Kickflip, auf Seilen quer
  fahren(s, T, dt, m) {
    this.trag = 0;
    const t = this.t, q = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 }, r = clamp(s.run, 0, 1.25), seit = (a, tief) => { Object.assign(T, { bry: -1.12, try: -.12, hry: 1.02, hrx: 0, hrz: 0, trx: .16 + tief * .3, brx: 0, by: .165 - tief * .16, tLx: -.18 - tief * .75, tRx: -.18 - tief * .75, kL: .32 + tief * 1.3, kR: .32 + tief * 1.3, tLz: .34, tRz: -.34, aLx: .1, aRx: -.15, aLz: .75 + a, aRz: -.6 - a, eL: -.45, eR: -.9 }); };
    if (m === 'ground') {
      const n = r > .12 && s.sp < 13 ? (this.sch = ((this.sch || 0) + dt * (.62 + r * .2)) % 1) : (this.sch = .5), w = n < .42 ? 1 : 0, v = n < .16 ? 1 : -1; seit(Math.sin(SCHL(t * 2.2)) * .08 + (r > .12 ? .12 : 0), r > .12 ? .16 : .02);
      if (w > 0) { T.bry += .85 * w; T.hry -= .75 * w; T.trx += .3 * w; T.tRx = lerp(T.tRx, .15 - v * .75, w); T.kR = lerp(T.kR, .35 + Math.max(0, -v) * .8, w); T.tRz = lerp(T.tRz, -.42, w); T.by -= .1 * w; T.aLx += .5 * v * w; T.aRx -= .5 * v * w; }
      T.brz = (s.turn || 0) * -.32; q.rz = (s.turn || 0) * -.22; if (r <= .12) { T.trz = Math.sin(SCHL(t * 1.9)) * .06; T.hry = .9 + Math.sin(SCHL(t * .8)) * .25; }
    } else if (m === 'air') { const up = clamp(s.vy / 12, -1, 1); seit(.35, up > 0 ? .55 * up : .2); T.by = .3; q.y = .1 + .1 * Math.max(0, up); q.rx = -up * .35; q.rz = (s.flip || 0) * TAU * 1; q.ry = 0;
    } else if (m === 'slide') { seit(.3, .85); T.trz = -.25; T.aLz = 1.5; T.aRz = -.35; T.aRx = .5; T.eR = -.2; q.ry = Math.sin(t * 9) * .06 + .5; T.brz = (s.turn || 0) * -.4 + .12;
    } else if (m === 'rail') { seit(.5 + Math.sin(SCHL(t * 5)) * .2, .38); T.bry = -.2; T.hry = .1; T.trz = Math.sin(SCHL(t * 4.3)) * .15; q.ry = PI / 2; q.y = -.1;
    } else if (m === 'swim') { q.x = 0; q.y = .42; q.z = .75; q.rx = -.12; this.trag = 2; T.aLx = T.aRx = -2.1; T.aLz = .12; T.aRz = -.12; T.eL = T.eR = -.2;
    } else if (m === 'dead') { q.x = -1.05; q.z = .1; q.y = .25; q.rz = PI; q.ry = .5; /* liegt mit den Rollen nach oben daneben */
    } else { this.trag = 1; T.aLx = .06; T.aLz = .44; T.eL = -.12; T.fL = -.22; if (m === 'dance') { const u = SCHL(t * 7.6), S = Math.sin(u), C = Math.cos(u / 2) * 1.4; T.aRx = -2.6 + .45 * S; T.aRz = -.2; T.eR = -.3; T.trz = .1 * C; T.brz = 0; T.bry = .24 * C; T.try = 0; T.hrz = -.16 * C; } }
    const auf = m === 'ground' || m === 'air' || m === 'rail' || m === 'slide'; if (auf && this.flach) T.by -= this.flach; this.bz = q; return m === 'ground' || m === 'air' || m === 'rail' || m === 'slide' ? 1 : 0;
  }
  // Das Brett sitzt dort, wo die Hände sind: 1 unter dem linken Arm, 2 mit beiden Händen vor sich, sonst unter den Füßen
  brettLage(s, dt) {
    const b = this.bq, q = this.bz, t = this.trag, V = this.bv || (this.bv = [new THREE.Vector3(), new THREE.Vector3()]); this.tz = t && t === this.ta ? this.tz + dt : 0; this.ta = t; if (t) { this.root.updateMatrixWorld(true); ['uaL', 'uaR'].forEach((n, i) => this.root.worldToLocal(this.j[n].localToWorld(V[i].set(0, -.28, .03)))); if (t === 1) Object.assign(q, { x: V[0].x + .05 - (this.flach || 0), y: V[0].y + .17, z: V[0].z + .02, rx: -.2, ry: 0, rz: PI / 2 }); else Object.assign(q, { x: (V[0].x + V[1].x) / 2, y: (V[0].y + V[1].y) / 2 - .13, z: (V[0].z + V[1].z) / 2 + .5 }); }
    const g = t && this.tz > .25 ? 1 : 1 - Math.exp(-(t ? 14 : 18) * dt); for (const i in q) b[i] = i === 'rz' && s.flip > 0 ? q[i] : b[i] + (q[i] - b[i]) * g; const e = this.brett; e.position.set(b.x, b.y, b.z); e.rotation.set(b.rx, b.ry, b.rz);
  }
  /* s: { mode, sp (m/s), run 0..1, vy, dance, lean } */
  // Stop-Motion: Die Figur springt hart von Haltung zu Haltung, dazwischen gibt es keine Übergänge, nur Welt und Kamera sind flüssig.
  // Der Rhythmus ist immer gleich: halb hin, ein Stück darüber hinaus, Endlage, halten. Gestaucht wird dabei nichts
  pose(s, dt) {
    this.sa += dt; const lauf = s.mode === 'ground' && s.run > .12 && !this.brett; let neu = this.sa > .07;
    if (lauf) { const h = this.ph / PI, d = h + this.sa * (3 + s.sp * .92) / this.scale / PI; neu = Math.floor(d * 4) !== Math.floor(h * 4) || this.sa > .16; }
    if (!neu && this.sa > .025) neu = s.mode !== this.sm || this.hieb > this.sh || this.wurf > this.sw || this.hurt > this.su; if (!neu) return false;
    dt = Math.min(this.sa, .16); this.sa = 0; this.sm = s.mode; this.n++; this._pose(s, dt); this.sh = this.hieb; this.sw = this.wurf; this.su = this.hurt; return true;
  }
  _pose(s, dt) {
    this.t += dt; const t = this.t, m = s.mode, T = { by: 0, brx: 0, bry: 0, brz: 0, trx: 0, try: 0, trz: 0, hrx: 0, hry: 0, hrz: 0, aLx: 0, aLz: .16, aRx: 0, aRz: -.16, eL: -.3, eR: -.3, fL: 0, fR: 0, tLx: 0, tLz: .03, tRx: 0, tRz: -.03, kL: .05, kR: .05 }; let k = 16;
    if (m === 'ground') {
      const r = clamp(s.run, 0, 1.25), i = 1 - Math.min(1, r * 2.2); this.ph += dt * (3 + s.sp * .92) / this.scale; const h = this.ph / PI, S = Math.floor(h) & 1 ? -1 : 1, z = Math.floor((h - Math.floor(h)) * 4), q = Math.min(1, r * 1.6);
      // Ein Schritt sind vier Bilder: Knie hoch, weit gestreckt in der Luft, aufsetzen, halten. w = wie weit die Arme und der Oberkörper schwingen
      const w = [.1, 1.3, 1, 1][z] * S, vorn = [[-1.05, 1.75], [-1.3, .55], [-.72, .16], [-.66, .2]][z], hint = [[.12, .2], [.72, .75], [.62, 1.05], [.6, 1.2]][z], L = S > 0 ? vorn : hint, Q = S > 0 ? hint : vorn;
      T.tLx = L[0] * q; T.kL = lerp(.05, L[1], q); T.tRx = Q[0] * q; T.kR = lerp(.05, Q[1], q); T.by = [.03, .1, -.045, -.045][z] * q;
      T.aLx = w * 1.05 * q; T.aRx = -w * 1.05 * q; T.eL = lerp(-.3, -1.45 + .3 * w, q); T.eR = lerp(-.3, -1.45 - .3 * w, q); T.aLz = lerp(.16, .24, q); T.aRz = -T.aLz; T.try = .34 * w * q; T.hry = -.28 * w * q; T.bry = -.12 * w * q; T.brz = .05 * w * q; T.hrz = -.07 * w * q; T.trx = .17 * q + (s.lean || 0); T.hrx = -.13 * q; T.trz = (s.turn || 0) * .35 * q; T.brz += (s.turn || 0) * .2 * q;
      if (i > 0) { const b = Math.sin(SCHL(t * 2.4)); T.trx += b * .03 * i; T.by += (b * .012 + .004) * i; T.aLz += (.03 * b + .04) * i; T.aRz -= (.03 * b + .04) * i; T.brz += Math.sin(t * .9) * .035 * i; T.trz -= Math.sin(t * .9) * .05 * i; T.hry += Math.sin(t * .55) * .35 * i * (Math.sin(t * .23) > 0 ? 1 : .2); }
      if (this.hand) { T.aRx = T.aRx * .4 + .1; T.eR = lerp(-1.28 + .04 * Math.sin(t * 2.4), -1.5 - .14 * S, q); T.aRz -= .1; } // bewaffneter Arm bleibt angewinkelt
    } else if (m === 'air') {
      const up = clamp(s.vy / 12, -1, 1), fl = this.n & 1 ? 1 : -1, g = up > 0 ? up : 0, d = up < 0 ? -up : 0; T.tLx = -1.25 * g - .55 * (1 - g) + d * .25 * fl; T.kL = 1.5 * g + .8 * (1 - g); T.tRx = .35 * g - .15 * (1 - g) - d * .25 * fl; T.kR = .75 + .2 * d; T.aLz = 1.1 + d * (.9 + .25 * fl); T.aRz = -1.1 - d * (.9 - .25 * fl); T.aLx = -.5 * g; T.aRx = -.9 * g; T.eL = T.eR = -.5 + .2 * d; T.trx = .12 - .2 * d; T.hrx = .2 * d - .1; k = 13;
    } else if (m === 'slide') { // Bauchrutscher
      const w = Math.sin(t * 13), v = Math.sin(t * 3); T.brx = 1.44; T.by = -.29 + .012 * w; T.trx = -.12; T.hrx = -1.02; T.hrz = v * .08; T.aLx = -2.85; T.aRx = -2.85; T.aLz = .22; T.aRz = -.22; T.eL = T.eR = -.12; T.tLx = .16 + .12 * w; T.tRx = .16 - .12 * w; T.tLz = .16; T.tRz = -.16; T.kL = .2 - .1 * w; T.kR = .2 + .1 * w; T.brz = (s.turn || 0) * .5; k = 20;
    } else if (m === 'bomb') { T.brx = -.5; T.trx = .62; T.hrx = .22; T.tLx = T.tRx = -2.05; T.tLz = .16; T.tRz = -.16; T.kL = T.kR = 2.15; T.aLx = T.aRx = -1.22; T.aLz = -.1; T.aRz = .1; T.eL = T.eR = -1.15; k = 30;
    } else if (m === 'rail') { const w = Math.sin(SCHL(t * 7)), v = Math.sin(SCHL(t * 4.3)); T.bry = 1.25; T.by = -.17; T.tLx = -.75; T.tRx = -.55; T.tLz = .5; T.tRz = -.5; T.kL = 1.05; T.kR = .95; T.trx = .25; T.trz = .1 * w; T.brz = .07 * v; T.aLz = 1.35 + .25 * w; T.aRz = -1.35 + .25 * w; T.eL = T.eR = -.35; T.try = -.35; T.hry = -.85; k = 16;
    } else if (m === 'swim') { this.ph += dt * 7; const f = SCHL(this.ph), w = Math.sin(f * 2.2); T.brx = .95 * Math.min(1, s.run + .25); T.by = -.05 + .03 * Math.sin(t * 3); T.hrx = -.7 * Math.min(1, s.run + .2); T.aLx = -1.5 + 1.4 * Math.sin(f); T.aRx = -1.5 - 1.4 * Math.sin(f); T.aLz = .5; T.aRz = -.5; T.eL = T.eR = -.5; T.tLx = .3 * w; T.tRx = -.3 * w; T.kL = T.kR = .4; T.try = .25 * Math.sin(f); k = 14;
    } else if (m === 'dead') { T.brx = -1.5; T.by = -.36; T.aLz = 1.5; T.aRz = -1.5; T.tLz = .35; T.tRz = -.35; T.kL = .3; T.hrx = -.15; k = 9;
    } else if (m === 'dance') { const b = SCHL(t * 7.6), S = Math.sin(b), C = Math.cos(b / 2), n = 'uwe gerda kalle mia dieter schorsch olga ronny'.split(' ').indexOf(this.id); const u = t * 7.6 / PI % 1, z = u < .17 ? 0 : u < .4 ? 1 : 2, hoch = [.5, 1, 0][z]; T.by = hoch * .16; /* hüpft auf jeden Schlag, immer ein anderes Knie hoch */ T.kL = .08 + (S > 0 ? 1.3 : .25) * hoch; T.kR = .08 + (S > 0 ? .25 : 1.3) * hoch; T.tLx = -T.kL * .6; T.tRx = -T.kR * .6;
      if (n % 3 === 0) { T.aLz = 2.5 + .3 * S; T.aRz = -2.5 + .3 * S; T.eL = T.eR = -.5; T.brz = .16 * C; T.trz = -.24 * C; T.hrz = .15 * C; } else if (n % 3 === 1) { T.aLx = -1.5 + .5 * S; T.aRx = -1.5 - .5 * S; T.eL = T.eR = -1.3; T.bry = .5 * C; T.try = -.7 * C; T.brz = .13 * S; } else { T.aLx = -2.9; T.eL = -.2 + .25 * S; T.aRz = -.7; T.eR = -1.9; T.trz = .2 * C; T.brz = -.14 * C; T.hry = .3 * C; } k = 18; }
    const B = this.brett ? this.fahren(s, T, dt, m) : 0; if (B) k = m === 'ground' && s.run < .12 ? 9 : 13;
    if (this.hurt > 0) { this.hurt -= dt; const h = clamp(this.hurt * 4, 0, 1); T.trx -= .55 * h; T.hrx -= .3 * h; T.aLz += .8 * h; T.aRz -= .8 * h; }
    if (this.wurf > 0) { this.wurf -= dt; const h = clamp(this.wurf / .2, 0, 1); T.aRx = h > .6 ? -2.9 : h > .3 ? 1.15 : .8; T.eR = -.25; T.try += h > .55 ? .5 : -.4; k = Math.max(k, 27); }
    if (this.hieb > 0) { this.hieb -= dt; const h = 1 - clamp(this.hieb / .24, 0, 1); T.aRx = -1.35; T.eR = -.15; T.aRz = (h < .3 ? -1.1 : h < .65 ? .8 : .55) * this.hs; T.try += this.hs * (h < .3 ? -.9 : .9); k = 34; }
    if (this.flex > 0 || (m === 'dance' && this.id === 'ronny')) { this.flex -= dt; const w = Math.sin(t * 15) * .07; T.aLx = T.aRx = 0; T.eL = T.eR = 0; T.aLz = 1.5 + w; T.aRz = -1.5 + w; T.fL = 1.85 + w; T.fR = -1.85 + w; T.trx = -.14; T.hry = Math.sin(SCHL(t * 5)) * .5; T.try = Math.sin(SCHL(t * 5)) * .22; k = Math.max(k, 26); }
    const c = this.c, V = this.vc, lauf = m === 'ground' && s.run > .12 && !this.brett, arm = this.hieb > 0 || this.wurf > 0;
    for (const n in T) { const v = V[n], x = T[n]; if (!v || lauf || arm && (n === 'aRx' || n === 'aRz' || n === 'eR' || n === 'try')) { V[n] = { a: x, b: x, n: 9 }; c[n] = x; continue; } if (Math.abs(x - v.b) > .09) { v.a = c[n]; v.n = 0; } else v.n++; v.b = x; c[n] = v.n > 1 ? x : v.a + (x - v.a) * (v.n ? n[0] === 'b' ? 1 : 1.16 : .5); }
    for (let i = Math.ceil(dt / .017), h = dt / i; i > 0; i--) { this.sv += (-this.sq * 420 - this.sv * 21) * h; this.sq = clamp(this.sq + this.sv * h, -.45, .4); } const sy = 1 + this.sq, sx = 1 - this.sq * .55, j = this.j, R = (o, x, y, z) => o.rotation.set(x, y, z);
    this.tilt.scale.set(sx, sy, sx); this.body.position.y = .6 + c.by; if (s.flip > 0 && !this.brett) this.spin = s.flip * TAU; else this.spin = m === 'bomb' ? this.spin * .85 : 0;
    R(this.body, c.brx + this.spin, c.bry, c.brz); R(j.torso, c.trx, c.try, c.trz); R(j.head, c.hrx, c.hry, c.hrz); R(j.oaL, c.aLx, 0, c.aLz); R(j.oaR, c.aRx, 0, c.aRz); R(j.uaL, c.eL, 0, c.fL); R(j.uaR, c.eR, 0, c.fR); R(j.obL, c.tLx, 0, c.tLz); R(j.obR, c.tRx, 0, c.tRz); R(j.usL, c.kL, 0, 0); R(j.usR, c.kR, 0, 0); if (this.brett) this.brettLage(s, dt);
    this.blink -= dt; if (this.blink < -.12) this.blink = rnd(1.5, 4.5); this.faceT -= dt; this._face(this.faceT > 0 ? this.want : this.hurt > 0 || m === 'dead' ? 'aua' : m === 'dance' || m === 'bomb' || m === 'rail' ? 'yeah' : this.blink < 0 ? 'zu' : 'n');
  }
}
