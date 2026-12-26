'use strict';
/* Bewegliche Raumteile: Flaschentisch, Waage mit Tor, fahrende Plattformen, Pressen, Förderbänder und Zeitkammern. */
const RAUM = { tische: [], waagen: [], tore: [], fahrer: [], pressen: [], baender: [], kammern: [], uhr: 0 };
Object.assign(STOFF, { waage: new THREE.MeshLambertMaterial({ color: '#f0a05a', emissive: '#5a2a08' }), presse: new THREE.MeshLambertMaterial({ color: '#6b737d' }) });
const FLASCHE = { rumpf: new THREE.CylinderGeometry(.13, .13, .62, 10), kopf: new THREE.CylinderGeometry(.05, .09, .16, 8), weiss: new THREE.MeshLambertMaterial({ color: '#eef1ef' }), rot: new THREE.MeshLambertMaterial({ color: '#f0752a', emissive: '#7a2c05' }) };
function raumWeg() { for (const k in RAUM) if (Array.isArray(RAUM[k])) RAUM[k].length = 0; RAUM.uhr = 0; }
function rueck(k, q, d) { k.a[q] += d; k.b[q] += d; k.bild.position.setComponent(q, k.bild.position.getComponent(q) + d); }
function puff(x, y, z, r = 1.6, farbe = '#ffffff') { const m = new THREE.Mesh(KUGELFORM, new THREE.MeshBasicMaterial({ color: farbe, transparent: true, opacity: .7, depthWrite: false })); m.position.set(x, y, z); m.layers.set(2); szene.add(m); KNALLE.push({ o: m, t: 0, r }); }
let lobT = 0; function lob(text) { const e = el('lob'); e.textContent = text; e.classList.remove('da'); void e.offsetWidth; e.classList.add('da'); lobT = 1.3; }
/* Flaschentisch: wer drunter durchrutscht oder draufspringt, bringt ihn zum Einsturz; die Druckflaschen suchen sich jeden Löscher im Raum */
function tisch(x, z, w = 6, zahl = 9) {
  const k = kasten(x - w / 2, 1.15, z - 1.3, x + w / 2, 1.4, z + 1.3, 'dunkel'), T = { x, z, w, k, beine: [], platten: [], flaschen: [], t: -1 };
  for (const s of [-1, 1]) for (const v of [-1, 1]) T.beine.push(kasten(x + s * (w / 2 - .2) - .1, 0, z + v * 1.05 - .1, x + s * (w / 2 - .2) + .1, 1.15, z + v * 1.05 + .1, 'presse', false));
  for (let i = 0; i < zahl; i++) { const g = new THREE.Group(), r = new THREE.Mesh(FLASCHE.rumpf, FLASCHE.weiss), h = new THREE.Mesh(FLASCHE.kopf, FLASCHE.rot); r.castShadow = true; h.position.y = .38; g.add(r, h); g.position.set(x - w / 2 + .5 + (w - 1) * i / Math.max(1, zahl - 1), 1.71, z + (i % 2 ? .45 : -.45)); LEVELG.add(g); T.flaschen.push({ g, v: [0, 0, 0], t: 0, an: false, weg: false }); }
  RAUM.tische.push(T); return T;
}
function tischBruch(T) {
  T.t = 0; WELT.splice(WELT.indexOf(T.k), 1); T.k.bild.visible = false; ton('krach'); S.wackel = .7; S.zlFrei = 1.15; T.nah = LOESCHER.filter(k => k.lebt && k.start[2] < T.z + 2 && Math.hypot(k.start[0] - T.x, k.start[2] - T.z) < 30); if (T.nah.length) lob('Flaschenpost!');
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(T.w / 2, .25, 2.6), STOFF.dunkel), g = new THREE.Group(); g.position.set(T.x + s * T.w / 2, 1.27, T.z); m.position.x = -s * T.w / 4; g.add(m); LEVELG.add(g); T.platten.push({ g, s }); }
  T.flaschen.forEach((f, i) => { f.an = true; f.t = -.04 * i; f.ziel = T.nah[i % Math.max(1, T.nah.length)] || null; f.v = [(Math.random() - .5) * 7, 6 + Math.random() * 4, (Math.random() - .5) * 7]; });
}
function tischSchritt(T, dt, p) {
  if (T.t < 0) { const drin = Math.abs(p.x - T.x) < T.w / 2 + .2 && Math.abs(p.z - T.z) < 1.1; if (drin && (p.y < .6 || (p.boden && p.y > 1.2))) tischBruch(T); return; }
  T.t += dt; const f = Math.min(1, T.t / .32); for (const q of T.platten) q.g.rotation.z = q.s * f * f * .42; for (const b of T.beine) { b.bild.rotation.z = f * .9; b.bild.position.y = .57 - f * .42; }
  for (const q of T.flaschen) { if (q.weg || !q.an) continue; q.t += dt; if (q.t < 0) continue; const o = q.g.position; if (q.ziel && !q.ziel.lebt) q.ziel = T.nah.find(k => k.lebt) || null;
    if (q.t > .22 && q.ziel) { const z = q.ziel.g.position, r = [z.x - o.x, z.y + 1 - o.y, z.z - o.z], l = Math.hypot(...r) || 1, w = Math.min(1, 9 * dt); for (let i = 0; i < 3; i++) q.v[i] += (r[i] / l * 34 - q.v[i]) * w; if (l < 1.5) { for (const k of T.nah) if (k.lebt && Math.hypot(k.g.position.x - o.x, k.g.position.z - o.z) < 2.6) umhauen(k, q.v[0] * .4, 8, q.v[2] * .4); puff(o.x, o.y, o.z, 2.2); q.weg = true; q.g.visible = false; continue; } }
    else q.v[1] += (q.ziel ? 0 : 9) * dt; o.x += q.v[0] * dt; o.y += q.v[1] * dt; o.z += q.v[2] * dt; q.g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...q.v).normalize()); if ((q.rauch = (q.rauch || 0) - dt) < 0) { q.rauch = .05; puff(o.x, o.y, o.z, .35); } if (q.t > 2.6) { q.weg = true; q.g.visible = false; } }
}
/* Waage und Tor: Gewicht drauf, Tor auf, und es bleibt offen */
function tor(x, z, w = 6, h = 5) { const k = kasten(x - w / 2, 0, z - .25, x + w / 2, h, z + .25, 'presse'), T = { k, h, auf: false, t: 0, teile: [] }; for (const y of [1, 2.4, 3.8]) T.teile.push(kasten(x - w / 2 + .3, y, z + .25, x + w / 2 - .3, y + .18, z + .3, 'waage', false)); RAUM.tore.push(T); return T; }
function waage(x, y, z, T) { const k = kasten(x - 1.5, y, z - 1.5, x + 1.5, y + .18, z + 1.5, 'waage'), W = { x, y, z, k, T, an: false }; RAUM.waagen.push(W); return W; }
function waagenSchritt(W, p) { if (W.an) return; const auf = q => q && Math.abs(q.x - W.x) < 1.8 && Math.abs(q.z - W.z) < 1.8 && Math.abs(q.y - W.y - .18) < .35; if ((RUMPEL.art !== 'hand' && RUMPEL.k.boden && auf(RUMPEL.k)) || (p.boden && auf(p))) { W.an = true; W.T.auf = true; rueck(W.k, 1, -.12); ton('auf'); ton('tor'); lob('Tor auf!'); } }
/* Fahrende Teile. achse 0 = x, 1 = y, 2 = z */
function fahrer(k, achse, weg, dauer, ph = 0) { RAUM.fahrer.push({ k, q: achse, weg, dauer, ph, lage: 0 }); return k; }
function fahrerSchritt(f, p) { const z = Math.sin((RAUM.uhr / f.dauer + f.ph) * Math.PI * 2) * f.weg, d = z - f.lage, k = f.k, n = 'xyz'[f.q], drauf = p.boden && p.x + .35 > k.a[0] && p.x - .35 < k.b[0] && p.z + .35 > k.a[2] && p.z - .35 < k.b[2] && Math.abs(p.y - k.b[1]) < .1; rueck(k, f.q, d); f.lage = z; if (drauf || stoesst([k], p.x, p.y, p.z, p.h)) p[n] += d; }
/* Presse: oben warten, runterkrachen, langsam hoch */
function presse(x, z, w, ph) { const k = kasten(x - w / 2, 4.4, z - 1.2, x + w / 2, 9, z + 1.2, 'presse'), P = { k, ph, y: 4.4, streif: kasten(x - w / 2, 4.42, z + 1.2, x + w / 2, 4.75, z + 1.24, 'waage', false) }; kasten(x - .5, 9, z - .5, x + .5, 18, z + .5, 'presse', false); RAUM.pressen.push(P); return P; }
function pressenSchritt(P, p) {
  const u = (RAUM.uhr / 2.7 + P.ph) % 1, y = u < .5 ? 4.4 : u < .58 ? 4.4 - 4.36 * Math.pow((u - .5) / .08, 2) : u < .7 ? .04 : .04 + 4.36 * (u - .7) / .3, d = y - P.y; rueck(P.k, 1, d); P.streif.bild.position.y += d; P.y = y; if (u >= .58 && P.u < .58 && Math.abs(P.k.a[2] - p.z) < 26) { ton('stampf'); S.wackel = Math.max(S.wackel, .22); } P.u = u;
  if (d < 0 && stoesst([P.k], p.x, p.y, p.z, p.h)) return true; if (d > 0 && stoesst([P.k], p.x, p.y, p.z, p.h)) p.z = p.z > (P.k.a[2] + P.k.b[2]) / 2 ? P.k.b[2] + .36 : P.k.a[2] - .36; return false;
}
/* Aufgemalte Schrift an Wänden, breit = Meter. dreh: 0 zeigt zum Ankommenden, ±90° für Seitenwände */
const SCHILDER = new Map();
function schrift(text, x, y, z, breit, dreh = 0, farbe = '#2a313a', deck = .5) {
  const s = text + farbe; if (!SCHILDER.has(s)) { const c = document.createElement('canvas'), g = c.getContext('2d'), f = '900 150px -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif'; g.font = f; c.width = Math.min(2048, Math.ceil(g.measureText(text).width) + 40); c.height = 200; g.font = f; g.fillStyle = farbe; g.textBaseline = 'middle'; g.fillText(text, 20, 104, c.width - 40); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; for (let i = 0; i < 260; i++) g.fillRect(Math.random() * c.width, Math.random() * 200, 1 + Math.random() * 7, 1 + Math.random() * 2); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.verh = c.height / c.width; SCHILDER.set(s, t); }
  const t = SCHILDER.get(s), o = new THREE.Mesh(new THREE.PlaneGeometry(breit, breit * t.verh), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: deck, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); o.position.set(x, y, z); o.rotation.y = dreh; LEVELG.add(o); return o;
}
/* Förderband mit laufenden Pfeilen */
const BANDBILD = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#4a504d'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#8b928e'; g.lineWidth = 7; g.beginPath(); g.moveTo(10, 44); g.lineTo(32, 20); g.lineTo(54, 44); g.stroke(); return c; })();
function band(x0, z0, x1, z1, v) { const m = new THREE.CanvasTexture(BANDBILD); m.wrapS = m.wrapT = THREE.RepeatWrapping; m.repeat.set((x1 - x0) / 3, (z0 - z1) / 3); m.colorSpace = THREE.SRGBColorSpace; const o = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z0 - z1), new THREE.MeshLambertMaterial({ map: m })); o.rotation.x = -Math.PI / 2; o.position.set((x0 + x1) / 2, .02, (z0 + z1) / 2); o.receiveShadow = true; LEVELG.add(o); RAUM.baender.push({ x0, z0, x1, z1, v, m }); }
function kammer(x0, z0, x1, z1) { RAUM.kammern.push({ x0, z0, x1, z1 }); }
const inKammer = p => RAUM.kammern.some(k => p.x > k.x0 && p.x < k.x1 && p.z < k.z0 && p.z > k.z1);
// Mit Tempo durch jede Scheibe, nur das Saftglas hat seine eigene Regel
function durchbruch(p, tempo) { if (tempo < (p.seil ? 1.5 : 4)) return; const r = .5, x = p.x + p.vx * .06, z = p.z + p.vz * .06; for (const k of [...GLAS]) if (k !== SAFT.k && WELT.includes(k) && x + r > k.a[0] && x - r < k.b[0] && z + r > k.a[2] && z - r < k.b[2] && p.y + p.h > k.a[1] && p.y < k.b[1]) { zerbrich(k, [p.vx / tempo, 0, p.vz / tempo]); S.wackel = .4; p.flow = Math.min(1, p.flow + .2); } }
// meldet true, wenn eine Presse den Spieler erwischt
function raumSchritt(dt, p) {
  const R = RAUM; R.uhr += dt; let platt = false; for (const f of R.fahrer) fahrerSchritt(f, p); for (const q of R.pressen) platt = pressenSchritt(q, p) || platt; for (const w of R.waagen) waagenSchritt(w, p); for (const t of R.tische) tischSchritt(t, dt, p);
  for (const t of R.tore) if (t.auf && t.t < 1) { const d = Math.min(1 - t.t, dt / .55); t.t += d; rueck(t.k, 1, d * (t.h + .2)); for (const s of t.teile) s.bild.position.y += d * (t.h + .2); }
  for (const b of R.baender) { b.m.offset.y -= b.v * dt / 3; if (p.boden && p.x > b.x0 && p.x < b.x1 && p.z < b.z0 && p.z > b.z1 && p.y < .3) schiebe(p, WELT, 0, 0, -b.v * dt); }
  return platt;
}
