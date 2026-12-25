// Spielstand, Rundenablauf, Beute, Karten
const el = id => document.getElementById(id);
const SAVE = (() => { let s = {}; try { s = JSON.parse(localStorage.getItem('arschbombe1') || '{}'); } catch { } const o = Object.assign({ mus: .35, sfx: .8, sens: 1, auto: 1, shake: 1, vib: 1, num: 1 }, s.opt); const alt = s.v !== 2 && (s.best || s.coins || (s.own || []).length > 1), z = Object.assign({ coins: 0, own: ['uwe'], perm: {}, best: 0, siege: 0, char: 'uwe', ziele: {}, sieg: {}, stat: {}, map: 'frei', tier: 0 }, s, { opt: o, v: 2 }); if (alt) z.umzug = 1; return z; })();
const sieg = m => SAVE.sieg[m] || 0, mapOffen = m => { const b = KARTEN[m].bed; return !KARTEN[m].bald && (!b || sieg(b[0]) > b[1]); }, stufeOffen = (m, t) => mapOffen(m) && sieg(m) >= t;
// Figuren kosten nur Marken; wer ihre Aufgabe schafft, zahlt die Hälfte
const preis = k => Math.round(CHARS[k].cost * (SAVE.ziele[SPERRE['c:' + k]] ? .5 : 1));
const offen = u => { const [a, k] = u.split(':'); return a === 'w' && BRINGT[k] ? SAVE.own.includes(BRINGT[k]) : !SPERRE[u] || !!SAVE.ziele[SPERRE[u]]; };
const wahlPruefen = () => { if (!KARTEN[SAVE.map] || !mapOffen(SAVE.map)) SAVE.map = 'frei'; if (!stufeOffen(SAVE.map, SAVE.tier)) SAVE.tier = Math.min(2, sieg(SAVE.map)); };
// Ein Spielstand der ersten Fassung: von vorn anfangen oder alles Gekaufte behalten
function umzug(behalten) { delete SAVE.umzug; if (behalten) { SAVE.sieg = SAVE.siege ? { frei: 3 } : {}; for (const k in ZIELE) if (ZIELE[k].u?.startsWith('c:') && SAVE.own.includes(ZIELE[k].u.slice(2))) SAVE.ziele[k] = 1; } else Object.assign(SAVE, { coins: 0, own: ['uwe'], perm: {}, siege: 0, char: 'uwe', ziele: {}, sieg: {}, stat: {}, map: 'frei', tier: 0 }); wahlPruefen(); save(); }
if (!CHARS[SAVE.char]) SAVE.char = 'uwe';
const save = () => { try { localStorage.setItem('arschbombe1', JSON.stringify(SAVE)); } catch { } };
const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + 'M' : n >= 1e4 ? (n / 1e3).toFixed(1).replace('.', ',') + 'k' : Math.round(n) + '', mmss = t => (t / 60 | 0) + ':' + String(t % 60 | 0).padStart(2, '0');
const vib = ms => { if (SAVE.opt.vib && navigator.vibrate) try { navigator.vibrate(ms); } catch { } };
let G = null, S = null, hero = null, mode = 'menu', yaw = .6, pitch = .36, shake = 0, freezeT = 0, fovK = 0, time = 0, film = null, zl = null;
const zeitlupe = (d, k) => { if (!zl || zl.t * (1 - zl.k) < d * (1 - k)) zl = { t: d, d, k }; };
const LEER = ['foes', 'shots', 'bad', 'gems', 'drops', 'puddles', 'warn', 'wellen', 'tinte', 'flieger', 'staub', 'spaeter', 'tuerme', 'strahl', 'bolts', 'chests', 'showers', 'bells', 'sossen', 'wirbel', 'hiebe'];

