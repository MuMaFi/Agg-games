'use strict';
/* Löscher: durchgedrehte Löschroboter. Stehender Tank auf einer Walze, Manometer als Gesicht, Schaumdüse als Arm. */
const LOESCHER = [], SCHAUM = [], SCHAUMSTOFF = new THREE.MeshLambertMaterial({ color: '#f4fbff', emissive: '#5d7078' }), SCHAUMFORM = new THREE.IcosahedronGeometry(.2, 1);
// Körper in zwei Hälften, damit das Katana sie trennen kann; Mütze, Augen und Nadel sind eigene Teile
const BLECHF = '#a3222b', DUNKELF = '#1b1e24', ROTF = '#e8edf0', SCHIRM = '#0d0f13', AUGF = '#ff3c28!', KOERPER = {
  unten: bau([[['b', .17, .4, .19], BLECHF, -0.15, .66, 0], [['k', .085], DUNKELF, -0.15, .45, 0], [['b', .14, .36, .16], BLECHF, -0.15, .25, 0], [['b', .16, .08, .3], DUNKELF, -0.15, .04, .05], [['b', .17, .4, .19], BLECHF, 0.15, .66, 0], [['k', .085], DUNKELF, 0.15, .45, 0], [['b', .14, .36, .16], BLECHF, 0.15, .25, 0], [['b', .16, .08, .3], DUNKELF, 0.15, .04, .05], [['b', .42, .16, .24], DUNKELF, 0, .89, 0], [['z', .11, .13, .14, 10], DUNKELF, 0, 1, 0]]),
  untenluft: bau([[['b', .42, .16, .24], DUNKELF, 0, .89, 0], [['z', .13, .07, .3, 10], DUNKELF, 0, .68, 0], [['z', .08, .05, .1, 10], '#ff7a2a!', 0, .5, 0], [['z', .11, .13, .14, 10], DUNKELF, 0, 1, 0]]),
  oben: bau([[['b', .56, .34, .3], BLECHF, 0, 1.3, 0], [['b', .44, .2, .26], BLECHF, 0, 1.08, 0], [['b', .3, .16, .04], DUNKELF, 0, 1.3, .16], [['z', .06, .06, .1, 8], DUNKELF, 0, 1.51, 0], ...[-1, 1].flatMap(s => [[['k', .1], DUNKELF, s * .35, 1.38, 0], [['b', .13, .34, .14], BLECHF, s * .38, 1.17, 0], [['k', .065], DUNKELF, s * .38, .98, 0], [['b', .11, .32, .12], BLECHF, s * .38, .82, .05, -.25], [['b', .1, .1, .1], DUNKELF, s * .38, .64, .1]]), [['b', .42, .4, .36], BLECHF, 0, 1.75, 0], [['b', .34, .32, .02], SCHIRM, 0, 1.75, .185], [['b', .03, .1, .2], DUNKELF, -.225, 1.75, 0], [['b', .03, .1, .2], DUNKELF, .225, 1.75, 0], [['z', .05, .09, .4, 10], DUNKELF, .38, .72, .3, 1.57]]),
  rotor: bau([[['b', 1.7, .03, .14], DUNKELF, 0, 0], [['b', .14, .03, 1.7], DUNKELF, 0, 0], [['z', .05, .05, .2, 8], DUNKELF, 0, -.08]]),
  tuer: bau([[['b', 1.05, 1.65, .1], '#c9d0d8', 0, .95, .62], [['b', .9, 1.5, .02], '#e6ebf0', 0, .95, .68], [['b', .5, .3, .02], '#2f8fd8!', 0, 1.42, .7], [['b', .26, .05, .06], DUNKELF, .28, .9, .72], [['b', .7, .13, .02], '#ff7a14', 0, .45, .7]]),
  auf: bau([[['b', .05, .1, .012], AUGF, -.075, 1.77, .198], [['b', .05, .1, .012], AUGF, .075, 1.77, .198], [['b', .1, .02, .012], AUGF, 0, 1.66, .198]]), zu: bau([-.075, .075].map(x => [['b', .09, .02, .012], AUGF, x, 1.75, .198])),
  boese: bau([[['b', .2, .03, .012], AUGF, 0, 1.84, .198], [['b', .13, .03, .012], AUGF, 0, 1.75, .198], [['b', .2, .03, .012], AUGF, 0, 1.66, .198], [['b', .03, .2, .012], AUGF, 0, 1.75, .198], [['b', .03, .07, .012], AUGF, -.1, 1.79, .198], [['b', .03, .07, .012], AUGF, .1, 1.79, .198]]) },
  MUETZE = { helm: [[['k', .3, 1, .62, 1.1], '#d9b44a', 0, 1.72], [['z', .37, .37, .03, 16], '#d9b44a', 0, 1.69, .03]], wander: [[['z', .22, .27, .2, 12], '#6f8f5d', 0, 1.82], [['z', .42, .44, .03, 14], '#6f8f5d', 0, 1.73], [['z', .275, .28, .05, 12], '#86633f', 0, 1.77], [['b', .03, .26, .06], '#eef0ec', .24, 1.95, 0, .2, 0, -.2], [['b', .4, .5, .22], '#86633f', 0, 1.15, -.42]], krawatte: [[['b', .13, .1, .05], '#4b6480', 0, .98, .4], [['b', .15, .36, .03], '#4b6480', 0, .77, .42, -.05], [['b', .5, .07, .04], '#eef0ec', 0, 1.03, .36], [['k', .3, 1, .28, 1], '#4a3728', 0, 1.74, -.02], [['b', .36, .06, .12], '#4a3728', .06, 1.76, .2, 0, 0, -.15]], stirnlampe: [[['k', .3, 1, .6, 1.05], '#e8ece8', 0, 1.72], [['z', .34, .34, .03, 16], '#c79a3f', 0, 1.69], [['z', .09, .07, .1, 12], DUNKELF, 0, 1.77, .3, 1.57], [['z', .07, .07, .02, 12], '#ffefb0', 0, 1.77, .36, 1.57]], nachtmuetze: [[['z', .3, .34, .1, 14], '#eef0ec', 0, 1.7], [['z', .12, .29, .34, 12], '#7a5d78', .03, 1.9, 0, 0, 0, -.15], [['z', .04, .13, .32, 10], '#7a5d78', .2, 2.08, 0, 0, 0, -1.1], [['k', .08], '#eef0ec', .36, 2.02]], kappe: [[['k', .31, 1, .55, 1], '#4d5f3f', 0, 1.7], [['b', .42, .03, .26], '#4d5f3f', 0, 1.7, .34, .1], [['b', .2, .11, .02], '#eef0ec', 0, 1.8, .28, -.4]], chef: [[['z', .36, .28, .13, 14], '#2b3032', 0, 1.8], [['z', .285, .285, .07, 14], ROTF, 0, 1.72], [['b', .4, .03, .2], '#1b1f1d', 0, 1.7, .3, .2], [['k', .05], '#d9b44a', 0, 1.79, .34]] },
  SACHE = { tasse: bau([[['z', .08, .07, .16, 10], '#eef0ec', 0, 0], [['r', .05, .015], '#eef0ec', .1, 0], [['z', .07, .07, .01, 10], '#5a3c24', 0, .08]]), besen: bau([[['z', .02, .02, 1.3, 6], '#a9825a', 0, .1], [['b', .36, .2, .1], '#d9b44a', 0, -.6]]), zeitung: bau([[['b', .34, .4, .02], '#f4f1e4', -.16, .1, .16, -.3, .3], [['b', .34, .4, .02], '#f4f1e4', .16, .1, .16, -.3, -.3], [['b', .24, .05, .02], '#4a4f4c', -.17, .22, .15, -.3, .3]]), kanne: bau([[['z', .14, .14, .24, 12], '#6b8794', 0, 0], [['z', .025, .035, .34, 6], '#6b8794', 0, .06, .24, .9], [['r', .1, .02], '#6b8794', 0, .12, -.08, 0, 1.57]]) };
