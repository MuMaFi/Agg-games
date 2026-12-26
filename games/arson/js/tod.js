'use strict';
/* Sterben: der Moment läuft in Zeitlupe aus, dann knallen die Stahltüren zu. Dahinter wird das Level neu aufgebaut, und es geht am letzten Speicherpunkt weiter. Drei Saftkartons je Stockwerk; sind alle leer, beginnt es von vorn. */
const TOD = { art: null, t: 0, band: 1, zu: false, neu: false, zahl: {} }, KARTONS = 3;
const TODART = {
  sturz: { titel: 'Abgestürzt', grund: 'Du bist runtergefallen.', ton: 'absturz', zeit: 1.25, sprueche: ['Du bist runtergefallen. Ich habe dich wieder hochgeholt.', 'Runter geht es hier von allein. Du musst nicht nachhelfen.', 'Dreizehn Meter. Ich habe mitgezählt.'] },
  schaum: { titel: 'Erwischt', grund: 'Die Roboter haben dich getroffen.', ton: 'erstickt', zeit: 1.35, sprueche: ['Die Roboter haben dich erwischt. Ihre Schüsse kannst du mit dem Katana zurückschlagen.', 'Das war ein Roboter. Die Roten sind nicht auf deiner Seite.', 'Bleib nicht stehen. Wer steht, wird getroffen.'] },
  glut: { titel: 'Zu heiß', grund: 'Orangen und gelben Boden nicht berühren.', ton: 'zisch', zeit: 1.1, sprueche: ['Der orange Boden ist heiß. Deshalb ist er orange.', 'Das war der Ofen. Ich hätte ein Schild aufhängen sollen.', 'Immer oben bleiben. Unten wird gegrillt.'] },
  laser: { titel: 'Gelasert', grund: 'Du bist in einen Laser gelaufen.', ton: 'zisch', zeit: 1.1, sprueche: ['Rot heißt Laser. Laser heißt nein.', 'Über den unteren springst du drüber, unter dem oberen rutschst du durch.', 'Die Laser gehen auch mal aus. Man müsste nur warten können.'] },
  presse: { titel: 'Plattgemacht', grund: 'Die Presse hat dich erwischt.', ton: 'platt', zeit: .8, sprueche: ['Das war die Presse. Warte, bis sie wieder hochfährt.', 'Die Presse hat hier Vorfahrt. Immer.', 'Erst gucken, dann laufen. Nicht andersrum.'] } };