function newRun() {
  KS.weg(); UI.zQ.length = 0; wahlPruefen(); const inf = SAVE.modus === 'inf'; if (inf) weltWechsel(neuSaat()); else if (W.key !== SAVE.map || W.inf) weltWechsel();
  const vom = mode === 'menu' ? hero.root.rotation.y : PI;
  const C = CHARS[SAVE.char]; S = { dmg: 1, rate: 1, size: 1, speed: 1, maxhp: 100, regen: .45, armor: 0, crit: .05, critd: 2, luck: 0, magnet: 1, jumps: 1, xp: 1, count: 0, bomb: 1, bombr: 1, gold: 1, freeze: 0, pop: 0, steal: 0, revive: 0, sanit: 0, slide: 1, glatt: 0, grind: 0, trick: 0, note: 0, nachwelle: 0, dorn: 0, kette: 0, key: 0, kasse: 0, bombe: 0, brett: 0, gas: 0, flug: 0, gleit: 0, frost: 0, flex: 0 };
  for (const k in C.s) S[k] += C.s[k]; for (const k in PERM) S[k] += PERM[k].v * (SAVE.perm[k] || 0); S.slide += PERM.bomb.v * (SAVE.perm.bomb || 0);
  G = { map: SAVE.map, inf, welt: 0, t0: 0, extra: 0, tier: inf ? 0 : SAVE.tier, ov: 0, nach: 0, flexT: 0, ohne: 0, ohneB: 0, eis: 0, scharf: 0, finale: 0, tot: {}, eng: 0, engS: 0, essT: 0, frisch: [], t: 0, st: 0, stage: 0, lv: 1, xp: 0, need: 9, lvP: 15, kills: 0, gold: 0, opened: 0, pend: 0, lvT: 0, weapons: [], tomes: {}, items: {}, foes: [], shots: [], bad: [], gems: [], drops: [], puddles: [], bolts: [], strahl: [], tuerme: [], wirbel: [], bojen: [], hiebe: [], warn: [], wellen: [], tinte: [], flieger: [], staub: [], spaeter: [], chests: [], showers: [], bells: [], sossen: [], rer: 3, bann: {}, banR: 3, boss: null, bossDone: 0, stoepsel: 1, spawnT: 0, eliteT: 40, evT: 24, chain: 0, chainT: 0, bestChain: 0, bossK: 0, bestSlide: 0, bestTrick: 0, ringe: 0, tief: 0, evos: 0, schlange: 0, bahn: {}, grab: 0, dieb: 0, rausch: 0, dealt: {}, earned: 0, wut: 0, hast: 1, stealN: 0, neu: [], tr: { p: 0, m: 0, t: 0, last: '', c: {} }, tut: SAVE.best ? 9 : 0,
    p: { x: 0, y: 0, z: 8, vx: 0, vy: 0, vz: 0, hp: 0, inv: 1, bT: 0, ground: 1, jumps: 0, coy: 0, slide: 0, slideCd: 0, slN: 0, bomb: 0, apex: 0, face: PI, flip: 0, vg: 0, r: .45, rail: null, rs: 0, rv: 0, rphi: 0, rw: 0, rT: 0, railCd: 0, swim: 0, skim: 0, luft: 0, stoss: 0, gl: 0, rolle: 1, turn: 0, pit: 0, rol: 0, wT: 0 } };
  G.p.hp = S.maxhp; addWeapon(C.w); heldWechsel(SAVE.char); film = zl = null; freezeT = shake = 0; setStage(G.tier); vomTurm(vom);
}
const neuSaat = () => 1 + (Math.random() * 1e6 | 0);
// Jede Runde und jede neue Welt fängt oben auf dem Zehner an
function vomTurm(vom) {
  yaw = menuWinkel(); G.auf = { t: 0, k: 0, s: 0, a: yaw, b: TAU - .95 }; Object.assign(G.p, { ...W.start, face: vom, inv: 4 });
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 1 + i * .5; spawn(Object.keys(KT().runden[0].wellen[0][1])[0], W.ziel.x + Math.sin(a) * r, W.ziel.z + Math.cos(a) * r); } setMode('play'); el('hud').classList.add('kino');
}
// Infinity: Der Strudel zieht die Figur in die nächste Welt. Waffen, Fundstücke und Pfand bleiben, Kühlboxen werden wieder billiger
function naechsteWelt() {
  const p = G.p; G.extra += Math.round((14 + 8 * G.welt) * gier()); setMode('laden'); Snd.play('win'); FX.platsch(p.x, p.y, p.z, 9, 1, 12); Snd.wind(0);
  ladeBild(`Welt ${G.welt + 2} wird gewürfelt …`, () => { G.welt++; G.tier = G.welt % 3; G.t0 = G.t; G.opened >>= 1; G.rausch = 0; G.rer = Math.min(6, G.rer + 1); G.banR = Math.min(6, G.banR + 1); G.bojen.length = 0; Object.assign(p, { rail: null, swim: 0, skim: 0, slide: 0, bomb: 0, ziel: null, band: 0 }); weltWechsel(neuSaat()); setStage(G.tier); vomTurm(PI); });
}
// Erster Einschlag: Das Sportbecken ist leer
function auftaktEnde() { G.auf = null; el('hud').classList.remove('kino'); G.p.inv = 2.5; G.lvT = 5; shake = 1.2; toast(CHARS[SAVE.char].ruf, '', 1.9); G.spaeter.push({ t: 1.9, f: () => UI.runde() }); }
function addWeapon(id) { const w = WEAPONS[id]; G.weapons.push({ id, lv: 1, dmg: w.dmg, rate: 1, size: 1, dur: 1, count: w.count, pierce: w.pierce, t: .3, a: 0, evo: 0 }); UI.slots(); }
function setStage(i) {
  film = null; G.stage = i; G.st = G.ov = G.nach = 0; G.rest = 0; LK.a = LK.b = 0; G.boss = null; G.bossDone = 0; G.stoepsel = 1; for (const k of LEER) G[k].length = 0;
  lichtAn(scene, renderer, i); Object.assign(G.p, { x: 0, z: 8, y: terrain(0, 8), vx: 0, vy: 0, vz: 0, inv: 2, rail: null, bomb: 0, ground: 1, apex: 0, hp: Math.min(S.maxhp, G.p.hp + S.maxhp * .4 * (i > 0)) }); G.eliteT = 45; G.evT = 48; G.plan = 0; G.schwarm = 0; G.mini = null; G.gier = 0; G.tr = { p: 0, m: 0, t: 0, last: '', c: {} };
  for (const b of W.breaks) b.hp = 1; W.bd = true; for (const h of W.hoops) h.t = 0; for (const w of G.weapons) w.d = null;
  const put = (arr, n, m, o) => { for (let k = 0; k < (W.inf ? 3600 : 900) && arr.length < n; k++) { const g = W.lim - 7, x = rnd(-g, g), z = rnd(-g, g); if (Math.hypot(x, z) < 14 || !freeSpot(x, z, 1.7) || Math.hypot(x - PLUG.x, z - PLUG.z) < 9 || waterAt(x, z) > -50 || (W.inf && (!eben_(x, z, 1.7) || W.ort.welt.TH[kNr(z) * RN_ + kNr(x)] === 'rampe')) || BOWLS.some(b => { const d = bowlD(b, x, z); return d < 1.5 && d > -7; }) || W.breaks.some(b => Math.hypot(b.x - x, b.z - z) < 2.2) || W.rails.some(r => r.p.some(q => Math.hypot(q.x - x, q.z - z) < 1.8 && q.y < 4)) || [...G.chests, ...G.showers, ...G.bells, ...G.sossen].some(c => Math.hypot(c.x - x, c.z - z) < m)) continue; arr.push({ x, z, y: terrain(x, z), yaw: rnd(TAU), t: 0, ...o }); } };
  G.chests.push(...W.ort.truhen.map(([x, y, z, yaw, gold]) => ({ x, y: y ?? groundAt(x, z, 60), z, yaw, t: 0, gold }))); const gr = W.inf ? 2.7 : 1; put(G.chests, 24 * gr, 10, {}); put(G.showers, 8 * gr, 20, { k: 0 }); put(G.bells, 3 * gr, 30, {}); put(G.sossen, 3 * gr, 26, {}); UI.karte();
}
// Kalles volle Kasse: Pfand in der Tasche macht Schaden
const kasse = () => Math.min(.8, G.gold * S.kasse), NACH = 14;
// Nachspielzeit nach dem Boss ist freiwillig: Alle 15 Sekunden wächst der Gold-Bonus um ein halbes Mal. Er zählt nur, wenn man es in den Strudel schafft
const gier = () => Math.min(5, 1 + .5 * Math.floor(G.nach / 15)), p0 = () => G.p;
/* Schlüssel: je mehr, desto öfter umsonst, aber nie sicher */ const gratis = (k = S.key) => k / (k + 1), chestCost = () => Math.round(14 * 1.25 ** G.opened + G.stage * 20), beute = () => 1 + .25 * G.scharf;

