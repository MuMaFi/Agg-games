'use strict';
/* Löscher: so heißen die Roboter im Code. Rote Gliederpuppen mit Bildschirm als Kopf und Schaumpistole in der Hand. */
const LOESCHER = [], SCHAUM = [], SCHAUMSTOFF = new THREE.MeshLambertMaterial({ color: '#f4fbff', emissive: '#5d7078' }), SCHAUMFORM = new THREE.IcosahedronGeometry(.2, 1);
const BLECHF = '#a3222b', DUNKELF = '#1b1e24', ROTF = '#e8edf0', SCHIRM = '#0d0f13', AUGF = '#ff3c28!', KOERPER = {
  // Gliederpuppe: jedes Teil hat seinen Nullpunkt im Gelenk
  rumpf: bau([[['t', .5, .27, .36, .22, .4], BLECHF, 0, 1.27, 0], [['t', .3, .06, .22, .05, .2], DUNKELF, 0, 1.31, .125], [['t', .3, .2, .26, .18, .16], DUNKELF, 0, 1, 0], [['t', .34, .22, .26, .2, .15], BLECHF, 0, .9, 0], [['z', .055, .065, .12, 10], DUNKELF, 0, 1.52, 0], [['z', .035, .035, .56, 8], DUNKELF, 0, 1.4, 0, 0, 0, 1.57], [['t', .3, .1, .24, .08, .28], DUNKELF, 0, 1.28, -.17]]),
  kopf: bau([[['b', .37, .37, .34], BLECHF, 0, .2, 0], [['b', .31, .31, .02], SCHIRM, 0, .2, .172], [['b', .27, .27, .012], '#1b1216', 0, .2, .18], [['z', .05, .05, .42, 10], DUNKELF, 0, .2, 0, 0, 0, 1.57], [['b', .2, .03, .2], DUNKELF, 0, .395, 0]]),
  arm: bau([[['k', .075], DUNKELF, 0, 0, 0], [['t', .11, .13, .085, .1, .27], BLECHF, 0, -.17, 0]]), unterarm: bau([[['k', .052], DUNKELF, 0, 0, 0], [['t', .085, .1, .1, .12, .25], BLECHF, 0, -.155, 0], [['b', .07, .1, .09], DUNKELF, 0, -.32, .01]]),
  waffe: bau([[['b', .05, .09, .3], DUNKELF, 0, 0, .15], [['z', .022, .022, .22, 8], '#8a929c', 0, .02, .38, 1.57], [['b', .055, .03, .16], '#ff7a2a!', 0, .05, .16]]),
  bein: bau([[['k', .075], DUNKELF, 0, 0, 0], [['t', .13, .16, .1, .12, .36], BLECHF, 0, -.2, 0]]), wade: bau([[['k', .058], DUNKELF, 0, 0, 0], [['t', .1, .12, .085, .1, .34], BLECHF, 0, -.2, 0], [['b', .11, .07, .26], DUNKELF, 0, -.4, .05]]),
  rotor: bau([[['b', 1.7, .03, .14], DUNKELF, 0, 0], [['b', .14, .03, 1.7], DUNKELF, 0, 0], [['z', .05, .05, .2, 8], DUNKELF, 0, -.08]]),
  tuer: bau([[['b', 1.05, 1.65, .1], '#c9d0d8', 0, .95, .62], [['b', .9, 1.5, .02], '#e6ebf0', 0, .95, .68], [['b', .5, .3, .02], '#2f8fd8!', 0, 1.42, .7], [['b', .26, .05, .06], DUNKELF, .28, .9, .72], [['b', .7, .13, .02], '#ff7a14', 0, .45, .7]]),
  // Gesichter auf dem Bildschirm: ruhig, schlafend und die ARSON-Flamme, sobald sie dich sehen
  auf: bau([[['b', .05, .09, .01], AUGF, -.065, .22, .19], [['b', .05, .09, .01], AUGF, .065, .22, .19], [['b', .1, .02, .01], AUGF, 0, .12, .19]]), zu: bau([-.065, .065].map(x => [['b', .08, .02, .01], AUGF, x, .2, .19])),
  boese: bau([[['b', .15, .035, .01], AUGF, 0, .09, .19], [['b', .19, .05, .01], AUGF, 0, .13, .19], [['b', .06, .05, .01], AUGF, -.065, .18, .19], [['b', .06, .05, .01], AUGF, .065, .18, .19], [['b', .05, .06, .01], AUGF, -.04, .23, .19], [['b', .045, .08, .01], AUGF, .055, .24, .19], [['b', .04, .06, .01], AUGF, .02, .29, .19]]) };