const MUETZF = {}, muetze = a => MUETZF[a] || (MUETZF[a] = bau(MUETZE[a]));
const RUHE_ART = ['kaffee', 'schlaf', 'putz', 'zeitung', 'rund'];
function loescherBild(fliegt, hut) { const g = new THREE.Group(), u = netz(fliegt ? KOERPER.untenluft : KOERPER.unten, g), o = netz(KOERPER.oben, g), h = netz(ANTENNE, g), a = netz(KOERPER.auf, g), n = new THREE.Mesh(NADELF, NADELS); a.castShadow = h.castShadow = false; n.position.set(0, 1.27, .185); g.add(n); return { g, u, o, h, a, n }; }
const ANTENNE = bau([[['z', .012, .012, .22, 6], DUNKELF, .13, 2.05, -.08], [['k', .028], '#ff3c28!', .13, 2.17, -.08], [['b', .16, .05, .1], DUNKELF, -.08, 1.97, 0]]);
const NADELF = new THREE.BoxGeometry(.03, .15, .02).translate(0, .03, 0), NADELS = new THREE.MeshBasicMaterial({ color: '#ffb02a' });
function loescher(x, y, z, fliegt) {
  const B = loescherBild(fliegt, ORT.hut), g = B.g; let k0 = null; if (fliegt) k0 = netz(KOERPER.rotor, g, 0, 2.2);
  g.position.set(x, y, z); LEVELG.add(g); const k = { g, B, nadel: B.n, start: [x, y, z], fliegt, rotor: k0, lebt: true, t: 1.2, v: null, wach: !!fliegt, ph: Math.random() * 9, ruhe: null, schreck: 0 }; LOESCHER.push(k); return k;
}
/* Nach dem Bau des Levels: Sorten verteilen und jedem einen Feierabend geben */
function sorten(nr, rang) {
  const z = zufall(nr * 17 + 3), A = LOESCHER.filter(k => !k.fliegt);
  A.forEach((k, i) => {
    if (rang >= 4 && i % 6 === 3) { k.schild = netz(KOERPER.tuer, k.g); k.ruhe = 'wache'; k.g.scale.setScalar(1.12); return; }
    if (rang >= 2 && i % 5 === 2) { klein(k); for (const s of [-1, 1]) { const q = [k.start[0] + s * 1.15, k.start[2] + .5]; if (!stoesst(WELT, q[0], .06, q[1], .8, .3) && stoesst(WELT, q[0], -.4, q[1], .3, .1)) klein(loescher(q[0], 0, q[1])); } return; }
    k.ruhe = RUHE_ART[Math.floor(z() * 5)]; const a = { kaffee: 'tasse', putz: 'besen', zeitung: 'zeitung' }[k.ruhe]; if (a) { k.sache = netz(SACHE[a], k.g, a === 'zeitung' ? 0 : -.5, a === 'besen' ? .75 : 1, a === 'zeitung' ? .4 : .3); } if (k.ruhe === 'schlaf') k.B.a.geometry = KOERPER.zu; k.g.rotation.y = z() * 6.28;
  });
}
function klein(k) { k.klein = true; k.ruhe = 'huepf'; k.g.scale.setScalar(.52); k.g.rotation.y = Math.random() * 6; }
// aufwachen: hochschrecken, Ausrufezeichen, böser Blick, Nachbarn wecken
function wecken(k, spaet = 0) { if (k.wach || !k.lebt) return; k.wach = true; k.schreck = .42; k.t = .75 + spaet + Math.random() * .5; k.B.a.geometry = KOERPER.boese; k.g.rotation.x = k.g.rotation.z = 0; if (k.sache) { const s = k.sache; k.sache = null; szene.attach(s); SPLITTER.push({ o: s, v: [Math.random() * 4 - 2, 5, Math.random() * 4 - 2], t: 1.4 }); } const q = k.g.position; blase('!', q.x, q.y + (k.klein ? 1.6 : 2.6), q.z, '#c2331d', .7); ton(k.klein ? 'piepsig' : 'achtung'); for (const n of LOESCHER) if (n !== k && !n.wach && n.lebt && Math.hypot(n.g.position.x - q.x, n.g.position.z - q.z) < 7.5) wecken(n, .25); }
function ruheSchritt(k, dt, l) { // was Löscher tun, wenn keiner guckt
  const g = k.g, t = (k.ph += dt); if (k.ruhe === 'schlaf') { g.rotation.x = .16 + Math.sin(t * 1.6) * .05; g.rotation.z = Math.sin(t * .8) * .04; if (l < 34 && (k.z = (k.z || 0) - dt) < 0) { k.z = 1.7; blase('z', g.position.x + .3, g.position.y + 2.1, g.position.z, '#5b6b74', 1.6); } }
  else if (k.ruhe === 'putz') { g.rotation.z = Math.sin(t * 5) * .07; g.position.x = k.start[0] + Math.sin(t * .9) * .5; if (k.sache) k.sache.rotation.x = Math.sin(t * 5) * .5; } else if (k.ruhe === 'kaffee') { const u = t % 4; if (k.sache) { k.sache.position.y = u < 1 ? 1 + Math.sin(u * 3.14) * .28 : 1; k.sache.position.x = u < 1 ? -.5 + Math.sin(u * 3.14) * .34 : -.5; } g.rotation.x = u < 1 ? -Math.sin(u * 3.14) * .14 : 0; } else if (k.ruhe === 'zeitung') g.rotation.z = Math.sin(t * .7) * .03;
  else if (k.ruhe === 'rund') { const w = t * .9; g.position.x = k.start[0] + Math.sin(w) * .8; g.position.z = k.start[2] + Math.cos(w) * .8; g.rotation.y = w + 1.57; } else if (k.ruhe === 'huepf') { g.position.y = k.start[1] + Math.abs(Math.sin(t * 4.5)) * .22; g.rotation.y += dt * 1.4; } else if (k.ruhe === 'wache') g.rotation.y = Math.sin(t * .5) * .5;
}
function gegnerWeg() { LOESCHER.length = 0; for (const s of SCHAUM) szene.remove(s.o); SCHAUM.length = 0; }
function schaumschuss(o, r, von, tempo) { const m = new THREE.Mesh(SCHAUMFORM, SCHAUMSTOFF); m.position.set(...o); szene.add(m); SCHAUM.push({ o: m, v: r.map(x => x * tempo), von, t: 3, zurueck: false }); if (Math.random() < .4) ton('spritz'); }
function umhauen(k, dx, dy, dz) {
  if (!k.lebt || k.taub > 0) return; const q = k.g.position;
  if (k.schild) { const t = k.schild; k.schild = null; k.taub = .3; k.t = 1.8; wecken(k); szene.attach(t); SPLITTER.push({ o: t, v: [dx * .8, 7, dz * .8], t: 2 }); ton('klong'); lob('Tür weg!'); S.wackel = Math.max(S.wackel, .4); return; }
  k.lebt = false; if (S.trick > 0) S.trick = Math.min(2, S.trick + .6); ton('treffer'); S.umgehauen = (S.umgehauen || 0) + 1; S.p.flow = Math.min(1, S.p.flow + .3); truemmer(k, dx, dz); if (!k.fliegt && !k.klein && LOESCHER.indexOf(k) % 3 === 1) liegt('nieter', q.x, q.y, q.z); if (WAFFE.hat.nieter !== undefined) { WAFFE.hat.nieter += 2; waffenZeile(); }
  // entzwei: jede Hälfte und die Mütze fliegen für sich
  k.g.visible = false; const m = k.klein ? .52 : 1, stueck = (o, y, v) => { const g = new THREE.Group(); g.position.set(q.x, q.y + y * m, q.z); g.rotation.y = k.g.rotation.y; g.scale.setScalar(m); o.forEach(n => { n.position.y -= y; g.add(n); }); szene.add(g); SPLITTER.push({ o: g, v, t: 2 }); };
  stueck([k.B.u], .6, [dx * .7 + Math.random() * 4 - 2, dy * .7, dz * .7 + Math.random() * 4 - 2]); stueck([k.B.o, k.B.a, k.nadel], 1.3, [dx + Math.random() * 4 - 2, dy + 3, dz + Math.random() * 4 - 2]); stueck([k.B.h], 1.8, [dx * .3 + Math.random() * 3 - 1.5, dy + 6, dz * .3]);
  zahlen(q.x, q.y + 1.9, q.z); S.wackel = Math.max(S.wackel, .3); if (S.zl > .3) S.zl = .12; S.kette = (S.ketteT > 0 ? S.kette || 0 : 0) + 1; S.ketteT = 2.4; S.besteKette = Math.max(S.besteKette || 0, S.kette); if (S.kette > 1) { kettenTon(S.kette); if (S.kette > 2) lob(S.kette + 'er-Kette!'); }
  abraeumen(q.x, q.y + .8, q.z, 1.7, 6); if (LOESCHER.every(n => !n.lebt)) funk('Alle Löscher platt. Sauber!');
}
// Löscher zerplatzt in Blech und Schaum
const BLECH = [new THREE.BoxGeometry(.3, .22, .05), new THREE.BoxGeometry(.16, .3, .05), new THREE.TetrahedronGeometry(.17)], BLECHFARBE = ['#a3222b', '#d9dee2', '#1b1e24'].map(c => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }));
function truemmer(k, dx, dz) { const q = k.g.position; blitzlicht(q.x, q.y + 1.2, q.z, 26, .3); knallbild(q.x, q.y + 1, q.z, .8); funken(q.x, q.y + 1.1, q.z, 26, '#ff9a3a', 10, [dx * .4, 0, dz * .4]); dreiecke(q.x, q.y + 1, q.z, 26, '#ff3b30', 5, [dx * .45, 1, dz * .45]); for (let i = 0; i < 7; i++) { const o = new THREE.Mesh(BLECH[i % 3], i % 5 === 4 ? FLASCHE.rot : BLECHFARBE[i % 3]); o.position.set(q.x + Math.random() * .6 - .3, q.y + .3 + Math.random() * 1.3, q.z + Math.random() * .6 - .3); szene.add(o); SPLITTER.push({ o, v: [dx * .7 + Math.random() * 8 - 4, 2 + Math.random() * 7, dz * .7 + Math.random() * 8 - 4], t: 1.6 }); } }
function gegnerHieb(o, d) { bossHieb(o); zeugHieb(o, d); const p = S.p; for (const k of LOESCHER) { if (!k.lebt) continue; const q = k.g.position, a = q.x - o[0], b = q.y + 1 - o[1], c = q.z - o[2], l = Math.hypot(a, b, c); if (l < 3.4 && (a * d[0] + b * d[1] + c * d[2]) / l > .35) { umhauen(k, d[0] * 13, 6, d[2] * 13); if (!p.boden) { p.vy = Math.max(p.vy, 8.5); p.letzte = null; } } } }
function gegnerSchritt(dt, p) {
  const mitte = p.y + p.h * .6;
  for (const k of LOESCHER) {
    const g = k.g, q = g.position; if (!k.lebt) continue; if (k.taub > 0) k.taub -= dt; g.visible = Math.abs(q.z - p.z) < 85; k.B.a.visible = k.nadel.visible = Math.abs(q.z - p.z) < 42;
    const a = p.x - q.x, c = p.z - q.z, l = Math.hypot(a, c); if (k.fliegt) { q.y = k.start[1] + Math.sin(performance.now() / 700 + k.start[2]) * .35; k.rotor.rotation.y += 30 * dt; } if (l > 34 || (!LV.rundum && c < -4)) { if (!k.wach && l < 60) ruheSchritt(k, dt, l); continue; }
    if (!k.wach) { if (l < 17 && Math.abs(p.y - q.y) < 9 && !strahl([q.x, q.y + 1.2, q.z], [a / l, (mitte - q.y - 1.2) / l, c / l], l - .4)) wecken(k); else ruheSchritt(k, dt, l); if (l > 1.6) continue; }
    if (k.schreck > 0) { k.schreck -= dt; q.y = k.start[1] + Math.sin(Math.max(0, k.schreck) / .42 * 3.14) * .5; }
    let w = Math.atan2(a, c) - g.rotation.y; w = Math.atan2(Math.sin(w), Math.cos(w)); g.rotation.y += w * Math.min(1, 7 * dt); k.t -= dt; k.nadel.rotation.z = 1.2 - Math.max(0, k.t) * 1.4; if (!k.fliegt) g.rotation.x = k.t < .25 && !k.klein ? -.14 * (1 - Math.max(0, k.t) / .25) : 0;
    if (k.klein) { if (kleinSchritt(k, dt, a, c, l, p)) continue; }
    { const v = Math.hypot(p.vx, p.vz); if (l < 1.35 && Math.abs(p.y - q.y) < 1.5 && (p.rutscht || v > (k.klein ? 6 : 10.6))) { umhauen(k, p.vx * 1.1, 7, p.vz * 1.1); if (!p.rutscht && S.kette < 3) { lob(['Umgerannt!', 'Platz da!', 'Durchgeschmettert!'][Math.floor(Math.random() * 3)]); S.zlFrei = Math.max(S.zlFrei, .12); } continue; } }
    if (k.t <= 0 && !k.klein) { const o = [q.x, q.y + 1.1, q.z], b = mitte - o[1], n = Math.hypot(a, b, c), r = [a / n, b / n, c / n]; k.t = S.kammer ? .85 : 2.2; if (strahl(o, r, n)) { k.t = .3; continue; } const m = new THREE.Mesh(SCHAUMFORM, SCHAUMSTOFF); m.position.set(o[0] + r[0] * .6, o[1], o[2] + r[2] * .6); szene.add(m); SCHAUM.push({ o: m, v: r.map(x => x * 13.5), von: k, t: 3, zurueck: false }); ton('spritz'); }
  }
  for (let i = SCHAUM.length; i--;) {
    const s = SCHAUM[i], q = s.o.position; q.x += s.v[0] * dt; q.y += s.v[1] * dt; q.z += s.v[2] * dt; s.t -= dt; s.o.rotation.x += 9 * dt; let weg = s.t <= 0; const l = Math.hypot(q.x - p.x, q.y - mitte, q.z - p.z);
    if (!s.zurueck && KATANA.t < .26 && l < 2.8) { const z = s.von.g.position, a = z.x - q.x, b = z.y + 1 - q.y, c = z.z - q.z, n = Math.hypot(a, b, c) || 1; s.v = [a / n * 34, b / n * 34, c / n * 34]; s.zurueck = true; s.t = 3; ton('parade'); funk('Zurück an den Absender!', 'parade'); }
    else if (!s.zurueck && l < .75) { S.nass++; ton('nass'); p.vx *= .5; p.vz *= .5; S.wackel = .35; weg = true; }
    if (s.zurueck) for (const k of LOESCHER) if (k.lebt && Math.hypot(k.g.position.x - q.x, k.g.position.y + 1 - q.y, k.g.position.z - q.z) < .9) { umhauen(k, s.v[0] * .4, 6, s.v[2] * .4); weg = true; break; }
    if (!weg) for (const k of WELT) if (q.x > k.a[0] && q.x < k.b[0] && q.y > k.a[1] && q.y < k.b[1] && q.z > k.a[2] && q.z < k.b[2]) { weg = true; break; }
    if (weg) { szene.remove(s.o); SCHAUM.splice(i, 1); }
  }
  S.nass = Math.max(0, S.nass - dt * .22); el('schaum').style.opacity = Math.min(.85, S.nass * .32); return S.nass > 3.5;
}