// ---------- Beute ----------
const bodenHoch = (x, z, y) => Math.max(groundAt(x, z, y), waterAt(x, z));
function gem(x, y, z, v) { if (G.gems.length > 340) { pick(G.gems).v += v; return; } G.gems.push({ x, y: y + .5, z, v, vx: rnd(-2.4, 2.4), vz: rnd(-2.4, 2.4), vy: rnd(4, 6.5), g: bodenHoch(x, z, y + .6) + .05, ruht: 0, pull: 0, ph: rnd(6) }); }
function drop(k, x, y, z, v) { if (G.drops.length < 110 || k !== 'coin') G.drops.push({ k, x, y: y + .5, z, v, vx: rnd(-3, 3), vz: rnd(-3, 3), vy: rnd(5, 7.5), g: bodenHoch(x, z, y + .6) + .05, ruht: 0, pull: 0, ph: rnd(6), t: 60 }); }
let combo = 0, comboT = 0;
function lootStep(dt) {
  const p = G.p, R = 2.9 * S.magnet; comboT -= dt; if (comboT < 0) combo = 0;
  const go = (g, r) => { if (!g.ruht && !g.pull) { g.vy -= 24 * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt; if (g.y < g.g) { g.y = g.g; if (g.vy < -4) { g.vy *= -.35; g.vx *= .5; g.vz *= .5; } else g.ruht = 1; } } const dx = p.x - g.x, dy = p.y + .7 - g.y, dz = p.z - g.z, d = Math.hypot(dx, dy, dz) || .01; if (d < r) g.pull = Math.max(g.pull, .01); if (g.pull) { g.pull += dt; const v = Math.min(d, (g.pull < .12 ? -5 : 9 + g.pull * 46) * dt); g.x += dx / d * v; g.y += dy / d * v; g.z += dz / d * v; } return d < .95 && g.pull !== 0; };
  for (let i = G.gems.length - 1; i >= 0; i--) { const g = G.gems[i]; if (go(g, R)) { G.xp += g.v * S.xp * beute(); Z.zaehl('xp', g.v * S.xp * beute(), 0x7ff5e6, ' EP', 1.75); combo = Math.min(24, combo + 1); comboT = .5; Snd.play('gem', combo); P.add(g.x, g.y, g.z, 0, 2, 0, { s: .34, t: .2, spr: 3, col: 0xa8fff2, g: 0 }); G.gems[i] = G.gems[G.gems.length - 1]; G.gems.pop(); } }
  for (let i = G.drops.length - 1; i >= 0; i--) { const g = G.drops[i]; g.t -= dt; if (go(g, R + (g.k === 'coin' ? .5 : 0)) || g.t < 0) { if (g.t >= 0) nimm(g); G.drops.splice(i, 1); } }
  while (G.xp >= G.need) { G.xp -= G.need; G.lv++; G.need = Math.round(2 + G.lv * 5.2 + G.lv ** 3 * .021); G.pend++; const l = CHARS[SAVE.char].lv; for (const k in l) S[k] += l[k]; if (G.lvT <= 0) { G.lvT = .4; Snd.play('level'); FX.ring(p.x, p.y, p.z, 5, 0xffc928, .5, .25); FX.ring(p.x, p.y + .6, p.z, 3.4, 0xffffff, .4, .2); FX.stern(p.x, p.y + 1, p.z, 0xffe14d, 12); hash(); around(p.x, p.z, 4.5, (e, d) => { if (!e.boss) { e.kx += (e.x - p.x) / (d || 1) * 13; e.kz += (e.z - p.z) / (d || 1) * 13; } }); } }
  if (G.pend) { G.lvT -= dt; if (G.lvT <= 0 && G.t > (G.lvP || 0) && !p.bomb && mode === 'play') levelUp(); }
}
function nimm(g) {
  const p = G.p; if (g.k === 'coin') { const v = g.v * S.gold * beute(); G.gold += v; Z.zaehl('gold', v, 0xffd84a, ' Pfand', 2.2); Snd.play('coin'); } if (g.k === 'food') { heal(25 + S.maxhp * .1); Z.add('+Leben', p.x, p.y + 2.2, p.z, 0x7be35a, .9, .9); Snd.play('pick'); FX.herzen(p.x, p.y + 1, p.z); }
  if (g.k === 'magnet') { for (const q of G.gems) q.pull = .01; for (const q of G.drops) q.pull = q.pull || .01; toast('Kescher', 'Sammelt alles in der Nähe ein.'); Snd.play('chest'); } if (g.k === 'brause') { G.rausch = Math.max(G.rausch, 14); toast('Zuckerschock', 'Schneller laufen, schneller feuern.'); Snd.play('level'); }
}

