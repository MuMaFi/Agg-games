if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, b, h, r) { r = Array.isArray(r) ? r[0] : r || 0; this.moveTo(x + r, y); this.arcTo(x + b, y, x + b, y + h, r); this.arcTo(x + b, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + b, y, r); this.closePath(); };
'use strict';
/* ARSON – Bewegung. Reine Rechnung ohne Grafik, damit sie sich einzeln prüfen lässt.
   Welt = Liste fester Kästen {a:[x,y,z], b:[x,y,z]}. p.x/y/z = Mitte der Füße. */
const BEW = { schwung: 2.6, breit: .35, hoch: 1.8, klein: .9, lauf: 9.5, boden: 11, luft: 4.6, seite: 38, gerade: 7, reib: 9, rutschReib: .75, schwer: 24, sprung: 8.6, kojote: .18, puffer: .2,
  wandMin: 4, wandZeit: 2.3, wandAb: 7, wandHoch: 8, rutschMin: 5, rutschPlus: 4.5, rutschPause: .9, seilZug: 30, seilKurz: 7, max: 42 };
const neuerLaeufer = (x, y, z) => ({ x, y, z, vx: 0, vy: 0, vz: 0, h: BEW.hoch, boden: false, seit: 9, puffer: 0, wand: null, wandT: 0, letzte: null, flow: 0, rutscht: false, rutschP: 0, seil: null, aufprall: 0 });
function stoesst(W, x, y, z, h, r = BEW.breit) {
  for (const k of W) if (x + r > k.a[0] && x - r < k.b[0] && y + h > k.a[1] && y < k.b[1] && z + r > k.a[2] && z - r < k.b[2]) return k;
  return null;
}
/* Rampen: schräge Flächen als Höhenformel. q = Richtung (0 = x, 2 = z), h0 und h1 = Höhe am kleinen und am großen Ende */
const RAMPEN = [];
const rampeHoehe = (r, x, z) => r.h0 + (r.h1 - r.h0) * Math.max(0, Math.min(1, r.q ? (z - r.z0) / (r.z1 - r.z0) : (x - r.x0) / (r.x1 - r.x0)));
function rampeUnter(p) { p.rampe = null; for (const r of RAMPEN) { if (p.x < r.x0 || p.x > r.x1 || p.z < r.z0 || p.z > r.z1) continue; const h = rampeHoehe(r, p.x, p.z); if (p.y > h - 1.3 && (p.y < h || (p.boden && p.vy <= 0 && p.y < h + .45))) { if (p.vy <= 0) { p.aufprall = Math.max(p.aufprall, p.boden ? 0 : -p.vy); p.vy = 0; p.rampe = r; } p.y = h; return p.vy <= 0; } } return false; }
function schiebe(p, W, dx, dy, dz) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) / .2)), e = 1e-4, r = BEW.breit;
  let unten = false;
  for (let i = 0; i < n; i++) {
    let k;
    p.x += dx / n; if ((k = stoesst(W, p.x, p.y, p.z, p.h))) { if (!stufe(p, W, k) && !ecke(p, W, k, 2, dx)) { p.x = dx > 0 ? k.a[0] - r - e : k.b[0] + r + e; p.vx = 0; dx = 0; } }
    p.z += dz / n; if ((k = stoesst(W, p.x, p.y, p.z, p.h))) { if (!stufe(p, W, k) && !ecke(p, W, k, 0, dz)) { p.z = dz > 0 ? k.a[2] - r - e : k.b[2] + r + e; p.vz = 0; dz = 0; } }
    p.y += dy / n; if ((k = stoesst(W, p.x, p.y, p.z, p.h))) { if (dy <= 0) { p.y = k.b[1] + e; unten = true; p.aufprall = Math.max(p.aufprall, -p.vy); } else p.y = k.a[1] - p.h - e; p.vy = 0; dy = 0; }
  }
  return rampeUnter(p) || unten;
}
// Laufwand genau von vorn getroffen: an der näheren Seite vorbeischieben statt hängen bleiben
function ecke(p, W, k, q, d) {
  if (k.stoff !== 'lauf' || p.boden || Math.abs(d) < 1e-4 || k.b[q] - k.a[q] > 1.5) return false; const n = q ? 'z' : 'x', alt = p[n], r = BEW.breit + 1e-3, A = [k.a[q] - r, k.b[q] + r].sort((a, b) => Math.abs(a - alt) - Math.abs(b - alt));
  for (const v of A) { p[n] = v; if (!stoesst(W, p.x, p.y, p.z, p.h)) return true; } p[n] = alt; return false;
}
// kleine Kanten bis 0,45 m laufen sich weg, statt das Tempo zu fressen
function stufe(p, W, k) { const d = k.b[1] - p.y; if (d <= 0 || d > .45 || p.vy > 1 || stoesst(W, p.x, k.b[1] + 1e-3, p.z, p.h)) return false; p.y = k.b[1] + 1e-3; return true; }
function gib(p, wx, wz, ziel, a, dt) { const f = ziel - (p.vx * wx + p.vz * wz); if (f <= 0) return; const d = Math.min(f, a * ziel * dt); p.vx += wx * d; p.vz += wz * d; }
// Wandlauf geht nur an markierten Laufwänden (weiß mit orangen Pfeilen)
function laufwandBei(W, x, y, z, h, r = BEW.breit) { for (const k of W) if (k.stoff === 'lauf' && x + r > k.a[0] && x - r < k.b[0] && y + h > k.a[1] && y < k.b[1] && z + r > k.a[2] && z - r < k.b[2]) return k; return null; }
function wandSuche(p, W) {
  let best = null, wert = .1; const t = Math.hypot(p.vx, p.vz) || 1;
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (p.letzte && p.letzte[0] === nx && p.letzte[1] === nz) continue;
    if (!laufwandBei(W, p.x - nx * .32, p.y + .5, p.z - nz * .32, .8)) continue;
    const quer = 1 - Math.abs(p.vx * nx + p.vz * nz) / t; if (quer > wert) { wert = quer; best = [nx, nz]; }
  }
  return best;
}
/* ein: x (rechts), z (vor), yaw, sprung (gerade gedrückt), ducken (gehalten) */
function schritt(p, ein, dt, W) {
  const s = Math.sin(ein.yaw), c = Math.cos(ein.yaw); let wx = ein.x * c - ein.z * s, wz = -ein.x * s - ein.z * c; const l = Math.hypot(wx, wz), m = Math.min(1, l); if (l > 0) { wx /= l; wz /= l; }
  const ereignis = []; p.aufprall = 0; p.puffer = ein.sprung ? BEW.puffer : p.puffer - dt; p.rutschP -= dt; p.seit = p.boden ? 0 : p.seit + dt;
  let tempo = Math.hypot(p.vx, p.vz);
  // Schwung: wer in Bewegung bleibt, wird schneller; wer stehen bleibt, verliert ihn
  p.flow = Math.max(0, Math.min(1, (p.flow || 0) + (tempo > 7.5 && m > .5 ? .2 : tempo < 5 ? -1.8 : -.15) * dt)); const LAUF = BEW.lauf + BEW.schwung * p.flow;
  if (ein.ducken) {
    if (p.h !== BEW.klein) p.h = BEW.klein;
    if (p.boden && !p.rutscht && tempo > BEW.rutschMin) { p.rutscht = true; if (p.rutschP <= 0) { const f = (tempo + BEW.rutschPlus) / tempo; p.vx *= f; p.vz *= f; p.rutschP = BEW.rutschPause; } ereignis.push('rutsch'); }
  } else { p.rutscht = false; if (p.h !== BEW.hoch && !stoesst(W, p.x, p.y, p.z, BEW.hoch)) p.h = BEW.hoch; }
  if (p.rutscht && tempo < 3) p.rutscht = false;
  if (p.boden) {
    p.letzte = null; const r = p.rutscht ? BEW.rutschReib : BEW.reib;
    // über dem Lauftempo bremst der Boden sanfter: Schwung soll sich lohnen
    const f = Math.max(0, 1 - (tempo > LAUF && m > 0 ? r * .3 : r) * dt); p.vx *= f; p.vz *= f;
    // Kurven lenken das Tempo um, statt es heimlich aufzuaddieren
    if (!p.rutscht) { const z = (p.h === BEW.klein ? 4.5 : LAUF) * m, d = Math.max(tempo * f, z); gib(p, wx, wz, z, BEW.boden, dt); const n = Math.hypot(p.vx, p.vz); if (n > d) { p.vx *= d / n; p.vz *= d / n; } } else gib(p, wx, wz, 5 * m, 2, dt);
  } else if (!p.wand) {
    gib(p, wx, wz, LAUF * m, BEW.luft, dt);
    // seitlich lenken geht in der Luft bei jedem Tempo; ohne Lenken richtet sich der Flug langsam zur Blickrichtung aus
    if (!p.seil && m > 0) { const q = p.vx * c - p.vz * s, lenkt = Math.abs(ein.x) > .15, z = (lenkt ? Math.max(-1, Math.min(1, ein.x)) * BEW.lauf : 0) - q, g = (lenkt ? BEW.seite : BEW.gerade) * dt, d = Math.max(-g, Math.min(g, z)); if (lenkt || ein.z > .3) { p.vx += c * d; p.vz -= s * d; } }
  }
  if (p.wand) {
    const [nx, nz] = p.wand, ende = !laufwandBei(W, p.x - nx * .45, p.y + .5, p.z - nz * .45, .8); p.wandT += dt;
    if (ein.hilfe && !p.boden && !ende && p.wandT > .12 && wx * nx + wz * nz > .55) p.puffer = BEW.puffer; // Handy: Wegziehen reicht als Absprung
    else if (p.boden || p.seil || p.wandT > BEW.wandZeit || tempo < BEW.wandMin * .7 || wx * nx + wz * nz > .7 || ende) { if (ende && !p.boden && !p.seil) p.vy = Math.max(p.vy, 5); p.letzte = p.wand; p.wand = null; ereignis.push('wandlos'); }
    else { const v = p.vx * -nz + p.vz * nx, r = Math.sign(v) || 1; gib(p, -nz * r, nx * r, LAUF * 1.25, 2.5, dt); p.vx -= nx * 1.5 * dt * 10; p.vz -= nz * 1.5 * dt * 10; p.vy = p.vy < 0 ? p.vy * Math.max(0, 1 - 7 * dt) - 1.2 * dt : p.vy - BEW.schwer * .55 * dt; }
  } else if (!p.boden && !p.seil && !ein.ducken && tempo > BEW.wandMin && m > 0) { const w = wandSuche(p, W); if (w) { p.wand = w; p.wandT = 0; if (p.vy < 2.5) p.vy = Math.max(p.vy * .3, 1.5); ereignis.push('wand'); } }
  if (!p.boden && !p.wand && !p.seil && m > 0 && p.vy < 5) { // an Kanten hochziehen
    const k = stoesst(W, p.x + wx * .3, p.y, p.z + wz * .3, p.h); if (k && k.stoff !== 'glas' && k.stoff !== 'saft') { const d = k.b[1] - p.y; if (d > .45 && d < 1.5 && !stoesst(W, p.x + wx * .3, k.b[1] + .02, p.z + wz * .3, BEW.klein)) { p.vy = Math.sqrt(2 * BEW.schwer * (d + .2)); ereignis.push('griff'); } }
  }
  if (ein.hilfe && p.boden && !ein.ducken && m > .5 && tempo > 4) { // Handy: hüfthohe Hindernisse von selbst überspringen
    const k = stoesst(W, p.x + wx * .9, p.y + .05, p.z + wz * .9, .8); if (k && k.stoff !== 'glas' && k.stoff !== 'saft') { const d = k.b[1] - p.y; if (d > .45 && d < 1.25 && !stoesst(W, p.x + wx * .9, k.b[1] + .02, p.z + wz * .9, BEW.klein)) { p.vy = Math.sqrt(2 * BEW.schwer * (d + .25)); p.boden = false; p.seit = 9; ereignis.push('griff'); } }
  }
  if (p.puffer > 0) {
    if (p.wand) { const [nx, nz] = p.wand; p.vx += nx * BEW.wandAb; p.vz += nz * BEW.wandAb; p.vy = BEW.wandHoch; p.letzte = p.wand; p.wand = null; p.puffer = 0; ereignis.push('wandsprung'); }
    else if (p.boden || p.seit < BEW.kojote) { p.vy = BEW.sprung; if (p.rutscht && tempo > 1) { const f = Math.max(1, Math.min(17, tempo + 1.8) / tempo); p.vx *= f; p.vz *= f; p.vy += .7; ereignis.push('rutschsprung'); } p.boden = false; p.seit = 9; p.puffer = 0; p.rutscht = false; ereignis.push('sprung'); }
  }
  if (!p.wand) p.vy -= BEW.schwer * dt;
  if (p.seil && !p.seil.frei) {
    const dx = p.seil.x - p.x, dy = p.seil.y - p.y - 1.2, dz = p.seil.z - p.z, d = Math.hypot(dx, dy, dz) || 1, ux = dx / d, uy = dy / d, uz = dz / d;
    p.seil.l = Math.max(2, Math.min(p.seil.l, d) - BEW.seilKurz * dt); p.vx += ux * BEW.seilZug * dt; p.vy += uy * BEW.seilZug * dt; p.vz += uz * BEW.seilZug * dt;
    if (d > p.seil.l) { const v = p.vx * ux + p.vy * uy + p.vz * uz; if (v < 0) { p.vx -= ux * v; p.vy -= uy * v; p.vz -= uz * v; } }
  }
  if (p.rampe && p.boden) { const r = p.rampe, g = (r.h1 - r.h0) / (r.q ? r.z1 - r.z0 : r.x1 - r.x0), a = -g * (p.rutscht ? 20 : 5) * dt; if (p.rutscht || tempo > 2) { if (r.q) p.vz += a; else p.vx += a; } } // bergab gibt es Schwung, im Rutschen richtig viel
  const ges = Math.hypot(p.vx, p.vy, p.vz); if (ges > BEW.max) { const f = BEW.max / ges; p.vx *= f; p.vy *= f; p.vz *= f; }
  const vorher = p.boden, hoch = p.vy > 0; p.boden = schiebe(p, W, p.vx * dt, p.vy * dt, p.vz * dt) && !hoch;
  if (p.boden && !vorher) ereignis.push('landung');
  return ereignis;
}
