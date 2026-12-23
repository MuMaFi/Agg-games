// Winterbad: links das leere Außenbecken, rechts die Eisbahn, in der Mitte der Wintermarkt, unten Teich, Rodelberg und Saunadorf
ORTE.eis = {
  lied: ['eis0', 'eis1', 'eis2', 'eisb'], M: () => M_GROSS_EIS, tex: pixTex(M_GROSS_EIS.tex, { mip: true }), pad: 'pad', schnee: 1,
  becken: [{ k: 'r', x: -40, z: -44, hw: 18, hd: 27, d: 5, w: 3 }, { k: 'c', x: -58, z: 20, r: 9, d: 4, w: 4, water: -.7 }, { k: 'c', x: 64, z: 8, r: 10, d: 2.4, w: 4, water: -.5 }],
  huegel: [[-62, 72, 27, 12], [78, -78, 25, 10], [6, -84, 17, 6], [-84, -84, 16, 8], [82, 84, 18, 8], [-86, -10, 11, 5], [20, 82, 14, 5], [86, 38, 11, 4]],
  plaetze: [['c', 0, 5, 14], ['r', -40, -11, 9, 5, 3], ['c', 56, 58, 7]],
  wege: [[-10, -2, -32, -10, 2.4], [8, -4, 24, -22, 2.4], [12, 8, 52, 8, 2.2], [-12, 10, -38, 18, 2], [10, 14, 50, 52, 2.4], [0, 18, 4, 62, 2], [4, 62, -34, 74, 1.9], [56, 64, 60, 86, 2], [0, -8, 4, -40, 2.1], [4, -40, 2, -66, 1.8], [64, 20, 58, 52, 1.8], [-62, -10, -80, -40, 1.7]],
  flaechen: { bahn: [['r', 44, -42, 20, 15, 9]], teich: [['c', -58, 20, 18]], heiss: [['c', 64, 8, 14.5]], holz: [['r', 56, 58, 9, 5, 1], ['r', 64, 23.6, 5, 3, 1]], teppich: [['r', -19, -5.6, 12, 1.5, .1]] },
  turm: [-40, -11], plug: [-40, -46], boss: [-40, -50], truhen: [[-40, 15, -9.5, PI, 1], [-58, null, 78, PI / 2, 1], [76, 5.3, 58, -PI / 2, 0]], aussen: [22 / 255, .5, 0],
  hz: (a, r) => 5 + sm(100, 250, r) * (20 + 12 * Math.sin(a * 2 + 2) + 8 * Math.sin(a * 5 + 1)),
  licht: [
    { top: 0x3f8fe0, bot: 0xffe3d0, cl: 0xffffff, cs: 0xb4bfe6, sun: 0xffe2b8, si: 2.5, dir: [66, 50, 60], hs: 0xdcebff, hg: 0x9fb0d4, hi: 1.6, fog: 0xe2ebf6, wa: 0x7fe0ee, wb: 0x1f76a8, wc: 0xffffff, n: 0, fn: 46, ff: 190, wetter: { n: 420, s: .06, v: [.4, -1.3, .2], w: .5, c: 0xffffff } },
    { top: 0x5f7596, bot: 0xb9c6da, cl: 0xd9e2ee, cs: 0x7f8fae, sun: 0xe6ecff, si: 1.5, dir: [-60, 60, 30], hs: 0xd0dcf0, hg: 0x8b9ab8, hi: 1.75, fog: 0xb4c2d6, wa: 0x86c8dc, wb: 0x2a6488, wc: 0xf4fbff, n: 0, fn: 26, ff: 118, wetter: { n: 1500, s: .075, v: [6.5, -4.2, 2.4], w: .9, c: 0xffffff } },
    { top: 0x070d2c, bot: 0x24507a, cl: 0x5a7cae, cs: 0x18284c, sun: 0xbfd8ff, si: 1.5, dir: [-46, 78, 50], hs: 0x8fb0e0, hg: 0x4d5f92, hi: 1.5, fog: 0x1c3a62, wa: 0x3fc8e8, wb: 0x123f78, wc: 0xd6f4ff, n: 1, po: 1, wetter: { n: 380, s: .065, v: [.3, -1, .1], w: .6, c: 0xe6f2ff } }],
  zorn: [
    { top: 0x40557c, bot: 0xb8a9b8, cl: 0xc9cede, cs: 0x66719a, sun: 0xffd0a0, hs: 0xb9c8e2, hg: 0x7f8bb0, fog: 0xa9b4ca },
    { top: 0x2c3654, bot: 0x7f8bb0, cl: 0xa4b0cc, cs: 0x4a5678, sun: 0xd0dcff, hs: 0xa8b6d6, hg: 0x6a7698, fog: 0x8492b0 },
    { top: 0x1c0a24, bot: 0x7a3a24, cl: 0xb0704a, cs: 0x402438, sun: 0xffb070, hs: 0xd0987a, hg: 0x6a4a5a, fog: 0x54303a }],
  glatt: (x, z) => shapeD(ORTE.eis.flaechen.bahn, x, z) < 0, // auch auf den Linien der Eisbahn rutscht man
  boden(x, z, c) {
    const { e, n2, n12, dk, nz, bahn, teich, heiss, holz, teppich } = c, wob = (n2 - .5) * 1.4 + (e - .5) * .5, tief = bowlD(BOWLS[0], x, z); let l = 22, s = .94 + n12 * .1 + (n2 - .5) * .06;
    if (tief < 0) { l = 39; s = .9 + n2 * .1; if (tief > -.5) { l = 30; s = .92; } else if (tief > -3) s *= .84; else if (n12 + (e - .5) * .1 > .58) { l = 22; s = .94; } else if (n12 < .3) { l = 25; s = .96; } const m = Math.hypot(x + 40, z + 46); if (m < 5) { l = 30; s = m > 4.4 ? .7 : m < 2.2 ? .8 : 1; } }
    else if (bahn < 0) { l = 24; s = 1; const u = x - 44, v = z + 42, m = Math.hypot(u, v); if (Math.abs(u) < .22) { l = 40; s = 1.1; } else if (Math.abs(Math.abs(u) - 7.5) < .22) { l = 27; s = .6; } else if (Math.abs(m - 4.4) < .18) { l = 27; s = .55; } else if (n2 > .74) l = 25; if (bahn > -.5) s *= .85; }
    else if (teich + wob < 0) { l = n12 + (n2 - .5) * .4 > .52 ? 25 : 24; s = .93 + n2 * .1; const r = Math.hypot(x + 58, z - 20); if (r < 10.4 + wob) { l = 25; s = 1.06; } if (teich + wob > -1) l = 22; }
    else if (holz < 0) { l = 38; s = .96; if (holz > -.2) s = .74; }
    else if (heiss + wob * .4 < 0) { l = 28; s = .92 + n2 * .1; if (heiss + 4.5 < .5) { l = 19; s = .9; } }
    else if (teppich < 0) { l = 40; s = 1; }
    else if (dk + wob * .6 < 0) { l = 28; s = .95 + n12 * .1; if (dk + wob * .6 > -.25) s *= .88; }
    else if (dk < 2.4 && n2 > .5 || nz(x * .09 + 30, z * .09 + 9) > .7) l = 23;
    c.l = l; c.s = s;
  },
  baue({ R, r2, wahl, S, E, K, B, HALB, TX, TZ, HZ, stell, haus, pad, zerbrich, bogen, rutsche, seil, wimpel, turm, baum, lampe, frei, streu, dreh, steg, flatter }) {
    const BUDE = [[-2, 2, -1.2, 1.7, 0, 2.6], [-2.2, 2.2, -.9, .9, 2.6, 3.7]], SAU = [[-2.6, 2.6, -2, 2, 0, 2.7], [-3, 3, -1.5, 1.5, 2.7, 3.6], [-3, 3, -.7, .7, 3.6, 4.5]], FAS = [[-1.5, 1.5, -2.2, 2.2, 0, 3.2, { bounce: 0 }]], ZUB = [[-1.5, 1.5, -1.5, 1.5, 0, .95]], IGL = [[-1.9, 1.9, -1.9, 1.9, 0, 1.55], [-1.1, 1.1, -1.1, 1.1, 1.55, 2.3, { bounce: 18, bn: 'Igluhüpfer' }]], STAP = [[-1.2, 1.2, -.6, .6, 0, 1.55]], BLK = [[-.75, .75, -.75, .75, 0, 1.2]];
    const kette = pf => { wimpel(pf); for (let i = 1; i < pf.n; i += 3) W.lamps.push([pf.p[i].x, pf.p[i].y - .35, pf.p[i].z]); };
    delete FAS[0][6];
    // ---------- Außenbecken mit Turm ----------
    turm(); pad(TX + 8, TZ + 2.5, 20.5); pad(TX - 8, TZ + 2.5, 32.5); bogen(TX, 15.4, TZ - 9, 0, 6, -13, 4, .2, .24); bogen(TX - 8, 1, TZ + 2.5, 0, 32.5, 0, 1, .7, 0); pad(-40, -22.5, 26, 0, -7); pad(-40, -67, 26, 0, 7); pad(-25.4, -44, 25, -7, 0); pad(-54.6, -44, 25, 7, 0);
    for (const s of [-1, 1]) flatter([[-40 + s * 18.8, 1.05, -66], [-40 + s * 18.8, 1.05, -45], [-40 + s * 18.8, 1.05, -24]], 'Beckenrand'); flatter([[-54, 1.05, -72], [-40, 1.05, -72], [-26, 1.05, -72]], 'Beckenrand');
    for (const [x, z] of [[-50, -34], [-31, -56], [-48, -62], [-29, -30]]) haus('eisblock', x, z, 0, 1.15, BLK, { a: 1 }); for (const [x, z] of [[-34, -34], [-50, -54], [-30, -64], [-44, -28]]) stell('haufen', x, z, R() * TAU, 1 + R() * .5, { a: .3 });
    // ---------- Eisbahn ----------
    { const x = 44, z = -42, w = 20.4, d = 15.4, r = 8, eck = (sx, sz) => [0, 1, 2, 3, 4].map(i => { const a = i / 4 * HALB; return [x + sx * (w - r + Math.sin(a) * r), 1, z + sz * (d - r + Math.cos(a) * r)]; }), O_ = eck(1, 1), U_ = eck(1, -1).reverse(), L1 = eck(-1, -1), L2 = eck(-1, 1).reverse(); flatter([[x + 4, 1, z + d], ...O_, ...U_, [x + 4, 1, z - d]], 'Bande'); flatter([[x - 4, 1, z - d], ...L1, ...L2, [x - 4, 1, z + d]], 'Bande'); }
    stell('tor', 27.5, -42, HALB, 1.25, { a: .3 }); stell('tor', 60.5, -42, -HALB, 1.25, { a: .3 }); haus('maschine', 50, -34, HALB, 1.2, [[-1, 1, -2, 2, 0, 1.6], [-.9, .9, -1.8, 1.8, 1.6, 2.4]]); pad(44, -54, 24, 0, 4); pad(34, -32, 22, 5, 0);
    // ---------- Wintermarkt ----------
    stell('festbaum', 0, -7, 0, 1.05, { a: 1.6 }); kiste(0, -7, 2, 2, 0, 11, { tree: 1 }); W.lamps.push([0, 14.2, -7]); licht(0, -7, 16); for (let i = 0; i < 26; i++) { const a = i * 2.4, y = 2 + i * .38, r = 4.6 * (1 - y / 14); W.lamps.push([Math.sin(a) * r, y, -7 + Math.cos(a) * r]); }
    [[-15.6, 4, HALB, 0], [15.6, 1, -HALB, 1], [-9, 20, PI, 2], [9.6, 20.6, PI, 3], [15.6, 13, -HALB, 2], [-20, 14.6, HALB, 1]].forEach(([x, z, y, i]) => { haus('bude' + i, x, z, y, 1.25, BUDE, { a: 1.2 }); const u = x + Math.sin(y) * 2.6, v = z + Math.cos(y) * 2.6; W.lamps.push([u, 3, v]); licht(u, v, 8); });
    { const x = 23, z = 26; stell('pyramide', x, z, 0, 1.3, { a: 1.6 }); kiste(x, z, 4.6, 4.6, 0, 3.1); kiste(x, z, 3.6, 3.6, 3.1, 5.7); kiste(x, z, 2.6, 2.6, 5.7, 9.2); dreh('fluegel', x, terrain(x, z) + 10.8, z, 0, 1.35, [0, .9]); W.lamps.push([x, 4, z + 2.4], [x, 7, z + 1.8]); licht(x, z, 12); }
    for (const [a, m, b] of [[[-12, 5.4, 4], [-4, 6.4, 13], [-7, 5.4, 19]], [[13, 5.4, 2], [7, 6.4, 12], [9, 5.4, 19]], [[34, 5, 12], [42, 5.8, 5], [51, 5, 12]]]) kette(seil([a, m, b], { haengt: .8, l: 13, dick: .05, pf: 1, pl: 38, name: 'Lichterkette' }));
    for (const [x, z] of [[-6, -1], [7, -2], [10, 8.6], [-11, 9.6], [30, 12], [46, 46]]) { stell('tonne', x, z, R() * 6, 1.1, { a: .7 }); kiste(x, z, .9, .9, 0, 1.2); W.lamps.push([x, 1.5, z]); licht(x, z, 7); }
    [[-4, -11], [3.6, -10.6], [5.6, -7], [-5.6, -6], [-1.6, -12], [14, -6], [-14, -2], [27, 21], [18.4, 23], [40, 10.6], [6.4, 26], [-3, 27]].forEach(([x, z], i) => zerbrich('geschenk' + i % 3, x, z, R() * 3, 1 + R() * .4)); for (const [x, z] of [[-6, 15.6], [6, 16], [-13, -1], [12.6, -3], [20, 6], [20, 10], [47, 6], [47, 10]]) { stell('stange', x, z, R() * 6, 1.1, { a: .4 }); kiste(x, z, .4, .4, 0, 3, { tree: 1 }); }
    for (const [x, z, y] of [[-8, 1, .8], [5, 13, PI], [-2, 23.4, PI], [32, 6, 0], [48, 20, HALB]]) stell('bank', x, z, y, 1.15, { a: .6 }); pad(13, -14, 25); pad(-2, 30, 24); pad(28, 4, 22); pad(-20, -18, 22);
    // ---------- Teich mit Eisloch ----------
    steg([-46.6, 20], [-54, 20], 2.6, -.05, 38); haus('iglu', -72, 8, HALB, 1.25, IGL, { a: 1.4 }); haus('iglu', -44, 33, PI, 1.15, IGL, { a: 1.4 }); pad(-58, 32, 29, 0, -4); bogen(-58, 0, 32, 0, 29, -4, 3, .45, .4); pad(-72, 24, 24, 4, 0);
    for (const [x, z] of [[-66, 28], [-49, 9], [-68, 14], [-47, 28]]) haus('eisblock', x, z, 0, 1.1, BLK, { a: .8 }); for (const [x, z, s] of [[-76, 19, 1.3], [-55, 37, 1.1], [-41, 8, 1]]) { stell('kristall', x, z, R() * 6, s, { a: .6 }); kiste(x, z, .9 * s, .9 * s, 0, 2.2 * s, { tree: 1 }); }
    // ---------- Heißes Becken: hier wärmt man sich auf ----------
    W.zonen.push({ x: 64, y: -.8, z: 8, r: 8, k: 'warm', v: .035 }); for (let i = 0; i < 15; i++) { const a = i / 15 * TAU + .2; if (Math.abs(a - PI) < .3 || Math.abs(a - HALB) < .3) continue; const x = 64 + Math.cos(a) * 11.4, z = 8 + Math.sin(a) * 11.4, s = .8 + R() * .4; stell('fels' + i % 3, x, z, R() * 6, s, { a: .6 }); kiste(x, z, 1.9 * s, 1.7 * s, -1, 1.05 * s, { one: 1 }); }
    haus('zuber', 60.6, 23.6, 0, 1.15, ZUB); haus('zuber', 67.4, 23.6, 0, 1.15, ZUB); pad(80, 8, 25, -5, 0);
    // ---------- Saunadorf ----------
    haus('sauna', 42, 66, HALB, 1.2, SAU); haus('sauna', 76, 58, -HALB, 1.2, SAU); haus('sauna', 60, 80, PI, 1.2, SAU); for (const [x, z, y] of [[44, 44.6, 0], [68, 42, 0], [74, 74, -HALB], [40, 80, HALB]]) haus('fassauna', x, z, y, 1.15, FAS); haus('zuber', 52, 58, 0, 1.2, ZUB); haus('zuber', 61, 58, 0, 1.2, ZUB); W.zonen.push({ x: 56, y: .4, z: 58, r: 3, k: 'warm', v: .02 });
    for (const [x, z, y] of [[35, 56, 0], [82, 66, HALB], [52, 72, 0], [70, 82, 0], [36, 72.6, HALB]]) haus('holzstapel', x, z, y, 1.1, STAP); for (const [x, z] of [[48, 62], [66, 60], [57, 66], [64, 52], [48.6, 54], [70, 50], [56, 75], [73, 23]]) zerbrich('eimer', x, z, R() * 6, 1.3); pad(56, 47, 26); pad(48, 76, 25); pad(80, 48, 24, -4, 0);
    { const pf = seil([[42, 7.2, 66], [51, 6.4, 74], [60, 7.2, 80]], { haengt: .8, l: 13, dick: .05, name: 'Lichterkette' }); kette(pf); }
    // ---------- Rodelberg: Schlepplift hinauf, Bobbahn hinunter ----------
    haus('starthaus', -66, 66, HALB, 1.15, [[-1.7, 1.7, -1.5, 1.5, 0, 2.5], [-1.9, 1.9, -1, 1, 2.5, 3.3]]);
    { const gy = (x, z, h) => terrain(x, z) + h, P = [[-15, 32, 1.7], [-28, 42, 2.6], [-40, 53, 3.4], [-51, 64, 3.2], [-58, 71, 3], [-54, 74, 3.4], [-44, 66, 4], [-31, 54, 3.4], [-19, 42, 2.4], [-12, 35, 1.7]]; seil(P.map(([x, z, h]) => [x, gy(x, z, h), z]), { ring: 1, zug: 15, l: 14, dick: .09, name: 'Schlepplift' }); for (const [x, z, w] of [[-24.6, 43, .75], [-46, 65, .75]]) { stell('mast', x, z, w, 1, { a: .5 }); kiste(x, z, .6, .6, terrain(x, z), terrain(x, z) + 6, { tree: 1 }); } }
    { const y = terrain(-60, 76); rutsche([[-60, y + .7, 78], [-52, y - .2, 82.4], [-42, y - 2.4, 82], [-32, y - 5, 77.4], [-22, 5.4, 80], [-12, 4, 77], [-6, 2.9, 68], [-10, 2, 58], [-8, 1, 49], [-6, .4, 42], [-6, .3, 37]], 27, 'Bobbahn', { pl: 13 }); }
    pad(-48, 48, 27, -3, 4); pad(-72, 54, 26, 2, 3); for (const [x, z] of [[-56, 66], [-64, 82], [-30, 66], [-36, 46], [8, 50], [-12, 46]]) zerbrich('schlitten', x, z, R() * 6, 1.3);
    // ---------- Osthang mit Eisrinne ----------
    { const y = terrain(74, -74) + .4; pad(82, -52, 28, -1, -5); rutsche([[74, y + .8, -74], [64, y - .6, -77], [52, y - 3, -72], [40, 4.8, -75], [28, 3.4, -68], [19, 2.2, -62], [14.5, 1.2, -52], [14, .4, -43], [14, .3, -37]], 27, 'Eisrinne', { pl: 13 }); haus('iglu', 82, -68, -HALB, 1.2, IGL, { a: 1.4 }); }
    pad(4, -58, 25); pad(-12, -34, 23); pad(-74, -26, 25, 4, 0); pad(72, -24, 24); for (const [x, z, s] of [[-8, -76, 1.5], [18, -78, 1.2], [70, -56, 1.3], [-76, -56, 1.4], [84, -22, 1.1]]) { stell('kristall', x, z, R() * 6, s, { a: .6 }); kiste(x, z, .9 * s, .9 * s, terrain(x, z), terrain(x, z) + 2.2 * s, { tree: 1 }); }
    // ---------- Schilder, Laternen, Kleinkram ----------
    [[-45, 15, .9, 0], [38, 46, -.6, 1], [-29, -13, -.7, 2], [-22, 36, .5, 3], [27, -24, .3, 4], [51, 3.6, .4, 1], [-20, 70, 1.2, 3], [-46, 24, 1.4, 4]].forEach(([x, z, y, i]) => stell('schild' + i, x, z, y, 1.2, { a: .35 }));
    for (const [x, z] of [[-24, -4], [-30, -15.5], [-50, -15.5], [12, -9], [20, -16], [36, 10.6], [24, 11], [-24, 11], [-36, 20.4], [22, 21], [34, 31], [42, 41.4], [2.4, 34], [2.6, 48], [6.4, 60], [-14, 70], [50, 50], [62, 50], [62, 66], [60, 30], [2.6, -24], [6.4, -44], [0, -62], [-16, -44], [-64, -30], [-64, -58], [-72, -36], [66, -56], [22, -56], [68, -30]]) lampe('laterne', x, z, 1.15, 4.3, { r: 9 });
    for (const [x, z] of [[-20, -26], [18, -30], [10, 38], [30, 40], [-30, 8], [74, 34], [-80, 40], [26, 60], [16, 70], [-14, -56], [40, -8], [56, -16]]) zerbrich('geschenk' + (R() * 3 | 0), x, z, R() * 3, 1.1);
    // ---------- Wald ----------
    const weg = (x, z) => shapeD(ORTE.eis.flaechen.bahn, x, z) < 3 || shapeD(ORTE.eis.flaechen.teich, x, z) < 1.5 || shapeD(ORTE.eis.flaechen.heiss, x, z) < 2 || bowlD(BOWLS[0], x, z) < 4 || deckD(x, z) < 2;
    streu(74, 3200, (x, z) => { if (weg(x, z) || Math.hypot(x, z) < 26 || W.nz(x * .05 + 3, z * .05 + 8) < .46 && Math.max(Math.abs(x), Math.abs(z)) < 74 || !frei(x, z, 2.8)) return false; baum('tanne' + (R() * 3 | 0), x, z, .85 + R() * .4, { r: 1.9, wind: .03 }); }, 88); streu(14, 900, (x, z) => { if (weg(x, z) || Math.hypot(x, z) < 22 || !frei(x, z, 3)) return false; baum('kahl', x, z, .9 + R() * .4, { wind: .02 }); }, 86);
    streu(46, 1600, (x, z) => { if (weg(x, z) || Math.hypot(x, z) < 18 || !frei(x, z, 1.5)) return false; if (R() < .45) { const s = .6 + R() * .7, y = stell('fels' + (R() * 3 | 0), x, z, R() * TAU, s, { a: .5 }); if (s > .8) kiste(x, z, 1.9 * s, 1.7 * s, y - 1, y + 1.05 * s, { one: 1 }); } else stell('haufen', x, z, R() * TAU, .7 + R() * .9, { a: .25 }); });
    // ---------- Waldrand und Horizont ----------
    for (let i = -92; i <= 92; i += 4) for (const s of [-1, 1]) { E.put('waldrand', i, 4.7 + R() * .6, s * 92.8, (R() < .5) * PI, 1.05, .85 + R() * .4, .02); E.put('waldrand', s * 92.8, 4.7 + R() * .6, i, HALB + (R() < .5) * PI, 1.05, .85 + R() * .4, .02); }
    for (let i = 0; i < 70; i++) { const a = i * TAU / 70 + r2(.03), r = 116 + R() * 38, x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.max(Math.abs(x), Math.abs(z)) < 103) continue; E.put('tanne' + (R() * 2 | 0), x, HZ(a, r) - 1, z, R() * TAU, 1.5 + R() * .9, 1.4 + R() * .9); }
    for (let i = 0; i < 13; i++) { const a = i / 13 * TAU + r2(.12), r = 188 + R() * 26; E.put('gipfel', Math.cos(a) * r, HZ(a, r) - 5, Math.sin(a) * r, R() * TAU, 1.5 + R() * .9, 1.3 + R() * 1.1); } for (const [a, r, w] of [[2.2, 118, .3], [-.3, 122, -1.2], [1.35, 124, 2.6], [-1.9, 120, 0]]) { const x = Math.cos(a) * r, z = Math.sin(a) * r, y = HZ(a, r) - .8; E.put('huette', x, y, z, w, 1.7); }
  },
  step(dt) {
    if ((this.ft = (this.ft || 0) - dt) > 0) return; this.ft = .07; const D = (x, y, z, s, t) => { if (Math.hypot(cam.position.x - x, cam.position.z - z) < 60) P.add(x, y, z, rnd(-.3, .3), rnd(1, 2), rnd(-.3, .3), { s, t, puff: 1, col: 0xf4faff, g: 0, w: .5 }); };
    const a = rnd(TAU), r = rnd(8); if (Math.random() < .5) D(64 + Math.sin(a) * r, -.3, 8 + Math.cos(a) * r, rnd(.5, .9), rnd(1, 1.8)); if (Math.random() < .2) D(...pick([[41.2, 6.6, 67.8], [76.8, 6.6, 56.2], [61.8, 6.6, 80.8], [52, 1.2, 58], [61, 1.2, 58]]), .7, 2);
    const [x, z] = pick([[-6, -1], [7, -2], [10, 8.6], [-11, 9.6], [30, 12], [46, 46]]); if (Math.hypot(cam.position.x - x, cam.position.z - z) < 50) P.add(x + rnd(-.2, .2), 1.2, z + rnd(-.2, .2), rnd(-.3, .3), rnd(1.5, 3), rnd(-.3, .3), { s: rnd(.3, .6), t: rnd(.3, .6), spr: 13, col: Math.random() < .4 ? 0xffe060 : 0xff8a28, g: -2 });
  }
};