// ---------- Interaktion ----------
function oeffne(c) { c.auf = .001; SAVE.stat.boxen = st_('boxen') + 1; Snd.play('chest'); FX.ring(c.x, c.y, c.z, 2.6, 0xffc928, .4, .3); FX.stern(c.x, c.y + .8, c.z, c.free || c.gold ? 0xffc928 : 0xbdf3ff, 14); vib(15); const g = c.free || c.gold ? 9 : 4; G.spaeter.push({ t: .06, f: () => fund(g, c) }); }
function interact(dt) {
  const p = G.p; let act = null, box = null, bd = 3.3; const nah = (q, r, h) => Math.hypot(q.x - p.x, q.z - p.z) < r && Math.abs(q.y - p.y) < h;
  for (let i = G.chests.length - 1; i >= 0; i--) { const c = G.chests[i]; if (c.auf) { c.auf += dt; if (c.auf > 2.2) G.chests.splice(i, 1); continue; } const d = Math.hypot(c.x - p.x, c.z - p.z) - (c === G.kn ? .8 : 0); /* etwas Spiel, damit der Knopf am Rand nicht flackert */ if (d < bd && Math.abs(c.y - p.y) < 2.4) { bd = d; box = c; } }
  if (inp.bx > 0) inp.bx -= dt; G.kn = box; const cost = box && !box.free ? chestCost() : 0, geht = G.gold >= cost; UI.box(box, cost, geht);
  if (box && inp.bx > 0) { inp.bx = 0; if (geht) { inp.act = 0; if (cost && Math.random() < gratis()) { Z.add('GEHT AUFS HAUS!', box.x, box.y + 2.6, box.z, 0xffc928, 1.2, 1.3); Snd.play('ziel'); } else { G.gold -= cost; if (!box.free) G.opened++; } UI.box(); oeffne(box); } else { UI.boxNein(); Z.add('Noch ' + Math.ceil(cost - G.gold) + ' Pfand', box.x, box.y + 2.5, box.z, 0xff8f9a, 1, .9); } }
  for (const s of G.showers) if (!s.done) { if (nah(s, 3.6, 3)) { s.k += dt / 3; for (let i = 0; i < 2; i++) P.add(s.x + rnd(-.5, .5), s.y + 2.5, s.z + rnd(-.3, .5), 0, -3, 0, { s: .2, t: .5, spr: 1, col: 0xbdf3ff }); if (s.k >= 1) { s.done = 1; segen(); return; } act = { t: `Dusche: ${Math.round(s.k * 100)} %` }; } else s.k = Math.max(0, s.k - dt * .15); }
  for (const b of G.bells) if (!b.done && nah(b, 3, 3)) act = { t: 'Glocke läuten: 3 Eliten', f() { b.done = 1; Snd.play('boss'); elite(3); } };
  for (const b of G.sossen) if (!b.done && nah(b, 2.6, 3)) act = { t: 'Höllensoße: Gegner +20\u00a0%, Beute +25\u00a0%', f() { b.done = 1; G.scharf++; Snd.play('zisch'); Snd.play('boss'); shake = Math.max(shake, .7); vib(60); FX.ring(b.x, b.y, b.z, 7, 0xff5a20, .5, .3); for (let i = 0; i < 26; i++) FX.flamme(b.x + rnd(-1, 1), b.y + rnd(.2, 2.6), b.z + rnd(-1, 1), 1.6); hero.face('yeah', 1); toast('Schärfe ' + G.scharf, 'Mehr Gegner, mehr Beute.'); } };
  const dp = Math.hypot(PLUG.x - p.x, PLUG.z - p.z), py = terrain(PLUG.x, PLUG.z); if (dp < 5 && p.y < py + 3) { if (G.stoepsel) act = { t: 'Stöpsel ziehen: Boss rufen', f: callBoss }; else if (G.bossDone && G.inf) act = { t: `Strudel: weiter in Welt ${G.welt + 2}`, f: naechsteWelt }; /* mit Knopf, damit keiner seine Beute liegen lässt */ else if (G.bossDone && dp < 3.4) { over(true); return; } }
  if (act?.f && inp.act) { act.f(); if (mode === 'laden') act = null; } inp.act = 0; UI.akt(act);
}

