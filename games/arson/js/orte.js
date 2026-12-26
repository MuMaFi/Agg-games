'use strict';
/* Der Look der Anlage: überall dieselben weißen Fliesen, blaue Plattformen, orange Rahmen. Dazu ein paar Kisten, Fässer, Hütchen und Reifen. */
const ORT = {
  weit: 160, staub: '#ffffff', wand: '#f6f8f8', boden: '#eef1f3', dunkel: '#b9c0c9', plat: '#3f9ad6', neon: [.16, .7, 1.25], kante: '#ff6a1c', lampe: [1, 1.02, 1.06], amb: [0.125, 0.151, 0.198], nebel: '#2a323c',
  gruppen: [[['kiste', 0, 0, .1], ['kiste', .1, 1.15, -.15]], [['kistenturm', 0, 0, .1]], [['kiste', 0, 0, .3], ['huetchen', .95, .5]], [['fass', 0, 0], ['fass', .85, .15]], [['reifen', 0, 0], ['reifen', .3, 1.2, .5]], [['huetchen', 0, 0], ['huetchen', 0, 1.2], ['huetchen', 0, 2.4]]], solo: ['huetchen', 'kiste', 'reifen', 'fass'] };
Object.assign(STOFF, { bodenp: STOFF.hell.clone(), streif: new THREE.MeshBasicMaterial({ color: '#888888' }) }); STOFF.plat = STOFF.hell.clone(); STOFF.tuer = STOFF.hell.clone(); { // Glas mit schrägen Lichtstreifen, damit man die Scheiben sieht
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 256; g.fillStyle = 'rgba(210,232,255,.09)'; g.fillRect(0, 0, 256, 256); g.fillStyle = 'rgba(255,255,255,.2)'; for (const [x, b] of [[40, 34], [92, 10], [190, 18]]) for (const o of [-256, 0, 256]) { g.beginPath(); g.moveTo(x + o, 256); g.lineTo(x + b + o, 256); g.lineTo(x + b + 256 + o, 0); g.lineTo(x + 256 + o, 0); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(.45, .45); t.colorSpace = THREE.SRGBColorSpace; STOFF.glas.map = t; STOFF.glas.color.set('#fff'); STOFF.glas.opacity = 1; STOFF.glas.needsUpdate = true; }
  glanz(STOFF.tuer, 2); STOFF.rahmen = new THREE.MeshLambertMaterial({ color: '#ff7a14' }); glanz(STOFF.rahmen, 2); STOFF.glut = new THREE.MeshBasicMaterial({ map: STOFF.hell.map }); glanz(STOFF.bodenp, 1); glanz(STOFF.plat, 1);
function ortLicht() {
  const O = ORT, N = new THREE.Color().setRGB(...O.neon); STOFF.hell.color.set(O.wand); STOFF.bodenp.color.set(O.boden).multiplyScalar(.72); STOFF.dunkel.color.set(O.dunkel); STOFF.lauf.color.set(O.wand); STOFF.plat.color.set(O.plat); STOFF.tuer.color.set(O.plat); STOFF.glut.color.set(O.kante).multiplyScalar(1.25); STOFF.streif.color.copy(N).multiplyScalar(2.4); STOFF.licht.color.setRGB(...O.lampe).multiplyScalar(3.2);
  LICHT.lT.value.set(...O.lampe); LICHT.gB.value.set(...O.amb); LICHT.aF.value.set(...O.neon); LICHT.kF.value.set(O.kante); szene.background = szene.fog.color.set(O.nebel).clone(); szene.fog.near = 45; szene.fog.far = O.weit; himmelslicht.intensity = 1.1; sonne.intensity = 0.8; STAUB.material.color.set(O.staub);
}
/* Großes Beobachtungsfenster mit Neonrahmen */
function schaufenster(x, s, q) { const K = (d, y0, y1, z0, z1, m) => kasten(Math.min(x, x - s * d), y0, z0, Math.max(x, x - s * d), y1, z1, m, false); K(.1, 7.4, 12.4, q - 7, q + 7, 'schau'); for (const y of [7.3, 12.4]) K(.24, y, y + .1, q - 7.1, q + 7.1, 'streif'); for (const z of [q - 7.1, q + 7]) K(.24, 7.3, 12.5, z, z + .1, 'streif'); }
const frei = (x, z, r, h = 1.7) => !stoesst(WELT, x, .06, z, h, r), grund = (x, z) => !!stoesst(WELT, x, -.4, z, .3, .15);
/* Einrichten: läuft nach dem Bau über alle Abschnitte und stellt ein paar Sachen hin */
function einrichten(nr, platz) {
  const z = zufall(nr * 31 + 7), w = L => L[Math.floor(z() * L.length)], O = ORT, D = O.dicht || 1, frei2 = (x, q, r) => q < -3 && frei(x, q, r) && grund(x, q) && !LOESCHER.some(k => Math.hypot(k.start[0] - x, k.start[2] - q) < r + .7) && !LIEGT.some(k => Math.hypot(k.g.position.x - x, k.g.position.z - q) < 1.6);
  const gruppe = (G, x, q, s) => { for (const [art, dx, dz, dr = 0, y = 0] of G) { const X = x + dx * s, Q = q + dz; if (frei2(X, Q, ZEUGE[art][0] * .8)) zeug(art, X, y, Q, dr * s + (s < 0 ? .1 : 0)); } };
  for (const g of LV.plan) {
    const l = g.a - g.b; if (g.a > 6 && l < 4) continue;
    if (g.art === 'boden') { const b = g.br || 6;
      for (const s of [-1, 1]) for (let q = g.a - 3.2 - z() * 2; q > g.b + 3.6; q -= (3.6 + z() * 3.4) / D) gruppe(w(O.gruppen), g.x + s * (b - 1.5 - z() * .5), q, -s);
      for (let q = g.a - 6 - z() * 3; q > g.b + 6; q -= (5 + z() * 6) / D) { const x = g.x + (z() - .5) * (b * 2 - 6), a = w(O.solo); if (frei2(x, q, ZEUGE[a][0])) zeug(a, x, 0, q, z() * 6); }
    } else if (g.zimmer) { for (const r of g.zimmer) for (const s of [-1, 1]) if (z() < .8) gruppe(w(O.gruppen), g.x + s * 3.9, r.z - (z() < .5 ? 3 : 6), -s);
    } else if (g.art === 'raum') { for (let q = g.a - 3.4; q > g.b + 2.6; q -= 3.7 / Math.sqrt(D)) for (let x = -10; x <= 10; x += 4) if (z() < (Math.abs(x) > 5 ? .62 : .26) * D) gruppe(Math.abs(x) > 5 ? w(O.gruppen) : [[w(O.solo), 0, 0, z() * 6]], g.x + x + (z() - .5) * 1.4, q + (z() - .5), x < 0 ? 1 : -1); }
    else if (g.art === 'quer') for (const X of [g.x0, g.x1]) for (const [dx, dz] of [[-4.6, -13.4], [4.6, -2.4], [4.4, -13.2], [-4.4, -2.4]]) if (z() < .7) gruppe(w(O.gruppen), X + dx, g.a + dz, dx < 0 ? 1 : -1);
  }
  // Wände der Hallen: Sockelstreifen und Beobachtungsfenster
  LV.hallen.forEach(h => { for (const s of [-1, 1]) { const x = s < 0 ? h.x0 : h.x1, a = [x, x - s * .06].sort((p, q) => p - q); kasten(a[0], 5.4, h.z0, a[1], 5.75, h.z1, 'streif', false); for (let q = h.z1 - 11 - (s < 0 ? 0 : 16); q > h.z0 + 9; q -= 32) schaufenster(x, s, q); } });
  disketten(platz, z); zeugFertig();
}
/* Disketten: drei je Level, für Billys Kleiderschrank */
const DISK = [], DISKFORM = bau([[['b', .62, .64, .07], '#262b30', 0, 0, 0], [['b', .4, .3, .08], '#fff6dc', 0, -.14, 0], [['b', .3, .2, .085], '#aab3b6', .02, .2, 0], [['b', .07, .14, .09], '#262b30', .08, .2, 0], [['b', .3, .025, .09], '#d9683a', 0, -.08, 0], [['b', .3, .025, .09], '#8d9896', 0, -.16, 0]]);
const diskStand = nr => (STAND.disk || (STAND.disk = []))[nr] || 0, diskZahl = nr => [1, 2, 4].filter(b => diskStand(nr) & b).length, diskAlle = () => LEVELS.reduce((a, _, i) => a + diskZahl(i), 0);
function disketten(nr, z) {
  DISK.length = 0; const P = [], B = LV.plan.filter(g => g.zimmer).flatMap(g => g.zimmer).map(r => ({ x: r.ecke, z: r.z - 7.6 })), R = LV.plan.filter(g => g.art === 'raum' && !g.zimmer); if (B.length) P.push([B[0].x, 1.1, B[0].z]); { const g = R[Math.floor(R.length / 2)]; if (g) { let best = null; for (let q = g.a - 3; q > g.b + 3; q -= 1) for (const s of [-1, 1]) { const x = g.x + s * 10.4; if (frei(x, q, .7) && grund(x, q) && !best) best = [x, 1.1, q]; } if (best) P.push(best); } } if (B.length > 1) P.push([B[B.length - 1].x, 1.1, B[B.length - 1].z]);
  const F = LV.plan.filter(g => g.art === 'boden' && g.a - g.b >= 12); for (let i = 1; P.length < 3 && i < 20; i++) { const g = F[(i * 5) % F.length]; P.push([g.x + 4.6, 1.1, (g.a + g.b) / 2]); }
  P.sort((a, b) => b[2] - a[2]); P.forEach((p, i) => { const o = new THREE.Mesh(DISKFORM, NETZSTOFF.clone()), hat = !!(diskStand(nr) & 1 << i); if (hat) { o.material.transparent = true; o.material.opacity = .3; } else { const s = new THREE.Mesh(new THREE.RingGeometry(.62, .72, 28), new THREE.MeshBasicMaterial({ color: '#ffb347', side: THREE.DoubleSide, transparent: true, opacity: .8 })); o.add(s); } o.position.set(...p); LEVELG.add(o); DISK.push({ o, i, y: p[1], hat, da: true }); });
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
