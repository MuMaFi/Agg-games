// Spielfigur: laufen, rutschen, springen, Arschbombe, Seile, Rutschen, schwimmen, Tricks
const inp = { x: 0, y: 0, jump: 0, slide: 0, jp: 0, sp: 0, act: 0, keys: {} }, _o = {};
const REIB = { 0: .44, 1: .44, 2: .44, 3: .34, 4: .13, 5: .11, 6: .11, 7: 1.1, 8: .22, 9: .26, 18: .5, 19: .6, 20: .3, 21: .34, 22: .15, 23: .17, 24: .035, 25: .045, 26: .3, 27: .05, 28: .2, 29: .34, 30: .34, 31: .42, 32: .44, 33: .44, 34: .44, 35: .3, 38: .2, 39: .1, 40: .4 };
const heal = v => { G.p.hp = Math.min(S.maxhp, G.p.hp + v * (G.wut > 0 ? Math.max(.12, 1 - G.ov / HART.vr) : 1)); };

function spielerStep(dt) {
  const p = G.p, nass = CHARS[SAVE.char].nass; p.inv -= dt; p.slideCd -= dt; p.muede = Math.max(0, (p.muede || 0) - dt / 1.5); p.railCd -= dt; inp.jp -= dt; inp.sp -= dt; p.luft = p.ground ? 0 : p.luft + dt; G.rausch -= dt; heal(S.regen * dt);
  let ix = inp.x, iz = inp.y; const il = Math.hypot(ix, iz); if (il > 1) { ix /= il; iz /= il; }
  const f = -iz, wx = Math.cos(yaw) * ix - Math.sin(yaw) * f, wz = -Math.sin(yaw) * ix - Math.cos(yaw) * f, wl = Math.hypot(wx, wz);
  if (p.rail) { schiene(dt, wx, wz); trickStep(dt); return; }
  const max = 8.6 * S.speed * (G.rausch > 0 ? 1.12 : 1) * (p.swim ? nass ? 1.35 : .8 : 1); let sp = Math.hypot(p.vx, p.vz), gx = 0, gz = 0; p.coy = p.ground ? .1 : p.coy - dt;
  if (p.ground) {
    const want = inp.slide && !p.swim; if (want && !p.slide) { p.slide = 1; p.slN = 0; if (p.slideCd <= 0 && sp > 2) { const b = Math.max(sp, max * (1.55 - Math.min(2, p.muede) * .17)) / sp; p.vx *= b; p.vz *= b; p.slideCd = .9; p.muede = Math.min(3, p.muede + 1); Snd.play('slide'); hero.squash(-2.4); FX.staub(p.x, p.y, p.z, 5); } } if (!want) p.slide = 0;
    if (!p.skim && !p.swim) { const e = .6, hx = groundAt(p.x + e, p.z, p.y) - groundAt(p.x - e, p.z, p.y), hz = groundAt(p.x, p.z + e, p.y) - groundAt(p.x, p.z - e, p.y); gx = Math.abs(hx) > 1.7 ? 0 : hx / (2 * e); gz = Math.abs(hz) > 1.7 ? 0 : hz / (2 * e); }
    if (p.slide || p.skim) {
      p.vx -= gx * 27 * dt; p.vz -= gz * 27 * dt; const l = p.skim ? .3 : (p.dach ? .3 : W.ort.glatt?.(p.x, p.z) ? .035 : REIB[layerAt(p.x, p.z)] ?? .3) * (1 - Math.min(.7, S.glatt)); let k = Math.exp(-l * dt);
      if (wl > .15 && sp > 1) { const a = Math.atan2(p.vx, p.vz), d = angd(Math.atan2(wx, wz), a), q = clamp(d, -2.9 * wl * dt, 2.9 * wl * dt); if (Math.abs(d) > 2.1) k *= 1 - 2.4 * dt; const s = Math.sin(a + q) * sp, c = Math.cos(a + q) * sp; p.vx = s; p.vz = c; p.turn = clamp(d, -1, 1); } p.vx *= k; p.vz *= k; if (p.slide && !p.skim) bowling(p, sp);
    } else { const eis = !p.dach && layerAt(p.x, p.z), k = Math.min(1, dt * (sp > max * 1.08 ? 2.6 : eis === 24 || eis === 25 || W.ort.glatt?.(p.x, p.z) ? 3.4 : S.brett ? 7.5 : 13)); p.vx += (wx * max - p.vx) * k; p.vz += (wz * max - p.vz) * k; if (S.brett) umfahren(p, sp); }
  } else if (p.bomb) { if ((p.bT += dt) > 3) { p.bomb = 0; p.ziel = null; } if (p.ziel) { const h = Math.max(.05, (p.y - p.ziel.y) / 44), ax = clamp((p.ziel.x - p.x) / h, -15, 15), az = clamp((p.ziel.z - p.z) / h, -15, 15), k = Math.min(1, dt * 11); p.vx += (ax - p.vx) * k; p.vz += (az - p.vz) * k; } }
  else if (wl > .1) { const t = Math.min(1, dt * 4.2), ns = Math.max(sp, Math.min(max, sp + 26 * dt)); let ax = p.vx + (wx / wl * ns - p.vx) * t, az = p.vz + (wz / wl * ns - p.vz) * t; const l = Math.hypot(ax, az) || 1, dot = (p.vx * wx + p.vz * wz) / ((sp || 1) * wl), keep = dot > -.2 ? ns : l; p.vx = ax / l * keep; p.vz = az / l * keep; }
  sp = Math.hypot(p.vx, p.vz); if (sp > 32) { p.vx *= 32 / sp; p.vz *= 32 / sp; } p.turn = lerp(p.turn, 0, Math.min(1, dt * 5));
  // Springen
  if (inp.jp > 0 && !p.bomb && (p.coy > 0 || p.jumps > 0)) {
    if (p.coy > 0) { if (p.slide) { p.vx *= 1.09; p.vz *= 1.09; } p.vy = 12.6 + Math.max(0, p.vg) * .5; if (p.swim) { FX.spritz(p.x, p.y + 1, p.z, 12, 5); Snd.play('splash'); welle(p.x, p.z, .35); } FX.staub(p.x, p.y, p.z, 3); }
    else { p.jumps--; p.vy = 12.2; p.flip = 1; if (wl > .3) { const a = lerp(p.vx, wx / wl * Math.max(sp, max), .55), b = lerp(p.vz, wz / wl * Math.max(sp, max), .55); p.vx = a; p.vz = b; } FX.ring(p.x, p.y - .2, p.z, 1.6, 0xffffff, .28, .3); trick(S.brett ? 'Kickflip' : 'Salto', S.brett ? 20 : 14); }
    p.ground = 0; p.coy = 0; p.slide = 0; p.swim = 0; p.skim = 0; inp.jp = 0; p.apex = p.y; Snd.play('jump'); hero.squash(3.2);
  }
  // Arschbombe: kann nur, wer S.bombe hat (Olga). Den Sprung vom Turm am Anfang macht jeder
  if (S.bombe && !p.ground && inp.sp > 0 && !p.bomb && p.y - Math.max(terrain(p.x, p.z), waterAt(p.x, p.z)) > 1) { p.bomb = 1; p.bT = 0; p.vy = Math.min(-14, p.vy - 8); p.apex = Math.max(p.apex, p.y); p.vx *= .55; p.vz *= .55; inp.sp = 0; p.ziel = bombZiel(p); Snd.play('dive'); hero.squash(-1.8); }
  p.flip = Math.max(0, p.flip - dt * 2.4); const py = p.y; if (!p.ground) { p.vy -= (p.bomb ? 95 : p.vy > 0 && !inp.jump && p.stoss <= 0 ? 44 : 30) * dt; p.stoss -= dt; p.vy = Math.max(p.vy, p.bomb ? -54 : -32); if (S.gleit && inp.jump && !p.bomb && p.vy < -4.2 && p.gl < 1.8) { p.gl += dt; p.vy = lerp(p.vy, -4.2, Math.min(1, dt * 16)); trick('Gleitflug', 8, 1); if (Math.random() < .5) P.add(p.x + rnd(-.7, .7), p.y + 1.2, p.z + rnd(-.7, .7), -p.vx * .1, rnd(0, 1), -p.vz * .1, { s: .3, t: .4, puff: 1, col: 0xffffff, g: 0 }); } p.y += p.vy * dt; p.apex = Math.max(p.apex, p.y); }
  const ox = p.x, oz = p.z; p.x = clamp(p.x + p.vx * dt, -W.lim, W.lim); p.z = clamp(p.z + p.vz * dt, -W.lim, W.lim); wand(p); if (W.K) klippe(p, ox, oz);
  // Boden und Wasser
  const bombe = p.bomb;
  let g = groundAt(p.x, p.z, Math.max(py, p.y)), on = hitSolid; const wa = waterAt(p.x, p.z); let sw = 0, sk = 0; sp = Math.hypot(p.vx, p.vz); p.dach = on;
  if (wa > g + .3) { if (p.bomb) g = wa - .1; else if (sp > 12.5 && !p.swim) { g = wa + .03; sk = 1; } else if (wa - 1.1 > g) { g = wa - 1.1; sw = 1; } if (!p.bomb && !sk && !p.ground && py > wa && p.y <= wa) { FX.platsch(p.x, wa, p.z, 1.6 + Math.min(1.6, -p.vy * .06), 1); Snd.play('splash'); } }
  const B = G.boss; let kopf = 0; if (p.bomb && B && B.hp > 0 && !B.auf && Math.hypot(B.x - p.x, B.z - p.z) < B.r + .4) { const h = B.y + B.h * .8; if (py > h - 1.2 && h > g) { g = h; kopf = 1; on = null; } }
  if (p.ground) {
    const vg = (g - p.y) / dt; if (g < p.y - (sw ? 2.5 : .75) || (sp > 11 && p.vg > 2.5 && g < p.y + p.vg * dt - .02)) { p.ground = 0; p.vy = clamp(p.vg, 0, 15); p.apex = p.y; p.slide = 0; if (p.vy > 6) trick('Abflug', 12); } else if (sw) { p.y += (g - p.y) * Math.min(1, dt * 7); p.vg = 0; } else { p.y = g; p.vg = clamp(lerp(p.vg, vg, .4), -20, 20); }
  } else if (p.y <= g && p.vy <= 0) {
    const fall = Math.max(0, p.apex - g), was = p.bomb, hart = -p.vy; p.y = sw ? p.y : g; p.ground = 1; p.vg = 0; p.jumps = S.jumps; p.gl = 0; p.bomb = 0; p.flip = 0; p.ziel = null; if (was) aufschlag(fall, kopf); else if (hart > 9 && !sw) { FX.staub(p.x, p.y, p.z, hart > 20 ? 8 : 4); hero.squash(-hart * .16); Snd.play('land', hart); }
    p.apex = p.y; if (on?.bounce && p.ground) { launch(on.bounce * (was ? 1.3 : 1)); trick(on.bn || 'Schirmhüpfer', 18); }
  }
  if (p.ground && on?.band) { p.band = on.band; p.x += p.band[0] * dt; p.z += p.band[1] * dt; if (Math.random() < dt * 9) trick('Förderband', 4, 1); } else if (p.band) { p.vx += p.band[0]; p.vz += p.band[1]; p.band = 0; }
  p.swim = p.ground && sw ? 1 : 0; p.skim = p.ground && sk ? 1 : 0;
  if (p.skim) { if (Math.random() < .7) { P.add(p.x + rnd(-.3, .3), p.y + .1, p.z + rnd(-.3, .3), -p.vx * .1 + rnd(-2, 2), rnd(3, 6), -p.vz * .1 + rnd(-2, 2), { s: .3, t: .5, spr: 1, col: 0xd8fbff }); } if ((p.wT -= dt) < 0) { p.wT = .12; welle(p.x, p.z, .16); trick('Übers Wasser', 7, 1); } } else if (p.swim && sp > 2 && (p.wT -= dt) < 0) { p.wT = .4; welle(p.x, p.z, .12); }
  if (p.slide && sp > 7 && Math.random() < .5) { const l = layerAt(p.x, p.z), w = l > 3 && l < 7 || p.dach; P.add(p.x + rnd(-.3, .3), p.y + .1, p.z + rnd(-.3, .3), rnd(-2, 2), rnd(1.5, 4), rnd(-2, 2), { s: w ? .24 : .2, t: .4, spr: w ? 1 : 0, col: w ? 0xd8fbff : l === 7 ? 0xf0d596 : l === 3 ? 0xf6e6c4 : l < 3 ? 0x7cc850 : bodenFarbe(l) }); }
  // Trampoline, Ringe, Seile
  for (const q of W.pads) if (q.t <= 0 && Math.hypot(q.x - p.x, q.z - p.z) < q.r && Math.abs(p.y - q.y) < .9 && (p.vy <= 0 || p.ground || p.stoss <= 0)) { if (p.bomb) { const f = Math.max(0, p.apex - q.y); Object.assign(p, { y: q.y, ground: 1, vg: 0, bomb: 0, flip: 0, ziel: null }); aufschlag(f, 0); if (mode !== 'play') return; } q.t = 1; launch(q.v * (bombe ? 1.18 : 1)); p.vx += q.dx; p.vz += q.dz; FX.ring(q.x, q.y + .4, q.z, 3, 0xffc928, .35, .3); trick(bombe ? 'Superhüpfer' : 'Trampolin', bombe ? 26 : 12); }
  for (const h of W.hoops) if (h.t <= 0 && (h.x - p.x) ** 2 + (h.y - p.y - .9) ** 2 + (h.z - p.z) ** 2 < 4.8) ring_(h);
  if (p.railCd <= 0 && !p.bomb) anSchiene(p, wx, wz);
  G.chainT -= dt * (p.ground ? 1 : 0); if (G.chainT <= 0) G.chain = 0; if (sp > 1) { const a = Math.atan2(p.vx, p.vz); p.face += angd(a, p.face) * Math.min(1, dt * 14); }
  const sf = Math.sin(p.face), cf = Math.cos(p.face), n = p.ground && !p.swim ? p.slide ? 1 : .35 : 0, k = Math.min(1, dt * 12); p.pit = lerp(p.pit, -Math.atan(gx * sf + gz * cf) * n, k); p.rol = lerp(p.rol, Math.atan(gx * cf - gz * sf) * n, k); trickStep(dt);
}
const _bf = {}, bodenFarbe = l => _bf[l] = _bf[l] || (W.kf[l] ? W.kf[l].reduce((a, v) => a * 256 + Math.min(255, v * 1.08 | 0), 0) : 0xd8c8a0);
function wand(p) { for (const s of near(p.x, p.z)) if (!s.one && !s.off && !s.ax && p.y < topOf(s, p.x, p.z) - .65 && p.y + 1.6 > s.y0 && p.x > s.x0 - p.r && p.x < s.x1 + p.r && p.z > s.z0 - p.r && p.z < s.z1 + p.r) { const a = p.x - s.x0 + p.r, b = s.x1 + p.r - p.x, c = p.z - s.z0 + p.r, d = s.z1 + p.r - p.z, m = Math.min(a, b, c, d); if (m === a) { p.x -= a; p.vx = Math.min(0, p.vx); } else if (m === b) { p.x += b; p.vx = Math.max(0, p.vx); } else if (m === c) { p.z -= c; p.vz = Math.min(0, p.vz); } else { p.z += d; p.vz = Math.max(0, p.vz); } } }
// Plattformkanten in Infinity sind Wände. Wer im Sprung fast oben ist, kommt noch hinauf
function klippe(p, ox, oz) {
  const st = p.ground ? .65 : 1.05, g = v => Math.round(v / 14.4) * 14.4, y = p.y + st, bx = g(p.x), sx = ox < bx ? -1 : 1; if ((p.x - bx) * sx < p.r && terrain(bx - sx * .06, oz) > y) { p.x = bx + sx * p.r; if (p.vx * sx < 0) p.vx = 0; }
  const bz = g(p.z), sz = oz < bz ? -1 : 1; if ((p.z - bz) * sz < p.r && terrain(p.x, bz - sz * .06) > y) { p.z = bz + sz * p.r; if (p.vz * sz < 0) p.vz = 0; } if (terrain(p.x, p.z) > y && terrain(ox, oz) <= y) { p.x = ox; p.z = oz; }
}
function launch(v) { const p = G.p; p.vy = v; p.bomb = 0; p.ziel = null; p.gl = 0; p.ground = 0; p.coy = 0; p.slide = 0; p.jumps = S.jumps; p.apex = p.y; p.flip = 1; p.stoss = .6; Snd.play('pad'); hero.squash(4); vib(12); }
function ring_(h) { const p = G.p; h.t = h.t0 = 14; G.ringe++; p.jumps = S.jumps; p.vy = Math.max(p.vy, 0) + 4.5; p.apex = Math.max(p.apex, p.y); const s = Math.hypot(p.vx, p.vz) || 1, k = Math.min(30, s + 2.5) / s; p.vx *= k; p.vz *= k; p.stoss = .25; G.gold += 3 * S.gold; trick('Rettungsring', 45); Snd.play('ring', G.tr.m); FX.stern(h.x, h.y, h.z, 0xffe14d, 10); Z.add('+3', h.x, h.y + 1, h.z, 0xffc928, .8); vib(10); }