// ---------- Karten ----------
const rarity = (b = 0) => { const l = 1 + S.luck, r = Math.random() * 100; return r < 1.5 * l + b ? 3 : r < 8 * l + b * 2 ? 2 : r < 30 * l + b * 3 ? 1 : 0; };
// Kartenzeile „vorher → nachher“, der neue Wert ist grün
const pfeilZ = (n, a, b) => `<span class="vn">${n}<s>${a}</s><u>${b}</u></span>`, zahlS = (id, v) => FLAT[id] ? String(+v.toFixed(1)).replace('.', ',') : Math.round(v * 100) + '\u00a0%';
const wert = (id, v) => '+' + (FLAT[id] ? String(+v.toFixed(1)).replace('.', ',') : Math.round(v * 100) + '\u00a0%');
function offers() {
  const pool = [], nw = G.weapons.length, nt = Object.keys(G.tomes).length; for (const w of G.weapons) if (w.lv >= EVO_LV && !w.evo) pool.push([9, 'evo', w.id]); else pool.push([2.2, 'w', w.id]); if (nw < 4) for (const k in WEAPONS) if (!G.weapons.some(w => w.id === k) && offen('w:' + k)) pool.push([nw < 2 ? 1.2 : .6, 'nw', k]); for (const k in TOMES) if (k === 'bomb' && !S.bombe) continue; else if (G.tomes[k]) pool.push([1.6, 't', k]); else if (nt < 5) pool.push([.75, 't', k]);
  const out = []; while (out.length < 3 && pool.length) { let r = rnd(pool.reduce((a, q) => a + q[0], 0)), i = 0; while ((r -= pool[i][0]) > 0 && i < pool.length - 1) i++; const [, k, id] = pool.splice(i, 1)[0], q = rarity(), m = RAR[q].m, D = WEAPONS[id];
    if (k === 'nw') out.push({ q: 0, ic: id, n: D.n, tag: 'Neue Waffe', d: D.d, neu: 1, f: () => addWeapon(id) });
    else if (k === 'evo') out.push({ q: 4, ic: id, n: D.ev[0], tag: D.n + ' vollendet', d: D.ev[1], f() { const w = G.weapons.find(w => w.id === id); w.evo = 1; w.lv++; w.dmg *= 1.35; G.evos++; UI.slots(); Snd.play('legende'); toast(D.ev[0] + '!', 'Meisterstück'); } });
    else if (k === 't') { const v = TOMES[id].v * m, has = G.tomes[id] || 0; out.push({ q, ic: id, n: TOMES[id].n, tag: has ? 'Dauerbonus, Level ' + (has + 1) : 'Neuer Dauerbonus', d: pfeilZ(STAT[id], zahlS(id, S[id]), zahlS(id, S[id] + v)), f() { S[id] += v; if (id === 'maxhp') heal(v); G.tomes[id] = has + 1; UI.slots(); } }); }
    else { const w = G.weapons.find(w => w.id === id), ks = [...D.up].filter(u => q > 0 || !['count', 'pierce'].includes(u)).sort(() => Math.random() - .5).slice(0, 2), ch = ks.map(u => { const add = UP[u].pct ? UP[u].v * m * (q > 1 ? 1.4 : 1) * (u === 'dmg' ? D.dmg : 1) : q === 3 ? 2 : 1; return [u, add]; });
      out.push({ q, ic: id, n: w.evo ? D.ev[0] : D.n, tag: 'Level ' + (w.lv + 1) + (w.lv + 1 === EVO_LV && !w.evo ? ', Meisterstück bereit' : ''), d: ch.map(([u, a]) => u === 'dmg' ? pfeilZ('Schaden', fmt(w.dmg * S.dmg), fmt((w.dmg + a) * S.dmg)) : UP[u].pct ? pfeilZ(UP[u].n, Math.round(w[u] * 100) + '\u00a0%', Math.round((w[u] + a) * 100) + '\u00a0%') : pfeilZ(UP[u].n, w[u], w[u] + a)).join(''), f() { for (const [u, a] of ch) w[u] += a; w.lv++; UI.slots(); } }); } }
  return out;
}
let cards = [], cardDone = null;
function weiter() { setMode('play'); G.p.inv = Math.max(G.p.inv, .7); zeitlupe(.45, .15); }
function levelUp() { setMode('pick'); const draw = () => UI.karten('Level ' + (G.lv - G.pend + 1), offers(), 1, () => { G.pend--; if (G.pend > 0) draw(); else { G.lvT = 0; G.lvP = G.t + Math.min(18, 11 + G.t / 40); /* Stufen bündeln, damit der Schwung bleibt */ weiter(); const p = G.p; Z.add('LEVEL UP!', p.x, p.y + 2.9, p.z, 0xffd84a, VH > VW ? 1.35 : 2, 1.5, .8); FX.ring(p.x, p.y + .1, p.z, 7, 0xffc928, .6, .25); FX.ring(p.x, p.y + .8, p.z, 4.5, 0xffffff, .45, .2); FX.stern(p.x, p.y + 1.4, p.z, 0xffe14d, 16); Snd.hoch('ziel'); hero.face('yeah', 1); vib(30); } }); draw(); }
function segen() { setMode('pick'); Snd.play('level'); const ks = Object.keys(TOMES).filter(k => k !== 'count' && (k !== 'bomb' || S.bombe)).sort(() => Math.random() - .5).slice(0, 3); UI.karten('Frisch geduscht', ks.map(k => { const q = Math.max(1, rarity(6)), v = TOMES[k].v * RAR[q].m; return { q, ic: k, n: STAT[k], tag: 'Segen der Dusche', d: `${wert(k, v)} dauerhaft`, f() { S[k] += v; if (k === 'maxhp') heal(v); } }; }), 0, weiter); }
// Jede Kühlbox hält kurz an und zeigt, was drin ist: behalten oder für diese Runde verbannen
function fund(b, box) {
  if (mode !== 'play') { G.spaeter.push({ t: .1, f: () => fund(b, box) }); return; }
  let q = rarity(b), L = []; const da = r => Object.keys(ITEMS).filter(k => ITEMS[k].r === r && offen('i:' + k) && !G.bann[k] && (S.bombe || !NURBOMBE.includes(k)));
  for (const r of [q, q - 1, q - 2, q - 3, q + 1, q + 2, q + 3]) if (r >= 0 && r < 4 && (L = da(r)).length) { q = r; break; }
  if (!L.length) { G.gold += 25; if (box) box.auf = .3; return; }
  const id = pick(L), it = ITEMS[id], p = G.p, n = G.items[id] || 0, c = parseInt(RAR[q].c.slice(1), 16);
  const f = () => { for (const k in it.s) S[k] += it.s[k]; if (it.s.maxhp) heal(it.s.maxhp); G.items[id] = n + 1; UI.slots(); FX.ring(p.x, p.y, p.z, 2.4 + q, c, .4, .3); FX.stern(p.x, p.y + 1.4, p.z, c, 8 + q * 5); };
  let ja = 0; setMode('pick'); UI.kiste({ q, ic: id, n: it.n, tag: n ? `Du hast schon ${n}` : 'Neues Fundstück', d: it.d + (it.s.key ? ` (dann ${Math.round(gratis(S.key + it.s.key) * 100)}\u00a0%)` : ''), f() { ja = 1; f(); } }, () => { G.bann[id] = 1; G.banR--; }, () => { KS.ende(ja); weiter(); }, box);
}

