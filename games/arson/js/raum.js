'use strict';
/* Bewegliche Raumteile: Flaschentisch, Waage mit Tor, fahrende Plattformen, Pressen und Zeitkammern. */
const RAUM = { tische: [], waagen: [], tore: [], fahrer: [], pressen: [], kammern: [], glut: [], leitern: [], bruch: [], sinker: [], wind: [], laser: [], baender: [], uhr: 0 };
Object.assign(STOFF, { waage: new THREE.MeshLambertMaterial({ color: '#f0a05a', emissive: '#5a2a08' }), presse: new THREE.MeshLambertMaterial({ color: '#6b737d' }) });
const FLASCHE = { rumpf: new THREE.CylinderGeometry(.13, .13, .62, 10), kopf: new THREE.CylinderGeometry(.05, .09, .16, 8), weiss: new THREE.MeshLambertMaterial({ color: '#eef1ef' }), rot: new THREE.MeshLambertMaterial({ color: '#f0752a', emissive: '#7a2c05' }) };
function raumWeg() { for (const k in RAUM) if (Array.isArray(RAUM[k])) RAUM[k].length = 0; RAUM.uhr = 0; }
function rueck(k, q, d) { k.a[q] += d; k.b[q] += d; k.bild.position.setComponent(q, k.bild.position.getComponent(q) + d); }
function puff(x, y, z, r = 1.6, farbe = '#ffffff') { const m = new THREE.Mesh(KUGELFORM, new THREE.MeshBasicMaterial({ color: farbe, transparent: true, opacity: .7, depthWrite: false })); m.position.set(x, y, z); m.layers.set(2); szene.add(m); KNALLE.push({ o: m, t: 0, r }); }
let lobT = 0; function lob(text) { const e = el('lob'); e.textContent = text; e.classList.remove('da'); void e.offsetWidth; e.classList.add('da'); lobT = 1.3; }
/* Flaschentisch: wer drunter durchrutscht oder draufspringt, bringt ihn zum Einsturz; die Druckflaschen suchen sich jeden Löscher im Raum */
function tisch(c, u, v, w = 6, zahl = 9) {
  const [x, y, z] = c.P(u, v), quer = c.T.r % 2 === 1, k = c.K(u - 1.3, u + 1.3, v - w / 2, v + w / 2, 1.15, 1.4, 'dunkel'), G = new THREE.Group(), T = { x, y, z, w, k, G, quer, beine: [], platten: [], flaschen: [], t: -1 }; G.position.set(x, y, z); G.rotation.y = quer ? Math.PI / 2 : 0; LEVELG.add(G);
  for (const s of [-1, 1]) for (const q of [-1, 1]) { const o = new THREE.Mesh(new THREE.BoxGeometry(.2, 1.15, .2), STOFF.presse); o.position.set(s * (w / 2 - .2), .575, q * 1.05); G.add(o); T.beine.push(o); }
  for (let i = 0; i < zahl; i++) { const g = new THREE.Group(), r = new THREE.Mesh(FLASCHE.rumpf, FLASCHE.weiss), h = new THREE.Mesh(FLASCHE.kopf, FLASCHE.rot), p = c.P(u + (i % 2 ? .45 : -.45), v - w / 2 + .5 + (w - 1) * i / Math.max(1, zahl - 1), 1.71); r.castShadow = true; h.position.y = .38; g.add(r, h); g.position.set(...p); LEVELG.add(g); T.flaschen.push({ g, v: [0, 0, 0], t: 0, an: false, weg: false }); }
  RAUM.tische.push(T); return T;
}
function tischBruch(T) {
  T.t = 0; WELT.splice(WELT.indexOf(T.k), 1); T.k.bild.visible = false; ton('krach'); S.wackel = .7; S.zlFrei = 1.15; T.nah = LOESCHER.filter(k => k.lebt && Math.abs(k.start[1] - T.y) < 4 && Math.hypot(k.start[0] - T.x, k.start[2] - T.z) < 22); if (T.nah.length) lob('Flaschenpost!');
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(T.w / 2, .25, 2.6), STOFF.dunkel), g = new THREE.Group(); g.position.set(s * T.w / 2, 1.27, 0); m.position.x = -s * T.w / 4; g.add(m); T.G.add(g); T.platten.push({ g, s }); }
  T.flaschen.forEach((f, i) => { f.an = true; f.t = -.04 * i; f.ziel = T.nah[i % Math.max(1, T.nah.length)] || null; f.v = [(Math.random() - .5) * 7, 6 + Math.random() * 4, (Math.random() - .5) * 7]; });
}
function tischSchritt(T, dt, p) {
  if (T.t < 0) { const a = Math.abs(p.x - T.x), b = Math.abs(p.z - T.z), y = p.y - T.y, drin = (T.quer ? b : a) < T.w / 2 + .2 && (T.quer ? a : b) < 1.1 && y > -.5 && y < 3; if (drin && (y < .6 || (p.boden && y > 1.2))) tischBruch(T); return; }
  T.t += dt; const f = Math.min(1, T.t / .32); for (const q of T.platten) q.g.rotation.z = q.s * f * f * .42; for (const b of T.beine) { b.rotation.z = f * .9; b.position.y = .57 - f * .42; }
  for (const q of T.flaschen) { if (q.weg || !q.an) continue; q.t += dt; if (q.t < 0) continue; const o = q.g.position; if (q.ziel && !q.ziel.lebt) q.ziel = T.nah.find(k => k.lebt) || null;
    if (q.t > .22 && q.ziel) { const z = q.ziel.g.position, r = [z.x - o.x, z.y + 1 - o.y, z.z - o.z], l = Math.hypot(...r) || 1, w = Math.min(1, 9 * dt); for (let i = 0; i < 3; i++) q.v[i] += (r[i] / l * 34 - q.v[i]) * w; if (l < 1.5) { for (const k of T.nah) if (k.lebt && Math.hypot(k.g.position.x - o.x, k.g.position.z - o.z) < 2.6) umhauen(k, q.v[0] * .4, 8, q.v[2] * .4); puff(o.x, o.y, o.z, 2.2); q.weg = true; q.g.visible = false; continue; } }
    else q.v[1] += (q.ziel ? 0 : 9) * dt; o.x += q.v[0] * dt; o.y += q.v[1] * dt; o.z += q.v[2] * dt; q.g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...q.v).normalize()); if ((q.rauch = (q.rauch || 0) - dt) < 0) { q.rauch = .05; puff(o.x, o.y, o.z, .35); } if (q.t > 2.6) { q.weg = true; q.g.visible = false; } }
}
/* Waage und Tor: Gewicht drauf, Tor auf, und es bleibt offen */
function waagenSchritt(W, p) { if (W.an) return; const auf = q => q && Math.abs(q.x - W.x) < 1.8 && Math.abs(q.z - W.z) < 1.8 && Math.abs(q.y - W.y - .18) < .35; if ((RUMPEL.art !== 'hand' && RUMPEL.k.boden && auf(RUMPEL.k)) || (p.boden && auf(p))) { W.an = true; W.T.auf = true; rueck(W.k, 1, -.12); ton('auf'); ton('tor'); lob('Tor auf!'); } }
/* Fahrende Teile. achse 0 = x, 1 = y, 2 = z */
function fahrer(k, achse, weg, dauer, ph = 0) { RAUM.fahrer.push({ k, q: achse, weg, dauer, ph, lage: 0 }); return k; }
function fahrerSchritt(f, p) { const z = Math.sin((RAUM.uhr / f.dauer + f.ph) * Math.PI * 2) * f.weg, d = z - f.lage, k = f.k, n = 'xyz'[f.q], drauf = p.boden && p.x + .35 > k.a[0] && p.x - .35 < k.b[0] && p.z + .35 > k.a[2] && p.z - .35 < k.b[2] && Math.abs(p.y - k.b[1]) < .1; rueck(k, f.q, d); f.lage = z; if (drauf || stoesst([k], p.x, p.y, p.z, p.h)) p[n] += d; }
/* Presse: oben warten, runterkrachen, langsam hoch. Liegt quer im Raum */
function presse(c, u, ph) { const R = c.R, k = c.K(u - 1.2, u + 1.2, R.v0 + .02, R.v1 - .02, 4.4, 9, 'presse'), y0 = c.T.y, P = { k, ph, y0, y: 4.4, q: c.T.r % 2 ? 0 : 2, streif: c.K(u - 1.24, u + 1.24, R.v0 + .03, R.v1 - .03, 4.42, 4.75, 'waage', false) }; RAUM.pressen.push(P); return P; }
function pressenSchritt(P, p) {
  const u = (RAUM.uhr / 2.7 + P.ph) % 1, y = u < .5 ? 4.4 : u < .58 ? 4.4 - 4.36 * Math.pow((u - .5) / .08, 2) : u < .7 ? .04 : .04 + 4.36 * (u - .7) / .3, d = y - P.y, n = P.q ? 'z' : 'x'; rueck(P.k, 1, d); P.streif.bild.position.y += d; P.y = y; if (u >= .58 && P.u < .58 && Math.hypot(P.k.a[0] - p.x, P.k.a[2] - p.z) < 28 && Math.abs(P.y0 - p.y) < 8) { ton('stampf'); S.wackel = Math.max(S.wackel, .22); } P.u = u;
  if (d < 0 && stoesst([P.k], p.x, p.y, p.z, p.h)) return true; if (d > 0 && stoesst([P.k], p.x, p.y, p.z, p.h)) p[n] = p[n] > (P.k.a[P.q] + P.k.b[P.q]) / 2 ? P.k.b[P.q] + .36 : P.k.a[P.q] - .36; return false;
}
/* Aufgemalte Schrift an Wänden, breit = Meter. dreh: 0 zeigt zum Ankommenden, ±90° für Seitenwände */
const SCHILDER = new Map();
function schrift(text, x, y, z, breit, dreh = 0, farbe = '#2a313a', deck = .5) {
  const s = text + farbe; if (!SCHILDER.has(s)) { const c = document.createElement('canvas'), g = c.getContext('2d'), f = '900 150px -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif'; g.font = f; c.width = Math.min(2048, Math.ceil(g.measureText(text).width) + 40); c.height = 200; g.font = f; g.fillStyle = farbe; g.textBaseline = 'middle'; g.fillText(text, 20, 104, c.width - 40); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; for (let i = 0; i < 260; i++) g.fillRect(Math.random() * c.width, Math.random() * 200, 1 + Math.random() * 7, 1 + Math.random() * 2); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.verh = c.height / c.width; SCHILDER.set(s, t); }
  const t = SCHILDER.get(s), o = new THREE.Mesh(new THREE.PlaneGeometry(breit, breit * t.verh), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: deck, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); o.position.set(x, y, z); o.rotation.y = dreh; LEVELG.add(o); return o;
}
function kammer(x0, z0, x1, z1, y0, y1) { RAUM.kammern.push({ x0, z0, x1, z1, y0, y1 }); }
const inKammer = p => RAUM.kammern.some(k => p.x > k.x0 && p.x < k.x1 && p.z < k.z0 && p.z > k.z1 && p.y > k.y0 && p.y < k.y1);
// Leiter: dagegenlaufen reicht, oben gibt es einen Schubs über die Kante
function leiterSchritt(p, e) { for (const L of RAUM.leitern) { if (p.x < L.a[0] || p.x > L.b[0] || p.z < L.a[2] || p.z > L.b[2] || p.y < L.a[1] || p.y > L.b[1] + .1) continue; const s = Math.sin(e.yaw), c = Math.cos(e.yaw), vor = (e.x * c - e.z * s) * L.d[0] + (-e.x * s - e.z * c) * L.d[1]; if (vor < .35) return; p.boden = false; p.wand = null; p.letzte = null; p.vy = p.y > L.b[1] - .3 ? 6.5 : 5.4; p.vx = L.d[0] * 3; p.vz = L.d[1] * 3; if ((L.t = (L.t || 0) - 1) < 0) { L.t = 16; ton('schritt'); } return; } }
/* Glasboden: bricht kurz, nachdem man draufgetreten ist. Sinkende Säulen: gehen langsam unter, solange man draufsteht und danach */
const aufKasten = (p, k) => p.boden && Math.abs(p.y - k.b[1]) < .12 && p.x + .3 > k.a[0] && p.x - .3 < k.b[0] && p.z + .3 > k.a[2] && p.z - .3 < k.b[2];
function bruchSchritt(dt, p) {
  for (const f of RAUM.bruch) { if (f.weg) continue; if (f.t < 0) { if (aufKasten(p, f.k)) { f.t = 0; ton('klirr'); } continue; } f.t += dt; f.k.bild.position.x = f.x + (Math.random() - .5) * .05; if (f.t > .6) { f.weg = true; zerbrich(f.k, [0, 0, 0]); } }
  for (const f of RAUM.sinker) { if (f.t < 0) { if (aufKasten(p, f.k)) { f.t = 0; ton('stampf'); } continue; } f.t += dt; if (f.t < .45 || f.t > 6) continue; const drauf = aufKasten(p, f.k), d = -Math.min(3.2, (f.t - .45) * 2.4) * dt; rueck(f.k, 1, d); if (drauf) p.y += d; }
}
/* Gebläse: hebt alles darüber an */
function windSchritt(dt, p) { for (const w of RAUM.wind) { w.rad.rotation.y += dt * 14; for (const l of w.linien) { l.position.y += dt * 13; if (l.position.y > w.b[1]) l.position.y = w.a[1] + Math.random() * 2; } if (p.x < w.a[0] || p.x > w.b[0] || p.z < w.a[2] || p.z > w.b[2] || p.y < w.a[1] - .2 || p.y > w.b[1]) continue; if (!w.drin) { w.drin = 1; ton('feder'); } p.boden = false; p.wand = null; p.letzte = null; p.seit = 9; p.vy += (10.5 - p.vy) * Math.min(1, 3.4 * dt) + BEW.schwer * dt; } for (const w of RAUM.wind) if (p.boden) w.drin = 0; }
/* Laser: takt = [Dauer eines Umlaufs, davon an, Versatz]; ohne takt immer an */
const laserAn = l => !l.takt || (RAUM.uhr + l.takt[2]) % l.takt[0] < l.takt[1];
function laserSchritt(p) { let auf = false; for (const l of RAUM.laser) { const an = laserAn(l); l.bild.visible = an; if (an && p.x + .3 > l.a[0] && p.x - .3 < l.b[0] && p.z + .3 > l.a[2] && p.z - .3 < l.b[2] && p.y + p.h > l.a[1] && p.y < l.b[1]) auf = true; } return auf; }
// Der orange Boden ist heiß
const aufGlut = p => RAUM.glut.some(k => p.x > k.a[0] && p.x < k.b[0] && p.z > k.a[2] && p.z < k.b[2] && p.y < k.b[1] + .12 && p.y > k.b[1] - 3);
// Mit Tempo durch jede Scheibe, nur das Saftglas hat seine eigene Regel
function durchbruch(p, tempo) { if (p.vy < -5) for (const k of [...GLAS]) if (k.flach && WELT.includes(k) && p.x > k.a[0] - .3 && p.x < k.b[0] + .3 && p.z > k.a[2] - .3 && p.z < k.b[2] + .3 && p.y > k.a[1] - .4 && p.y + p.vy * .06 < k.b[1] + .15) { zerbrich(k, [0, 0, 0]); S.wackel = .5; } if (tempo < (p.seil ? 1.5 : 4)) return; const r = .5, x = p.x + p.vx * .06, z = p.z + p.vz * .06; for (const k of [...GLAS]) if (WELT.includes(k) && x + r > k.a[0] && x - r < k.b[0] && z + r > k.a[2] && z - r < k.b[2] && p.y + p.h > k.a[1] && p.y < k.b[1]) { zerbrich(k, [p.vx / tempo, 0, p.vz / tempo]); S.wackel = .4; p.flow = Math.min(1, p.flow + .2); } }
// meldet true, wenn eine Presse den Spieler erwischt
function raumSchritt(dt, p) {
  const R = RAUM; R.uhr += dt; bruchSchritt(dt, p); windSchritt(dt, p); for (const t of R.tore) if (!t.auf && t.wenn && t.wenn()) { t.auf = true; ton('tor'); ton('auf'); lob('Tor auf!'); }
  for (const b of R.baender) { b.m.offset.y -= b.v * dt / 3; if (p.boden && p.x > b.a[0] && p.x < b.b[0] && p.z > b.a[2] && p.z < b.b[2] && Math.abs(p.y - b.y) < .3) schiebe(p, WELT, b.d[0] * b.v * dt, 0, b.d[1] * b.v * dt); }
  let platt = false; for (const f of R.fahrer) fahrerSchritt(f, p); for (const q of R.pressen) platt = pressenSchritt(q, p) || platt; for (const w of R.waagen) waagenSchritt(w, p); for (const t of R.tische) tischSchritt(t, dt, p);
  for (const t of R.tore) if (t.auf && t.t < 1) { const d = Math.min(1 - t.t, dt / .55); t.t += d; rueck(t.k, 1, d * (t.h + .2)); for (const s of t.teile) s.bild.position.y += d * (t.h + .2); }
  return platt;
}