// Bauchrutscher räumt Gegner ab
function bowling(p, sp) {
  if (sp < 9.5) return; around(p.x + p.vx * .03, p.z + p.vz * .03, .75, e => { if (e.boss || e.bowl > G.t || Math.abs(e.y - p.y) > 1.6) return; e.bowl = G.t + .7; const s = Math.sign((e.x - p.x) * p.vz - (e.z - p.z) * p.vx) || 1; hurt(e, (9 + sp * 1.05) * S.slide * (1 + G.lv * .05), 'rutsch', p.vx * .75 + p.vz * .4 * s, p.vz * .75 - p.vx * .4 * s); e.vy = 6; p.slN++; const k = e.elite || e.r > .9 ? .84 : .965; p.vx *= k; p.vz *= k; Snd.play('pin', p.slN); trick('Bauchrutscher', 7, 1); if (p.slN === 5) Z.add('ABGERÄUMT!', p.x, p.y + 2.4, p.z, 0xffc928, 1.1, 1); if (p.slN === 9) Z.add('ALLE NEUNE!', p.x, p.y + 2.6, p.z, 0xff6fae, 1.4, 1.2); G.bestSlide = Math.max(G.bestSlide, p.slN); });
}
// Auf dem Brett reicht schon das Fahren: Wer im Weg steht, fliegt zur Seite. Große bremsen
function umfahren(p, sp) {
  if (sp < 6.5) return; around(p.x + p.vx * .05, p.z + p.vz * .05, .6, e => { if (e.boss || e.fahr > G.t || Math.abs(e.y - p.y) > 1.6) return; e.fahr = G.t + .6; const s = Math.sign((e.x - p.x) * p.vz - (e.z - p.z) * p.vx) || 1; hurt(e, (2 + sp * .75) * S.slide * (1 + G.lv * .05), 'brett', p.vx * .5 + p.vz * .7 * s, p.vz * .5 - p.vx * .7 * s); e.vy = 4.5; const k = e.elite || e.r > .9 ? .9 : .985; p.vx *= k; p.vz *= k; Snd.play('pin', 1); trick('Umgefahren', 5, 1); });
}
// Dezente Zielhilfe: die Bombe zieht zum dichtesten Pulk in der Nähe
function bombZiel(p) { const x = p.x + p.vx * .22, z = p.z + p.vz * .22, L = []; around(x, z, 4.6, e => { if (e.y < p.y) L.push(e); }); let b = null, bs = 0; for (const e of L) { let s = e.boss ? 6 : e.elite ? 3 : 0; for (const q of L) if (Math.hypot(q.x - e.x, q.z - e.z) < 3) s++; s -= Math.hypot(e.x - x, e.z - z) * .35; if (!b || s > bs) { b = e; bs = s; } } return b; }
const bombR = fall => Math.min(11, 3.1 + fall * .34) * Math.sqrt(S.size) * S.bombr;
// Kette: so viele Bomben am Stück, die letzte ist das Finale. Danach muss man kurz am Boden Luft holen
const puste = () => 5 + S.kette;
function aufschlag(fall, kopf) {
  if (G.auf) auftaktEnde(); const p = G.p, wet = p.y < waterAt(p.x, p.z) + .2, r0 = bombR(fall) * (wet ? 1.45 : 1), leer = G.chain >= puste(); let fin = 0; hash(); if (G.chain === puste() - 1) around(p.x, p.z, r0, e => { if ((Math.abs(e.y - p.y) < 5 || (e.boss && kopf)) && !e.unter) fin = 1; }); UB = 1;
  const r = r0 * (fin ? 1.6 : 1), mul = (1 + Math.min(G.chain, 8) * .12) * (fin ? 2 : 1), dmg = (15 + fall * 4) * S.bomb * mul * (1 + G.lv * .03); let n = 0, k0 = G.kills; G.tief = Math.max(G.tief, fall);
  around(p.x, p.z, r, (e, d) => { if ((Math.abs(e.y - p.y) < 5 || (kopf && (e.boss || e.y < p.y))) && (!e.unter || !e.boss)) { const l = d || 1; hurt(e, dmg * (1 - .35 * Math.min(1, d / r)) * (e.boss && kopf ? 1.8 : 1), 'bomb', (e.x - p.x) / l * 16, (e.z - p.z) / l * 16); if (!e.boss) { e.vy = 5 + Math.random() * 4; if (S.bombe && Math.random() < .3) e.frz = Math.max(e.frz, 1.1); } n++; } }); UB = 0; const NM = S.bombe ? 'Arschbombe' : 'Bauchklatscher';
  for (const b of W.breaks) if (b.hp > 0 && Math.hypot(b.x - p.x, b.z - p.z) < r + b.r && Math.abs(b.y - p.y) < 3) zerbrechen(b);
  FX.platsch(p.x, p.y, p.z, r, wet, fall); if (S.nachwelle) G.spaeter.push({ t: .32, f: () => { FX.platsch(p.x0, p.y0, p.z0, r * 1.25, wet, fall * .5); hash(); around(p.x0, p.z0, r * 1.25, (e, d) => Math.abs(e.y - p.y0) < 5 && hurt(e, dmg * .45, 'bomb', (e.x - p.x0) / (d || 1) * 10, (e.z - p.z0) / (d || 1) * 10)); Snd.play('splash'); } }); p.x0 = p.x; p.y0 = p.y; p.z0 = p.z;
  shake = Math.max(shake, .35 + fall * .045); Snd.play('bomb', fall); if (wet) Snd.play('splash'); p.inv = Math.max(p.inv, leer ? 0 : .3); hero.squash(-5); vib(Math.min(60, 14 + fall * 3 | 0)); FXS.u.f.value = Math.max(FXS.u.f.value, fall > 9 ? .28 : 0); fovK = Math.min(9, 2 + fall * .5);
  if (kopf && G.boss) kopfnuss(G.boss);
  if (n && leer) { trick(NM, 8 + fall * 3); Z.add('Puste holen!', p.x, p.y + 2.4, p.z, 0x9beeff, .9, .9); G.chainT = Math.max(G.chainT, .9); }
  else if (n) { G.chain++; G.chainT = 1.1; G.bestChain = Math.max(G.bestChain, G.chain); freezeT = Math.min(.085, .025 + n * .004); trick(fin ? 'Finale' : NM, (12 + fall * 4 + n * 5) * (fin ? 2 : 1)); if (fin) { G.finale++; G.chainT = 1.8; p.inv = 1.2; shake = Math.max(shake, 1.3); FX.platsch(p.x, p.y, p.z, r * 1.5, wet, fall + 14); FX.ring(p.x, p.y, p.z, r * 1.5, 0xffc928, .7, .14); FXS.u.f.value = .4; zeitlupe(.5, .25); Z.add('FINALE!', p.x, p.y + 3.4, p.z, 0xffc928, 2.1, 1.5); Snd.play('bomb', 14); hero.face('yeah', 1.4); vib(90); } else if (G.chain > 1) Z.add('KETTE x' + G.chain, p.x, p.y + 3.2, p.z, G.chain > 3 ? 0xffc928 : 0xff6fae, 1.1 + Math.min(.8, G.chain * .1), 1.1); if (!fin) launch(9 + Math.min(6, fall * .35)); const w = G.kills - k0; if (w >= 8) Z.add(w + ' AUF EINEN STREICH', p.x, p.y + 4.4, p.z, 0xffffff, 1, 1.3); }
  else { trick(NM, 8 + fall * 3); if (fall > 5) Z.add('BAUCHKLATSCHER', p.x, p.y + 2, p.z, 0x6fe8ff, 1, 1); }
}