const LETZTER = 'Das ist dein letzter Karton. Danach fangen wir unten wieder an.', LEER = 'Drei Kartons leer. Wir machen das Stockwerk noch mal von vorn.';
const kartonZeile = (n, weg) => Array.from({ length: KARTONS }, (_, i) => `<img src="bild/saft.webp" alt="" class="${i < n ? '' : i === n && weg ? 'kippt' : 'leer'}">`).join('');
function kartonsZeigen() { el('kartons').innerHTML = kartonZeile(S.leben); }
function sterben(art) {
  const T = TOD, A = TODART[art]; if (T.art || S.fertig || liftZu()) return; stimmeAus(); el('funk').style.opacity = 0; S.stuerze = (S.stuerze || 0) + 1; if (!S.saft) S.leben--; ton(A.ton);
  const p = S.p; Object.assign(T, { art, t: 0, zu: false, neu: false, auf: false, ende: S.leben <= 0, x: p.x, y: p.y + S.augen, z: p.z, vy: Math.min(-9, p.vy), vx: p.vx, vz: p.vz, pitch: S.pitch, roll: S.roll, arm: ARME.g.position.y, dauer: S.leben <= 0 ? 3 : 2.1 });
  p.seil = null; S.hakenHalt = false; S.trick = S.trickZ = 0; S.kette = 0; if (art === 'presse') S.wackel = 1; document.body.classList.add('tot'); el('gl').classList.add('grau');
  const D = el('tod'); D.hidden = false; D.className = art + (T.ende ? ' ende' : ''); el('todtitel').textContent = T.ende ? 'Schicht vorbei' : A.titel; el('todtext').textContent = A.grund + ' ' + (T.ende ? 'Alle Kartons leer, das Stockwerk beginnt von vorn.' : S.mi < 0 ? 'Zurück zum Fahrstuhl.' : 'Zurück zum letzten Speicherpunkt.'); el('todkartons').innerHTML = kartonZeile(S.leben, !S.saft);
}
function todWeg() { const T = TOD; if (!T.art) return; T.art = null; T.band = 1; el('tod').hidden = true; el('tod').className = ''; document.body.classList.remove('tot'); el('gl').classList.remove('grau'); el('schaum').style.opacity = 0; }
/* Hinter geschlossenen Türen: alles steht wieder, Roboter und Scheiben auch. Nur beim Boss und nach dem Saft bleibt die Halle, wie sie ist. */
function todAufbau() {
  const T = TOD, W = WAFFE; if (T.ende) { T.baut = true; neu(); T.baut = false; kartonsZeigen(); return; }
  if (!S.saft && !BOSS.wach && !BOSS.tot) { const m = { zeit: S.zeit, stuerze: S.stuerze, leben: S.leben, mi: S.mi, umgehauen: S.sicher || 0, sicher: S.sicher || 0, besteKette: S.besteKette }, hat = W.hat, art = W.art; levelTausch(); Object.assign(S, m); W.hat = hat; waffeNimm(art); kartonsZeigen(); LV.punkte.forEach(q => { if (q.i <= S.mi) punktAn(q, true); }); if (S.mi < 0) liftStart(); else { LIFT.art = null; liftTuer(LIFT.A, 'hinten', 1); } }
  const m = LV.marken[S.mi] || LV.start; S.p = neuerLaeufer(m[0], m[1], m[2]); S.yaw = S.mi < 0 ? 0 : m[3] || 0; S.pitch = S.nass = S.roll = S.dip = S.wackel = 0; S.augen = 1.62; S.tasten = {}; S.sprung = false; S.letztAnker = null; while (SCHAUM.length) szene.remove(SCHAUM.pop().o); if (BOSS.wach) { BOSS.t = 2.5; BOSS.wirbel = 0; }
  if (S.mi >= 0) { Object.assign(RUMPEL.k, { x: m[0] + Math.cos(m[3]) * 1.2, y: m[1], z: m[2] - Math.sin(m[3]) * 1.2, vx: 0, vy: 0, vz: 0 }); RUMPEL.art = 'folgt'; }
}
const TODTIPP = () => { if (TOD.art && TOD.neu && TOD.t > TOD.ab + .9) TOD.dauer = 0; }; // antippen überspringt das Warten, nicht den Moment
addEventListener('pointerdown', TODTIPP); addEventListener('keydown', e => { if (!e.repeat) TODTIPP(); });
/* Einmal je Bild, solange gestorben wird. Gibt true zurück, solange der Spieler nichts tun kann */
function todSchritt(echt) {
  const T = TOD, A = TODART[T.art]; if (!T.art) return false; if (!S.an) { male(true); return true; } T.t += echt; S.sprung = false; const D = el('tod');
  if (T.auf) { if (T.t > T.ab + .75) todWeg(); return false; }
  if (!T.neu) {
    const u = Math.min(1, T.t / A.zeit), w = u * u * (3 - 2 * u), dt = echt * .3; S.zl = .3; T.band = Math.max(.35, 1 - u * .75); S.wackel *= Math.exp(-5 * echt);
    if (T.art === 'sturz') { T.vy -= 9 * echt; T.y += T.vy * echt * .55; T.x += T.vx * echt * .2; T.z += T.vz * echt * .2; S.pitch = T.pitch + (1.25 - T.pitch) * w; S.roll = T.roll + w * .55; kam.fov = Math.min(118, kam.fov + 22 * echt); }
    else if (T.art === 'schaum') { const f = Math.min(1, u * 1.35), k = f * f; S.roll = T.roll + 1.25 * k; S.pitch = T.pitch * (1 - k) - .1 * k; T.h = 1.3 * k; el('schaum').style.opacity = .5 + .5 * w; }
    else if (T.art === 'glut' || T.art === 'laser') { T.h = .9 * w; S.pitch = T.pitch + (.35 - T.pitch) * w; S.roll = T.roll + Math.sin(T.t * 22) * .05 * (1 - u); if ((T.funk = (T.funk || 0) - echt) < 0) { T.funk = .05; funken(T.x + Math.random() * 3 - 1.5, T.y - 1.4, T.z + Math.random() * 3 - 1.5, 6, '#ffb03a', 5, [0, 4, 0]); } }
    else { T.h = 1.42 * Math.min(1, T.t / .09); S.pitch = T.pitch + (.5 - T.pitch) * Math.min(1, T.t / .12); S.roll = T.roll + .12; }
    kam.position.set(T.x, T.y - (T.h || 0), T.z); kam.rotation.set(S.pitch + (Math.random() - .5) * S.wackel * .1, S.yaw, S.roll); kam.updateProjectionMatrix(); ARME.g.position.y -= echt * (.5 + u * 2.4); ARME.g.rotation.z += echt * .7;
    splitterSchritt(dt); funkenSchritt(dt); SEIL.o.visible = SEIL.kralle.visible = SEIL.marke.visible = false; tonSchritt(echt, T.art === 'sturz' ? 24 : 0); male();
    if (!T.zu && T.t > A.zeit) { T.zu = true; D.classList.add('zu'); ton('tuerzu'); }
    if (T.zu && T.t > A.zeit + .42) { T.neu = true; T.h = 0; T.ab = T.t; D.classList.add('da'); T.warte = 2; ton(T.ende ? 'tief' : 'karton'); }
    return true;
  }
  tonSchritt(echt, 0); if (T.warte > 0 && !--T.warte) { todAufbau(); ARME.g.rotation.z = 0; T.weiter = true; return true; } if (T.t - T.ab < T.dauer) return true;
  T.auf = true; T.ab = T.t; T.band = 1; el('gl').classList.remove('grau'); el('schaum').style.opacity = 0; D.classList.remove('da'); D.classList.add('auf'); document.body.classList.remove('tot'); ton('tuerauf');
  const n = T.zahl[T.art] = (T.zahl[T.art] || 0) + 1; setTimeout(() => { if (S.an) funk(T.ende ? LEER : S.leben === 1 && !S.saft ? LETZTER : A.sprueche[(n - 1) % A.sprueche.length]); }, 450); return false;
}
/* Speicherpunkte: ein Lichtbogen hinter der Tür. Orange heißt offen, grün heißt gesichert. LV.marken: [x, y, z, Blickrichtung, Breite] */
function punkteBauen() {
  LV.punkte = LV.marken.map((m, i) => { const g = new THREE.Group(), licht = new THREE.MeshBasicMaterial({ color: '#ff7a14', fog: false }), b = m[4] / 2 + .5, Q = (w, h, d, x, y, s) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), s); o.position.set(x, y, 0); g.add(o); return o; };
    for (const s of [-1, 1]) { Q(.26, 3.4, .3, s * b, 1.7, STOFF.dunkel); Q(.07, 3.1, .2, s * (b - .13), 1.7, licht); } Q(b * 2 + .26, .26, .3, 0, 3.5, STOFF.dunkel); Q(b * 2 - .3, .07, .2, 0, 3.35, licht); Q(b * 2 - .3, .02, .16, 0, .02, licht);
    const c = document.createElement('canvas'); c.width = 512; c.height = 96; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const o = new THREE.Mesh(new THREE.PlaneGeometry(2.6, .49), new THREE.MeshBasicMaterial({ map: t, fog: false })); o.position.set(0, 3.88, .1); g.add(o); const f = [-Math.sin(m[3]), -Math.cos(m[3])]; g.position.set(m[0] - f[0] * 1.4, m[1] - .05, m[2] - f[1] * 1.4); g.rotation.y = m[3]; LEVELG.add(g); const q = { i, licht, c: c.getContext('2d'), t, an: null }; punktAn(q, false); return q; });
}
function punktAn(q, an) { if (q.an === an) return; q.an = an; const f = an ? '#66e048' : '#ff7a14', g = q.c; q.licht.color.set(f); g.fillStyle = '#12161b'; g.fillRect(0, 0, 512, 96); g.strokeStyle = g.fillStyle = f; g.lineWidth = 6; g.strokeRect(5, 5, 502, 86); g.font = '800 46px Inter, Roboto, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(an ? 'GESICHERT' : 'SPEICHERPUNKT', 256, 51); q.t.needsUpdate = true; }
function markeSetzen(p) { for (const q of LV.punkte || []) { const m = LV.marken[q.i]; if (q.i > S.mi && Math.hypot(p.x - m[0], p.z - m[2]) < 2.6 && p.y > m[1] - .5 && p.y < m[1] + 5) { S.mi = q.i; S.sicher = S.umgehauen || 0; punktAn(q, true); for (const r of LV.punkte) if (r.i < q.i) punktAn(r, true); ton('klingel'); lob(m.boss && S.leben < KARTONS ? 'Neue Kartons!' : 'Gespeichert'); if (m.boss) { S.leben = KARTONS; kartonsZeigen(); } } } }
