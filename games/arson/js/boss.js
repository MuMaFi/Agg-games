'use strict';
/* Boss: die Hauptpumpe. Nur das Ventil ganz oben ist verwundbar, also muss man hinauf: Haken, Federplatte oder Wandlauf. */
const BOSS = { da: false }; const BPLATZ = [[0, -24], [-6, -13], [6, -28], [5, -11], [-5, -29], [0, -20]];
function bossWeg() { BOSS.da = BOSS.wach = false; el('boss').hidden = true; }
function bossBaue(zo) {
  const g = new THREE.Group(), t = (f, c, x, y, z, wo = g) => { const o = new THREE.Mesh(f, new THREE.MeshLambertMaterial({ color: c })); o.position.set(x, y, z); o.castShadow = true; wo.add(o); return o; };
  t(new THREE.BoxGeometry(3.2, 1, 3.2), '#4b514e', 0, .5, 0); t(new THREE.CylinderGeometry(1.15, 1.35, 2.2, 10), '#d4d8d6', 0, 2.1, 0); const kopf = new THREE.Group(); kopf.position.y = 3.7; g.add(kopf); t(new THREE.BoxGeometry(2.6, 1.1, 2.2), '#e6e9e7', 0, 0, 0, kopf); t(new THREE.BoxGeometry(1.7, .34, .1), '#1f2321', 0, .1, 1.1, kopf); const auge = t(new THREE.BoxGeometry(.5, .2, .1), '#f0752a', 0, .1, 1.14, kopf);
  for (const s of [-1, 1]) { const d = t(new THREE.CylinderGeometry(.16, .3, 1.3, 8), '#3a3e3b', s * 1.55, -.1, .6, kopf); d.rotation.x = Math.PI / 2; }
  const ventil = new THREE.Group(); ventil.position.y = 5.2; g.add(ventil); t(new THREE.CylinderGeometry(.12, .12, .9, 8), '#3a3e3b', 0, -.4, 0, ventil); const rad = t(new THREE.TorusGeometry(.6, .12, 8, 18), '#f0752a', 0, 0, 0, ventil); rad.rotation.x = Math.PI / 2; for (const w of [0, 1.57]) t(new THREE.BoxGeometry(1.1, .1, .12), '#f0752a', 0, 0, 0, ventil).rotation.y = w;
  LEVELG.add(g); const k = kasten(-1.6, 0, zo - 25.6, 1.6, 4.4, zo - 22.4, 'dunkel'); k.bild.visible = false; Object.assign(BOSS, { da: true, tot: 0, hp: 6, max: 6, g, kopf, auge, ventil, rad, k, t: 2.4, zu: 0, starr: 0, platz: 0, runde: 0, x: 0, z: zo - 24, zo, wach: false, lebt: true }); g.position.set(0, 0, zo - 24); el('bossl').style.width = '100%';
}
const ventilOrt = () => [BOSS.x, 5.2, BOSS.z];
function bossHieb(o) {
  const B = BOSS, p = S.p; if (!B.da || B.tot || B.zu > 0) return; const v = ventilOrt(), l = Math.hypot(v[0] - o[0], v[1] - o[1], v[2] - o[2]); if (l > 3.7) return;
  B.hp--; ton('bossweh'); B.zu = 2.2; B.starr = .8; B.t = 1.6; S.wackel = .6; S.zlFrei = .5; p.seil = null; const a = p.x - B.x, c = p.z - B.z, n = Math.hypot(a, c) || 1; p.vx = a / n * 9; p.vz = c / n * 9; p.vy = 10; B.platz = (B.platz + 1) % BPLATZ.length; el('bossl').style.width = B.hp / B.max * 100 + '%';
  if (B.hp <= 0) { B.tot = .01; funk('Die Pumpe ist hin!'); } else { funk(['', 'Fast! Noch einmal aufs Ventil.', 'Sie wird sauer. Dranbleiben!', 'Sie ruft Verstärkung! Umrennen und wieder rauf.', 'Weiter so! Oben auf das orange Rad.', 'Genau so! Rauf und draufhauen.'][B.hp]); if (B.hp === 3) { karte('ÜBERDRUCK', ''); ton('stampf'); for (const s of [-1, 1]) { loescher(s * 6, 0, B.zo - (p.z < B.zo - 18 ? 8 : 32)); puff(s * 6, 1, B.zo - (p.z < B.zo - 18 ? 8 : 32), 2.4); } } }
}
function bossSchritt(dt, p) {
  const B = BOSS; if (!B.da) return; const g = B.g; if (!B.wach && !B.tot) { if (p.z > B.zo + 5) return; B.wach = true; bossFilm(); return; }
  if (B.tot) { if (B.tot < 2) { B.tot += dt; g.rotation.z += dt * .7; g.position.y -= dt * 2.6; if (B.tot >= 2) { g.visible = false; WELT.splice(WELT.indexOf(B.k), 1); el('boss').hidden = true; B.wach = false; saftBaue(0, 0, B.zo - 36); funk('Und da ist er: der Orangensaft. Hol ihn dir!'); } } return; }
  B.zu -= dt; B.starr -= dt; B.rad.material.color.set(B.zu > 0 ? '#6d7370' : '#f0752a'); B.ventil.rotation.y += dt * (B.zu > 0 ? 9 : 1.2);
  const [zx, zz] = BPLATZ[B.platz], a = zx - B.x, c = B.zo + zz - B.z, l = Math.hypot(a, c); if (l > .1) { const w = Math.min(l, (B.hp <= 3 ? 7.5 : 5) * dt); B.x += a / l * w; B.z += c / l * w; } B.k.a = [B.x - 1.6, 0, B.z - 1.6]; B.k.b = [B.x + 1.6, 4.4, B.z + 1.6]; g.position.set(B.x, 0, B.z);
  if (stoesst([B.k], p.x, p.y, p.z, p.h)) { const x = p.x - B.x, z = p.z - B.z; if (Math.abs(x) > Math.abs(z)) p.x = B.x + Math.sign(x || 1) * 2; else p.z = B.z + Math.sign(z || 1) * 2; }
  const x = p.x - B.x, z = p.z - B.z, n = Math.hypot(x, z) || 1; let w = Math.atan2(x, z) - B.kopf.rotation.y; w = Math.atan2(Math.sin(w), Math.cos(w)); if (B.starr <= 0) B.kopf.rotation.y += w * Math.min(1, 4 * dt); B.kopf.rotation.x = B.starr > 0 ? .35 : 0; B.auge.visible = B.starr <= 0;
  for (let i = SCHAUM.length; i--;) { const s = SCHAUM[i], q = s.o.position; if (s.zurueck && s.von === B && Math.hypot(q.x - B.x, q.y - 2.5, q.z - B.z) < 2.9) { szene.remove(s.o); SCHAUM.splice(i, 1); B.starr = 2.6; B.t = 2.8; funk('Treffer! Sie ist betäubt, jetzt rauf!'); } }
  if (RUMPEL.art === 'flug' && Math.hypot(RUMPEL.k.x - B.x, RUMPEL.k.y - 2, RUMPEL.k.z - B.z) < 2.8 && B.starr <= 0) { B.starr = 1.8; B.t = 2; meckern('treffer', true); }
  if (B.starr > 0 || (B.t -= dt) > 0) return; const eile = 1 - (B.max - B.hp) * .1, dir = (d, y) => { const c = Math.cos(d), s = Math.sin(d), rx = x / n * c - z / n * s, rz = x / n * s + z / n * c; return [[B.x + rx * 2.5, y, B.z + rz * 2.5], rx, rz]; };
  if (B.runde % 3 === 2) { for (let i = 0; i < 12; i++) { const [o, rx, rz] = dir(i * Math.PI / 6, .7); schaumschuss(o, [rx, 0, rz], B, 11); } B.t = 2.2 * eile; } else { const [zahl, breit] = B.runde % 3 ? [1, 0] : [5, .2]; for (let i = 0; i < zahl; i++) { const [o, rx, rz] = dir((i - (zahl - 1) / 2) * breit, 3.4), y = (p.y + 1 - 3.4) / Math.max(1, n - 2.5), m = Math.hypot(1, y); schaumschuss(o, [rx / m, y / m, rz / m], B, 15); } B.t = (zahl > 1 ? 2 : 1.1) * eile; } B.runde++;
}