// ---------- Seile und Rutschen ----------
function anSchiene(p, wx, wz) {
  for (const r of W.rails) {
    const tube = r.art === 'rutsche'; if (!tube && (p.ground || p.vy > 4.5)) continue; const q = r.naechst(p.x, p.y + (tube ? .15 : -.05), p.z); if (!q || q.d > (tube ? 1.25 : 1.15) || (q.s > r.len - 1.5 && tube)) continue; const o = r.at(q.s, _o), dot = p.vx * o.tx + p.vz * o.tz + (p.ground ? 0 : p.vy * o.ty); if (tube && dot < -2) continue;
    const wish = wx * o.tx + wz * o.tz, dir = tube || r.zug ? 1 : Math.abs(dot) > 3 ? Math.sign(dot) : Math.abs(wish) > .2 ? Math.sign(wish) : -Math.sign(o.ty) || 1; p.rail = r; p.rs = p.rs0 = q.s; p.rv = tube ? Math.max(dot, 5) : dir * clamp(Math.max(Math.abs(dot), Math.hypot(p.vx, p.vz) * .92, 12.5), 0, 30); p.rphi = tube ? clamp(((p.x - o.x) * o.sx + (p.z - o.z) * o.sz) / r.r, -1, 1) : 0; p.rw = 0; p.rT = 0; p.rd = 0; p.ground = 0; p.slide = 0; p.bomb = 0; p.flip = 0; p.jumps = S.jumps; G.chainT = 1.1; trick(r.name, 20); Snd.play(tube ? 'slide' : 'grind'); hero.squash(-2); vib(10); return;
  }
}
function schiene(dt, wx, wz) {
  const p = G.p, r = p.rail, tube = r.art === 'rutsche'; let o = r.at(p.rs, _o); const G1 = 1 + S.grind; let a = -o.ty * 27 * G1; if (tube) { a -= p.rv * .045; if (p.rv < 7) a += 7; } else if (r.zug) a = (r.zug * (1 + S.grind * .5) - p.rv) * 2.4; else { if (Math.abs(p.rv) < 14 * G1) a += Math.sign(p.rv) * 9; a -= p.rv * .02; } p.rv = clamp(p.rv + a * dt, -34, 34); p.rs += p.rv * dt; let aus = p.rs <= 0 || p.rs >= r.len; if (r.ring) { p.rs = (p.rs + r.len) % r.len; aus = (p.rd += Math.abs(p.rv) * dt) > r.len; if (aus) trick('Volle Runde', 40); } const dir = Math.sign(p.rv) || 1; o = r.at(clamp(p.rs, 0, r.len), _o); let x = o.x, y = o.y, z = o.z;
  if (tube) { const st = wx * o.sx + wz * o.sz, c = Math.cos(p.rphi), s = Math.sin(p.rphi); p.rw += ((-24 * s - p.rv * p.rv * o.k * c + st * 34 * c) / r.r - p.rw * 3.2) * dt; p.rphi = clamp(p.rphi + p.rw * dt, -1.3, 1.3); if (Math.abs(p.rphi) >= 1.3) p.rw *= -.2; const q = r.r - .05, u = q - q * Math.cos(p.rphi), w = Math.sin(p.rphi) * q; x += o.sx * w + o.ux * u; y += o.uy * u; z += o.sz * w + o.uz * u; } else y += .07;
  p.x = x; p.y = y; p.z = z; p.vx = o.tx * p.rv; p.vy = o.ty * p.rv; p.vz = o.tz * p.rv; const k = Math.min(1, dt * 16); p.face += angd(Math.atan2(o.tx * dir, o.tz * dir), p.face) * k; p.pit = lerp(p.pit, -Math.asin(clamp(o.ty * dir, -1, 1)), k); p.rol = lerp(p.rol, tube ? p.rphi * dir : 0, k); p.apex = p.y; const v = Math.abs(p.rv);
  if ((p.rT -= dt) <= 0) { p.rT = .3; trick(r.name, 4 + v * .4, 1); hash(); around(p.x, p.z, 1.3, e => Math.abs(e.y - p.y) < 2 && !e.boss && hurt(e, (12 + v) * S.slide * (1 + G.lv * .04), 'rutsch', o.sx * 9, o.sz * 9)); Snd.play(tube ? 'rausch' : 'grind', v); }
  if (Math.random() < .8) P.add(p.x, p.y + .05, p.z, rnd(-2, 2) - p.vx * .15, rnd(1, 5), rnd(-2, 2) - p.vz * .15, tube ? { s: .28, t: .45, spr: 1, col: 0xe2fcff } : { s: .22, t: .3, spr: 3, col: 0xffe07a });
  for (const h of W.hoops) if (h.t <= 0 && (h.x - p.x) ** 2 + (h.y - p.y - .9) ** 2 + (h.z - p.z) ** 2 < 4.8) ring_(h);
  if (inp.jp > 0 || aus) {
    const jump = inp.jp > 0; if (aus) { G.bahn[r.name] = 1; } if (aus && tube && W.key === 'frei' && r.l === 11 && p.rs0 < 12 && p.rs > r.len - 1) G.schlange = 1; p.rail = null; p.railCd = r.ring && aus ? 2.5 : .4; p.ground = 0; p.jumps = S.jumps; inp.jp = jump ? 0 : inp.jp; if (jump) { p.vx += wx * 4; p.vz += wz * 4; p.vy = Math.max(12.6, 12.6 + p.vy * .6); trick('Absprung', 12); Snd.play('jump'); } else { const b = tube && p.vy > 3 ? 1.2 : 1; p.vy = p.vy * b + (tube ? 2.5 : 5); p.vx *= b; p.vz *= b; if (tube) { Snd.play('pad'); FX.platsch(p.x, p.y - .3, p.z, 2, 1); } } p.stoss = .5; p.apex = p.y; p.flip = jump || !tube ? 1 : 0; hero.squash(3);
  }
}

