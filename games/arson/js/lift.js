'use strict';
/* Fahrstuhl: jedes Level beginnt und endet in derselben Kabine. Beim Fahren wird das alte Level ab- und das neue aufgebaut, der Spieler bleibt einfach stehen, wo er steht. */
const LIFT = { A: null, E: null, art: null, t: 0, lampen: [], neu: true }, KAB = { b: 1.9, t: 2.1, h: 3 };
function kabine(x, z, y = 0) {
  const { b, t, h } = KAB, K = (x0, x1, y0, y1, z0, z1, m = 'hell', f = true) => kasten(x + x0, y + y0, z + z0, x + x1, y + y1, z + z1, m, f), C = { x, y, z, vorn: [], hinten: [], lampen: [], auf: { vorn: 0, hinten: 0 } };
  K(-b - .3, b + .3, -.4, 0, -t, t, 'bodenp'); K(-b - .3, b + .3, h, h + .3, -t, t); for (const [u, v, w, q] of [[-1.5, 1.5, -1.7, -1.55], [-1.5, 1.5, 1.55, 1.7], [-1.7, -1.55, -1.5, 1.5], [1.55, 1.7, -1.5, 1.5]]) K(u, v, h - .05, h, w, q, 'licht', false);
  for (const s of [-1, 1]) {
    const S2 = (u, v, y0, y1, z0, z1, m, f) => K(s > 0 ? b + u : -b - v, s > 0 ? b + v : -b - u, y0, y1, z0, z1, m, f);
    S2(0, .3, -.4, .95, -t, t); S2(0, .3, 2.55, h, -t, t); for (const [u, v] of [[-t, -t + .35], [-.12, .12], [t - .35, t]]) S2(0, .3, .95, 2.55, u, v); for (const q of [.93, 2.52]) S2(-.04, .02, q, q + .07, -t + .3, t - .3, 'rahmen', false); S2(-.16, -.1, 1.04, 1.1, -t + .3, t - .3, 'dunkel', false); S2(-.1, 0, 1.05, 1.09, -.03, .03, 'dunkel', false); S2(-.02, 0, .1, .16, -t, t, 'streif', false);
    const g = S2(.12, .18, .95, 2.55, -t + .35, t - .35, 'glas'); GLAS.splice(GLAS.indexOf(g), 1); g.stoff = 'panzer';
    S2(1.1, 1.3, -8, 12, -t - .3, t + .3, 'dunkel', false); for (let i = 0; i < 4; i++) { const l = S2(1.02, 1.1, i * 3 - 3, i * 3 - 2.8, -t, t, 'licht', false).bild; C.lampen.push(l); }
  }
  for (const [n, s] of [['vorn', 1], ['hinten', -1]]) {
    const Z = (u, v) => s > 0 ? [t - v, t - u] : [-t + u, -t + v], [z0, z1] = Z(0, .3); for (const q of [-1, 1]) { K(q > 0 ? 1.25 : -b, q > 0 ? b : -1.25, 0, h, z0, z1); K(q > 0 ? 1.2 : -1.27, q > 0 ? 1.27 : -1.2, 0, 2.5, ...Z(-.03, .33), 'rahmen', false); } K(-1.25, 1.25, 2.5, h, z0, z1); K(-1.27, 1.27, 2.47, 2.54, ...Z(-.03, .33), 'rahmen', false);
    for (const q of [-1, 1]) { const k = K(q > 0 ? 0 : -1.24, q > 0 ? 1.24 : 0, .01, 2.49, ...Z(.1, .2), 'tuer'); const naht = new THREE.Mesh(new THREE.BoxGeometry(.05, 2.48, .13), STOFF.rahmen), feld = new THREE.Mesh(new THREE.BoxGeometry(.5, .8, .13), STOFF.schirm); naht.position.x = -q * .59; feld.position.set(-q * .1, .35, 0); k.bild.add(naht, feld); C[n].push({ k, q }); }
  }
  // Leuchttafel vor der hinteren Tür
  const c = document.createElement('canvas'); c.width = 768; c.height = 448; C.g = c.getContext('2d'); C.karte = new THREE.CanvasTexture(c); C.karte.colorSpace = THREE.SRGBColorSpace; C.karte.anisotropy = 4; C.tafel = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.4), new THREE.MeshBasicMaterial({ map: C.karte, transparent: true, opacity: 0, depthWrite: false, fog: false })); C.tafel.position.set(x, y + 1.62, z - t + .5); C.tafel.visible = false; C.tafel.renderOrder = 4; LEVELG.add(C.tafel); return C;
}
/* Schild über dem Eingang am Ende des Levels */
function liftSchild(C, offen) {
  if (!C.sg) { const c = document.createElement('canvas'); c.width = 512; c.height = 128; C.sg = c.getContext('2d'); C.st = new THREE.CanvasTexture(c); C.st.colorSpace = THREE.SRGBColorSpace; const o = new THREE.Mesh(new THREE.PlaneGeometry(2.8, .7), new THREE.MeshBasicMaterial({ map: C.st, fog: false })); o.position.set(C.x, C.y + 3.2, C.z + KAB.t + 1.06); LEVELG.add(o); }
  const g = C.sg; g.fillStyle = '#12161b'; g.fillRect(0, 0, 512, 128); g.strokeStyle = g.fillStyle = offen ? '#66e048' : '#ff7a14'; g.lineWidth = 8; g.strokeRect(8, 8, 496, 112); g.font = '900 54px Inter, Roboto, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(offen ? 'EINSTEIGEN' : 'ERST DER SAFT', 256, 68); C.st.needsUpdate = true;
}
function liftTafel(C, zeichne) { const g = C.g; g.clearRect(0, 0, 768, 448); g.fillStyle = 'rgba(12,17,24,.95)'; g.beginPath(); g.roundRect(6, 6, 756, 436, 18); g.fill(); g.strokeStyle = '#6cc7ea'; g.lineWidth = 4; g.stroke(); g.textBaseline = 'alphabetic'; zeichne(g, (t, x, y, px, f = '#fff', a = 'left', w = 700) => { g.font = `${w} ${px}px Inter, Roboto, sans-serif`; g.fillStyle = f; g.textAlign = a; g.fillText(t, x, y); }); C.karte.needsUpdate = true; }
function liftErgebnis(C, E) {
  liftTafel(C, (g, T) => { T('STOCKWERK ' + stock(S.nr) + ' GESCHAFFT', 44, 74, 34, '#8fd8f5'); T(uhrzeit(S.zeit), 44, 176, 92, '#fff', 'left', 800); T(E.neuer ? 'Neue Bestzeit!' : 'Bestzeit ' + uhrzeit(E.alt), 46, 222, 30, E.neuer ? '#66e048' : '#b9c6d0', 'left', 600);
    [['Roboter', (S.umgehauen || 0) + ' von ' + LOESCHER.length], ['Stürze', String(S.stuerze || 0)], ['Disketten', diskZahl(S.nr) + ' von 3']].forEach(([a, b], i) => { T(a, 46, 296 + i * 50, 30, '#b9c6d0', 'left', 500); T(b, 400, 296 + i * 50, 32, '#fff', 'right'); });
    g.fillStyle = ['#66e048', '#6cc7ea', '#ffb03a', '#ff7a5a'][E.n]; g.beginPath(); g.roundRect(468, 118, 240, 220, 22); g.fill(); T(NOTEN[E.n][0], 588, 286, 180, '#12161b', 'center', 900); T(NOTEN[E.n][1], 588, 384, 28, '#fff', 'center', 600); });
}
function liftNaechstes(C) { liftTafel(C, (g, T) => { T('NÄCHSTER HALT', 384, 92, 36, '#8fd8f5', 'center'); T(stock(S.nr), 384, 262, 170, '#ff8a2a', 'center', 900); T(LV.name, 384, 340, 56, '#fff', 'center', 800); T(LV.motto || '', 384, 392, 30, '#b9c6d0', 'center', 500); }); }
function liftTuer(C, n, o) { if (C.auf[n] === o) return; for (const { k, q } of C[n]) rueck(k, 0, q * 1.2 * (o - C.auf[n])); C.auf[n] = o; }
const liftNah = (von, bis, d) => von < bis ? Math.min(bis, von + d) : Math.max(bis, von - d), liftFrei = () => LIFT.art === null, liftZu = () => LIFT.art === 'zu' || LIFT.art === 'ab' || LIFT.art === 'an', imLift = (x, y, z) => [LIFT.A, LIFT.E].some(K => K && Math.abs(x - K.x) < 2.3 && Math.abs(z - K.z) < 2.9 && Math.abs(y - K.y) < 3.2);
function liftStart() { LIFT.art = 'auf'; LIFT.t = -.35; } // Level von vorn: Türen gehen auf
/* Einmal je Bild. zu -> ab -> (Level tauschen) -> an -> auf */
function liftSchritt(dt, p) {
  const L = LIFT, A = L.A, E = L.E; if (!A || !E) return; L.t += dt; if (liftZu()) { const K = L.art === 'an' ? A : E; p.x = Math.max(K.x - 1.5, Math.min(K.x + 1.5, p.x)); p.z = Math.max(K.z - 1.35, Math.min(K.z + 1.35, p.z)); p.y = Math.max(K.y, p.y); S.nass = 0; } /* während der Fahrt bleibt man drin und ist sicher */ const C = L.art === 'zu' || L.art === 'ab' ? E : A, fahrt = L.art === 'ab' ? Math.min(1, L.t / .8) : L.art === 'an' ? Math.min(1, Math.max(0, 2.6 - L.t) / .8) : 0;
  if (fahrt > 0) { const hoch = S.nr === LEVELS.length - 1 && L.art === 'ab' ? -1 : 1; for (const l of C.lampen) { l.position.y += 11 * hoch * fahrt * dt; if (l.position.y > C.y + 7) l.position.y -= 12; if (l.position.y < C.y - 5) l.position.y += 12; } S.wackel = Math.max(S.wackel, .035 * fahrt); }
  C.tafel.visible = C.tafel.material.opacity > .02; const zeig = (L.art === 'ab' && L.t > .15 && L.t < L.dauer - .3) || (L.art === 'an' && L.t > .1 && L.t < 2.5); C.tafel.material.opacity += ((zeig ? 1 : 0) - C.tafel.material.opacity) * Math.min(1, 9 * dt); if (C.tafel.visible) C.tafel.rotation.y = Math.max(-.5, Math.min(.5, Math.atan2(p.x - C.x, p.z - C.tafel.position.z) * .6));
  if (L.art === null) { const o = liftNah(E.auf.vorn, S.saft ? 1 : 0, dt * 1.8); if (o !== E.auf.vorn) liftTuer(E, 'vorn', o); if (S.saft && o > .9 && Math.abs(p.x - E.x) < 1.7 && p.z < E.z + 1.35 && p.z > E.z - 2 && Math.abs(p.y - E.y) < 2.5) { L.art = 'zu'; L.t = 0; S.nass = 0; ton('tor'); Object.assign(RUMPEL.k, { x: E.x + (p.x > E.x ? -1.1 : 1.1), y: E.y + .05, z: E.z - .6, vx: 0, vy: 0, vz: 0 }); RUMPEL.art = 'folgt'; while (SCHAUM.length) szene.remove(SCHAUM.pop().o); } return; }
  if (L.art === 'zu') { liftTuer(E, 'vorn', liftNah(E.auf.vorn, 0, dt * 1.9)); if (E.auf.vorn === 0) { L.art = 'ab'; L.t = 0; L.schluck = 0; ton('stampf'); liftErgebnis(E, S.ergebnis); liftSpruch(); } return; }
  if (L.art === 'ab') {
    if (L.t > (L.brumm || 0)) { L.brumm = L.t + 1.4; spiele('maschine', .4, 0, .7); } const s = [1.1, 1.9, 2.7]; if (L.schluck < 3 && L.t > s[L.schluck]) { L.schluck++; ton('schluerf'); } if (L.t < L.dauer) return; L.brumm = 0;
    if (S.nr >= LEVELS.length - 1) { L.art = null; S.an = false; if (document.exitPointerLock) document.exitPointerLock(); endeFilm(zurWahl); return; }
    const x = p.x - E.x, z = p.z - E.z, y = p.y - E.y, k = RUMPEL.k, a = k.x - E.x, c = k.z - E.z, h = E.lampen.map(l => l.position.y - E.y); S.nr++; levelTausch(); Object.assign(p, { x: LIFT.A.x + x, y: LIFT.A.y + y + .01, z: LIFT.A.z + z, rampe: null }); Object.assign(RUMPEL.k, { x: LIFT.A.x + a, y: LIFT.A.y + .05, z: LIFT.A.z + c }); LIFT.A.lampen.forEach((l, i) => { l.position.y = LIFT.A.y + h[i]; }); L.art = 'an'; L.t = 0; liftNaechstes(LIFT.A); return;
  }
  if (L.art === 'an') { if (L.t > 2.6) { L.art = 'auf'; L.t = 0; ton('gong'); karte('Stockwerk ' + stock(S.nr), LV.name); } return; }
  if (L.t > 0) { if (A.auf.hinten === 0) ton('tor'); liftTuer(A, 'hinten', liftNah(A.auf.hinten, 1, dt * 1.7)); if (A.auf.hinten === 1) L.art = null; }
}
/* Was die Stimme unterwegs erzählt, ein Stück je Fahrt. Sie fährt dich nach unten, obwohl der Ausgang oben ist, und rückt erst spät damit heraus, warum. */
const LIFTSPRUCH = [
  'Der Ausgang ist oben. Wir fahren nur kurz runter.',
  'Die Spätschicht hatte früher vierzig Leute. Dann achtzehn. Dann dich.',
  'Nein, wir fahren nicht im Kreis. Die Räume sehen nur alle gleich aus. Das war günstiger.',
  'Die Roboter meinen es nicht böse. Es hat sie nur noch nie jemand ausgeschaltet.',
  'Du fragst dich, warum es immer nach unten geht. Gute Frage. Nächstes Thema.',
  'Billy war mal ein Bildschirm in der Pforte. Die Beine sind von mir. Der erste Versuch wurde zu groß.',
  'Der erste Versuch heißt Willy. Er wohnt im Keller. Wir reden nicht über Willy.',
  'Ich habe bei dir zu Hause angerufen. Es ging keiner ran. Klar, du bist ja hier.',
  'Wenn der Letzte geht, schaltet sich hier alles ab. Das Licht, die Heizung und ich.',
  'Das habe ich nicht gesagt, damit du bleibst. Ich wollte es nur erwähnen.',
  'Na gut. Ich habe dich mit Absicht runtergefahren. Elf Mal. Es war schön, mal mit jemandem zu reden.',
  'Der einzige Fahrstuhl nach oben steht ganz unten, hinter Willy. Das war nicht meine Idee. Doch, war es.',
  'Willy ist sauer, weil ihn nie jemand besucht hat. Ich auch nicht. Drück auf den Knopf, dann hat er seine Ruhe.',
  'So. Diesmal fahren wir wirklich hoch. Danke fürs Zuhören.'];
function liftSpruch() { const t = LIFTSPRUCH[S.nr % LIFTSPRUCH.length], n = STIMMTEXT[t]; LIFT.dauer = Math.max(4.3, (n ? n[1] : 4) - (S.nr === LEVELS.length - 1 ? -1.4 : 1)); setTimeout(() => { if (LIFT.art === 'ab' && S.an) funk(t); }, 500); }
