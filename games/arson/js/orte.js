'use strict';
/* Der Look der Anlage: überall dieselben weißen Fliesen, blaue Plattformen, orange Rahmen. Dazu ein paar Kisten, Fässer, Hütchen und Reifen. */
const ORT = {
  weit: 160, staub: '#ffffff', wand: '#f6f8f8', boden: '#eef1f3', dunkel: '#b9c0c9', plat: '#3f9ad6', neon: [.16, .7, 1.25], kante: '#ff6a1c', lampe: [1, 1.02, 1.06], amb: [0.125, 0.151, 0.198], nebel: '#2a323c',
  gruppen: [[['kiste', 0, 0, .1], ['kiste', .1, 1.15, -.15]], [['kistenturm', 0, 0, .1]], [['kiste', 0, 0, .3], ['huetchen', .95, .5]], [['fass', 0, 0], ['fass', .85, .15]], [['reifen', 0, 0], ['reifen', .3, 1.2, .5]], [['huetchen', 0, 0], ['huetchen', 0, 1.2], ['huetchen', 0, 2.4]]], solo: ['huetchen', 'kiste', 'reifen', 'fass'] };
Object.assign(STOFF, { bodenp: STOFF.hell.clone(), streif: new THREE.MeshBasicMaterial({ color: '#888888' }) }); STOFF.plat = STOFF.hell.clone(); STOFF.tuer = STOFF.hell.clone(); { // Glas mit schrägen Lichtstreifen, damit man die Scheiben sieht
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 256; g.fillStyle = 'rgba(210,232,255,.09)'; g.fillRect(0, 0, 256, 256); g.fillStyle = 'rgba(255,255,255,.2)'; for (const [x, b] of [[40, 34], [92, 10], [190, 18]]) for (const o of [-256, 0, 256]) { g.beginPath(); g.moveTo(x + o, 256); g.lineTo(x + b + o, 256); g.lineTo(x + b + 256 + o, 0); g.lineTo(x + 256 + o, 0); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(.45, .45); t.colorSpace = THREE.SRGBColorSpace; STOFF.glas.map = t; STOFF.glas.color.set('#fff'); STOFF.glas.opacity = 1; STOFF.glas.needsUpdate = true; }
  glanz(STOFF.tuer, 2); STOFF.rahmen = new THREE.MeshLambertMaterial({ color: '#ff7a14' }); glanz(STOFF.rahmen, 2); STOFF.glut = new THREE.MeshBasicMaterial({ color: '#ff6a14' }); STOFF.gelb = new THREE.MeshBasicMaterial({ color: '#ffb31a' }); STOFF.glutkante = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd23c').multiplyScalar(1.3) }); STOFF.braun = STOFF.hell.clone(); STOFF.braun.color.set('#d79a78'); glanz(STOFF.braun, 0); glanz(STOFF.bodenp, 1); glanz(STOFF.plat, 1);
function ortLicht() {
  const O = ORT, N = new THREE.Color().setRGB(...O.neon); STOFF.hell.color.set(O.wand); STOFF.bodenp.color.set(O.boden).multiplyScalar(.72); STOFF.dunkel.color.set(O.dunkel); STOFF.lauf.color.set(O.wand); STOFF.plat.color.set(O.plat); STOFF.tuer.color.set(O.plat); STOFF.glut.color.set('#ff6a14'); STOFF.streif.color.copy(N).multiplyScalar(2.4); STOFF.licht.color.setRGB(...O.lampe).multiplyScalar(3.2);
  LICHT.lT.value.set(...O.lampe); LICHT.gB.value.set(...O.amb); LICHT.aF.value.set(...O.neon); LICHT.kF.value.set(O.kante); szene.background = szene.fog.color.set(O.nebel).clone(); szene.fog.near = 45; szene.fog.far = O.weit; himmelslicht.intensity = 1.1; sonne.intensity = 0.8; STAUB.material.color.set(O.staub);
}
const frei = (x, z, r, y = 0, h = 1.7) => !stoesst(WELT, x, y + .06, z, h, r), grund = (x, z, y = 0) => !!stoesst(WELT, x, y - .4, z, .3, .15);
/* Einrichten: stellt in jeden Raum ein paar Sachen, an die Wände und in die Ecken, nie in den Weg */
function einrichten(nr, rang) {
  const z = zufall(nr * 31 + 7), w = L => L[Math.floor(z() * L.length)], O = ORT, W = LV.weg.map(q => q.p), weg = (x, y, q) => { let d = 9; for (let i = 0; i < W.length - 1; i++) { const a = W[i], b = W[i + 1], e = b[0] - a[0], f = b[2] - a[2], t = Math.max(0, Math.min(1, ((x - a[0]) * e + (q - a[2]) * f) / (e * e + f * f || 1))); if (Math.abs(a[1] - y) < 3 || Math.abs(b[1] - y) < 3) d = Math.min(d, Math.hypot(a[0] + e * t - x, a[2] + f * t - q)); } return d; };
  const passt = (x, y, q, r) => frei(x, q, r, y) && grund(x, q, y) && weg(x, y, q) > r + .75 && !LOESCHER.some(k => Math.abs(k.start[1] - y) < 2 && Math.hypot(k.start[0] - x, k.start[2] - q) < r + .7) && !LIEGT.some(k => Math.hypot(k.g.position.x - x, k.g.position.z - q) < 1.6) && !ZEUG.L.some(k => k.y === y && Math.hypot(k.x - x, k.z - q) < r + k.r - .1);
  for (const [T, R] of LV.raeume) { if (!R.deko) continue; const c = R.c, y = R.t ? -R.t : 0, stelle = (G, u, v, s) => { for (const [art, dx, dz, dr = 0] of G) { const p = c.P(u + dz, v + dx * s, y); if (passt(p[0], p[1], p[2], ZEUGE[art][0] * .8)) zeug(art, p[0], p[1], p[2], dr * s + c.yaw + (s < 0 ? .1 : 0)); } };
    for (const s of [-1, 1]) for (let u = (R.dekoU || 1.6) + z() * 1.5; u < R.l - 1.4; u += 2.6 + z() * 3.2) stelle(w(O.gruppen), u, s > 0 ? R.v1 - 1.1 - z() * .4 : R.v0 + 1.1 + z() * .4, -s);
    if (R.deko > 1) for (let i = 0; i < R.l * (R.v1 - R.v0) / 45; i++) stelle([[w(O.solo), 0, 0, z() * 6]], 3 + z() * (R.l - 6), R.v0 + 3 + z() * (R.v1 - R.v0 - 6), 1); }
  disketten(rang); zeugFertig();
}
/* Disketten: drei je Level, für Billys Kleiderschrank */
const DISK = [], DISKFORM = bau([[['b', .62, .64, .07], '#262b30', 0, 0, 0], [['b', .4, .3, .08], '#fff6dc', 0, -.14, 0], [['b', .3, .2, .085], '#aab3b6', .02, .2, 0], [['b', .07, .14, .09], '#262b30', .08, .2, 0], [['b', .3, .025, .09], '#d9683a', 0, -.08, 0], [['b', .3, .025, .09], '#8d9896', 0, -.16, 0]]);
const diskStand = nr => (STAND.disk || (STAND.disk = []))[nr] || 0, diskZahl = nr => [1, 2, 4].filter(b => diskStand(nr) & b).length, diskAlle = () => LEVELS.reduce((a, _, i) => a + diskZahl(i), 0);
function disketten(nr) {
  DISK.length = 0; const P = [...LV.disk], G = LV.raeume.filter(([, R]) => R.deko && !R.dk && !R.ende); // drei Stück: die versteckten zuerst, der Rest in Zimmerecken
  for (let i = 0; P.length < 3 && i < 120; i++) { const [, R] = G[(i * 5 + 2) % G.length], u = 1.6 + i * 1.7 % (R.l - 3), p = R.c.P(u, i % 2 ? R.v1 - 1.1 : R.v0 + 1.1, (R.t ? -R.t : 0) + 1.1); if (frei(p[0], p[2], .6, p[1] - 1.1) && grund(p[0], p[2], p[1] - 1.1) && !P.some(q => Math.hypot(q[0] - p[0], q[2] - p[2]) < (i < 60 ? 14 : 6))) P.push(p); }
  P.forEach((p, i) => { const o = new THREE.Mesh(DISKFORM, NETZSTOFF.clone()), hat = !!(diskStand(nr) & 1 << i); if (hat) { o.material.transparent = true; o.material.opacity = .3; } else { const s = new THREE.Mesh(new THREE.RingGeometry(.62, .72, 28), new THREE.MeshBasicMaterial({ color: '#ffb347', side: THREE.DoubleSide, transparent: true, opacity: .8 })); o.add(s); } o.position.set(...p); LEVELG.add(o); DISK.push({ o, i, y: p[1], hat, da: true }); });
}
function diskSchritt(dt, p) {
  let nah = 99; for (const d of DISK) { if (!d.da) continue; const q = d.o.position; d.o.rotation.y += 2 * dt; q.y = d.y + Math.sin(d.o.rotation.y * 1.3) * .12; const l = Math.hypot(q.x - p.x, q.y - p.y - .9, q.z - p.z), J = RUMPEL.k, j = RUMPEL.art === 'hand' ? 99 : Math.hypot(q.x - J.x, q.y - J.y - .5, q.z - J.z); if (!d.hat) nah = Math.min(nah, l);
    if (l < 1.7 || j < 1.5) { d.da = false; d.o.visible = false; if (d.hat) { ton('tick'); continue; } const vorher = diskAlle(); (STAND.disk || (STAND.disk = []))[S.nr] = diskStand(S.nr) | 1 << d.i; sichern(); ton('diskette'); puff(q.x, q.y, q.z, 1.3, '#ffd28a'); const neu = OUTFITS.find(o => o.ab > vorher && o.ab <= vorher + 1); lob('Diskette ' + diskZahl(S.nr) + ' von 3'); el('disks').textContent = [0, 1, 2].map(i => diskStand(S.nr) & 1 << i ? '●' : '○').join(' '); if (neu) funk('Neu für Billy: ' + neu.name + '! Anziehen kannst du ihn im Menü.'); RUMPEL.klappe = 1.5; } }
  RUMPEL.wittert = nah < 24;
}
/* Staub, Pollen, Funken: schwebt um den Spieler */
const STAUB = (() => { const n = 60, P = new Float32Array(n * 3); for (let i = 0; i < n; i++) { P[i * 3] = (Math.random() - .5) * 24; P[i * 3 + 1] = (Math.random() - .5) * 14; P[i * 3 + 2] = (Math.random() - .5) * 40; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); const o = new THREE.Points(g, new THREE.PointsMaterial({ size: .06, transparent: true, opacity: .55, depthWrite: false })); o.frustumCulled = false; szene.add(o); return o; })();
function ortSchritt(dt, p) {
  const A = STAUB.geometry.attributes.position, a = A.array; for (let i = 0; i < a.length; i += 3) { a[i] += Math.sin(i + p.z * .1) * .15 * dt; a[i + 1] -= .22 * dt; for (const [j, m, w] of [[0, p.x, 24], [1, p.y + 2, 14], [2, p.z, 40]]) { const d = a[i + j] - m; if (d > w / 2) a[i + j] -= w * Math.ceil(d / w - .5); else if (d < -w / 2) a[i + j] += w * Math.ceil(-d / w - .5); } } A.needsUpdate = true;
  diskSchritt(dt, p); zeugSchritt(dt, p); blasenSchritt(dt);
}
function ortWeg() { DISK.length = 0; zeugWeg(); }