// ---------- Tricks ----------
// Abwechslung zählt: jeder neue Trick erhöht den Faktor voll, Wiederholungen bringen immer weniger
function trick(n, pts, still) { const t = G.tr, c = t.c[n] || 0; t.p += pts * (1 + S.trick) * Math.max(.2, .8 ** c); if (!still || !c) { t.m += c ? .12 : 1; t.c[n] = c + 1; } else t.c[n] = c + .3; t.last = n; t.t = 1.05; UI.trick(n, t); }
function trickStep(dt) { const t = G.tr, p = G.p; if (!t.m) return; if (p.ground && !p.rail) t.t -= dt * (p.slide || p.skim ? .45 : 1); if (t.t <= 0) wertung(1); }
function wertung(k) {
  const t = G.tr, ges = t.p * (1 + (t.m - 1) * .3) * k; G.tr = { p: 0, m: 0, t: 0, last: '', c: {} }; if (ges < 70) { UI.trick(); return; } const guete = clamp(2.2 + 1.05 * Math.log2(1 + ges / 45), 0, 10); G.bestTrick = Math.max(G.bestTrick, Math.round(ges)); // je mehr Punkte, desto mehr Pfand, Erfahrung und Tempo
  const f = S.note ? 2 : 1, geld = Math.round(guete * guete / 7 * f * S.gold); G.gold += geld; if (guete > 4) G.xp += G.need * .05 * (guete - 4) * f; if (guete >= 7) G.rausch = Math.max(G.rausch, (guete - 5) * 1.7 * f); if (guete >= 9) heal(12 * f); UI.trick(); if (geld) Snd.play('coin');
}
