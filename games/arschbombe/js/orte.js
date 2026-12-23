// Die Orte: Lageplan, Bodenfarben, Licht und Aufbau jeder Map. Gebaut wird mit den Werkzeugen aus js/welt.js
const ORTE = {};
ORTE.frei = {
  becken: [
  { k: 'r', x: -46, z: -6, hw: 18, hd: 30, d: 5, w: 5.5 },
  { k: 'u', c: [[37, 29, 17], [55, 46, 16.5]], x: 46, z: 37, d: 3.8, w: 11, water: -1.1 },
  { k: 'c', x: 40, z: -48, r: 15.5, d: 1.9, w: 8, water: -.6 }],
  huegel: [[2, 70, 25, 7.5], [-68, 62, 27, 11], [77, -12, 19, 7], [74, 76, 20, 9], [-76, -72, 22, 9.5], [30, -82, 17, 5], [80, -76, 18, 8]],
  plaetze: [['r', -46, -4, 25, 41, 6], ['r', 2, 2, 27, 21, 9], ['c', 40, -48, 21.5], ['c', 37, 29, 22.5], ['c', 55, 46, 20], ['r', -33, 78, 12, 6, 3], ['r', -14, -62, 8, 8, 3], ['r', 7, 31, 10, 7, 4]],
  wege: [[-33, 78, -30, 50, 2.6], [-30, 50, -8, 26, 2.6], [-14, -58, -10, -20, 2.4], [16, -14, 30, -34, 2.6], [-6, -62, 24, -54, 2.4], [28, -2, 66, 4, 2.3], [66, 4, 60, 30, 2.3], [54, -52, 74, -44, 2.2], [74, -44, 70, 0, 2.2], [-60, -46, -54, -40, 3], [-60, -46, -84, -44, 2], [-34, 48, -70, 40, 2.2], [20, 60, 40, 66, 2.2]],
  sand: [['c', 70, 38, 15], ['c', 62, 64, 11], ['r', 77, 27, 7, 11, 2], ['c', 24, -46, 6], ['c', 52, -64, 8]],
  turm: [-46, 29], plug: [-46, -6], boss: [-46, -10], truhen: [[-46, 15, 30.5, PI, 1], [9, 4.83, 32, PI, 0], [-15.5, 13, -63, 0, 1]],
  licht: [
  { top: 0x2a86ee, bot: 0xbfeaff, cl: 0xffffff, cs: 0x93bfe6, sun: 0xfff0c8, si: 3.0, dir: [60, 95, 48], hs: 0xdcefff, hg: 0xb7b98c, hi: 1.9, fog: 0xbfe6f8, wa: 0x4fe0ea, wb: 0x1577d8, wc: 0xf2ffff, n: 0 },
  { top: 0x4a3f9e, bot: 0xffb069, cl: 0xffd9a0, cs: 0xb7588a, sun: 0xffa24a, si: 3.4, dir: [-90, 42, 34], hs: 0xffcdb8, hg: 0xa07a8a, hi: 1.75, fog: 0xf5a878, wa: 0xf7a48a, wb: 0x7a3f9e, wc: 0xfff0c8, n: 0 },
  { top: 0x070c2e, bot: 0x31479a, cl: 0x6b82cc, cs: 0x222e6c, sun: 0xbfd0ff, si: 1.5, dir: [-50, 80, -64], hs: 0x8fa4f0, hg: 0x4a5590, hi: 1.55, fog: 0x26367c, wa: 0x3ff0e0, wb: 0x1565d0, wc: 0xd8fff8, n: 1 }],
  zorn: [
  { top: 0x27408f, bot: 0x93add8, cl: 0xb4c3e4, cs: 0x4f6098, sun: 0xffdf9e, hs: 0xb4c4ee, hg: 0x8f8f86, fog: 0x90a8d0 },
  { top: 0x24124a, bot: 0xd9542f, cl: 0xe89a7a, cs: 0x6a2a5a, sun: 0xff8a3a, hs: 0xe8a8a8, hg: 0x7a5a70, fog: 0xc9623f },
  { top: 0x0a0520, bot: 0x2a6474, cl: 0x4f8494, cs: 0x182a4c, sun: 0xb0f4ff, hs: 0x80c4d0, hg: 0x3e4e78, fog: 0x1e4358 }],
  boden(x, z, c) {
    const { e, n2, n12, dk, sa, nz } = c; let l = 0, s = 1, d = 99, b = null;
    if (x < 0) { if (x > -72 && x < -20 && z > -44 && z < 32) { b = BOWLS[0]; d = bowlD(b, x, z); } } else if (z > 0) { b = BOWLS[1]; d = bowlD(b, x, z); } else { b = BOWLS[2]; d = bowlD(b, x, z); }
    const wob = (n2 - .5) * 1.1 + (e - .5) * .55;
    if (d < 0) {
      l = 5; if (b.k === 'r') { const u = Math.abs(((x - b.x + 3.2 + 64) % 6.4) - 3.2), w = Math.abs(z - b.z); if (d < -5 && ((u < .32 && w < b.hd - 6) || (u < .95 && Math.abs(w - b.hd + 6.3) < .32))) l = 6; if (d > -1.1 && d < -.6) l = 6; const m = Math.hypot(x - b.x, z - b.z); if (m < 4.6) l = m > 4.1 || m < 2.2 ? 6 : 8; s = 1 - .12 * sm(-6.5, -4.6, d) * sm(-3, -5, d); } else { if (d > -1.3 && d < -.8) l = 6; if (-rawHq(b, d) > 2.4 + (e - .5) * .5) l = 6; } s *= .96 + n2 * .08;
    } else if (d < .56) { l = 8; if (d > .47) s = .8; } else if (d < 1.0) l = 9; else if (dk + wob * .42 < 0) {
      l = 3; s = .95 + n12 * .1; if (d < 3 + n2 * 5 && n2 + (e - .5) * .25 > .47) { l = 4; } if (dk + wob * .42 > -.22) s *= .78;
      if (Math.abs(x - 2) < 27 && Math.abs(z - 2) < 21) { const m = Math.hypot(x, z); if (m > 7.2 && m < 7.7 || m > 6.1 && m < 6.4) l = 8; else if (m <= 6.1) l = 5 + (Math.floor((Math.atan2(z, x) / TAU + .5) * 12) & 1); }
    } else {
      if (sa + wob * .9 < 0) { l = 7; s = .96 + n12 * .1; if (sa + wob * .9 > -.25) s *= .86; } else {
        const f = nz(x * .16 + 90, z * .16 + 7), t = nz(x * .06 + 11, z * .06 + 60); l = f > .66 ? 1 : t + (e - .5) * .16 > .62 ? 2 : 0; s = .86 + n12 * .24 + (Math.floor((x + z * .35) / 5) & 1 ? .045 : -.03) + (n2 - .5) * .08; if (dk + wob * .42 < .4) s *= .84; if (sa + wob * .9 < .3) s *= .88; }
    }
    c.l = l; c.s = s;
  },
  baue({ R, r2, wahl, S, K, B, HALB, HZ, stell, pad, zerbrich, bogen, rutsche, seil, wimpel, gel, turm }) {
  // Sprungturm am leeren Sportbecken
  turm();
  pad(-38, 31.5, 20.5); pad(-54, 31.5, 32.5); for (let i = 0; i < 5; i++) if (i !== 2) stell('startblock', -46 + (i - 2) * 6.4, -37.7, 0, 1, { k: true });
  for (const [x, z, y] of [[-65.2, -20, HALB], [-65.2, 10, HALB], [-26.8, -26, -HALB], [-26.8, 16, -HALB]]) stell('leiter', x, z, y + PI, 1, { a: 0 });
  // Rutschenturm: rosa Schlange zum Planschbecken, türkise Kamikaze zur Mitte
  const RX = -14, RZ = -62, RH = 13; for (const a of [-1, 1]) for (const b of [-1, 1]) { B.rohr([RX + a * 2.5, -.3, RZ + b * 2.5], [RX + a * 2.5, RH + 3.4, RZ + b * 2.5], .22, 14, 6); for (let h = 0; h < 3; h++) { B.rohr([RX + a * 2.5, h * 4.2 + .3, RZ - b * 2.5], [RX + a * 2.5, h * 4.2 + 4.2, RZ + b * 2.5], .08, 13, 4); B.rohr([RX - b * 2.5, h * 4.2 + .3, RZ + a * 2.5], [RX + b * 2.5, h * 4.2 + 4.2, RZ + a * 2.5], .08, 13, 4); } }
  B.quader(RX, RH - .2, RZ, 6, .4, 6, 10); kiste(RX, RZ, 6, 6, RH - .4, RH, { one: 1 }); schatten(RX - 2.6, RX + 2.6, RZ - 2.6, RZ + 2.6, 1.6, .5); S.put('schirm3', RX, RH + 2.6, RZ, .39, 1.75, 1.3); for (const [a, b, c, d] of [[-3, -3, 3, -3], [-3, -3, -3, 3]]) { B.rohr([RX + a, RH + 1, RZ + b], [RX + c, RH + 1, RZ + d], .06, 13, 4); B.rohr([RX + a, RH + .5, RZ + b], [RX + c, RH + .5, RZ + d], .05, 13, 4); }
  rutsche([[-10.8, RH, -62], [-3, 12.4, -61.4], [6, 11.3, -64], [10, 10.2, -71.5], [5, 9.1, -79], [-4, 8, -79.5], [-9, 6.9, -73], [-4.5, 5.7, -66], [5, 4.5, -57.5], [15, 3.1, -51], [21, 1.6, -49.4], [25.4, .75, -48.8], [28.5, .75, -48.4]], 11, 'Rosa Schlange');
  rutsche([[-14, RH, -58.8], [-14, 12.6, -56], [-14, 9.6, -50.5], [-14, 5.2, -44], [-14, 2, -37.6], [-14, .75, -32], [-14, 1.2, -27.4], [-14, 3, -23.6]], 12, 'Kamikaze'); pad(-20, -62, 30.5); pad(-7, -55.5, 30.5); bogen(-14, 3.4, -22, 0, 12, 22, 4, .16, .19);
  // Seile: Schwimmleinen, Seilbahn, Wimpelketten, Geländer
  seil([[24, -.95, 41], [38, -.95, 33.5], [52, -.95, 24]], { dick: .17, name: 'Schwimmleine' }); seil([[42, -.95, 57], [54, -.95, 44], [68, -.95, 34]], { dick: .17, name: 'Schwimmleine' });
  seil([[-42.5, 17.4, 24], [-24, 10.6, 16], [-7, 5.6, 7]], { haengt: 1.4, l: 13, dick: .06, name: 'Seilbahn' }); B.rohr([-7, 0, 7], [-7, 5.9, 7], .16, 14, 6); kiste(-7, 7, .6, .6, 0, 5.6, { tree: 1 }); B.rohr([-42.5, 15, 24], [-42.5, 17.7, 24], .1, 14, 5);
  wimpel(seil([[14, 6.3, 29], [22, 5, 10], [27, 4.2, 1]], { haengt: .9, l: 13, dick: .05, pf: 1, name: 'Wimpelkette' })); wimpel(seil([[-18, 4.6, 24], [-9, 5.2, 27], [1, 6.3, 30]], { haengt: .7, l: 13, dick: .05, pf: 1, name: 'Wimpelkette' })); wimpel(seil([[24, 4.8, -16], [14, 5.2, -21], [0, 4.6, -23]], { haengt: .8, l: 13, dick: .05, pf: 1, name: 'Wimpelkette' }));
  gel([[-66.6, 1.05, 20], [-66.6, 1.05, -8], [-66.6, 1.05, -32]]); gel([[-60, 1.05, -39.2], [-46, 1.05, -39.6], [-32, 1.05, -39.2]]); gel([[62, 1.05, -48], [59.5, 1.05, -58], [52, 1.05, -66.2], [41, 1.05, -69.5]]);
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
  for (let i = 0; i < 46; i++) { const a = i * TAU / 46 + r2(.04), r = 122 + R() * 26, x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.max(Math.abs(x), Math.abs(z)) < 104) continue; const y = HZ(a, r) - .6; if (i % 3 === 1) S.put('haus' + (R() * 3 | 0), x, y, z, Math.round(Math.atan2(-x, -z) / .4) * .4, 1.5); else S.put(R() < .4 ? 'pappel' : 'baum' + (R() * 3 | 0), x, y - .5, z, R() * TAU, 1.8 + R() * .8, 1.8 + R() * .8); } S.put('kirche', -72, HZ(3.6, 150) - 1, -128, .5, 1.35); S.put('haus2', 118, 6, -98, -.8, 1.6);
  }
};