// ---------- Ablauf ----------
let zielT = 0;
function ziele(dt) { if ((zielT -= dt) > 0) return; zielT = .7; for (const k in ZIELE) { const z = ZIELE[k]; if (SAVE.ziele[k] || (z.z ? st_(z.z[0]) + (z.z[0] === 'kills' && !G.aus ? G.kills : 0) < z.z[1] : !z.f(G))) continue; SAVE.ziele[k] = 1; SAVE.coins += z.c; G.neu.push(k); save(); UI.ziel(z); } }
// Was eine Aufgabe freischaltet: [Symbol, Name, Art]
const lohn = u => { const [a, k] = u.split(':'); return a === 'w' ? [k, WEAPONS[k].n, 'Neue Waffe'] : a === 'i' ? [k, ITEMS[k].n, 'Neues Fundstück'] : ['h_' + k, CHARS[k].n, 'Halber Preis']; };
const TIPPS = [[5.6, () => 1, 'Lauf los!', 'Deine Waffen feuern von allein.'], [11, () => 1, 'Knopf rechts: Springen', 'In der Luft noch einmal drücken für den Salto.'], [18, () => S.bombe, 'In der Luft: Arschbombe!', 'Je tiefer der Fall, desto größer der Einschlag.'], [28, () => 1, 'Am Boden halten: Bauchrutscher', 'Wer schnell ist, kegelt alles um.'], [42, () => 1, 'Schirme, Trampoline, Seile, Rutschen', 'Alles hier wirft dich in die Luft.']];
function tipps() { const q = TIPPS[G.tut]; if (q && G.t > q[0] && G.stage === 0) { G.tut++; if (q[1]()) toast(q[2], q[3], 4); } }
function step(dt) {
  G.t += dt; G.essT -= dt; G.flexT -= dt; G.ohne += dt; G.ohneB = Math.max(G.ohneB, G.ohne); if (G.bossDone) { G.nach += dt; if (G.nach > NACH) G.ov += dt; } else if (!G.boss) { G.st += dt; if (G.st > RUNDE) G.ov += dt; } G.wut = G.boss || G.ov <= 0 ? 0 : clamp(HART.vw + G.ov / HART.vj, .01, 6); G.hast = G.wut ? HART.vh + Math.min(1.5, G.ov * HART.vz) : 1; for (let i = G.spaeter.length - 1; i >= 0; i--) { const q = G.spaeter[i]; if ((q.t -= dt) <= 0) { G.spaeter.splice(i, 1); q.f(); if (mode !== 'play') return; } }
  if (!G.boss && !G.bossDone) { const r = RUNDE - G.st; if (r < 45 && G.rest < 1) { G.rest = 1; toast('Gleich ist es voll!', KT().wo, 3.4); Snd.play('elite'); } if (r < 0 && G.rest < 2) { G.rest = 2; shake = 1.1; vib(120); toast('Überfüllt', 'Die Gegner werden stärker. Zieh den Stöpsel!', 3.4); Snd.play('boss'); G.evT = 7; } } if (G.bossDone && G.nach > NACH && G.rest < 3) { G.rest = 3; shake = 1.1; vib(120); toast('Jetzt wird es ernst', 'Die Gegner werden immer stärker. Wer umkippt, verliert den Bonus.', 3.4); Snd.play('boss'); G.evT = 7; }
  if (G.bossDone && gier() > G.gier) { G.gier = gier(); if (G.gier > 1) { Z.add('GOLD x' + de(G.gier), p0().x, p0().y + 3, p0().z, 0xffc928, 1.5, 1.4); Snd.hoch('ziel'); vib(20); } }
  hash(); const p = G.p; p.rolle = (p.ground ? 1 : 1 + S.flug) * (1 + kasse()) * (1 + Math.min(.6, G.eis * S.frost)) * (1 + S.gas * clamp((Math.hypot(p.vx, p.vz) - 5) / 7, 0, 1.6)); spielerStep(dt); if (mode !== 'play') return; director(dt); hash(); foesStep(dt); if (mode !== 'play') return; gefahrStep(dt); if (mode !== 'play') return; hash(); zonenStep(dt); weaponsStep(G.rausch > 0 ? dt * 1.12 : dt); fliegerStep(dt);
  if (Math.hypot(p.vx, p.vz) > 3 || p.bomb) for (const b of W.breaks) if (b.hp > 0 && Math.abs(b.x - p.x) < 2 && Math.hypot(b.x - p.x, b.z - p.z) < b.r * .8 + .45 && p.y < b.y + b.h + .2 && p.y > b.y - 1) zerbrechen(b);
  lootStep(dt); if (mode === 'play') interact(dt); ziele(dt); tipps();
}
/* Gold, das der Lauf bisher eingebracht hat. Am Ende kommen Startgeld und Siegprämie dazu */
const verdienst = (extra = 0) => Math.round((extra + Math.sqrt(G.kills) * 2.1 + G.t * .28 + G.bossK * 50) * ST().lohn * KT().lohn * (1 + .1 * G.scharf));
function over(win) {
  const q = SAVE.stat, s = ST(), K = KT(), da = win || G.bossDone; /* der Sieg zählt, sobald der Boss besiegt ist */ G.win = win; G.aus = 1; G.da = da; q.laeufe = st_('laeufe') + 1; q.kills = st_('kills') + G.kills; if (G.inf) { const I = SAVE.inf = SAVE.inf || {}, r = I[G.map] = I[G.map] || { w: 0, k: 0 }; G.weltR = G.welt + 1 > r.w && r.w > 0; r.w = Math.max(r.w, G.welt + 1); r.k = Math.max(r.k, G.kills); q.tode = st_('tode') + 1; } else if (da) { SAVE.siege++; if (sieg(G.map) <= G.tier) { SAVE.sieg[G.map] = G.tier + 1; if (G.tier < 2) G.frisch.push(['medaille', K.n + ' auf ' + STUFEN[G.tier + 1].n, 'Neue Schwierigkeit']); for (const k in KARTEN) if (KARTEN[k].bed?.[0] === G.map && KARTEN[k].bed[1] === G.tier && !KARTEN[k].bald) G.frisch.push(['karte', KARTEN[k].n, 'Neue Map']); } } else q.tode = st_('tode') + 1;
  G.earned = Math.round(verdienst(20 + (G.inf ? G.extra : da ? 60 + 40 * G.tier : 0)) * (win ? gier() : 1)); G.bonus = win ? gier() : 1; SAVE.coins += G.earned; G.rekord = G.kills > SAVE.best; SAVE.best = Math.max(SAVE.best, G.kills); zielT = 0; ziele(0); { const R = SAVE.rek = SAVE.rek || {}; for (const k of ['kills', 'bestTrick', 'ringe', 'bestSlide', 'scharf', 'ohneB']) R[k] = Math.max(R[k] || 0, G[k] || 0); R.ov = Math.max(R.ov || 0, G.ov || 0); } save(); Snd.play(win ? 'win' : 'dead'); Snd.wind(0);
  setMode('tot'); G.totT = 0; if (win) { G.p.face = yaw; G.p.rail = null; UI.banner(...KT().ende, 1); hero.squash(5); FX.platsch(G.p.x, G.p.y, G.p.z, 9, 1, 12); } else { vib(200); FX.stern(G.p.x, G.p.y + 1, G.p.z, 0xffffff, 16); }
}