// Handlöscher: klein, wuselig, rennen auf dich zu und platzen an dir
function kleinSchritt(k, dt, a, c, l, p) {
  const q = k.g.position; k.ph += dt; if (k.schreck <= 0 && l > .5 && l < 17) { const v = 5.6 * dt, x = q.x + a / l * v, z = q.z + c / l * v; if (stoesst(WELT, x, k.start[1] - .4, z, .3, .1) && !stoesst(WELT, x, k.start[1] + .1, z, .7, .22)) { q.x = x; q.z = z; } q.y = k.start[1] + Math.abs(Math.sin(k.ph * 11)) * .3; k.g.rotation.z = Math.sin(k.ph * 11) * .16; }
  if (l < .85 && Math.abs(p.y - q.y) < 1.2 && Math.hypot(p.vx, p.vz) <= 6 && !p.rutscht) { S.nass += .7; ton('nass'); puff(q.x, q.y + .6, q.z, 2); S.wackel = .3; k.lebt = false; k.g.visible = false; return true; } return false;
}
/* Zuschauer auf den Balkonen: tun nichts, gucken dir nach und sind manchmal beeindruckt */
function zuschauer(x, z, s, zf) { const B = loescherBild(false, ORT.hut), art = ['kaffee', 'putz', 'zeitung', 'winkt', 'schlaf', 'kanne'][Math.floor(zf() * 6)], a = { kaffee: 'tasse', putz: 'besen', zeitung: 'zeitung', kanne: 'kanne' }[art]; B.g.position.set(x, 0, z); B.g.rotation.y = -s * 1.2; LEVELG.add(B.g); const k = { g: B.g, B, start: [x, 0, z], ph: zf() * 9, ruhe: art === 'winkt' || art === 'kanne' ? 'zeitung' : art, art, s, sache: null, baff: 0 }; if (a) k.sache = netz(SACHE[a], B.g, a === 'zeitung' ? 0 : -.5, a === 'besen' ? .75 : 1, a === 'zeitung' ? .4 : .3); if (art === 'schlaf') B.a.geometry = KOERPER.zu; ZUSCHAUER.push(k); }
function zuschauerSchritt(dt, p) {
  for (const k of ZUSCHAUER) { const q = k.g.position, c = p.z - q.z, l = Math.hypot(p.x - q.x, c); k.g.visible = Math.abs(c) < 75; k.B.a.visible = k.B.n.visible = Math.abs(c) < 36; if (l > 45) continue; if (l > 13 || k.art === 'schlaf') { ruheSchritt(k, dt, l); continue; }
    if (!k.baff) { k.baff = 1; const v = Math.hypot(p.vx, p.vz); blase(v > 14 ? '!!' : k.art === 'winkt' ? ':)' : '?', q.x, 2.6, q.z, '#1b1f1d', 1.1); } k.ph += dt; let w = Math.atan2(p.x - q.x, c) - k.g.rotation.y; w = Math.atan2(Math.sin(w), Math.cos(w)); k.g.rotation.y += w * Math.min(1, 8 * dt); k.g.rotation.x = 0; k.g.rotation.z = Math.sin(k.ph * 9) * (k.art === 'winkt' ? .16 : .04); q.y = k.art === 'winkt' ? Math.abs(Math.sin(k.ph * 7)) * .25 : 0; }
}