const RUHE_ART = ['wache', 'schlaf', 'rund', 'wache', 'rund'];
function loescherBild(fliegt) {
  const g = new THREE.Group(), T = (f, wo, x, y, z, w) => { const o = netz(KOERPER[f], wo, x, y, z); if (w) o.rotation.x = w; return o; }, B = { g, rumpf: T('rumpf', g, 0, 0, 0), kopf: T('kopf', g, 0, 1.56, 0) }; B.a = netz(KOERPER.auf, B.kopf); B.a.castShadow = false;
  B.arme = [-1, 1].map(s => { const o = T('arm', g, s * .315, 1.41, 0); o.rotation.z = s * .1; return { o, u: T('unterarm', o, 0, -.31, 0, -.25) }; }); B.beine = [-1, 1].map(s => { const o = T('bein', g, s * .11, .84, 0, fliegt ? .5 : 0); return { o, u: T('wade', o, 0, -.385, 0, fliegt ? .9 : 0) }; }); T('waffe', B.arme[1].u, 0, -.3, .06).rotation.x = Math.PI / 2; // zeigt nach vorn, sobald der Arm gehoben ist
  const n = new THREE.Mesh(NADELF, NADELS); n.position.set(0, 1.3, .165); g.add(n); B.n = n; B.alle = [B.rumpf, B.kopf, ...[...B.arme, ...B.beine].flatMap(q => [q.o, q.u])]; return B;
}
/* Gang: Beine und Arme schwingen gegenläufig, die Waffe zeigt auf den Spieler. v = Tempo, wach = Arm im Anschlag */
function gang(k, dt, v, wach) {
  const B = k.B; if (k.fliegt) { B.arme[1].o.rotation.x = -1.1; return; } k.schritt = (k.schritt || 0) + dt * (2.4 + v * 1.75); k.gang = (k.gang || 0) + (Math.min(1, v / 3) - (k.gang || 0)) * Math.min(1, 9 * dt); const w = k.gang, t = k.schritt * 1.35, r = Math.min(1, 10 * dt);
  B.beine.forEach((q, i) => { const s = Math.sin(t + i * Math.PI), c = Math.cos(t + i * Math.PI); q.o.rotation.x = s * .8 * w - .06; q.u.rotation.x = .1 + Math.max(0, c) * 1.25 * w; });
  const L = B.arme[0], W = B.arme[1]; L.o.rotation.x += ((wach ? -.5 : 0) + Math.sin(t) * .75 * w - L.o.rotation.x) * r; L.u.rotation.x = -.3 - .55 * w; W.o.rotation.x += ((wach ? -1.32 + Math.sin(t * 2) * .05 * w : -Math.sin(t) * .6 * w) - W.o.rotation.x) * r; W.u.rotation.x += ((wach ? -.24 : -.3) - W.u.rotation.x) * r;
  if (k.hieb > 0) { k.hieb -= dt; L.o.rotation.x = -1.9 * Math.sin(Math.min(1, k.hieb / .32) * Math.PI); } B.rumpf.rotation.x = .1 * w; B.kopf.rotation.x = -.06 * w; B.kopf.position.y = 1.56 + Math.abs(Math.cos(t)) * .035 * w; B.rumpf.position.y = Math.abs(Math.cos(t)) * .035 * w;
}
/* Verfolgen: laufen auf dich zu, bleiben aber auf ihrem Boden und gehen um Hindernisse herum */
function verfolge(k, dt, a, c, l) {
  const q = k.g.position, v = k.schild ? 3.2 : 5.2, y = k.start[1]; if (l < 1.7) return 0; const geht = (x, z) => !imLift(x, y, z) && stoesst(WELT, x, y - .4, z, .3, .12) && !stoesst(WELT, x, y + .1, z, 1.6, .3) && !LOESCHER.some(n => n !== k && n.lebt && !n.fliegt && Math.hypot(n.g.position.x - x, n.g.position.z - z) < .85 && Math.hypot(n.g.position.x - x, n.g.position.z - z) < Math.hypot(n.g.position.x - q.x, n.g.position.z - q.z));
  const d = v * dt, w = Math.atan2(a, c); k.um = (k.um || 0) - dt; { const x = q.x + Math.sin(w) * .5, z = q.z + Math.cos(w) * .5, s = GLAS.find(n => x > n.a[0] - .3 && x < n.b[0] + .3 && z > n.a[2] - .3 && z < n.b[2] + .3 && n.a[1] < y + 1.4 && n.b[1] > y && WELT.includes(n)); if (s) zerbrich(s, [Math.sin(w), 0, Math.cos(w)]); } for (const u of k.um > 0 ? [k.dreh, 0] : [0, .7, -.7, 1.4, -1.4]) { const x = q.x + Math.sin(w + u) * d, z = q.z + Math.cos(w + u) * d; if (geht(x + Math.sin(w + u) * .25, z + Math.cos(w + u) * .25)) { q.x = x; q.z = z; if (u && !(k.um > 0)) { k.um = .5; k.dreh = u; } return v; } } return 0;
}
const NADELF = new THREE.BoxGeometry(.03, .15, .02).translate(0, .03, 0), NADELS = new THREE.MeshBasicMaterial({ color: '#ffb02a' });
function loescher(x, y, z, fliegt) {
  const B = loescherBild(fliegt), g = B.g; let k0 = null; if (fliegt) k0 = netz(KOERPER.rotor, g, 0, 2.2);
  g.position.set(x, y, z); LEVELG.add(g); const k = { g, B, nadel: B.n, start: [x, y, z], fliegt, rotor: k0, lebt: true, t: 1.2, v: null, wach: !!fliegt, ph: Math.random() * 9, ruhe: null, schreck: 0 }; LOESCHER.push(k); return k;
}
/* Nach dem Bau des Levels: Sorten verteilen und jedem einen Feierabend geben */
function sorten(nr, rang) {
  const z = zufall(nr * 17 + 3), A = LOESCHER.filter(k => !k.fliegt);
  A.forEach((k, i) => {
    if (rang >= 4 && i % 6 === 3) { k.schild = netz(KOERPER.tuer, k.g); k.ruhe = 'wache'; k.g.scale.setScalar(1.12); return; }
    if (rang >= 2 && i % 5 === 2) { klein(k); for (const s of [-1, 1]) { const q = [k.start[0] + s * 1.15, k.start[2] + .5]; if (!stoesst(WELT, q[0], k.start[1] + .06, q[1], .8, .3) && stoesst(WELT, q[0], k.start[1] - .4, q[1], .3, .1)) klein(loescher(q[0], k.start[1], q[1])); } return; }
    k.ruhe = RUHE_ART[Math.floor(z() * 5)]; if (k.ruhe === 'schlaf') k.B.a.geometry = KOERPER.zu; k.g.rotation.y = z() * 6.28;
  });
}
function klein(k) { k.klein = true; k.ruhe = 'huepf'; k.g.scale.setScalar(.52); k.g.rotation.y = Math.random() * 6; }
// aufwachen: hochschrecken, Ausrufezeichen, böser Blick, Nachbarn wecken
function wecken(k, spaet = 0) { if (k.wach || !k.lebt) return; k.wach = true; k.schreck = .42; k.t = .75 + spaet + Math.random() * .5; k.B.a.geometry = KOERPER.boese; k.g.rotation.x = k.g.rotation.z = 0; const q = k.g.position; blase('!', q.x, q.y + (k.klein ? 1.6 : 2.6), q.z, '#c2331d', .7); ton(k.klein ? 'piepsig' : 'achtung'); for (const n of LOESCHER) if (n !== k && !n.wach && n.lebt && Math.abs(n.g.position.y - q.y) < 3 && Math.hypot(n.g.position.x - q.x, n.g.position.z - q.z) < 7.5) wecken(n, .25); }
function ruheSchritt(k, dt, l) { // was Löscher tun, wenn keiner guckt
  const g = k.g, t = (k.ph += dt); if (k.ruhe === 'schlaf') { g.rotation.x = .16 + Math.sin(t * 1.6) * .05; g.rotation.z = Math.sin(t * .8) * .04; if (l < 34 && (k.z = (k.z || 0) - dt) < 0) { k.z = 1.7; blase('z', g.position.x + .3, g.position.y + 2.1, g.position.z, '#5b6b74', 1.6); } }
  else if (k.ruhe === 'rund') { const w = t * .9; g.position.x = k.start[0] + Math.sin(w) * .8; g.position.z = k.start[2] + Math.cos(w) * .8; g.rotation.y = w + 1.57; } else if (k.ruhe === 'huepf') { g.position.y = k.start[1] + Math.abs(Math.sin(t * 4.5)) * .22; g.rotation.y += dt * 1.4; } else if (k.ruhe === 'wache') g.rotation.y = Math.sin(t * .5) * .5;
}
function gegnerWeg() { LOESCHER.length = 0; for (const s of SCHAUM) szene.remove(s.o); SCHAUM.length = 0; }
function schaumschuss(o, r, von, tempo) { const m = new THREE.Mesh(SCHAUMFORM, SCHAUMSTOFF); m.position.set(...o); szene.add(m); SCHAUM.push({ o: m, v: r.map(x => x * tempo), von, t: 3, zurueck: false }); if (Math.random() < .4) ton('spritz'); }
function umhauen(k, dx, dy, dz) {
  if (!k.lebt || k.taub > 0) return; const q = k.g.position;
  if (k.schild) { const t = k.schild; k.schild = null; k.taub = .3; k.t = 1.8; wecken(k); szene.attach(t); SPLITTER.push({ o: t, v: [dx * .8, 7, dz * .8], t: 2 }); ton('klong'); lob('Tür weg!'); S.wackel = Math.max(S.wackel, .4); return; }
  k.lebt = false; if (S.trick > 0) S.trick = Math.min(2, S.trick + .6); ton('treffer'); S.umgehauen = (S.umgehauen || 0) + 1; S.p.flow = Math.min(1, S.p.flow + .3); truemmer(k, dx, dz); if (!k.fliegt && !k.klein && LOESCHER.indexOf(k) % 3 === 1) liegt('nieter', q.x, q.y, q.z); if (WAFFE.hat.nieter !== undefined) { WAFFE.hat.nieter += 2; waffenZeile(); }
  // zerlegt: jedes Glied fliegt für sich
  k.g.updateMatrixWorld(); for (const o of k.B.alle) { szene.attach(o); const h = o.position.y - q.y; SPLITTER.push({ o, v: [dx * (.4 + Math.random() * .5) + Math.random() * 5 - 2.5, dy * .5 + 1.5 + h * 1.8 + Math.random() * 2, dz * (.4 + Math.random() * .5) + Math.random() * 5 - 2.5], t: 2 + Math.random() * .6 }); } k.g.visible = false;
  zahlen(q.x, q.y + 1.9, q.z); S.wackel = Math.max(S.wackel, .3); if (S.zl > .3) S.zl = .12; S.kette = (S.ketteT > 0 ? S.kette || 0 : 0) + 1; S.ketteT = 2.4; S.besteKette = Math.max(S.besteKette || 0, S.kette); if (S.kette > 1) { kettenTon(S.kette); if (S.kette > 2) lob(S.kette + 'er-Kette!'); }
  abraeumen(q.x, q.y + .8, q.z, 1.7, 6); if (LOESCHER.every(n => !n.lebt)) funk('Das waren alle. Es ist jetzt sehr ruhig hier.');
}
// Löscher zerplatzt in Blech und Schaum
const BLECH = [new THREE.BoxGeometry(.3, .22, .05), new THREE.BoxGeometry(.16, .3, .05), new THREE.TetrahedronGeometry(.17)], BLECHFARBE = ['#a3222b', '#d9dee2', '#1b1e24'].map(c => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }));
function truemmer(k, dx, dz) { const q = k.g.position; blitzlicht(q.x, q.y + 1.2, q.z, 26, .3); knallbild(q.x, q.y + 1, q.z, .8); funken(q.x, q.y + 1.1, q.z, 26, '#ff9a3a', 10, [dx * .4, 0, dz * .4]); dreiecke(q.x, q.y + 1, q.z, 26, '#ff3b30', 5, [dx * .45, 1, dz * .45]); for (let i = 0; i < 7; i++) { const o = new THREE.Mesh(BLECH[i % 3], i % 5 === 4 ? FLASCHE.rot : BLECHFARBE[i % 3]); o.position.set(q.x + Math.random() * .6 - .3, q.y + .3 + Math.random() * 1.3, q.z + Math.random() * .6 - .3); szene.add(o); SPLITTER.push({ o, v: [dx * .7 + Math.random() * 8 - 4, 2 + Math.random() * 7, dz * .7 + Math.random() * 8 - 4], t: 1.6 }); } }
function gegnerHieb(o, d) { bossHieb(o); zeugHieb(o, d); const p = S.p; for (const k of LOESCHER) { if (!k.lebt) continue; const q = k.g.position, a = q.x - o[0], b = q.y + 1 - o[1], c = q.z - o[2], l = Math.hypot(a, b, c); if (l < 3.4 && (a * d[0] + b * d[1] + c * d[2]) / l > .35) { umhauen(k, d[0] * 13, 6, d[2] * 13); if (!p.boden) { p.vy = Math.max(p.vy, 8.5); p.letzte = null; } } } }
function gegnerSchritt(dt, p) {
  if (liftZu()) { while (SCHAUM.length) szene.remove(SCHAUM.pop().o); S.nass = 0; el('schaum').style.opacity = 0; return false; }
  const mitte = p.y + p.h * .6; for (const k of GLAS) if (!k.weg) k.bild.visible = Math.hypot((k.a[0] + k.b[0]) / 2 - p.x, (k.a[2] + k.b[2]) / 2 - p.z) < 60;
  for (const k of LOESCHER) {
    const g = k.g, q = g.position; if (!k.lebt) continue; if (k.taub > 0) k.taub -= dt; { const w = Math.hypot(q.x - p.x, q.z - p.z); g.visible = w < 60; if (k.nah !== w < 26) { k.nah = w < 26; for (const o of k.B.alle) o.castShadow = k.nah; } k.B.a.visible = k.nadel.visible = w < 42; }
    const a = p.x - q.x, c = p.z - q.z, l = Math.hypot(a, c); if (k.fliegt) { q.y = k.start[1] + Math.sin(performance.now() / 700 + k.start[2]) * .35; k.rotor.rotation.y += 30 * dt; } if (l > 34 || Math.abs(p.y - q.y) > 11) { if (!k.wach && l < 60) ruheSchritt(k, dt, l); if (l < 60) gang(k, dt, 0, false); continue; }
    if (!k.wach) { if (l < 17 && Math.abs(p.y - q.y) < 9 && !strahl([q.x, q.y + 1.2, q.z], [a / l, (mitte - q.y - 1.2) / l, c / l], l - .4, true)) wecken(k); else { ruheSchritt(k, dt, l); gang(k, dt, k.ruhe === 'rund' ? .9 : 0, false); } if (l > 1.6) continue; }
    if (k.schreck > 0) { k.schreck -= dt; q.y = k.start[1] + Math.sin(Math.max(0, k.schreck) / .42 * 3.14) * .5; }
    let w = Math.atan2(a, c) - g.rotation.y; w = Math.atan2(Math.sin(w), Math.cos(w)); g.rotation.y += w * Math.min(1, 7 * dt); k.t -= dt; k.nadel.rotation.z = 1.2 - Math.max(0, k.t) * 1.4; if (!k.fliegt) g.rotation.x = k.t < .25 && !k.klein ? -.14 * (1 - Math.max(0, k.t) / .25) : 0;
    if (k.klein) { if (kleinSchritt(k, dt, a, c, l, p)) continue; }
    { const v = Math.hypot(p.vx, p.vz); if (l < 1.35 && Math.abs(p.y - q.y) < 1.5 && (p.rutscht || v > (k.klein ? 6 : 10.6))) { umhauen(k, p.vx * 1.1, 7, p.vz * 1.1); if (!p.rutscht && S.kette < 3) { lob(['Umgerannt!', 'Platz da!', 'Durchgeschmettert!'][Math.floor(Math.random() * 3)]); S.zlFrei = Math.max(S.zlFrei, .12); } continue; } }
    if (!k.klein) { let v = 0; if (!k.fliegt && k.schreck <= 0 && Math.abs(p.y - q.y) < 7) v = verfolge(k, dt, a, c, l); gang(k, dt, v, true); g.rotation.x = 0;
      if (!k.fliegt && l < 1.95 && Math.abs(p.y - q.y) < 1.4 && !(k.faust > 0)) { k.faust = 1.1; k.hieb = .32; S.nass += .6; ton('treffer'); S.wackel = .4; p.vx += a / (l || 1) * 6; p.vz += c / (l || 1) * 6; } k.faust = (k.faust || 0) - dt; }
    if (k.t <= 0 && !k.klein && l > 3) { const s = Math.sin(g.rotation.y), u = Math.cos(g.rotation.y), o = [q.x + u * .32 + s * .55, q.y + 1.3, q.z - s * .32 + u * .55], b = mitte - o[1], n = Math.hypot(a, b, c), r = [a / n, b / n, c / n]; k.t = S.kammer ? .85 : k.fliegt ? 2.2 : 2.8; if (strahl(o, r, n)) { k.t = .3; continue; } const m = new THREE.Mesh(SCHAUMFORM, SCHAUMSTOFF); m.position.set(o[0] + r[0] * .6, o[1], o[2] + r[2] * .6); szene.add(m); SCHAUM.push({ o: m, v: r.map(x => x * 13.5), von: k, t: 3, zurueck: false }); ton('spritz'); }
  }
  for (let i = SCHAUM.length; i--;) {
    const s = SCHAUM[i], q = s.o.position; q.x += s.v[0] * dt; q.y += s.v[1] * dt; q.z += s.v[2] * dt; s.t -= dt; s.o.rotation.x += 9 * dt; let weg = s.t <= 0; const l = Math.hypot(q.x - p.x, q.y - mitte, q.z - p.z);
    if (!s.zurueck && KATANA.t < .26 && l < 2.8) { const z = s.von.g.position, a = z.x - q.x, b = z.y + 1 - q.y, c = z.z - q.z, n = Math.hypot(a, b, c) || 1; s.v = [a / n * 34, b / n * 34, c / n * 34]; s.zurueck = true; s.t = 3; ton('parade'); funk('Genau. Zurück damit.', 'parade'); }
    else if (!s.zurueck && l < .75) { S.nass++; ton('nass'); p.vx *= .5; p.vz *= .5; S.wackel = .35; weg = true; }
    if (s.zurueck) for (const k of LOESCHER) if (k.lebt && Math.hypot(k.g.position.x - q.x, k.g.position.y + 1 - q.y, k.g.position.z - q.z) < .9) { umhauen(k, s.v[0] * .4, 6, s.v[2] * .4); weg = true; break; }
    if (!weg) for (const k of WELT) if (q.x > k.a[0] && q.x < k.b[0] && q.y > k.a[1] && q.y < k.b[1] && q.z > k.a[2] && q.z < k.b[2]) { weg = true; break; }
    if (weg) { szene.remove(s.o); SCHAUM.splice(i, 1); }
  }
  S.nass = Math.max(0, S.nass - dt * .22); el('schaum').style.opacity = Math.min(.85, S.nass * .32); return S.nass > 3.5;
}

// Handlöscher: klein, wuselig, rennen auf dich zu und platzen an dir
function kleinSchritt(k, dt, a, c, l, p) {
  const q = k.g.position; k.ph += dt; if (k.schreck <= 0 && l > .5 && l < 17) { const v = 5.6 * dt, x = q.x + a / l * v, z = q.z + c / l * v; if (!imLift(x, k.start[1], z) && stoesst(WELT, x, k.start[1] - .4, z, .3, .1) && !stoesst(WELT, x, k.start[1] + .1, z, .7, .22)) { q.x = x; q.z = z; } q.y = k.start[1] + Math.abs(Math.sin(k.ph * 11)) * .3; k.g.rotation.z = Math.sin(k.ph * 11) * .16; } gang(k, dt, k.schreck <= 0 && l > .5 && l < 17 ? 4 : 0, true);
  if (l < .85 && Math.abs(p.y - q.y) < 1.2 && Math.hypot(p.vx, p.vz) <= 6 && !p.rutscht) { S.nass += .7; ton('nass'); puff(q.x, q.y + .6, q.z, 2); S.wackel = .3; k.lebt = false; k.g.visible = false; return true; } return false;
}
