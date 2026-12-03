/* Pocketcraft · Texturen
   Alles wird beim Start gezeichnet, nichts wird geladen. 32 × 32 Texel je
   Fläche. Die Regeln, nach denen hier gemalt wird, sind die der Pixelkunst,
   nicht die des Rauschens: jedes Material hat eine feste Palette von fünf,
   sechs Tönen, und ein Wertfeld entscheidet nur, welcher Ton wohin kommt.
   Die Anteile der Töne sind vorgegeben (Rang-Normierung), deshalb sieht
   Stein immer nach Stein aus, egal was das Rauschen gerade würfelt.
   Jede Blocktextur ist nahtlos kachelbar — Rauschen und Zellen laufen über
   den Rand und kommen auf der anderen Seite wieder herein. */
'use strict';

const TS = 32;                       // Texel je Kante
const texNames = [];                 // Layer-Index → Name
const texData  = [];                 // Layer-Index → Uint8Array(RGBA)
const TEX = {};                      // Name → Layer-Index
const WATER_FRAMES = 1;                // ein Bild; der Shader lässt es fließen (vorher acht Einzelbilder)

function hex2rgb(h){ h = h.replace('#',''); return [parseInt(h.slice(0,2),16), parseInt(h.slice(2,4),16), parseInt(h.slice(4,6),16)]; }
const pal = (...hx) => hx.map(hex2rgb);
const hell = (c, f) => [c[0]*f, c[1]*f, c[2]*f];
const mischen = (a, b, t) => [lerp(a[0],b[0],t), lerp(a[1],b[1],t), lerp(a[2],b[2],t)];

/* 4×4-Bayer-Schwellen, zentriert um 0 */
const BAYER4 = [0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v => (v + .5)/16 - .5);
const bay = (x, y) => BAYER4[((y & 3) << 2) | (x & 3)];

/* ── Kachelbares Rauschen ──────────────────────────────────────────── */
function h2(x, y, s){
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(s | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Wertrauschen mit cx × cy Gitterzellen über die ganze Kachel */
function vnoise(x, y, cx, cy, s){
  const u = x*cx/TS, v = y*cy/TS, ix = Math.floor(u), iy = Math.floor(v);
  const fx = u - ix, fy = v - iy, sx = fx*fx*(3 - 2*fx), sy = fy*fy*(3 - 2*fy);
  const x0 = ((ix % cx) + cx) % cx, y0 = ((iy % cy) + cy) % cy;
  const x1 = x0 + 1 === cx ? 0 : x0 + 1, y1 = y0 + 1 === cy ? 0 : y0 + 1;
  const a = h2(x0, y0, s), b = h2(x1, y0, s), c = h2(x0, y1, s), d = h2(x1, y1, s);
  return a + (b - a)*sx + (c - a)*sy + (a - b - c + d)*sx*sy;
}
function fbm(x, y, cx, cy, s, okt = 3, gain = .5){
  let a = 1, n = 0, t = 0;
  for(let o = 0; o < okt; o++){ t += a*vnoise(x, y, cx << o, cy << o, s + o*101); n += a; a *= gain; }
  return t / n;
}
/** Zellen (Voronoi), nx × ny, über den Rand hinweg */
function zellen(x, y, nx, ny, s, jit = .9){
  const cw = TS/nx, ch = TS/ny;
  const ci = Math.floor(x/cw), cj = Math.floor(y/ch);
  let d1 = 1e9, d2 = 1e9, id = 0, px = 0, py = 0;
  for(let j = cj-1; j <= cj+1; j++) for(let i = ci-1; i <= ci+1; i++){
    const ii = ((i % nx) + nx) % nx, jj = ((j % ny) + ny) % ny;
    const qx = (i + .5 + (h2(ii, jj, s) - .5)*jit)*cw, qy = (j + .5 + (h2(ii, jj, s+7) - .5)*jit)*ch;
    const d = Math.hypot(x + .5 - qx, y + .5 - qy);
    if(d < d1){ d2 = d1; d1 = d; id = jj*nx + ii; px = qx; py = qy; }
    else if(d < d2) d2 = d;
  }
  return { d1, d2, id, px, py, zufall: h2(id, 3, s + 13) };
}

/* ── Leinwand ──────────────────────────────────────────────────────── */
const _w = v => ((v % TS) + TS) % TS;
class Pix{
  constructor(seed){ this.d = new Uint8Array(TS*TS*4); this.r = mulberry32(seed); this.s = seed >>> 0; }
  /** setzen mit Umlauf — so bleiben Muster kachelbar */
  put(x, y, c, a = 255){
    const i = (_w(Math.floor(x))*1 + _w(Math.floor(y))*TS)*4;
    this.d[i] = clamp(c[0], 0, 255); this.d[i+1] = clamp(c[1], 0, 255); this.d[i+2] = clamp(c[2], 0, 255); this.d[i+3] = a;
  }
  /** setzen ohne Umlauf — für Sprites */
  set(x, y, c, a = 255){ if(x < 0 || y < 0 || x >= TS || y >= TS) return; this.put(x, y, c, a); }
  get(x, y){ const i = (_w(x) + _w(y)*TS)*4; return [this.d[i], this.d[i+1], this.d[i+2], this.d[i+3]]; }
  alpha(x, y){ return this.d[(_w(x) + _w(y)*TS)*4 + 3]; }
  rect(x0, y0, w, h, c, a = 255){ for(let y = y0; y < y0+h; y++) for(let x = x0; x < x0+w; x++) this.put(x, y, c, a); }
  /** Helligkeit eines Pixels verändern */
  tone(x, y, f){ const c = this.get(x, y); if(c[3]) this.put(x, y, hell(c, f), c[3]); }
  klar(){ this.d.fill(0); return this; }
  /**
   * Fläche aus einem Wertfeld. Die Werte werden nach Rang geordnet, dann
   * bekommt jeder Paletten-Ton seinen festen Anteil der Fläche. Bayer-
   * Schwellen weichen die Grenzen zwischen zwei Tönen pixelweise auf.
   */
  fuell(fn, P, anteile, dith = .5, a = 255){
    const N = TS*TS, v = new Float32Array(N);
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++) v[y*TS + x] = fn(x, y);
    const sorted = Float32Array.from(v).sort();
    const k = P.length;
    const ant = anteile || new Array(k).fill(1);
    const summe = ant.reduce((s, t) => s + t, 0);
    const cum = []; let acc = 0; for(const t of ant){ acc += t/summe; cum.push(acc); }
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      const val = v[y*TS + x];
      let lo = 0, hi = N;
      while(lo < hi){ const m = (lo + hi) >> 1; if(sorted[m] <= val) lo = m + 1; else hi = m; }
      const r = lo/N + bay(x, y)*dith/k;
      let i = 0; while(i < k-1 && r > cum[i]) i++;
      this.put(x, y, P[i], a);
    }
    return this;
  }
  /** Wert 0…1 direkt auf eine Palette */
  quant(x, y, val, P, dith = .5, a = 255){
    const k = P.length;
    const i = clamp(Math.floor(val*k + bay(x, y)*dith), 0, k-1);
    this.put(x, y, P[i], a);
  }
  /** Zufallsweg — Risse, Maserung */
  weg(x, y, n, dx, dy, c, a = 255, streu = .35){
    for(let i = 0; i < n; i++){
      this.put(x, y, c, a);
      if(this.r() < streu){ if(Math.abs(dx) > Math.abs(dy)) y += this.r() < .5 ? -1 : 1; else x += this.r() < .5 ? -1 : 1; }
      else { x += dx; y += dy; }
    }
  }
}

/* Vorlagen (vorlage.js, von werkzeug/pp-texturen.py): Bilder nach Art des
   Vorbilds, die an Stelle der hier gemalten treten. Je Bild Breite, Höhe,
   Zahl der Farben, die Farben, dann je Pixel eine Nummer (bei 0 Farben roh
   RGBA). Vergrößert wird ohne Glätten, so bleiben die Pixel scharf. Was es
   dort nicht gibt (die Spielerfigur), bleibt gemalt. */
const _B64 = new Uint8Array(128);
'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'.split('').forEach((c, i) => { _B64[c.charCodeAt(0)] = i; });
function b64Bytes(s){
  const pad = s.endsWith('==') ? 2 : s.endsWith('=') ? 1 : 0, out = new Uint8Array(s.length/4*3 - pad);
  for(let i = 0, j = 0; i < s.length; i += 4){
    const v = _B64[s.charCodeAt(i)] << 18 | _B64[s.charCodeAt(i+1)] << 12 | _B64[s.charCodeAt(i+2)] << 6 | _B64[s.charCodeAt(i+3)];
    for(const b of [v >> 16, v >> 8, v]) if(j < out.length) out[j++] = b & 255;
  }
  return out;
}
function vorlageMalen(p, s){
  const d = b64Bytes(s), w = d[0], h = d[1], n = d[2], basis = 3 + n*4;
  for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
    const q = ((y*h/TS) | 0)*w + ((x*w/TS) | 0);
    const k = n ? 3 + d[basis + q]*4 : 3 + q*4;
    p.put(x, y, [d[k], d[k+1], d[k+2]], d[k+3]);
  }
}
function addTex(name, fn, seed){
  const p = new Pix(seed !== undefined ? seed : hashStr(name));
  const v = typeof VORLAGE !== 'undefined' ? VORLAGE[name] : undefined;
  if(v) vorlageMalen(p, v); else fn(p);
  ausbluten(p.d);
  TEX[name] = texNames.length; texNames.push(name); texData.push(p.d);
  return TEX[name];
}
/**
 * Durchsichtige Texel bekommen die Farbe ihrer Nachbarn. Sonst mischen die
 * Mipmaps Schwarz in jede Kante: Grashalme, Laub und Blumen bekämen aus der
 * Entfernung dunkle Säume, und Kreuzflächen, die man genau von der Kante
 * sieht, zögen schwarze Striche durchs Bild.
 */
function ausbluten(d){
  const N = TS*TS, bekannt = new Uint8Array(N);
  let rest = [];
  for(let i = 0; i < N; i++){ if(d[i*4+3]) bekannt[i] = 1; else rest.push(i); }
  if(!rest.length || rest.length === N) return;
  const NB = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]];
  while(rest.length){
    const neu = [], setzen = [];
    for(const i of rest){
      const x = i % TS, y = (i / TS) | 0;
      let r = 0, g = 0, b = 0, n = 0;
      for(const [dx, dy] of NB){
        const xx = x + dx, yy = y + dy;
        if(xx < 0 || yy < 0 || xx >= TS || yy >= TS || !bekannt[yy*TS + xx]) continue;
        const j = (yy*TS + xx)*4;
        r += d[j]; g += d[j+1]; b += d[j+2]; n++;
      }
      if(n) setzen.push(i, r/n, g/n, b/n); else neu.push(i);
    }
    if(!setzen.length) break;
    for(let k = 0; k < setzen.length; k += 4){
      const i = setzen[k]; d[i*4] = setzen[k+1]; d[i*4+1] = setzen[k+2]; d[i*4+2] = setzen[k+3]; bekannt[i] = 1;
    }
    rest = neu;
  }
}

/* ── Paletten (dunkel → hell) ──────────────────────────────────────── */
const PAL = {
  stein:   pal('#54555b','#63646a','#727379','#818288','#909197','#a1a2a7'),
  fuge:    pal('#34353a','#3f4045'),
  erde:    pal('#47301f','#573b26','#67472d','#775335','#855e3d','#936b46'),
  gras:    pal('#3b6a26','#467829','#51862f','#5c9335','#68a03c','#78ae47'),
  sand:    pal('#bda46c','#c9b279','#d4bf86','#ddc991','#e6d49d','#efdfae'),
  kies:    pal('#4d4946','#605b57','#736d68','#878079','#9b948d','#aea8a1'),
  rinde:   pal('#2c2012','#3a2a17','#48351d','#574124','#664c2b','#735733'),
  kern:    pal('#80603a','#8f6d42','#9e7b4b','#ad8955','#bb9760','#c8a56c'),
  brett:   pal('#654727','#74532e','#836035','#926d3d','#a17a45','#b0884f'),
  laub:    pal('#1b3f12','#244f18','#2e5f1e','#387025','#43812c','#529336'),
  wasser:  pal('#19468a','#1f539c','#2661ad','#2e6fbc','#3a80ca','#5596d6','#86b9e8'),
  urstein: pal('#121214','#222226','#34353a','#484950','#5e5f66'),
  sandst:  pal('#b39a60','#c1a86d','#cdb57a','#d7c086','#e0cb93','#e9d6a2'),
  schnee:  pal('#c6d3e2','#d4dfec','#e0e9f3','#eaf1f8','#f5f9fd'),
  kaktus:  pal('#1c4418','#27581f','#326c27','#3e7f30','#4c923b'),
  kohle:   pal('#0f0f11','#1d1d21','#2d2e33','#44454d','#6c6e7a'),
  eisenerz:pal('#6a4630','#946446','#bd865e','#d8a582','#edc9a6'),
  golderz: pal('#76560b','#ae820f','#dcab1f','#f3cf46','#fff09c'),
  diaerz:  pal('#0e5b5c','#158688','#2bb5b3','#5fdcd8','#c6fff8'),
  lapis:   pal('#0b1a5e','#14298c','#1f3cbc','#3a5ee0','#8fa8ff'),
  ofen:    pal('#48494e','#56575c','#64656a','#727378','#818287','#909196'),
};

/* ── Wiederverwendbare Maler ───────────────────────────────────────── */
function malStein(p, s, P = PAL.stein){
  // flache, leicht waagerechte Schlieren, dazu feine Körnung
  p.fuell((x, y) => .62*fbm(x, y, 2, 5, s, 3) + .38*fbm(x, y, 8, 8, s+50, 2), P, [5,14,28,29,17,7], .55);
  // ein paar Haarrisse im dunkelsten Ton
  for(let i = 0; i < 3; i++){
    const x = (p.r()*TS)|0, y = (p.r()*TS)|0;
    p.weg(x, y, 4 + (p.r()*6|0), p.r() < .5 ? 1 : -1, 0, P[0], 255, .45);
  }
  // helle Einschlüsse mit Schlagschatten
  for(let i = 0; i < 5; i++){
    const x = (p.r()*TS)|0, y = (p.r()*TS)|0;
    p.put(x, y, P[P.length-1]); p.put(x+1, y+1, P[1]);
  }
}
function malErde(p, s){
  const P = PAL.erde;
  p.fuell((x, y) => .7*fbm(x, y, 4, 4, s, 3) + .3*vnoise(x, y, 16, 16, s+9), P, [5,14,30,30,15,6], .6);
  // Kiesel: hell mit dunkler Unterkante
  for(let i = 0; i < 7; i++){
    const x = (p.r()*TS)|0, y = (p.r()*TS)|0, g = p.r() < .5;
    const c = g ? [138,124,108] : [150,112,78];
    p.put(x, y, c); if(p.r() < .6) p.put(x+1, y, hell(c, .9));
    p.put(x, y+1, P[0]); p.put(x+1, y+1, P[0]);
  }
  // dunkle Krümel
  for(let i = 0; i < 10; i++) p.put(p.r()*TS, p.r()*TS, P[0]);
}
function malGrasOben(p, s){
  const P = PAL.gras;
  p.fuell((x, y) => .65*fbm(x, y, 4, 4, s, 3) + .35*vnoise(x, y, 16, 16, s+5), P, [6,16,28,27,16,7], .7);
  // Halme: kurze Striche, oben heller als unten
  for(let i = 0; i < 90; i++){
    const x = p.r()*TS, y = p.r()*TS, l = 2 + (p.r()*2|0);
    const hi = 3 + (p.r()*3|0);
    const sch = p.r() < .5 ? 0 : (p.r() < .5 ? 1 : -1);
    for(let k = 0; k < l; k++) p.put(x + (k === l-1 ? sch : 0), y - k, P[Math.min(5, hi - (l-1-k) + (k === l-1 ? 1 : 0))]);
    p.put(x, y + 1, P[1]);
  }
}
function malBretter(p, s, P = PAL.brett, fugen = true){
  for(let b = 0; b < 4; b++){
    const ton = (h2(b, 1, s) - .5)*.18;
    const stoss = (b*13 + 5 + (h2(b, 2, s)*6|0)) % TS;
    for(let yy = 0; yy < 8; yy++){
      const y = b*8 + yy;
      for(let x = 0; x < TS; x++){
        let v = .55 + ton + (fbm(x, y, 2, 16, s + b*31, 3) - .5)*.9;
        if(yy === 0) v += .22;               // Lichtkante oben
        if(yy === 6) v -= .12;
        let c;
        if(yy === 7) c = P[0];                // Fuge
        else if(fugen && x === stoss) c = P[0];
        else if(fugen && x === (stoss + 1) % TS) c = P[Math.min(P.length-1, 4)];
        else { p.quant(x, y, v, P, .55); continue; }
        p.put(x, y, c);
      }
    }
    // Nagelköpfe neben dem Stoß
    if(fugen){ p.put(stoss - 2, b*8 + 2, P[0]); p.put(stoss - 2, b*8 + 4, P[0]); p.put(stoss + 3, b*8 + 3, P[0]); }
  }
}
function malRinde(p, s, P = PAL.rinde){
  const rippe = x => .5 + .5*Math.sin((x/TS)*TAU*5 + vnoise(x, 0, 8, 1, s+3)*5);
  p.fuell((x, y) => .5*rippe(x) + .5*fbm(x, y, 8, 2, s, 3), P, [8,16,26,26,17,7], .5);
  // tiefe Längsrisse
  for(let i = 0; i < 6; i++){
    let x = (p.r()*TS)|0; const y0 = (p.r()*TS)|0, l = 6 + (p.r()*14|0);
    for(let k = 0; k < l; k++){ p.put(x, y0 + k, P[0]); p.put(x + 1, y0 + k, P[1]); if(p.r() < .18) x += p.r() < .5 ? -1 : 1; }
  }
}
/** Zellen mit Fase: helle Kante oben links, Schatten unten rechts */
function malZellen(p, s, nx, ny, farbeFn, fuge, fugenBreite = 1.3, fase = 3.2, dith = .5){
  for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
    const z = zellen(x, y, nx, ny, s);
    const kante = z.d2 - z.d1;
    if(kante < fugenBreite){ p.put(x, y, fuge); continue; }
    const dx = x + .5 - z.px, dy = y + .5 - z.py, l = Math.hypot(dx, dy) || 1;
    const nahe = 1 - clamp((kante - fugenBreite)/fase, 0, 1);
    const licht = (-dx - dy)/l*.7071;
    const r = farbeFn(z, x, y);            // { P, v }
    p.quant(x, y, r.v + licht*(.18 + .34*nahe) + (vnoise(x, y, 16, 16, s + 77) - .5)*.12, r.P, dith);
  }
}
/** Erzklumpen auf Stein */
function malErz(p, s, P, haufen = 4){
  malStein(p, s);
  for(let h = 0; h < haufen; h++){
    const cx = p.r()*TS, cy = p.r()*TS;
    const n = 3 + (p.r()*3|0);
    for(let k = 0; k < n; k++){
      const bx = Math.round(cx + (p.r() - .5)*9), by = Math.round(cy + (p.r() - .5)*9);
      const w = 2 + (p.r()*2|0), hh = 2 + (p.r()*2|0);
      for(let yy = -1; yy <= hh; yy++) for(let xx = -1; xx <= w; xx++){
        const rand = xx < 0 || yy < 0 || xx >= w || yy >= hh;
        const ecke = (xx < 0 || xx >= w) && (yy < 0 || yy >= hh);
        if(ecke) continue;
        if(rand){ if(yy >= hh || xx >= w) p.put(bx + xx, by + yy, P[0]); continue; }
        const i = (xx === 0 && yy === 0) ? 4 : (xx === w-1 || yy === hh-1 ? 1 : (p.r() < .5 ? 2 : 3));
        p.put(bx + xx, by + yy, P[i]);
      }
    }
  }
}
/** Wolle: Grund aus Rauschen, darauf kleine Locken mit Licht und Schatten */
function malWolle(p, P, s){
  p.fuell((x, y) => .6*fbm(x, y, 8, 8, s, 2) + .4*vnoise(x, y, 16, 16, s + 3), P, [6,20,34,28,12], .7);
  for(let i = 0; i < 70; i++){
    const cx = p.r()*TS, cy = p.r()*TS;
    const pts = [[0,0],[1,0],[0,1],[1,1],[-1,0],[2,1]];
    for(const [dx, dy] of pts){
      const k = dx <= 0 && dy === 0 ? 4 : (dx >= 1 && dy === 1 ? 1 : 3);
      p.put(cx + dx, cy + dy, P[k]);
    }
  }
}
/** Metallplatte für Speicherblöcke */
function malPlatte(p, P, s){
  for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
    let v = .5 + (fbm(x, y, 1, 16, s, 2) - .5)*.35;
    const r = Math.min(x, y, TS-1-x, TS-1-y);
    if(r === 0) { p.put(x, y, P[x === 0 || y === 0 ? 3 : 0]); continue; }
    if(r === 1) v += (x === 1 || y === 1) ? .35 : -.35;
    if(r === 5 || r === 6){ v += (Math.min(x, y) === r) ? -.28 : .2; }
    p.quant(x, y, v, P, .6);
  }
  for(const [x, y] of [[3,3],[27,3],[3,27],[27,27]]){ p.rect(x, y, 2, 2, P[4]); p.put(x+1, y+1, P[1]); p.put(x+2, y+2, P[0]); }
}

/* ── Sprites: Formen auf Lagen, dann Kanten-Schattierung und Umriss ── */
class Skizze{
  constructor(p){ this.p = p; this.lagen = []; }
  lage(P, o = {}){ const L = Object.assign({ m: new Uint8Array(TS*TS), P, glanz: [], muster: null, kante: false }, o); this.lagen.push(L); return L; }
  static M(L, x, y){ return x >= 0 && y >= 0 && x < TS && y < TS && L.m[y*TS + x] === 1; }
  punkt(L, x, y, an = 1){ x |= 0; y |= 0; if(x >= 0 && y >= 0 && x < TS && y < TS) L.m[y*TS + x] = an; }
  rechteck(L, x, y, w, h){ for(let j = y; j < y+h; j++) for(let i = x; i < x+w; i++) this.punkt(L, i, j); }
  oval(L, cx, cy, rx, ry, an = 1){
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      const dx = (x + .5 - cx)/rx, dy = (y + .5 - cy)/ry;
      if(dx*dx + dy*dy <= 1) this.punkt(L, x, y, an);
    }
  }
  poly(L, pts, an = 1){
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      const px = x + .5, py = y + .5; let inn = false;
      for(let i = 0, j = pts.length-1; i < pts.length; j = i++){
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if(((yi > py) !== (yj > py)) && px < (xj - xi)*(py - yi)/(yj - yi) + xi) inn = !inn;
      }
      if(inn) this.punkt(L, x, y, an);
    }
  }
  /** Strich entlang einer Punktfolge, Radius von r0 nach r1 */
  strich(L, pts, r0, r1 = r0, an = 1){
    const seg = []; let ges = 0;
    for(let i = 0; i < pts.length-1; i++){ const l = Math.hypot(pts[i+1][0]-pts[i][0], pts[i+1][1]-pts[i][1]); seg.push([ges, l]); ges += l; }
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      const px = x + .5, py = y + .5;
      for(let i = 0; i < seg.length; i++){
        const [ax, ay] = pts[i], [bx, by] = pts[i+1], [s0, l] = seg[i];
        const t = l ? clamp(((px-ax)*(bx-ax) + (py-ay)*(by-ay))/(l*l), 0, 1) : 0;
        const d = Math.hypot(px - (ax + (bx-ax)*t), py - (ay + (by-ay)*t));
        const r = lerp(r0, r1, ges ? (s0 + t*l)/ges : 0);
        if(d <= r){ this.punkt(L, x, y, an); break; }
      }
    }
  }
  loesch(L, fn){ for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++) if(fn(x, y)) L.m[y*TS + x] = 0; }
  fertig(umriss = false){
    const p = this.p;
    const wer = new Int8Array(TS*TS).fill(-1);
    this.lagen.forEach((L, li) => {
      const M = (x, y) => Skizze.M(L, x, y);
      for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
        if(!M(x, y)) continue;
        let i = 2;
        if(!M(x-1, y) || !M(x, y-1)) i = 3;
        else if(!M(x+1, y) || !M(x, y+1)) i = 1;
        else if(!M(x+1, y+1)) i = 1;
        if(L.muster) i = clamp(i + L.muster(x, y, i), 1, L.P.length-1);
        p.put(x, y, L.P[i]); wer[y*TS + x] = li;
      }
      // Trennlinie gegen darunterliegende Lagen
      if(L.kante) for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
        if(M(x, y) || wer[y*TS + x] < 0 || wer[y*TS + x] === li) continue;
        if(M(x-1, y) || M(x+1, y) || M(x, y-1) || M(x, y+1)) p.put(x, y, L.P[1]);
      }
      for(const [x, y, k] of L.glanz) if(M(x, y)) p.put(x, y, L.P[k !== undefined ? k : L.P.length-1]);
    });
    if(!umriss) return;
    const d = p.d, neu = [];
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      if(d[(y*TS + x)*4 + 3]) continue;
      let q = -1;
      for(const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const xx = x + dx, yy = y + dy;
        if(xx < 0 || yy < 0 || xx >= TS || yy >= TS) continue;
        if(wer[yy*TS + xx] >= 0){ q = wer[yy*TS + xx]; break; }
      }
      if(q >= 0) neu.push([x, y, this.lagen[q].P[0]]);
    }
    for(const [x, y, c] of neu) p.put(x, y, c);
  }
}
function sprite(name, fn){ return addTex(name, p => { const S = new Skizze(p); fn(S, p); S.fertig(); }); }
/** ein fertiges Bild umfärben: was trifft(r, g, b) erfüllt, bekommt die Farbe
    ziel, so hell, wie es vorher war (gemessen am Rot, 180 = die Farbe selbst) */
function umfaerben(p, quelle, trifft, ziel){
  for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
    const i = (y*TS + x)*4, r = quelle[i], g = quelle[i+1], b = quelle[i+2], a = quelle[i+3];
    if(a && trifft(r, g, b)){ const k = r/180; p.put(x, y, ziel.map(c => Math.min(255, Math.round(c*k))), a); }
    else p.put(x, y, [r, g, b], a);
  }
}
const istRot = (r, g, b) => r > g*1.6 && r > b*1.4;

/* ── Die Welt ──────────────────────────────────────────────────────── */
function buildTextures(){
  /* — Böden und Gestein — */
  addTex('stone', p => malStein(p, 11));
  addTex('cobble', p => {
    const P = PAL.stein;
    malZellen(p, 21, 4, 4, z => ({ P, v: .3 + z.zufall*.45 }), PAL.fuge[0], 1.25, 3.4);
    // Moos- und Schmutzkörnchen in den Fugen
    for(let i = 0; i < 14; i++) p.tone(p.r()*TS, p.r()*TS, .82);
  });
  addTex('dirt', p => malErde(p, 31));
  addTex('grass_top', p => malGrasOben(p, 41));
  addTex('grass_side', p => {
    malErde(p, 31);
    const P = PAL.gras;
    for(let x = 0; x < TS; x++){
      let tief = 6 + Math.round((vnoise(x, 0, 8, 1, 43) - .5)*4);
      if(h2(x, 5, 44) < .22) tief += 2 + (h2(x, 6, 44)*4|0);    // herabhängende Halme
      for(let y = 0; y < tief; y++){
        let i = y === 0 ? 5 : (y < 2 ? 4 : (y >= tief-1 ? 1 : (y >= tief-2 ? 2 : 3)));
        if(h2(x, y, 45) < .18) i = Math.max(1, i - 1);
        p.put(x, y, P[i]);
      }
      p.tone(x, tief, .72);                                          // Schatten unter der Grasnarbe
    }
  });
  // Grasblock unter Schnee: oben ein weißer Saum statt der Halme
  addTex('grass_side_snow', p => {
    malErde(p, 31);
    const P = PAL.schnee;
    for(let x = 0; x < TS; x++){
      let tief = 5 + Math.round((vnoise(x, 0, 8, 1, 47) - .5)*3);
      if(h2(x, 5, 48) < .18) tief += 1 + (h2(x, 6, 48)*2|0);
      for(let y = 0; y < tief; y++) p.put(x, y, P[y === 0 ? 4 : (y >= tief-1 ? 1 : (h2(x, y, 49) < .2 ? 2 : 3))]);
      p.tone(x, tief, .78);
    }
  });
  addTex('sand', p => {
    const P = PAL.sand;
    p.fuell((x, y) => .6*fbm(x, y, 8, 8, 51, 2) + .4*vnoise(x, y, 16, 16, 52), P, [4,13,31,31,15,6], .9);
    for(let i = 0; i < 12; i++) p.put(p.r()*TS, p.r()*TS, P[0]);
    for(let i = 0; i < 8; i++) p.put(p.r()*TS, p.r()*TS, [250,244,222]);
  });
  addTex('gravel', p => {
    const G = [PAL.kies, pal('#4a4038','#5c5047','#6f6157','#827367','#958578','#a8988b'), PAL.stein];
    malZellen(p, 61, 6, 6, z => ({ P: G[(z.zufall*3)|0], v: .25 + h2(z.id, 9, 61)*.5 }), [52,48,45], 1.0, 2.2);
  });
  addTex('bedrock', p => {
    const P = PAL.urstein;
    malZellen(p, 71, 5, 5, z => ({ P, v: .15 + z.zufall*.75 }), [10,10,12], 1.1, 2.6, .7);
  });
  addTex('sandstone', p => {
    const P = PAL.sandst;
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      let v = .45 + (fbm(x, y, 1, 8, 81, 3) - .5)*.8;
      if(y < 4) v = .78 + (vnoise(x, y, 8, 8, 82) - .5)*.3;           // Kappe
      if(y === 3) v = .28;
      if(y === 4) v -= .2;
      if(y > 27) v = .3 + (vnoise(x, y, 8, 8, 83) - .5)*.3;           // Fuß
      if(y === 28) v = .88;
      if(y === 15 || y === 22) v -= .22;                               // Schichtlinien
      p.quant(x, y, v, P, .55);
    }
  });
  addTex('sandstone_top', p => {
    const P = PAL.sandst;
    p.fuell((x, y) => fbm(x, y, 4, 4, 85, 3), P, [3,12,30,32,17,6], .8);
    for(let i = 0; i < 10; i++) p.put(p.r()*TS, p.r()*TS, P[0]);
  });
  addTex('snow', p => {
    const P = PAL.schnee;
    p.fuell((x, y) => fbm(x, y, 4, 4, 91, 3), P, [6,18,34,30,12], .8);
    for(let i = 0; i < 9; i++) p.put(p.r()*TS, p.r()*TS, [255,255,255]);
  });
  addTex('stonebrick', p => {
    const P = PAL.stein;
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      const reihe = y >> 3, yy = y & 7, off = (reihe & 1) ? 8 : 0, xx = (x + off) & 15;
      if(yy === 7 || xx === 15){ p.put(x, y, PAL.fuge[0]); continue; }
      const stein = reihe*2 + (((x + off) >> 4) & 1);
      let v = .42 + (h2(stein, 1, 99) - .5)*.2 + (fbm(x, y, 8, 8, 98, 2) - .5)*.35;
      if(yy === 0 || xx === 0) v += .3;
      if(yy === 6 || xx === 14) v -= .3;
      p.quant(x, y, v, P, .5);
    }
    // zwei Steine haben einen Sprung
    p.weg(5, 18, 7, 1, 1, P[0], 255, .3); p.weg(21, 3, 5, 1, 0, P[0], 255, .5);
  });

  /* — Holz und Laub — */
  addTex('log_side', p => malRinde(p, 101));
  const stammOben = (R, K) => p => {
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      const dx = x + .5 - 16, dy = y + .5 - 16;
      const q = Math.max(Math.abs(dx), Math.abs(dy));
      if(q > 13.2){ p.quant(x, y, .35 + (vnoise(x, y, 16, 16, 102) - .5)*.7 + (q > 15 ? -.2 : .1), R, .6); continue; }
      const r = Math.hypot(dx, dy) + (fbm(x, y, 4, 4, 103, 2) - .5)*2.2;
      const ring = .5 + .5*Math.cos(r*1.9);
      let v = .35 + ring*.45 + (vnoise(x, y, 16, 16, 104) - .5)*.15;
      if(q > 12.2) v -= .3;
      if(r < 1.6) v = .08;
      p.quant(x, y, v, K, .45);
    }
  };
  addTex('log_top', stammOben(PAL.rinde, PAL.kern));
  addTex('planks', p => malBretter(p, 111));
  /* — Fichte: dunkle Rinde, rötlicher Kern, Nadeln in Blaugrün — */
  const FICHTE = pal('#1c140c','#261b10','#302215','#3a2a1a','#44321f','#4f3a25');
  addTex('fichte_side', p => malRinde(p, 131, FICHTE));
  addTex('fichte_top', stammOben(FICHTE, pal('#6e4a2a','#7c5532','#8a603a','#986b43','#a5774c','#b28356')));
  addTex('fichtennadeln', p => {
    const N = pal('#0d261c','#123224','#183d2c','#1f4934','#27563d','#306447');
    p.fuell((x, y) => fbm(x, y, 4, 4, 141, 2), [N[0], N[1], N[2]], [35,45,20], .6);
    // Nadeln: kurze schräge Striche, oben hell
    for(let i = 0; i < 140; i++){
      const x0 = p.r()*TS, y0 = p.r()*TS, t = 2 + (p.r()*4 | 0), d = p.r() < .5 ? 1 : -1;
      for(let k = 0; k < 3; k++) p.put(x0 + k*d, y0 + k, N[clamp(t + (k === 0 ? 1 : 0), 1, 5)]);
    }
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++)
      if(fbm(x, y, 8, 8, 145, 2) < .3 && h2(x, y, 146) < .7) p.put(x, y, [0,0,0], 0);
  });
  addTex('leaves', p => {
    const P = PAL.laub;
    p.fuell((x, y) => fbm(x, y, 4, 4, 121, 2), [P[0], P[1], P[2]], [30,45,25], .6);
    // Blätter: kleine Ovale, oben links hell, unten rechts dunkel
    for(let i = 0; i < 120; i++){
      const cx = p.r()*TS, cy = p.r()*TS, t = 2 + (p.r()*3|0);
      const w = p.r() < .5;
      for(let yy = -1; yy <= 1; yy++) for(let xx = -1; xx <= (w ? 2 : 1); xx++){
        if(Math.abs(xx) + Math.abs(yy) > 2) continue;
        const i2 = (xx < 0 || yy < 0) ? t+1 : ((xx > 0 && yy > 0) ? t-1 : t);
        p.put(cx + xx, cy + yy, P[clamp(i2, 1, 5)]);
      }
    }
    // Löcher, durch die man den Himmel sieht
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++)
      if(fbm(x, y, 8, 8, 125, 2) < .31 && h2(x, y, 126) < .75) p.put(x, y, [0,0,0], 0);
  });
  addTex('glass', p => {
    p.klar();
    const R = [214,236,244], D = [140,178,194];
    for(let i = 0; i < TS; i++){ p.put(i, 0, R, 235); p.put(0, i, R, 235); p.put(i, TS-1, D, 235); p.put(TS-1, i, D, 235); }
    for(let i = 1; i < TS-1; i++){ p.put(i, 1, R, 120); p.put(1, i, R, 120); }
    // Glanzlinien schräg
    for(let k = 0; k < 7; k++){ p.put(5 + k, 12 - k, [240,250,255], 190); p.put(6 + k, 12 - k, [240,250,255], 120); }
    for(let k = 0; k < 4; k++) p.put(9 + k, 14 - k, [240,250,255], 150);
    for(let k = 0; k < 5; k++) p.put(20 + k, 27 - k, [240,250,255], 140);
  });
  for(let f = 0; f < WATER_FRAMES; f++){
    addTex('water' + f, p => {
      const P = PAL.wasser, t = f/WATER_FRAMES, sh = t*TS;
      for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
        const a = fbm(x + sh, y, 4, 4, 131, 2);
        const b = fbm(x - sh*.5, y + sh, 4, 4, 137, 2);      // läuft genau eine Kachel pro Umlauf
        const w = Math.sin((x + y*.5)/TS*TAU*2 + t*TAU);
        let v = .18 + .5*(a*.55 + b*.45) + w*.08;
        if(a > .64 && b > .52) v += .3;                          // Schaumkronen
        p.quant(x, y, v, P, .5, 188);
      }
    }, 1300 + f);
  }
  addTex('cactus_side', p => {
    const P = PAL.kaktus;
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      const rip = (x - 1) % 6;
      let v = .55 + (fbm(x, y, 4, 8, 141, 2) - .5)*.4;
      if(rip === 0) v = .12; else if(rip === 1) v += .25; else if(rip === 4) v -= .12;
      if(x === 0 || x === TS-1) v = .02;
      p.quant(x, y, v, P, .4);
    }
    for(let y = 3; y < TS; y += 6) for(let x = 1; x < TS; x += 6){
      const yy = y + ((x/6|0) % 2)*3;
      p.put(x, yy, [232,226,168]); p.put(x, yy + 1, P[0]);
    }
  });
  addTex('cactus_top', p => {
    const P = PAL.kaktus;
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      const dx = x + .5 - 16, dy = y + .5 - 16, r = Math.hypot(dx, dy), w = Math.atan2(dy, dx);
      let v = .45 + .25*Math.cos(w*8) * clamp(r/12, 0, 1) + (vnoise(x, y, 8, 8, 143) - .5)*.2;
      if(Math.min(x, y, TS-1-x, TS-1-y) < 1) v = .02;
      if(r < 4) v = .85 - r*.08;
      p.quant(x, y, v, P, .4);
    }
  });

  /* — Erze — */
  addTex('coal_ore', p => malErz(p, 151, PAL.kohle, 4));
  addTex('iron_ore', p => malErz(p, 152, PAL.eisenerz, 4));
  addTex('gold_ore', p => malErz(p, 153, PAL.golderz, 3));
  addTex('diamond_ore', p => malErz(p, 154, PAL.diaerz, 3));
  addTex('lapis_erz', p => malErz(p, 157, PAL.lapis, 5));

  /* — Speicherblöcke — */
  /* — Kürbis: gerippt, oben ein Stiel; geschnitzt mit Dreiecksaugen und Zahnlücken — */
  const KUERBIS = pal('#7e3606','#a44c0a','#c46212','#dc781a','#ec902a','#f8ae46');
  const kuerbisSeite = p => {
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      const rip = (x + 3) % 8, rille = rip === 0 ? -.42 : rip === 1 ? -.16 : rip === 7 ? .08 : 0;
      const bauch = Math.sin((rip + .5)/8*Math.PI)*.2;
      let v = .44 + bauch + rille + (fbm(x, y, 4, 8, 391, 2) - .5)*.24 - Math.abs(y - 15.5)/15.5*.12;
      if(y === 0 || y === TS - 1) v -= .18;
      p.quant(x, y, clamp(v, 0, .99), KUERBIS, .5);
    }
  };
  addTex('kuerbis', kuerbisSeite);
  addTex('kuerbis_oben', p => {
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      const dx = x + .5 - 16, dy = y + .5 - 16, r = Math.hypot(dx, dy), rip = ((Math.atan2(dy, dx)/TAU*8) % 1 + 1) % 1;
      const v = .5 + Math.sin(rip*Math.PI)*.2 - (rip < .07 || rip > .93 ? .34 : 0) + (fbm(x, y, 8, 8, 392, 2) - .5)*.2 - r/22*.16;
      p.quant(x, y, clamp(v, 0, .99), KUERBIS, .5);
    }
    const ST = pal('#34420f','#4c621a','#668226','#84a236');
    for(let y = 13; y < 19; y++) for(let x = 13; x < 19; x++){
      if((x === 13 || x === 18) && (y === 13 || y === 18)) continue;
      p.quant(x, y, clamp(.35 + (x < 16 && y < 16 ? .3 : 0) + (h2(x, y, 393) - .5)*.2, 0, .99), ST, .4);
    }
  });
  addTex('kuerbis_gesicht', p => {
    kuerbisSeite(p);
    const loch = (x, y) => {
      for(const cx of [9.5, 22.5]) if(y >= 8 && y <= 14 && Math.abs(x + .5 - cx) <= (y - 7.5)/6.5*3.6) return true;   // Augen
      if(y >= 19 && y <= 24 && x >= 6 && x <= 25){                                                                 // Mund
        if(y <= 20 && (x === 11 || x === 12 || x === 19 || x === 20)) return false;                               // Zähne oben
        if(y >= 23 && (x === 15 || x === 16)) return false;                                                        // Zahn unten
        if((x < 8 || x > 23) && y > 21) return false;                                                              // Mundwinkel hoch
        return true;
      }
      return false;
    };
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++) if(loch(x, y))
      p.put(x, y, !loch(x, y - 1) || !loch(x - 1, y) ? [222, 164, 64] : ((x + y) & 3 ? [44, 20, 8] : [58, 28, 10]));
  });
  addTex('iron_block', p => malPlatte(p, pal('#6f7076','#9b9ca3','#c3c4ca','#dfe0e5','#f7f7fa'), 161));
  /* — Wolle: weiche Locken, in jeder der vier Schaffarben — */
  const WOLL_PAL = [
    pal('#b4b3ad','#c9c8c2','#dbdad5','#e9e8e4','#f5f5f2'),
    pal('#737270','#868583','#989795','#aaa9a7','#bbbab8'),
    pal('#121214','#1c1c1f','#26262a','#313136','#3e3e44'),
    pal('#442a18','#553520','#654028','#754b30','#86573a'),
  ];
  WOLL_PAL.forEach((P, k) => addTex('wool' + k, p => malWolle(p, P, 171 + k)));
  addTex('m_schaf_wolle', p => malWolle(p, WOLL_PAL[0], 175));
  addTex('gold_block', p => malPlatte(p, pal('#8a6408','#c49414','#eabd2a','#f8d955','#fff4a8'), 162));
  addTex('diamond_block', p => {
    const P = pal('#127072','#1f9d9b','#3cc7c2','#7ae6df','#d2fffa');
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      const u = (x + y) & 15, v2 = (x - y + 64) & 15;
      let v = .55 + (fbm(x, y, 4, 4, 165, 2) - .5)*.3;
      if(u === 0 || v2 === 0) v = .18;
      else if(u === 1 || v2 === 1) v += .3;
      if(Math.min(x, y, TS-1-x, TS-1-y) === 0) v = x === 0 || y === 0 ? .8 : .05;
      p.quant(x, y, v, P, .5);
    }
  });

  /* Lapislazuliblock: tiefes Ultramarin wie der Stein selbst, hellere Adern,
     ein paar goldene Pyritkörnchen und ein schmaler Rahmen */
  addTex('lapis_block', p => {
    const P = pal('#081452','#0f2180','#1630a8','#2445cc','#4a6ee8','#9cb4ff');
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      let v = .42 + (fbm(x, y, 4, 4, 181, 3) - .5)*.55 + (vnoise(x, y, 16, 16, 182) - .5)*.18;
      const ader = Math.abs(fbm(x, y, 3, 3, 183, 2) - .5);
      if(ader < .035) v += .28;
      const r = Math.min(x, y, TS-1-x, TS-1-y);
      if(r === 0) v = x === 0 || y === 0 ? .78 : .04;
      else if(r === 1) v += (x === 1 || y === 1) ? .12 : -.14;
      p.quant(x, y, Math.max(0, Math.min(.999, v)), P, .55);
    }
    for(let i = 0; i < 9; i++){
      const x = 3 + (p.r()*26|0), y = 3 + (p.r()*26|0);
      p.put(x, y, [232,196,92]); if(p.r() < .5) p.put(x + 1, y, [180,140,52]);
    }
  });

  /* — Werkbank, Ofen, Truhe — */
  addTex('craft_top', p => {
    malBretter(p, 171, PAL.brett, false);
    const D = pal('#3a2915','#4c3620')[0], H = [196,160,104];
    for(let i = 0; i < TS; i++) for(const k of [0, 1, TS-2, TS-1]){ p.put(i, k, D); p.put(k, i, D); }
    for(const g of [11, 21]) for(let i = 2; i < TS-2; i++){ p.put(g, i, D); p.put(i, g, D); p.put(g+1, i, H); p.put(i, g+1, H); }
    for(let i = 2; i < TS-2; i++){ p.put(i, 2, H); p.put(2, i, H); }
  });
  addTex('craft_side', p => {
    malBretter(p, 172);
    const R = PAL.rinde;
    for(let y = 0; y < 6; y++) for(let x = 0; x < TS; x++) p.quant(x, y, y === 0 ? .9 : (y === 5 ? .05 : .45 + (vnoise(x, y, 8, 4, 173) - .5)*.4), R, .5);
    // Säge
    const Ms = [150,152,160], Mh = [205,208,214], Md = [74,76,82];
    for(let x = 4; x < 15; x++){ p.put(x, 10, Mh); p.put(x, 11, Ms); p.put(x, 12, Ms); if(x % 2) p.put(x, 13, Md); }
    p.rect(15, 9, 3, 5, R[3]); p.put(15, 9, R[5]);
    // Hammer
    p.rect(21, 9, 7, 3, Ms); for(let x = 21; x < 28; x++) p.put(x, 9, Mh); p.rect(21, 12, 7, 1, Md);
    for(let y = 12; y < 24; y++){ p.put(24, y, R[4]); p.put(25, y, R[2]); }
  });
  // vorn wie an der Seite (die klassische Garnitur hat eine eigene Vorderseite)
  addTex('craft_front', p => p.d.set(texData[TEX.craft_side]));
  addTex('furn_side', p => {
    const P = PAL.ofen;
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      const reihe = y >> 4, yy = y & 15, off = reihe ? 12 : 0, xx = (x + off) % TS, sx = xx & 15;
      if(yy === 15 || sx === 15){ p.put(x, y, PAL.fuge[0]); continue; }
      let v = .45 + (fbm(x, y, 8, 8, 181, 2) - .5)*.4 + (h2(reihe*2 + (xx >> 4), 1, 182) - .5)*.2;
      if(yy === 0 || sx === 0) v += .3; if(yy === 14 || sx === 14) v -= .3;
      p.quant(x, y, v, P, .5);
    }
  });
  addTex('furn_top', p => {
    const P = PAL.ofen;
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      const r = Math.min(x, y, TS-1-x, TS-1-y);
      let v = .5 + (fbm(x, y, 8, 8, 183, 2) - .5)*.35;
      if(r === 0) v = (x === 0 || y === 0) ? .85 : .05;
      if(r >= 9 && r <= 10) v = Math.min(x, y) === r ? .08 : .75;
      if(r > 10) v = .2 + (h2(x, y, 184) - .5)*.2;
      p.quant(x, y, v, P, .5);
    }
  });
  const ofenFront = (lit) => p => {
    const P = PAL.ofen;
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      const r = Math.min(x, y, TS-1-x, TS-1-y);
      let v = .5 + (fbm(x, y, 8, 8, 185, 2) - .5)*.35;
      if(r === 0) v = (x === 0 || y === 0) ? .85 : .05;
      if(y === 7) v = .08; if(y === 8) v += .25;
      p.quant(x, y, v, P, .5);
    }
    // Feuerloch mit Rundbogen
    const inn = (x, y) => x >= 7 && x <= 24 && y >= 13 && y <= 27 && !(y < 16 && Math.hypot(x - 15.5, y - 16.5) > 9);
    for(let y = 11; y < 29; y++) for(let x = 5; x < 27; x++){
      if(!inn(x, y)) { if(inn(x-1, y) || inn(x, y-1)) p.put(x, y, P[5]); else if(inn(x+1, y) || inn(x, y+1)) p.put(x, y, P[0]); continue; }
      if(!lit){ p.put(x, y, y > 23 ? [26,26,29] : [15,15,17]); continue; }
      const glut = clamp((y - 13)/14, 0, 1);
      const zunge = Math.sin(x*1.3) * 2.2 + Math.sin(x*.55 + 1)*1.6;
      const f = clamp((y - 16 + zunge)/9, 0, 1);
      const c = f > .78 ? [255,236,150] : f > .5 ? [255,184,64] : f > .22 ? [226,110,28] : [70,28,14];
      p.put(x, y, mischen([40,18,10], c, .35 + glut*.65));
    }
    // Gitter
    for(let x = 8; x < 25; x += 4) for(let y = 24; y < 28; y++) p.put(x, y, lit ? [120,60,30] : [58,58,62]);
    for(let x = 7; x < 25; x++) p.put(x, 24, lit ? [150,80,40] : [70,70,76]);
  };
  addTex('furn_front', ofenFront(false));
  addTex('furn_lit', ofenFront(true));

  const truheHolz = pal('#4a3017','#5b3b1c','#6d4722','#7f5429','#916131','#a26f3a');
  const truhe = (vorn, oben) => p => {
    malBretter(p, oben ? 191 : 192, truheHolz, !oben);
    const D = [44,28,12], H = [170,120,66];
    for(let i = 0; i < TS; i++) for(const k of [0, TS-1]){ p.put(i, k, D); p.put(k, i, D); }
    for(let i = 1; i < TS-1; i++){ p.put(i, 1, H); p.put(1, i, H); }
    if(!oben){ for(let x = 1; x < TS-1; x++){ p.put(x, 11, D); p.put(x, 12, H); } }
    if(vorn){
      const E = pal('#3c3d42','#6c6d74','#a4a6ad','#d6d8dd');
      for(let y = 8; y < 17; y++) for(let x = 13; x < 19; x++){
        const rand = x === 13 || x === 18 || y === 8 || y === 16;
        p.put(x, y, rand ? E[0] : (x === 14 || y === 9 ? E[3] : E[2]));
      }
      p.rect(15, 12, 2, 3, E[0]); p.put(15, 12, E[1]);
    }
  };
  /* — Plattenspieler: dunkles Holz im Rahmen, oben ein Schlitz für die Platte — */
  const JUKE = pal('#2a190d','#382213','#462b18','#54341e','#623d24','#71472b');
  const plattenspieler = (oben, voll) => p => {
    malBretter(p, oben ? 211 : 212, JUKE, !oben);
    const D = [22,13,6], H = [128,86,50], S = [52,32,16];
    for(let i = 0; i < TS; i++) for(const k of [0, TS-1]){ p.put(i, k, D); p.put(k, i, D); }
    for(let i = 1; i < TS-1; i++){ p.put(i, 1, H); p.put(1, i, H); p.put(i, TS-2, S); p.put(TS-2, i, S); }
    if(!oben){
      // Seiten: ein eingelassenes Feld mit Kante
      for(let y = 7; y < 25; y++) for(let x = 7; x < 25; x++){
        if(x === 7 || y === 7) p.put(x, y, D);
        else if(x === 24 || y === 24) p.put(x, y, H);
        else p.tone(x, y, .8);
      }
      return;
    }
    // Schlitz
    for(let y = 13; y < 19; y++) for(let x = 5; x < 27; x++)
      p.put(x, y, (y === 13 || x === 5) ? [8,6,4] : (y === 18 || x === 26) ? H : [18,12,8]);
    if(voll){
      // die Platte steckt im Schlitz: schwarzer Rand, in der Mitte das Etikett
      for(let x = 7; x < 25; x++){ p.put(x, 15, [44,44,50]); p.put(x, 16, [20,20,24]); }
      p.rect(14, 15, 4, 2, [224,122,42]); p.put(14, 15, [248,180,110]);
    }
  };
  addTex('jukebox_side', plattenspieler(false, false));
  addTex('jukebox_top', plattenspieler(true, false));
  addTex('jukebox_top_voll', plattenspieler(true, true));

  /* — Redstone — */
  addTex('rs_erz', p => malErz(p, 175, pal('#4a0606','#8a0c0c','#c41414','#f02a22','#ff8070'), 5));
  addTex('rs_block', p => malPlatte(p, pal('#4a0404','#7e0a08','#b01410','#d6251c','#ff5a44'), 176));
  // Verstärker, von oben: glatter Stein, eine Leitung längs durch die Mitte, vorn ein Pfeil (vorn = oben im Bild)
  const verstaerker = an => p => {
    malStein(p, 186, pal('#6a6b70','#7a7b80','#8a8b90','#9a9ba0','#aaabb0'));
    const R = an ? pal('#a01008','#e02a1a','#ff5a3a') : pal('#3a0606','#5a0a0a','#6e1010');
    for(let y = 3; y < 29; y++) for(let x = 14; x < 18; x++) p.put(x, y, R[x === 14 || x === 17 ? 0 : (h2(x, y, 187) < .3 ? 2 : 1)]);
    for(let k = 0; k < 5; k++) for(let x = 15 - k; x <= 16 + k; x++){ p.put(x, 3 + k, R[k === 4 || x === 15 - k || x === 16 + k ? 0 : 1]); }
    for(let i = 0; i < TS; i++){ p.put(i, 0, [70,71,76]); p.put(i, TS-1, [70,71,76]); p.put(0, i, [70,71,76]); p.put(TS-1, i, [70,71,76]); }
  };
  addTex('rs_verstaerker', verstaerker(false));
  addTex('rs_verstaerker_an', verstaerker(true));
  /* — Kolben: vorn Holz im Eisenrahmen (klebrig mit Schleim), an den Seiten oben ein Holzstreifen, darunter Bruchstein — */
  const zeilen = (p, fn, y0, y1, s) => { const q = new Pix(s); fn(q); for(let y = y0; y < y1; y++) for(let x = 0; x < TS; x++){ const c = q.get(x, y); p.put(x, y, c, c[3]); } };
  const bruch = q => malZellen(q, 188, 4, 4, z => ({ P: PAL.stein, v: .3 + z.zufall*.45 }), PAL.fuge[0], 1.25, 3.4);
  const kolbenOben = klebrig => p => {
    malBretter(p, 189);
    const E = pal('#5c5d62','#8a8b90','#b4b5ba');
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      const r = Math.min(x, y, TS-1-x, TS-1-y);
      if(r < 3) p.put(x, y, E[r === 0 ? 0 : r === 1 ? 2 : 1]);
    }
    if(klebrig){
      const S = pal('#3f8a32','#4f9a3c','#63b84c','#7fd264','#a4e88c');
      for(let y = 4; y < 28; y++) for(let x = 4; x < 28; x++){
        const d = Math.max(Math.abs(x - 15.5), Math.abs(y - 15.5)) + (h2(x, y, 190) - .5)*2.2;
        if(d < 11.5) p.quant(x, y, clamp(.35 + fbm(x, y, 4, 4, 191, 2)*.6 - (d > 10 ? .25 : 0), 0, .99), S, .5);
      }
    }
  };
  addTex('kolben_oben', kolbenOben(false));
  addTex('kolben_oben_klebrig', kolbenOben(true));
  addTex('kolben_seite', p => { bruch(p); zeilen(p, q => malBretter(q, 192), 0, 8, 193); for(let x = 0; x < TS; x++) p.put(x, 8, [58,40,24]); });
  addTex('kolben_unten', p => { bruch(p); for(let y = 9; y < 23; y++) for(let x = 9; x < 23; x++) p.put(x, y, y === 9 || x === 9 ? [40,40,44] : [60,60,66]); });
  addTex('kolben_innen', p => {
    bruch(p);
    for(let y = 11; y < 21; y++) for(let x = 11; x < 21; x++) p.put(x, y, (x === 11 || y === 11 || x === 20 || y === 20) ? [120,121,126] : [36,36,40]);
  });
  // Lampe: ein Rahmen, darin Glas in Zellen — aus dunkelbraun, an goldgelb
  const lampe = an => p => {
    const G = an ? pal('#7a4210','#c07020','#eca436','#ffd466','#fff4b8') : pal('#1c1008','#35220f','#4e3317','#66461f','#7e5a2a');
    const Rahmen = pal('#24170b','#3a2612','#553a1c');
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      const r = Math.min(x, y, TS-1-x, TS-1-y);
      if(r < 2){ p.put(x, y, Rahmen[r === 0 ? 0 : (x < TS/2 && y < TS/2 ? 2 : 1)]); continue; }
      const z = zellen(x, y, 4, 4, 181, .7);
      const v = z.d2 - z.d1 < 1.3 ? .05 : .42 + z.zufall*.3 + (fbm(x, y, 8, 8, 183, 2) - .5)*.34;
      p.quant(x, y, clamp(v, 0, .99), G, .5);
    }
  };
  addTex('rs_lampe', lampe(false));
  addTex('rs_lampe_an', lampe(true));
  // Leitung: Körner zu je einem Sechzehntel, Farbe nach Ladung wie beim Vorbild (0 dunkelrot … 15 leuchtend rot)
  for(let l = 0; l < 16; l++) addTex('rs_staub' + l, p => {
    const f = l/15;
    const c = [(f*.6 + (l ? .4 : .3))*255, clamp(f*f*.7 - .5, 0, 1)*255, clamp(f*f*.6 - .7, 0, 1)*255];
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      const n = h2(x >> 1, y >> 1, 190);
      p.put(x, y, hell(c, n < .18 ? .5 : .72 + n*.42));
    }
  });
  addTex('chest_top', truhe(false, true));
  addTex('chest_side', truhe(false, false));
  addTex('chest_front', truhe(true, false));

  /* — Bett — */
  addTex('bed_top', p => {
    const Rot = pal('#5e1418','#7c1c21','#982429','#b22f33','#c8403f'), Kissen = pal('#b9b2a2','#cfc8b8','#e2dccd','#f1ecdf');
    const H = PAL.brett;
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      const r = Math.min(x, TS-1-x);
      if(r < 2 || y < 1 || y > TS-2){ p.quant(x, y, r === 0 || y === 0 || y === TS-1 ? .1 : .6, H, .3); continue; }
      if(y < 11){                                                         // Kissen
        const kr = Math.min(x - 3, 28 - x, y - 2, 9 - y);
        if(kr < 0){ p.put(x, y, Kissen[0]); continue; }
        p.quant(x, y, .45 + (kr === 0 ? (x < 16 && y < 6 ? .35 : -.3) : .1) + (vnoise(x, y, 8, 8, 201) - .5)*.2, Kissen, .5);
        continue;
      }
      let v = .5 + Math.sin((x + y*.3)*.7)*.08 + (fbm(x, y, 4, 8, 202, 2) - .5)*.3;   // Decke mit Falten
      if(y === 11) v = .95; if(y === 12) v = .75;
      if(y === 13 || y === TS-3) v = .1;
      p.quant(x, y, v, Rot, .5);
    }
  });
  addTex('bed_side', p => {
    // Die Seite ist nur 9/16 hoch und zeigt die unteren 18 Zeilen:
    // Decke 14…19, Naht 20, Rahmen 21…26, Beine 27…31.
    const Rot = pal('#5e1418','#7c1c21','#982429','#b22f33','#c8403f'), H = PAL.brett;
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      if(y < 20){ p.quant(x, y, .55 + (y === 14 ? .4 : 0) + (y === 19 ? -.3 : 0) + (vnoise(x, y, 8, 4, 203) - .5)*.25, Rot, .5); continue; }
      if(y === 20){ p.put(x, y, Rot[0]); continue; }
      if(y < 27){ p.quant(x, y, .5 + (y === 21 ? .35 : 0) + (y === 26 ? -.35 : 0) + (fbm(x, y, 2, 8, 204, 2) - .5)*.4, H, .5); continue; }
      const bein = x < 4 || x > 27;
      if(bein) p.quant(x, y, .35 + (x === 0 || x === 28 ? .3 : 0), H, .3); else p.put(x, y, [0,0,0], 0);
    }
  });

  /* — Acker und Weizen — */
  addTex('farmland', p => {
    const P = pal('#2f1f13','#3c2819','#4a321f','#583c26','#66462d','#72503a');
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      const f = (y + 1) & 7;
      let v = .5 + (fbm(x, y, 8, 8, 211, 2) - .5)*.45;
      if(f === 0) v = .06; else if(f === 1) v -= .25; else if(f === 4 || f === 5) v += .28;
      p.quant(x, y, v, P, .6);
    }
  });
  const halm = (p, x, h, farbe, spitze, neig) => {
    let xx = x;
    for(let k = 0; k < h; k++){
      const y = TS - 1 - k;
      if(k > 2 && h2(x, k, 219) < .22) xx += neig;
      p.set(xx, y, k > h - 3 && spitze ? spitze : hell(farbe, .8 + .35*k/h));
    }
    return xx;
  };
  const weizen = (stufe) => p => {
    p.klar();
    const gruen = [74,140,44], gelbgruen = [150,164,58], gold = [206,164,62];
    const farbe = [gruen, gruen, gelbgruen, gold][stufe];
    const hoehe = [7, 14, 22, 27][stufe];
    const xs = [3, 6, 9, 12, 16, 19, 22, 25, 28];
    xs.forEach((x0, n) => {
      const h = hoehe - (h2(n, stufe, 220)*5|0);
      const neig = n % 2 ? 1 : -1;
      const x = halm(p, x0, h, farbe, stufe < 2 ? [124,190,80] : null, neig);
      if(stufe >= 2){                                                    // Ähren
        const E = stufe === 3 ? pal('#8a6420','#b88a2e','#dcb04a','#f2d27a') : pal('#667a2a','#879a38','#a8b64e','#c8d070');
        for(let k = 0; k < 6; k++){
          const y = TS - h - 1 + k;
          p.set(x - 1, y, E[k % 2 ? 1 : 2]); p.set(x, y, E[k === 0 ? 3 : 2]); p.set(x + 1, y, E[k % 2 ? 2 : 0]);
        }
        p.set(x, TS - h - 2, E[3]);
      }
      if(stufe >= 1 && n % 3 === 0){                                     // Blatt
        const y = TS - 1 - ((h*.4)|0);
        for(let k = 1; k < 4; k++) p.set(x + k*neig, y - (k >> 1), hell(farbe, 1.05));
      }
    });
  };
  for(let s = 0; s < 4; s++) addTex('wheat' + s, weizen(s));

  /* — Leiter und Tür — */
  addTex('ladder', p => {
    p.klar();
    const H = PAL.brett;
    for(let y = 0; y < TS; y++) for(const x0 of [4, 24]){
      for(let k = 0; k < 4; k++) p.put(x0 + k, y, H[k === 0 ? 5 : k === 3 ? 1 : 3 - ((h2(y, x0, 231)*2)|0) + 1]);
    }
    for(const y0 of [3, 11, 19, 27]) for(let x = 8; x < 24; x++){
      p.put(x, y0, H[4]); p.put(x, y0 + 1, H[3 - ((h2(x, y0, 232)*2)|0) + 1]); p.put(x, y0 + 2, H[1]);
      if(x === 8) p.put(x, y0 + 3, H[0]);
    }
  });
  const tuer = (oben) => p => {
    const H = pal('#5b3e1f','#6b4a26','#7b562d','#8b6234','#9b6e3c','#ab7b45'), D = [42,28,12];
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      const r = Math.min(x, TS-1-x, oben ? y : 99, oben ? 99 : TS-1-y);
      if(r < 3){ p.quant(x, y, r === 0 ? .05 : (r === 1 ? .8 : .45), H, .3); continue; }
      const brett = ((x - 3)/9)|0, bx = (x - 3) % 9;
      let v = .45 + (fbm(x, y, 2, 16, 241 + brett, 3) - .5)*.8;
      if(bx === 0) v = .08; else if(bx === 1) v += .25;
      p.quant(x, y, v, H, .5);
    }
    if(oben){                                                            // zwei Fenster
      for(const x0 of [7, 18]) for(let y = 6; y < 17; y++) for(let x = x0; x < x0 + 7; x++){
        const rand = x === x0 || x === x0 + 6 || y === 6 || y === 16;
        if(rand) p.put(x, y, D); else p.put(x, y, [0,0,0], 0);
      }
      for(let x = 5; x < 27; x++){ p.put(x, 23, D); p.put(x, 24, H[5]); }
    } else {
      const E = pal('#2a2b30','#5c5e66','#9ea1aa','#d4d6dc');
      for(let y = 4; y < 10; y++) for(let x = 23; x < 26; x++) p.put(x, y, y === 4 ? E[3] : (x === 25 || y === 9 ? E[0] : E[2]));
      for(let x = 5; x < 27; x++){ p.put(x, 16, D); p.put(x, 17, H[5]); }
      for(const y0 of [6, 22]) for(let x = 0; x < 6; x++){ p.put(x, y0, E[2]); p.put(x, y0 + 1, E[1]); }
    }
  };
  addTex('door_top', tuer(true));
  addTex('door_bottom', tuer(false));

  /* — Fackel, Gras, Blumen — */
  sprite('torch', S => {
    const holz = S.lage(pal('#2e1d0c','#5a3a1a','#7c5226','#9c6b34','#b98545'));
    S.rechteck(holz, 14, 12, 4, 20);
    holz.muster = (x, y) => (x === 14 ? 1 : x === 17 ? -1 : 0);
    const kopf = S.lage(pal('#4a2e14','#3a2410','#2a1a0c','#5a3a1a','#6a4420'));
    S.rechteck(kopf, 13, 11, 6, 3);
    const flamme = S.lage(pal('#8a3a08','#e0701a','#ffa82e','#ffd35a','#fff4c0'));
    S.poly(flamme, [[16,1],[20,6],[20,10],[18,12],[14,12],[12,10],[12,6]]);
    flamme.muster = (x, y) => (y > 9 ? -1 : (y < 5 ? 1 : 0));
    flamme.glanz = [[15,7,4],[16,7,4],[15,8,4],[16,8,4],[16,6,4],[15,9,3],[16,9,3]];
  });
  // Redstonefackel: der Stab wie bei der Fackel, oben ein roter Kopf statt der Flamme
  const rsFackelBild = an => S => {
    const holz = S.lage(pal('#2e1d0c','#5a3a1a','#7c5226','#9c6b34','#b98545'));
    S.rechteck(holz, 14, 12, 4, 20);
    holz.muster = (x, y) => (x === 14 ? 1 : x === 17 ? -1 : 0);
    const kopf = S.lage(an ? pal('#6a0a08','#b8140e','#e8321e','#ff7250','#ffd0b8') : pal('#1a0404','#380808','#520c0c','#6a1212','#801c1c'));
    S.rechteck(kopf, 14, 6, 4, 7);
    kopf.glanz = an ? [[15,7,4],[16,7,4],[15,8,3]] : [[15,7,4]];
    if(an){
      const schein = S.lage(pal('#8a1208','#d0301a','#ff5a36','#ff8a64','#ffc0a4'));
      for(const [x, y] of [[12,4],[19,5],[11,9],[20,10],[16,2],[13,13],[19,13]]) S.punkt(schein, x, y);
    }
  };
  sprite('rs_fackel', rsFackelBild(true));
  sprite('rs_fackel_aus', rsFackelBild(false));
  sprite('hebel', rsFackelBild(false));           // der Stab des Hebels; nach Vorbild ein eigenes Bild
  addTex('tallgrass', p => {
    p.klar();
    const P = PAL.gras;
    for(let k = 0; k < 13; k++){
      let x = 2 + h2(k, 1, 251)*27, dx = (h2(k, 2, 251) - .5)*.5;
      const h = 9 + (h2(k, 3, 251)*17|0);
      for(let i = 0; i < h; i++){
        const y = TS - 1 - i, t = i/h;
        const c = P[clamp(Math.round(1 + t*4 + (h2(k, i, 252) - .5)), 0, 5)];
        p.set(x, y, c);
        if(i < h*.4) p.set(x + 1, y, P[Math.max(0, Math.round(t*4))]);
        x += dx + (t > .6 ? dx*1.5 : 0);
      }
    }
  });
  sprite('rose', S => {
    const stiel = S.lage(pal('#1e3d14','#2f5d1e','#3f7a27','#52963a','#6bb04c'));
    S.strich(stiel, [[16,31],[16,14]], 1);
    S.poly(stiel, [[16,24],[23,19],[21,23]]); S.poly(stiel, [[16,21],[9,17],[11,21]]);
    const blute = S.lage(pal('#5a0a0e','#9a1a1c','#c52b28','#e04a40','#f47a66'), { kante: true });
    S.oval(blute, 12.5, 9, 4.2, 4); S.oval(blute, 19.5, 9, 4.2, 4); S.oval(blute, 16, 5.5, 4.2, 3.6); S.oval(blute, 16, 12, 4.4, 3.4);
    const mitte = S.lage(pal('#140c06','#241810','#34221a','#3c2a1e','#6a5030'));
    S.oval(mitte, 16, 9, 2, 1.8);
  });
  sprite('dandelion', S => {
    const stiel = S.lage(pal('#1e3d14','#2f5d1e','#3f7a27','#52963a','#6bb04c'));
    S.strich(stiel, [[16,31],[15,16]], 1);
    S.poly(stiel, [[16,31],[9,26],[12,25],[10,23],[16,28]]); S.poly(stiel, [[16,31],[24,25],[21,25],[23,22],[16,28]]);
    const kopf = S.lage(pal('#8a6a08','#c79a10','#ecc21e','#f8dd4a','#fff39a'));
    S.oval(kopf, 15.5, 11, 6, 5.2);
    kopf.muster = (x, y) => ((x + y) % 3 === 0 ? -1 : 0);
    kopf.glanz = [[13,8],[14,8],[13,9],[17,7],[12,10,3],[18,9,3]];
  });

  /* — Bruchstufen — */
  {
    const rng = mulberry32(1337), seg = [];
    const ast = (x, y, w, n, tiefe) => {
      for(let i = 0; i < n; i++){
        const nx = x + Math.cos(w)*2.2, ny = y + Math.sin(w)*2.2;
        seg.push([x, y, nx, ny, seg.length]); x = nx; y = ny; w += (rng() - .5)*.9;
        if(tiefe < 2 && rng() < .22) ast(x, y, w + (rng() < .5 ? 1 : -1)*(.7 + rng()*.6), (n - i)*.6|0, tiefe + 1);
      }
    };
    for(let k = 0; k < 5; k++) ast(16, 16, k/5*TAU + rng()*.6, 7, 0);
    seg.sort((a, b) => Math.hypot(a[0]-16, a[1]-16) - Math.hypot(b[0]-16, b[1]-16));
    for(let s = 0; s < 8; s++){
      addTex('crack' + s, p => {
        p.klar();
        const n = Math.ceil(seg.length*(s + 1)/8);
        for(let i = 0; i < n; i++){
          const [x0, y0, x1, y1] = seg[i];
          for(let t = 0; t <= 1; t += .2){
            const x = Math.round(lerp(x0, x1, t)), y = Math.round(lerp(y0, y1, t));
            if(x < 0 || y < 0 || x >= TS || y >= TS) continue;
            p.set(x, y, [0,0,0], 210);
            if(!p.alpha(x+1, y+1)) p.set(x+1, y+1, [255,255,255], 50);
          }
        }
      }, 99 + s);
    }
  }

  /* — Gegenstände — */
  const HOLZ = pal('#2e1d0c','#5c3c1b','#7e5528','#9d6e37','#b88947');
  const MAT = {
    wood:    pal('#3a2410','#6e4d26','#8f6734','#ae8144','#c69c5a'),
    stone:   pal('#2c2d31','#5d5e64','#7c7d83','#9a9ba1','#b9babf'),
    iron:    pal('#3a3b40','#8e9097','#bfc1c7','#dfe1e5','#fbfbfd'),
    gold:    pal('#5c4006','#b98a10','#e5b726','#f8d858','#fff6b4'),
    diamond: pal('#0a4a4c','#1a9492','#33c6c0','#7ae8e0','#dcfffb'),
  };
  sprite('i_stick', S => {
    const L = S.lage(HOLZ); S.strich(L, [[7,26],[25,8]], 1.6);
    L.glanz = [[10,22],[14,18],[18,14],[22,10]];
  });
  sprite('i_coal', S => {
    const L = S.lage(PAL.kohle);
    S.poly(L, [[8,12],[13,7],[20,6],[25,10],[27,17],[23,24],[15,27],[9,23],[6,17]]);
    const facette = S.lage([PAL.kohle[1], PAL.kohle[2], PAL.kohle[3], PAL.kohle[4], [150,152,164]], { kante: true });
    S.poly(facette, [[11,11],[15,8],[19,9],[17,14],[12,15]]);
    S.poly(facette, [[20,16],[24,15],[22,21],[18,22]]);
    L.muster = (x, y) => (h2(x, y, 261) < .18 ? -1 : 0);
    facette.glanz = [[14,9],[15,9],[13,10],[21,16,3]];
  });
  const barren = (name, P) => sprite(name, S => {
    const oben = S.lage([P[1], P[2], P[3], P[4], P[4]]);
    S.poly(oben, [[5,15],[17,9],[28,13],[16,19]]);
    const vorn = S.lage(P, { kante: true }); S.poly(vorn, [[5,15],[16,19],[16,25],[5,21]]);
    const seite = S.lage([P[0], P[0], P[1], P[2], P[3]], { kante: true }); S.poly(seite, [[16,19],[28,13],[28,19],[16,25]]);
    oben.glanz = [[10,14],[11,14],[12,13],[13,13],[14,12]];
  });
  barren('i_iron', MAT.iron); barren('i_gold', MAT.gold);
  sprite('i_diamond', S => {
    const P = MAT.diamond;
    const krone = S.lage([P[0], P[2], P[3], P[4], P[4]]);
    S.poly(krone, [[10,8],[22,8],[27,13],[5,13]]);
    const bauch = S.lage(P, { kante: true }); S.poly(bauch, [[5,13],[27,13],[16,27]]);
    bauch.muster = (x, y) => (x < 16 && (x + y) % 5 === 0 ? 1 : (x > 18 ? -1 : 0));
    krone.glanz = [[11,9],[12,9],[13,9],[10,10],[11,10]];
    bauch.glanz = [[12,15,4],[13,16,4],[14,17,3]];
  });
  sprite('i_pork_raw', S => {
    const fett = S.lage(pal('#8a6a5a','#d8c0b0','#efe0d4','#fbf2ea','#ffffff'));
    S.oval(fett, 16, 16, 11, 9);
    const fleisch = S.lage(pal('#7a1e24','#b8434a','#d8676b','#ec8e8c','#f8b8b0'));
    S.oval(fleisch, 15, 15.5, 9, 7);
    fleisch.muster = (x, y) => (h2(x >> 1, y, 262) < .15 ? 1 : 0);
    const knochen = S.lage(pal('#8a826e','#cfc6ae','#e6dec8','#f6f0e0','#ffffff'));
    S.oval(knochen, 22, 12, 2.5, 2.5); S.oval(knochen, 25, 10, 2, 2);
  });
  sprite('i_pork_cook', S => {
    const rand = S.lage(pal('#3a1a08','#7a4418','#9a5a24','#b87434','#d49048'));
    S.oval(rand, 16, 16, 11, 9);
    const fleisch = S.lage(pal('#4a2410','#8a4c22','#a8622e','#c47c3c','#dc9a54'));
    S.oval(fleisch, 15, 15.5, 9, 7);
    fleisch.muster = (x, y) => ((x - y + 40) % 6 === 0 ? -1 : 0);
    const knochen = S.lage(pal('#7a705a','#c2b89c','#dcd2b8','#eee6d0','#ffffff'));
    S.oval(knochen, 22, 12, 2.5, 2.5); S.oval(knochen, 25, 10, 2, 2);
  });
  const apfel = (name, P, funkeln) => sprite(name, S => {
    const L = S.lage(P);
    S.oval(L, 12, 18, 7.5, 8); S.oval(L, 20, 18, 7.5, 8); S.oval(L, 16, 20, 9, 7.5);
    S.loesch(L, (x, y) => y < 12 && Math.abs(x + .5 - 16) < 2);
    L.glanz = [[10,14],[11,14],[10,15],[9,16,3],[12,13,3]];
    const stiel = S.lage(HOLZ); S.strich(stiel, [[16,13],[17,6]], 1);
    const blatt = S.lage(pal('#1e3d14','#2f6a1e','#3f8a27','#58a83a','#7cc452'));
    S.poly(blatt, [[18,8],[23,4],[27,6],[22,10]]);
    if(funkeln) L.glanz.push([21,16,4],[22,17,4],[20,17,4],[21,18,4],[21,15,4]);
  });
  apfel('i_apple', pal('#5a0c0c','#9e1c1a','#c83028','#e2503e','#f68a70'), false);
  apfel('i_golden_apple', MAT.gold, true);
  sprite('i_seeds', S => {
    const L = S.lage(pal('#3a3a14','#6e7426','#8e9636','#b0b64e','#d4d878'));
    for(const [x, y] of [[10,12],[17,9],[22,15],[13,19],[20,22],[9,24],[25,23]]) S.oval(L, x, y, 1.8, 2.4);
  });
  sprite('i_wheat', S => {
    const halme = S.lage(pal('#4a3810','#8a6a22','#b08a34','#cfa84a','#e8c868'));
    const fuss = [16, 29], koepfe = [[9,11],[16,8],[23,11],[12.5,15],[19.5,15]];
    for(const k of koepfe) S.strich(halme, [fuss, k], .75);
    const band = S.lage(pal('#3a220c','#7a4a1c','#9a6228','#b87c36','#d09a50'), { kante: true });
    S.rechteck(band, 13, 21, 7, 3);
    const aehren = S.lage(pal('#6a4c12','#b08624','#d8aa38','#f0cc5c','#fbe79a'), { kante: true });
    for(const [x, y] of koepfe) S.oval(aehren, x, y - 3.5, 2.1, 4.6);
    aehren.muster = (x, y) => (y % 3 === 0 ? -1 : 0);
  });
  sprite('i_bread', S => {
    const L = S.lage(pal('#4a2608','#8a4e18','#b06a24','#cc8a38','#e6ac58'));
    S.oval(L, 16, 17, 13, 8);
    L.muster = (x, y) => (y < 14 ? 1 : 0);
    const schnitt = S.lage(pal('#6a3a10','#e0bc84','#f0d6a4','#f8e6c0','#fff4dc'));
    for(const x0 of [9, 15, 21]) S.strich(schnitt, [[x0, 15],[x0 + 3, 12]], .6);
  });
  const eimer = (name, voll) => sprite(name, S => {
    const P = MAT.iron;
    const henkel = S.lage(P); S.strich(henkel, [[7,12],[9,5],[16,3],[23,5],[25,12]], .8);
    S.loesch(henkel, (x, y) => y > 11);
    const koerper = S.lage(P, { kante: true }); S.poly(koerper, [[6,11],[26,11],[23,28],[9,28]]);
    koerper.muster = (x) => (x < 11 ? 1 : x > 20 ? -1 : 0);
    const rand = S.lage([P[0], P[1], P[3], P[4], P[4]], { kante: true }); S.oval(rand, 16, 11, 10.5, 2.6);
    const innen = S.lage(voll ? PAL.wasser.slice(1) : [P[0], P[0], P[1], P[1], P[2]]); S.oval(innen, 16, 11, 8.5, 1.6);
    if(voll) innen.glanz = [[12,11],[13,11],[20,10]];
  });
  eimer('i_bucket', false); eimer('i_water_bucket', true);

  /* Werkzeuge: Stiel von links unten nach rechts oben, Kopf je Art */
  const stiel = (S, bis = [21,11]) => { const L = S.lage(HOLZ); S.strich(L, [[5,28], bis], 1.55); L.glanz = [[8,24],[12,20],[16,16]]; return L; };
  const WERKZEUG = {
    pickaxe(S, P){ stiel(S, [22,10]);
      const k = S.lage(P, { kante: true });
      S.strich(k, [[7,7],[12,4.5],[19,4.2],[24,6.5],[27.5,13],[27.8,20]], 1.2, 1.2);
      S.strich(k, [[10,5.5],[17,4],[23,6],[27,12]], 2.2);
      k.glanz = [[11,4],[12,4],[16,3],[17,3]]; },
    axe(S, P){ stiel(S, [23,9]);
      const k = S.lage(P, { kante: true });
      // Kopf quer zum Stiel, die Schneide zeigt nach links oben
      S.poly(k, [[19,8],[22,5],[26,9],[23,12]]);
      S.poly(k, [[20,7],[16,3],[11,3],[7,7],[7,12],[11,16],[16,12],[23,12]]);
      k.muster = (x, y) => (x + y < 16 ? 1 : 0);
      k.glanz = [[9,7],[10,6],[11,5],[8,9],[8,10]]; },
    shovel(S, P){ stiel(S, [19,13]);
      const k = S.lage(P, { kante: true });
      S.poly(k, [[17,11],[21,15],[28,9],[27,5],[24,3],[20,4]]);
      k.glanz = [[22,5],[23,5],[21,6],[20,7]]; },
    sword(S, P){
      const griff = S.lage(HOLZ); S.strich(griff, [[4,28],[10,22]], 1.6);
      const knauf = S.lage(P); S.oval(knauf, 4.5, 27.5, 2.2, 2.2);
      const klinge = S.lage(P, { kante: true });
      S.poly(klinge, [[10,20],[24,6],[28,4],[26,8],[12,22]]);
      klinge.muster = (x, y) => (x + y === 30 || x + y === 29 ? 1 : (x + y > 31 ? -1 : 0));
      const parier = S.lage(HOLZ.map(c => hell(c, .8)), { kante: true });
      S.strich(parier, [[6,17],[15,26]], 1.4);
      klinge.glanz = [[23,7],[24,6],[25,5],[26,4]]; },
    hoe(S, P){ stiel(S, [22,10]);
      const k = S.lage(P, { kante: true });
      S.strich(k, [[15,5],[22,5.5],[25,8]], 1.8, 1.8);
      S.poly(k, [[13,4],[17,3],[17,8],[13,8]]);
      k.glanz = [[16,4],[18,4],[19,4]]; },
  };
  for(const m of ['wood','stone','iron','gold','diamond'])
    for(const k of Object.keys(WERKZEUG)) sprite('i_' + m + '_' + k, S => WERKZEUG[k](S, MAT[m]));

  /* Rüstung */
  const RUEST = {
    helmet(S, P){
      const L = S.lage(P);
      S.poly(L, [[6,20],[6,12],[9,7],[16,5],[23,7],[26,12],[26,20],[21,20],[21,15],[11,15],[11,20]]);
      L.muster = (x, y) => (y === 13 ? -1 : 0);
      L.glanz = [[10,9],[11,8],[12,8],[13,7]]; },
    chestplate(S, P){
      const L = S.lage(P);
      S.poly(L, [[4,7],[11,5],[13,9],[19,9],[21,5],[28,7],[29,14],[24,15],[24,28],[8,28],[8,15],[3,14]]);
      L.muster = (x, y) => (x === 16 && y > 11 ? -1 : (y === 20 ? -1 : 0));
      L.glanz = [[6,8],[7,8],[10,12],[10,13],[11,17]]; },
    leggings(S, P){
      const L = S.lage(P);
      S.poly(L, [[7,5],[25,5],[26,28],[19,28],[16,13],[13,28],[6,28]]);
      L.muster = (x, y) => (y === 8 ? -1 : 0);
      L.glanz = [[9,10],[9,11],[9,12],[9,13]]; },
    boots(S, P){
      const L = S.lage(P);
      S.poly(L, [[4,11],[12,11],[12,21],[14,24],[14,27],[3,27]]);
      S.poly(L, [[18,11],[26,11],[26,21],[28,24],[28,27],[17,27]]);
      L.glanz = [[6,13],[6,14],[20,13],[20,14]]; },
  };
  for(const m of ['iron','gold','diamond'])
    for(const k of Object.keys(RUEST)) sprite('i_' + m + '_' + k, S => RUEST[k](S, MAT[m]));

  sprite('i_door', S => {
    const L = S.lage(pal('#2e1d0c','#6b4a26','#8b6234','#a57a45','#c49a60'));
    S.rechteck(L, 9, 2, 14, 28);
    L.muster = (x, y) => ((x - 9) % 5 === 0 && y > 3 ? -1 : 0);
    const f = S.lage(pal('#1a1a20','#3a5a70','#6a9ab4','#a8d4e8','#e0f4fc'), { kante: true });
    S.rechteck(f, 11, 5, 4, 6); S.rechteck(f, 17, 5, 4, 6);
    const g = S.lage(MAT.iron); S.rechteck(g, 19, 18, 2, 2);
  });
  /* — Pocketcraft: Beute und Werkzeug der neuen Tiere — */
  MAT.leather = pal('#3a2010','#6e4424','#8a5a33','#a47244','#bd8c5a');
  for(const k of Object.keys(RUEST)) sprite('i_leather_' + k, S => RUEST[k](S, MAT.leather));
  sprite('i_leather', S => {
    const L = S.lage(MAT.leather);
    S.poly(L, [[7,7],[12,5],[20,6],[26,5],[27,12],[24,19],[27,26],[19,27],[12,26],[5,27],[8,19],[5,12]]);
    L.muster = (x, y) => (h2(x >> 1, y >> 1, 401) < .18 ? -1 : 0);
    L.glanz = [[10,8],[11,8],[9,9]];
  });
  const steak = (name, F, G, fett) => sprite(name, S => {
    const f = S.lage(fett); S.oval(f, 16, 16, 12, 9);
    const L = S.lage(F); S.oval(L, 15, 15.5, 10, 7.5);
    L.muster = G;
    L.glanz = [[10,11],[11,11],[12,10]];
  });
  steak('i_beef_raw', pal('#6a1418','#a4272c','#c53a3c','#dc5a58','#f08a82'), (x, y) => (h2(x, y >> 1, 402) < .12 ? 2 : 0), pal('#8a6a5a','#d8c0b0','#efe0d4','#fbf2ea','#ffffff'));
  steak('i_beef_cooked', pal('#2a1206','#5e2e12','#7a3e1a','#955024','#b26a36'), (x, y) => ((x + y) % 7 === 0 ? -1 : 0), pal('#3a1a08','#7a4418','#9a5a24','#b87434','#d49048'));
  const keule = (name, P, K) => sprite(name, S => {
    const L = S.lage(P); S.oval(L, 13, 18, 8.5, 9); S.poly(L, [[14,10],[20,6],[23,9],[19,15]]);
    L.glanz = [[9,13],[10,12],[8,15]];
    const k = S.lage(K); S.strich(k, [[20,8],[26,3]], 1.5); S.oval(k, 26.5, 3.5, 2.2, 2.2);
  });
  keule('i_mutton_raw', pal('#6a1a22','#b04450','#cc6068','#e08088','#f2a8ac'), pal('#8a826e','#cfc6ae','#e6dec8','#f6f0e0','#ffffff'));
  keule('i_mutton_cooked', pal('#3a1a0a','#7a4220','#96562a','#b26e3a','#cc8a50'), pal('#7a705a','#c2b89c','#dcd2b8','#eee6d0','#ffffff'));
  const KN = pal('#6a6658','#b6b2a2','#d2cfc0','#e8e6da','#fbfaf4');
  sprite('i_bone', S => {
    const L = S.lage(KN);
    S.strich(L, [[8,24],[24,8]], 2.2);
    for(const [x, y] of [[6,23],[9,26],[23,6],[26,9]]) S.oval(L, x, y, 2.8, 2.8);
    L.glanz = [[11,20],[14,17],[17,14],[20,11]];
  });
  sprite('i_bone_meal', S => {
    const L = S.lage(KN);
    S.oval(L, 16, 22, 11, 6); S.oval(L, 16, 17, 7, 6); S.oval(L, 16, 13, 3.5, 3.5);
    L.muster = (x, y) => (h2(x, y, 403) < .2 ? -1 : (h2(x, y, 404) < .1 ? 1 : 0));
  });
  sprite('i_arrow', S => {
    const schaft = S.lage(HOLZ); S.strich(schaft, [[7,25],[22,10]], 1.1);
    const kopf = S.lage(pal('#26272b','#5c5e66','#8a8c94','#b4b6bc','#e2e3e7'), { kante:true });
    S.poly(kopf, [[20,8],[27,5],[24,12]]); S.poly(kopf, [[19,9],[23,9],[23,13]]);
    const feder = S.lage(pal('#8a8a8a','#c8c8c8','#e2e2e2','#f4f4f4','#ffffff'));
    S.poly(feder, [[4,22],[9,23],[6,27],[4,28]]); S.poly(feder, [[8,21],[12,22],[9,26]]);
  });
  sprite('i_bow', S => {
    const holz = S.lage(HOLZ);
    S.strich(holz, [[5,26],[5,19],[8,12],[12,8],[19,5],[26,5]], 1.5);
    holz.glanz = [[6,20],[8,14],[12,9],[17,6]];
    const sehne = S.lage(pal('#8a8a84','#bdbdb6','#dadad4','#eeeee8','#ffffff'));
    S.strich(sehne, [[6,25],[26,6]], .55);
  });
  sprite('i_string', S => {
    const L = S.lage(pal('#8a8a84','#c4c4bd','#dcdcd6','#eeeee8','#ffffff'));
    S.strich(L, [[6,24],[10,18],[16,20],[18,13],[24,14],[26,8]], .7);
  });
  sprite('i_shears', S => {
    const M = MAT.iron;
    const a = S.lage(M, { kante:true }); S.poly(a, [[9,6],[12,5],[22,21],[19,22]]);
    const b = S.lage(M, { kante:true }); S.poly(b, [[20,5],[23,6],[13,22],[10,21]]);
    const g = S.lage(pal('#3a1414','#8a2626','#b03434','#cc4a48','#e87a70'));
    S.oval(g, 8.5, 24.5, 3.6, 3.6); S.oval(g, 23.5, 24.5, 3.6, 3.6);
    S.loesch(g, (x, y) => Math.hypot(x + .5 - 8.5, y + .5 - 24.5) < 1.8 || Math.hypot(x + .5 - 23.5, y + .5 - 24.5) < 1.8);
    a.glanz = [[11,7],[12,8],[13,9]];
  });
  sprite('i_flint', S => {
    const L = S.lage(pal('#1c1d22','#3f414a','#5b5e69','#7a7d8a','#a8abb8'));
    S.poly(L, [[12,7],[21,6],[26,14],[22,25],[12,26],[7,17]]);
    L.muster = (x, y) => (x + y > 34 ? -1 : (x < 14 && y < 14 ? 1 : 0));
    L.glanz = [[14,9],[15,9],[13,10]];
  });
  sprite('i_milk_bucket', S => {
    const P = MAT.iron;
    const henkel = S.lage(P); S.strich(henkel, [[7,12],[9,5],[16,3],[23,5],[25,12]], .8);
    S.loesch(henkel, (x, y) => y > 11);
    const koerper = S.lage(P, { kante: true }); S.poly(koerper, [[6,11],[26,11],[23,28],[9,28]]);
    koerper.muster = (x) => (x < 11 ? 1 : x > 20 ? -1 : 0);
    const rand = S.lage([P[0], P[1], P[3], P[4], P[4]], { kante: true }); S.oval(rand, 16, 11, 10.5, 2.6);
    const milch = S.lage(pal('#b8b8b0','#dcdcd4','#eeeee8','#f8f8f4','#ffffff')); S.oval(milch, 16, 11, 8.5, 1.6);
  });
  /* — Hühner: Fleisch, Feder, Ei — */
  const haehnchen = (name, P, K) => sprite(name, S => {
    const L = S.lage(P);
    S.oval(L, 14, 18, 10, 7.5);                                          // Rumpf
    S.oval(L, 22, 12, 5, 4.5); S.oval(L, 23.5, 21, 4.5, 4);              // Keulen
    L.muster = (x, y) => (h2(x, y >> 1, 406) < .1 ? 1 : 0);
    L.glanz = [[8,15],[9,14],[10,14],[11,13]];
    const k = S.lage(K); S.strich(k, [[26,9.5],[29,7]], 1.2); S.strich(k, [[27,22.5],[30,25]], 1.2);
  });
  haehnchen('i_chicken_raw', pal('#8a4a44','#d8948a','#eab0a4','#f4c8bc','#fce0d6'), pal('#8a826e','#cfc6ae','#e6dec8','#f6f0e0','#ffffff'));
  haehnchen('i_chicken_cooked', pal('#4a2410','#9a5a24','#b87434','#d0904a','#e4ae68'), pal('#7a705a','#c2b89c','#dcd2b8','#eee6d0','#ffffff'));
  sprite('i_feather', S => {
    const F = S.lage(pal('#7c7c78','#c4c4bc','#dcdcd4','#eeeeea','#ffffff'));
    S.poly(F, [[8,23],[10,15],[16,9],[25,4],[23,12],[18,19],[11,25]]);
    F.muster = (x, y) => (((x - y) & 3) === 0 ? -1 : 0);
    F.glanz = [[13,14],[16,11],[19,9]];
    const K = S.lage(pal('#5a5a56','#8a8a84','#a8a8a2','#c8c8c2','#e0e0da'));
    S.strich(K, [[5,28],[10,21],[17,12],[25,5]], .6);
  });
  sprite('i_redstone', S => {
    const L = S.lage(pal('#4a0606','#8a0c0c','#c41414','#ee2a20','#ff7a62'), { kante:true });
    S.poly(L, [[6,24],[9,17],[14,14],[20,13],[25,17],[27,23],[22,26],[12,27]]);
    S.oval(L, 12, 12, 3.2, 2.6); S.oval(L, 21, 10, 2.6, 2.2); S.oval(L, 25, 25, 2.2, 2);
    L.muster = (x, y) => (h2(x, y, 191) < .3 ? -1 : h2(x, y, 192) > .8 ? 1 : 0);
    L.glanz = [[13,11],[20,9],[16,17],[11,20]];
  });
  sprite('i_schleimball', S => {
    const L = S.lage(pal('#2f7424','#4c9a3b','#63b84c','#7fd264','#b4f0a0'), { kante:true });
    S.oval(L, 16, 17, 9.5, 8.5);
    L.muster = (x, y) => (h2(x, y, 356) < .18 ? -1 : 0);
    L.glanz = [[12,11],[13,11],[12,12],[11,13],[14,10]];
  });
  /* Smaragd: ein langer, sechseckiger Schliff, links im Schatten, vorn eine helle Tafel */
  sprite('i_smaragd', S => {
    const P = pal('#0a4d26','#0f7a3a','#18a650','#3ccd76','#a8f5c8');
    const rumpf = S.lage(P, { kante:true });
    S.poly(rumpf, [[16,3],[24,9],[24,22],[16,29],[8,22],[8,9]]);
    rumpf.muster = (x, y) => (x < 12 ? -1 : x > 20 ? 0 : 1);
    const tafel = S.lage([P[2], P[3], P[3], P[4], P[4]]);
    S.poly(tafel, [[12,11],[16,8],[20,11],[20,20],[16,24],[12,20]]);
    tafel.muster = (x, y) => ((x + y) % 7 === 0 ? -1 : 0);
    tafel.glanz = [[14,10],[13,11],[13,12],[14,11],[13,13]];
    rumpf.glanz = [[10,10],[9,11]];
  });
  /* Lapislazuli: ein flacher, unregelmäßiger Brocken mit Pyritkörnchen */
  sprite('i_lapis', S => {
    const L = S.lage(pal('#0b1a5e','#14298c','#1f3cbc','#3a5ee0','#9cb4ff'), { kante:true });
    S.poly(L, [[7,10],[14,6],[22,7],[27,13],[25,22],[18,27],[9,25],[5,18]]);
    L.muster = (x, y) => (h2(x, y, 358) < .22 ? -1 : h2(x, y, 359) > .85 ? 1 : 0);
    L.glanz = [[12,9],[13,9],[11,10],[15,8]];
    const gold = S.lage(pal('#7a5a18','#b48a2a','#e0b84a','#f0d070','#fff0b0'));
    for(const [x, y] of [[19,12],[11,18],[21,20],[15,15]]) S.punkt(gold, x, y);
  });
  sprite('i_hebel', S => {
    const stab = S.lage(pal('#2e1d0c','#5a3a1a','#7c5226','#9c6b34','#b98545'));
    S.strich(stab, [[14,22],[22,6]], 1.4);
    const fuss = S.lage(PAL.stein, { kante:true });
    S.rechteck(fuss, 8, 20, 16, 7);
    fuss.muster = (x, y) => (h2(x, y, 193) < .25 ? -1 : 0);
  });
  sprite('i_knopf', S => {
    const K = S.lage(PAL.stein, { kante:true });
    S.rechteck(K, 9, 12, 14, 9);
    K.glanz = [[10,13,5],[11,13,5],[12,13,5]];
  });
  sprite('i_verstaerker', S => {
    const L = S.lage(PAL.stein, { kante:true });
    S.poly(L, [[3,19],[16,13],[29,19],[16,25]]);
    const V = S.lage(pal('#34353a','#44454b','#54555b','#63646a','#727379'));
    S.poly(V, [[3,19],[16,25],[16,28],[3,22]]); S.poly(V, [[16,25],[29,19],[29,22],[16,28]]);
    const R = S.lage(pal('#5a0a0a','#a01008','#e02a1a','#ff5a3a','#ff9a80'));
    S.strich(R, [[8,19],[24,19]], .5);
    for(const [x, y] of [[11, 18], [20, 18]]){
      const F = S.lage(pal('#2e1d0c','#5a3a1a','#7c5226','#9c6b34','#b98545')); S.rechteck(F, x, y - 7, 2, 7);
      const K = S.lage(pal('#6a0a08','#b8140e','#e8321e','#ff7250','#ffd0b8')); S.rechteck(K, x, y - 9, 2, 3);
    }
  });
  sprite('i_druckplatte', S => {
    const L = S.lage(PAL.stein, { kante:true });
    S.poly(L, [[3,19],[16,13],[29,19],[16,25]]);
    const V = S.lage(pal('#34353a','#44454b','#54555b','#63646a','#727379'));
    S.poly(V, [[3,19],[16,25],[16,28],[3,22]]); S.poly(V, [[16,25],[29,19],[29,22],[16,28]]);
  });
  sprite('i_schneedecke', S => {
    const L = S.lage(pal('#8ea0b6','#c6d3e2','#dfe8f2','#eef4fa','#ffffff'), { kante:true });
    S.poly(L, [[3,19],[16,13],[29,19],[16,25]]);
    const V = S.lage(pal('#6f8298','#9fb0c4','#b9c8d8','#cfdae6','#e4ecf4'));
    S.poly(V, [[3,19],[16,25],[16,28],[3,22]]); S.poly(V, [[16,25],[29,19],[29,22],[16,28]]);
  });
  sprite('i_platte', S => {
    const mitte = (x, y) => Math.hypot(x + .5 - 16, y + .5 - 16);
    const V = S.lage(pal('#050506','#16161a','#2a2a32','#666676','#a4a4b6'));
    S.oval(V, 16, 16, 12.5, 12.5);
    V.muster = (x, y) => (Math.round(mitte(x, y)) % 3 === 0 && mitte(x, y) > 6 && mitte(x, y) < 11.5 ? -1 : 0);   // Rillen
    // Glanz: ein heller Bogen oben links, ein kurzer unten rechts
    V.glanz = [];
    for(let a = 3.5; a < 4.6; a += 0.1) V.glanz.push([Math.round(15.5 + Math.cos(a)*9.3), Math.round(15.5 + Math.sin(a)*9.3), 3]);
    for(let a = 0.45; a < 1.05; a += 0.12) V.glanz.push([Math.round(15.5 + Math.cos(a)*8.3), Math.round(15.5 + Math.sin(a)*8.3), 3]);
    const E = S.lage(pal('#5a2a08','#b8561a','#e07a2a','#f09a48','#f8c078'));                // Etikett
    S.oval(E, 16, 16, 4.6, 4.6);
    for(const L of [V, E]) S.loesch(L, (x, y) => mitte(x, y) < 1.3);                            // Loch
  });
  sprite('i_egg', S => {
    const L = S.lage(pal('#8a7454','#cdb68e','#e2cfaa','#efe2c4','#fbf4e2'));
    S.oval(L, 16, 18.5, 9.5, 10.5); S.oval(L, 16, 13, 7.5, 8.5);
    L.muster = (x, y) => (h2(x, y, 405) < .06 ? -1 : 0);
    L.glanz = [[11,10],[12,9],[11,11],[13,8],[10,12]];
  });

  /* — Wesen — */
  const haut = (P, s, anteile) => p => p.fuell((x, y) => .7*fbm(x, y, 4, 4, s, 2) + .3*vnoise(x, y, 16, 16, s+1), P, anteile || [8,22,34,26,10], .6);
  const PIG = pal('#c97a78','#d98a87','#e69b97','#f0aca7','#f7bfb9');
  addTex('m_pig', p => { haut(PIG, 301)(p); for(let i = 0; i < 6; i++){ const x = p.r()*TS, y = p.r()*TS; p.put(x, y, hell(PIG[0], .92)); p.put(x+1, y, PIG[0]); } });
  addTex('m_pig_face', p => {
    haut(PIG, 302)(p);
    for(const x0 of [4, 22]){                                            // Augen
      p.rect(x0, 9, 6, 4, [238,238,238]); p.rect(x0 + (x0 < 16 ? 3 : 0), 9, 3, 4, [22,14,18]);
      p.put(x0 + (x0 < 16 ? 3 : 0), 9, [90,70,80]);
    }
    const S = pal('#b85f63','#d77d80','#eb9796','#f6b1ad');
    for(let y = 15; y < 25; y++) for(let x = 9; x < 23; x++){
      const r = x === 9 || x === 22 || y === 15 || y === 24;
      p.put(x, y, r ? S[0] : (y === 16 || x === 10 ? S[3] : S[2]));
    }
    p.rect(11, 18, 3, 4, [110,50,56]); p.rect(18, 18, 3, 4, [110,50,56]);
    p.put(11, 18, [150,80,86]); p.put(18, 18, [150,80,86]);
  });
  addTex('m_pig_leg', p => {
    haut(PIG, 303)(p);
    for(let y = 25; y < TS; y++) for(let x = 0; x < TS; x++) p.quant(x, y, .35 + (y === 25 ? .4 : 0) + (vnoise(x, y, 8, 8, 304) - .5)*.3, pal('#3a2a24','#54403a','#6a544c','#806a60'), .5);
  });
  const ZH = pal('#35592b','#406a34','#4c7b3e','#598c48','#679c54');
  addTex('m_zsk', p => { haut(ZH, 311)(p); for(let i = 0; i < 5; i++){ const x = p.r()*TS, y = p.r()*TS; p.rect(x, y, 2, 2, hell(ZH[0], .75)); } });
  addTex('m_zarm', p => p.d.set(texData[TEX.m_zsk]));           // Arme: gemalt wie die Haut, nach Vorbild eigenes Bild
  addTex('m_zface', p => {
    haut(ZH, 312)(p);
    for(const x0 of [5, 19]){ p.rect(x0, 11, 8, 5, [16,26,14]); p.rect(x0 + 1, 12, 6, 3, [8,14,8]); p.put(x0 + (x0 < 16 ? 5 : 2), 13, [140,40,30]); }
    p.rect(14, 17, 4, 3, hell(ZH[0], .7));
    for(let x = 9; x < 23; x++) p.put(x, 23 + (x % 3 === 0 ? 1 : 0), [22,34,20]);
    p.rect(10, 24, 12, 2, [30,44,26]);
    for(let y = 3; y < 8; y++) p.put(24, y, hell(ZH[0], .8));
  });
  addTex('m_zshirt', p => {
    const P = pal('#1e4f58','#27616c','#2f7280','#3a8493','#4a96a4');
    p.fuell((x, y) => .5*fbm(x, y, 2, 8, 321, 3) + .5*vnoise(x, y, 16, 16, 322), P, [8,22,34,26,10], .5);
    for(let x = 0; x < TS; x++){ p.put(x, 0, P[0]); p.put(x, 1, P[1]); }
    for(let x = 0; x < TS; x++){ const riss = h2(x, 1, 323) < .35; if(riss) for(let y = TS - 1 - (h2(x, 2, 323)*5|0); y < TS; y++) p.put(x, y, ZH[2]); }
    p.rect(20, 12, 5, 4, [58,44,30]); p.rect(21, 13, 3, 2, [72,54,36]);
  });
  addTex('m_zpants', p => {
    const P = pal('#232a58','#2c356b','#36407e','#414c90','#5260a2');
    p.fuell((x, y) => .5*fbm(x, y, 8, 2, 331, 3) + .5*vnoise(x, y, 16, 16, 332), P, [8,22,34,26,10], .5);
    for(let y = 0; y < TS; y += 4) p.put(15, y, P[4]);
    p.rect(4, 20, 6, 5, [70,78,140]); for(let x = 4; x < 10; x++) p.put(x, 20, [110,118,176]);
  });
  addTex('m_skin', p => haut(pal('#a8764f','#bb865d','#cc966b','#d9a679','#e4b688'), 341)(p));
  /* — Eisengolem: helles, rissiges Eisen mit Rost und einer Ranke; im
     Gesicht ein schwerer Brauenwulst und kleine rote Augen — */
  const GOLEM = pal('#8c8781','#a6a19a','#bcb7af','#cec9c1','#dedad3','#ebe8e2');
  const golemEisen = (p, s) => {
    p.fuell((x, y) => .6*fbm(x, y, 4, 4, s, 3) + .4*vnoise(x, y, 16, 16, s + 1), GOLEM, [6,14,28,30,16,6], .5);
    for(let i = 0; i < 4; i++){ const x = p.r()*TS | 0, y = p.r()*TS | 0; p.weg(x, y, 4 + (p.r()*5 | 0), p.r() < .5 ? 1 : -1, 1, hell(GOLEM[0], .78), 255, .5); }
    for(let i = 0; i < 6; i++){ const x = p.r()*TS | 0, y = p.r()*TS | 0; p.put(x, y, [150, 98, 62]); p.put(x + 1, y, [126, 80, 50]); }
  };
  /* — Lohe: glühend gelb-orange, dunkle Augen; ihre Ruten; Enderman: schwarz, lila Augen — */
  const LOHE = pal('#b85a00','#d87800','#ee9a10','#f8bc30','#ffe070');
  addTex('m_lohe', p => haut(LOHE, 1311, [6,18,34,28,14])(p));
  addTex('m_lohe_face', p => {
    haut(LOHE, 1312, [6,18,34,28,14])(p);
    for(const x0 of [6, 20]){ p.rect(x0, 13, 6, 3, [120, 40, 0]); p.rect(x0 + 1, 14, 4, 1, [60, 16, 0]); }
    p.rect(9, 21, 14, 2, [150, 60, 0]);
  });
  addTex('m_lohe_rute', p => haut(pal('#a85400','#d88400','#f0aa20','#ffd040','#fff090'), 1313, [4,14,34,32,16])(p));
  const ENDER = pal('#060608','#0c0b10','#121018','#18141f','#1e1828');
  addTex('m_ender', p => haut(ENDER, 1321)(p));
  addTex('m_ender_face', p => {
    haut(ENDER, 1322)(p);
    for(const x0 of [4, 18]){ p.rect(x0, 18, 10, 2, [206, 60, 250]); p.rect(x0 + 3, 18, 4, 2, [232, 160, 255]); }
  });
  /* — Enderdrache: schwarze Schuppen, lila Augen; Flügel als dunkle Haut mit hellen Knochen; Endkristall rosa — */
  const DRACHE = pal('#0e0d12','#16151c','#1d1b24','#24222c','#2c2934');
  addTex('m_drache', p => { haut(DRACHE, 1341)(p); for(let i = 0; i < 14; i++){ const x = p.r()*TS, y = p.r()*TS; p.rect(x, y, 3, 2, [40, 36, 50]); } });
  addTex('m_drache_kopf', p => {
    haut(DRACHE, 1342)(p);
    for(const x0 of [4, 20]){ p.rect(x0, 10, 8, 4, [190, 60, 230]); p.rect(x0 + 2, 11, 4, 2, [240, 170, 255]); }
    p.rect(6, 24, 20, 2, [8, 6, 10]);
  });
  addTex('m_drache_fluegel', p => {
    p.fuell((x, y) => .6*fbm(x, y, 4, 4, 1343, 2) + .4*vnoise(x, y, 8, 8, 1344), pal('#1a1820','#222029','#2a2733','#33303d'), null, .5);
    for(let k = 0; k < 4; k++){ const y0 = 3 + k*8; for(let x = 0; x < TS; x++) p.put(x, (y0 + (x >> 3)) % TS, [70, 66, 80]); }
  });
  // nur die Augen des Drachen, sonst durchsichtig: leuchten im Dunkeln (wie dragon_eyes beim Vorbild)
  addTex('m_drache_augen', p => { p.klar(); for(const x0 of [4, 20]){ p.rect(x0, 10, 8, 4, [200, 80, 240]); p.rect(x0 + 2, 11, 4, 2, [250, 200, 255]); } });
  addTex('m_leer', p => { for(let i = 0; i < p.d.length; i += 4){ p.d[i] = p.d[i+1] = p.d[i+2] = 40; p.d[i+3] = 0; } });   // ganz durchsichtig (grau, nicht schwarz: wegen des Filterns)
  addTex('m_kristall', p => {
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      const rand = x < 3 || y < 3 || x > TS - 4 || y > TS - 4;
      p.put(x, y, rand ? [230, 170, 236] : [150, 70, 170], rand ? 255 : 150);
    }
  });
  addTex('m_kristall_kern', p => p.fuell((x, y) => vnoise(x, y, 8, 8, 1351), pal('#d070e0','#e898f0','#f8c8ff','#ffffff'), null, .4));
  addTex('m_golem', p => {
    golemEisen(p, 394);
    let x = 6 + (p.r()*20 | 0);
    for(let y = 0; y < 22; y++){
      p.put(x, y, [50, 108, 34]);
      if(y % 4 === 1){ p.put(x + 1, y, [72, 142, 46]); p.put(x - 1, y + 1, [60, 124, 40]); }
      if(p.r() < .3) x += p.r() < .5 ? 1 : -1;
    }
  });
  addTex('m_golem_face', p => {
    golemEisen(p, 396);
    for(let x = 3; x < 29; x++){ p.put(x, 8, GOLEM[1]); p.put(x, 9, hell(GOLEM[0], .8)); p.put(x, 10, hell(GOLEM[0], .9)); p.put(x, 11, GOLEM[4]); }
    for(const x0 of [6, 21]){ p.rect(x0, 12, 5, 3, [44, 40, 38]); p.rect(x0 + 1, 13, 3, 1, [200, 44, 32]); p.put(x0 + 2, 13, [240, 90, 60]); }
    p.rect(11, 29, 10, 1, GOLEM[0]);
    for(let y = 15; y < TS; y++) if(h2(y, 3, 397) < .7) p.put(27 + ((y >> 3) & 1), y, [50, 108, 34]);
  });
  /* — Dorfbewohner: Haut, ein Gesicht mit durchgehender Braue und grünen
     Augen (die Nase ist ein eigener Kasten), eine helle Kutte, die der Beruf färbt — */
  const DORF_HAUT = pal('#a26c4c','#ae7654','#b9805d','#c38a66','#cd946f','#d79f79');
  /** glatte Haut mit Rundung: oben heller, zu den Rändern dunkler */
  const dorfHaut = (p, s) => {
    p.fuell((x, y) => .8*fbm(x, y, 2, 2, s, 2) + .2*vnoise(x, y, 8, 8, s + 1), DORF_HAUT, [4,14,32,30,14,6], .7);
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      const rand = Math.min(x, TS - 1 - x);
      if(rand < 2) p.tone(x, y, .9 + rand*.04);
      if(y < 3) p.tone(x, y, 1.05);
    }
  };
  addTex('m_dorf_haut', p => {
    dorfHaut(p, 381);
    for(let i = 0; i < 5; i++){ const x = p.r()*TS | 0, y = p.r()*TS | 0; p.put(x, y, DORF_HAUT[1]); }
  });
  addTex('m_dorf_face', p => {
    dorfHaut(p, 382);
    const B = pal('#2e1c12','#44291a','#5a3824');
    // Stirn: ein paar Falten, darunter die dicke, leicht gebogene Braue
    for(const y of [4, 6]) for(let x = 9; x < 23; x++) if(h2(x, y, 383) < .55) p.tone(x, y, .9);
    for(let x = 3; x < 29; x++){
      const tief = (x > 12 && x < 19) ? 1 : 0;
      p.put(x, 8 + tief, B[1]); p.put(x, 9 + tief, B[(x + 1) % 3 ? 0 : 2]);
      if(x > 4 && x < 27 && h2(x, 7, 384) < .45) p.put(x, 7 + tief, B[2]);
    }
    // Augen: Schatten darüber, Weiß, grüne Iris nach innen, Pupille, unten ein Lid
    for(const [x0, iris] of [[5, 9], [20, 20]]){
      for(let x = x0; x < x0 + 7; x++){ p.tone(x, 11, .82); p.put(x, 12, [236, 232, 222]); p.put(x, 13, [226, 222, 212]); p.tone(x, 14, .86); }
      p.rect(iris, 12, 3, 2, [58, 150, 74]); p.put(iris + (iris < 16 ? 1 : 1), 12, [24, 78, 38]); p.put(iris + (iris < 16 ? 2 : 0), 13, [96, 186, 104]);
    }
    // Wangen rosig, Mund unter der Nase, Kinn im Schatten
    for(const x0 of [4, 23]) for(let y = 17; y < 21; y++) for(let x = x0; x < x0 + 5; x++) if((x + y) % 2 || y === 18) p.put(x, y, mischen(p.get(x, y), [214, 118, 104], .35));
    for(let x = 11; x < 21; x++){ p.put(x, 26, [120, 66, 50]); if(x > 11 && x < 20) p.put(x, 27, [176, 104, 84]); }
    for(let x = 0; x < TS; x++){ p.tone(x, TS - 2, .9); p.tone(x, TS - 1, .82); }
  });
  addTex('m_dorf_kutte', p => {
    // grober Stoff mit tiefen Falten; hell, weil der Beruf ihn färbt
    const P = pal('#8c8c88','#a8a8a4','#c0c0bc','#d4d4d0','#e6e6e2','#f4f4f0');
    p.fuell((x, y) => .55*(.5 + .5*Math.sin((x + fbm(x, y, 2, 4, 385, 2)*6)*TAU/8)) + .3*fbm(x, y, 8, 4, 386, 2) + .15*h2(x, y, 387), P, [5,12,26,30,19,8], .45);
    for(let y = 0; y < TS; y += 2) for(let x = (y >> 1) & 1; x < TS; x += 4) if(h2(x, y, 388) < .5) p.tone(x, y, .93);    // Webstruktur
    for(let y = 0; y < 8; y++){ p.put(15 - y, y, P[0]); p.put(16 + y, y, P[0]); p.put(14 - y, y, P[5]); p.put(17 + y, y, P[5]); }   // Kragen
    for(let x = 0; x < TS; x++){ p.put(x, TS - 4, P[5]); p.put(x, TS - 3, P[1]); p.put(x, TS - 2, P[2]); p.put(x, TS - 1, P[0]); } // Saum
    for(let x = 1; x < TS; x += 3) p.put(x, TS - 3, P[4]);                                                                    // Naht
  });
  /* — Schleim: eine grüne, durchscheinende Hülle, darin ein dunklerer Kern — */
  const SCHLEIM = pal('#4f9a3c','#5cae46','#6cc253','#7fd264','#9be07e');
  addTex('m_schleim', p => {
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      const n = .6*fbm(x, y, 4, 4, 351, 2) + .4*h2(x >> 1, y >> 1, 352);
      const rand = x < 2 || y < 2 || x >= TS - 2 || y >= TS - 2;
      p.quant(x, y, clamp(n + (rand ? .18 : 0), 0, .99), SCHLEIM, .5, rand ? 175 : 105 + (n*45|0));
    }
    for(let i = 0; i < 7; i++){ const x = 3 + p.r()*26 | 0, y = 3 + p.r()*26 | 0; p.put(x, y, SCHLEIM[4], 165); p.put(x + 1, y, SCHLEIM[3], 150); }
  });
  addTex('m_schleim_kern', p => p.fuell((x, y) => .6*fbm(x, y, 4, 4, 353, 2) + .4*vnoise(x, y, 8, 8, 354),
    pal('#2f6a24','#377a2b','#418a33','#4c9a3b'), [15, 35, 35, 15], .6));
  addTex('m_schleim_auge', p => p.fuell((x, y) => vnoise(x, y, 8, 8, 355), pal('#122010','#18291a','#1f3320'), null, .5));

  /* — Mitspieler: Haare, Gesicht, ein helles Hemd (wird eingefärbt), Hose — */
  const SP_HAUT = pal('#b07c55','#c28b62','#d09a70','#dcaa7e','#e7ba8e');
  const SP_HAAR = pal('#2c1b10','#3b2516','#4a301c','#5a3b23','#6b482c');
  addTex('m_sp_haar', p => {
    p.fuell((x, y) => .6*fbm(x, y, 8, 2, 361, 3) + .4*vnoise(x, y, 16, 4, 362), SP_HAAR, [10,24,32,24,10], .5);
    for(let i = 0; i < 7; i++){ const x = (p.r()*TS) | 0; for(let y = 0; y < TS; y += 2) if(h2(x, y, 363) < .6) p.put(x, y, SP_HAAR[4]); }
  });
  addTex('m_sp_gesicht', p => {
    haut(SP_HAUT, 364)(p);
    // Pony: unten gezackt
    for(let x = 0; x < TS; x++){
      const tief = 6 + ((h2(x >> 2, 0, 365)*4) | 0);
      for(let y = 0; y < tief; y++) p.put(x, y, SP_HAAR[1 + (((x + y) >> 1) % 3)]);
    }
    for(const x0 of [7, 19]){                                            // Augen
      p.rect(x0, 13, 6, 3, [240,240,236]);
      p.rect(x0 + (x0 < 16 ? 3 : 0), 13, 3, 3, [52,86,150]);
      p.put(x0 + (x0 < 16 ? 4 : 1), 13, [18,28,52]);
      p.rect(x0, 11, 6, 1, SP_HAAR[1]);                                  // Brauen
    }
    p.rect(15, 17, 2, 3, hell(SP_HAUT[1], .9));                          // Nase
    p.rect(12, 22, 8, 1, [140,78,64]); p.rect(13, 23, 6, 1, [168,98,82]);   // Mund
  });
  addTex('m_sp_hemd', p => {
    const P = pal('#9c9c9c','#b2b2b2','#c6c6c6','#d8d8d8','#e8e8e8');
    p.fuell((x, y) => .5*fbm(x, y, 2, 8, 366, 3) + .5*vnoise(x, y, 16, 16, 367), P, [6,18,34,30,12], .5);
    for(let y = 0; y < 6; y++) for(let x = 13 - y; x <= 18 + y && y < 5; x++) if(x === 13 - y || x === 18 + y) p.put(x, y, P[0]);
    for(let x = 0; x < TS; x++){ p.put(x, TS - 1, P[0]); p.put(x, TS - 2, P[1]); }
  });
  addTex('m_sp_arm', p => {
    haut(SP_HAUT, 368)(p);
    for(let y = TS - 6; y < TS; y++) for(let x = 0; x < TS; x++) p.put(x, y, hell(SP_HAUT[1], .9 - (y - TS + 6)*.02));
  });
  addTex('m_sp_hose', p => {
    const P = pal('#1f2c52','#283766','#31437a','#3c518e','#4a60a0');
    p.fuell((x, y) => .5*fbm(x, y, 8, 2, 369, 3) + .5*vnoise(x, y, 16, 16, 370), P, [8,22,34,26,10], .5);
    const S = pal('#2a2a2e','#3a3a40','#4a4a52');
    for(let y = TS - 6; y < TS; y++) for(let x = 0; x < TS; x++) p.put(x, y, S[y === TS - 6 ? 2 : (x + y) % 2]);
  });
  /* — Rüstung der Mitspieler: helles Grau, das Material (Leder, Eisen, Gold,
     Diamant) färbt drawSpieler ein. Eine Platte hat einen dunklen Rand,
     oben links Glanz und unten rechts Schatten. — */
  const RG = pal('#6a6a6a','#868686','#a0a0a0','#b8b8b8','#cecece','#e6e6e6');
  const platte = (p, s, x0, y0, x1, y1) => {
    for(let y = y0; y <= y1; y++) for(let x = x0; x <= x1; x++){
      let v = .48 + (vnoise(x, y, 8, 8, s) - .5)*.3;
      if(x === x0 || y === y0 || x === x1 || y === y1) v = .05;
      else if(x === x0 + 1 || y === y0 + 1) v = .95;
      else if(x === x1 - 1 || y === y1 - 1) v = .25;
      p.quant(x, y, v, RG, .3);
    }
  };
  addTex('m_r_platte', p => platte(p, 371, 0, 0, TS - 1, TS - 1));
  addTex('m_r_helm_vorn', p => {                                        // vorn offen fürs Gesicht
    platte(p, 372, 0, 0, 5, 25); platte(p, 373, TS - 6, 0, TS - 1, 25);
    platte(p, 374, 0, 0, TS - 1, 10);
  });
  addTex('m_r_brust', p => {
    platte(p, 375, 0, 0, TS - 1, TS - 1);
    for(let y = 3; y < 24; y++){ p.put(15, y, RG[1]); p.put(16, y, RG[5]); }          // Grat
    for(let x = 2; x < TS - 2; x++){                                                   // Gürtel
      p.put(x, 24, RG[0]); for(let y = 25; y < 28; y++) p.put(x, y, RG[(x + y) % 3 ? 1 : 2]); p.put(x, 28, RG[4]);
    }
  });
  addTex('m_r_hose', p => {
    platte(p, 376, 0, 0, TS - 1, TS - 1);
    for(let x = 2; x < TS - 2; x++){ p.put(x, 5, RG[0]); p.put(x, 6, RG[4]); p.put(x, 19, RG[1]); p.put(x, 20, RG[4]); }
  });
  addTex('m_r_stiefel', p => {
    platte(p, 377, 0, 0, TS - 1, TS - 1);
    for(let y = TS - 7; y < TS; y++) for(let x = 0; x < TS; x++) p.put(x, y, RG[y === TS - 7 ? 0 : (x + y) % 2]);   // Sohle
  });

  /* — Kuh: braun mit weißen Flecken — */
  const KUH = pal('#3b2415','#472c1a','#543420','#613c25','#6e452b'), WEISS = pal('#b3ada2','#c8c3b8','#dcd7cc','#ebe7de');
  const kuhFell = (p, s) => {
    haut(KUH, s)(p);
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      const f = fbm(x, y, 2, 2, s + 50, 3);
      if(f > .6) p.quant(x, y, .3 + (vnoise(x, y, 16, 16, s + 51) - .5)*.5 + (f - .6)*1.2, WEISS, .6);
    }
  };
  addTex('m_kuh', p => kuhFell(p, 351));
  addTex('m_kuh_face', p => {
    haut(KUH, 352)(p);
    for(let y = 0; y < 22; y++) for(let x = 12; x < 20; x++) p.quant(x, y, .5 + (vnoise(x, y, 8, 8, 353) - .5)*.4, WEISS, .5);
    for(const x0 of [4, 22]){ p.rect(x0, 10, 6, 4, [18,12,8]); p.rect(x0 + (x0 < 16 ? 0 : 4), 10, 2, 2, [236,232,224]); }
    const M = pal('#9a7464','#b38a78','#c89c88','#d9ae98');
    for(let y = 21; y < 31; y++) for(let x = 7; x < 25; x++){
      const r = x === 7 || x === 24 || y === 21 || y === 30;
      p.put(x, y, r ? M[0] : (y === 22 || x === 8 ? M[3] : M[2]));
    }
    p.rect(10, 24, 3, 3, [52,30,24]); p.rect(19, 24, 3, 3, [52,30,24]);
  });
  addTex('m_kuh_bein', p => {
    kuhFell(p, 354);
    for(let y = 18; y < 26; y++) for(let x = 0; x < TS; x++) p.quant(x, y, .5 + (vnoise(x, y, 8, 8, 355) - .5)*.4, WEISS, .5);
    for(let y = 26; y < TS; y++) for(let x = 0; x < TS; x++) p.quant(x, y, .35 + (y === 26 ? .4 : 0), pal('#1a1410','#2a221c','#3a302a','#4a4038'), .5);
  });
  addTex('m_horn', p => p.fuell((x, y) => y/TS + vnoise(x, y, 8, 8, 356)*.3, pal('#8a806a','#b3a88c','#cfc4a6','#e2d9bd','#efe8d2'), [8,20,34,26,12], .5));
  addTex('m_euter', p => haut(pal('#b87a78','#cc8c89','#dc9e9a','#e8b0ab','#f2c2bd'), 357)(p));

  /* — Schaf — */
  const SCHAFHAUT = pal('#9a8676','#ad9a89','#bfac9b','#cfbdac','#ddcbbb');
  addTex('m_schaf_haut', p => { haut(SCHAFHAUT, 361)(p); for(let i = 0; i < 40; i++) p.put(p.r()*TS, p.r()*TS, SCHAFHAUT[0]); });
  addTex('m_schaf_face', p => {
    haut(SCHAFHAUT, 362)(p);
    for(const x0 of [4, 21]){ p.rect(x0, 11, 7, 4, [236,234,228]); p.rect(x0 + (x0 < 16 ? 4 : 0), 11, 3, 4, [24,20,18]); }
    const N = pal('#6a5a4e','#7e6c5e','#94806f');
    for(let y = 19; y < 27; y++) for(let x = 10; x < 22; x++) p.put(x, y, N[(x === 10 || x === 21 || y === 26) ? 0 : (y === 19 ? 2 : 1)]);
    p.rect(12, 21, 2, 2, [40,30,26]); p.rect(18, 21, 2, 2, [40,30,26]);
    for(let x = 13; x < 19; x++) p.put(x, 24, [52,40,34]);
  });
  addTex('m_schaf_bein', p => {
    haut(SCHAFHAUT, 363)(p);
    for(let y = 26; y < TS; y++) for(let x = 0; x < TS; x++) p.quant(x, y, .35 + (y === 26 ? .4 : 0), pal('#2a221c','#3a302a','#4a4038','#5a5046'), .5);
  });

  /* — Skelett — */
  const KNOCHEN = pal('#77746a','#948f84','#aeaa9d','#c4c0b2','#d8d4c7');
  const knochen = (p, s) => { haut(KNOCHEN, s)(p); for(let i = 0; i < 4; i++) p.weg(p.r()*TS, p.r()*TS, 4 + (p.r()*5|0), 0, 1, KNOCHEN[0], 255, .5); };
  addTex('m_skelett', p => knochen(p, 371));
  addTex('m_skelett_glied', p => {
    knochen(p, 372);
    for(const y0 of [0, 15, 30]) for(let x = 0; x < TS; x++){ p.put(x, y0, KNOCHEN[4]); p.put(x, y0 + 1, KNOCHEN[1]); }
  });
  addTex('m_skelett_face', p => {
    knochen(p, 373);
    for(const x0 of [5, 19]) for(let y = 9; y < 17; y++) for(let x = x0; x < x0 + 8; x++){
      const r = (x === x0 || x === x0 + 7) && (y === 9 || y === 16);
      if(!r) p.put(x, y, y === 9 ? [40,38,34] : [22,20,18]);
    }
    p.rect(14, 18, 4, 3, [28,26,22]); p.put(15, 21, [28,26,22]); p.put(16, 21, [28,26,22]);
    for(let x = 7; x < 25; x++){ p.put(x, 24, [34,32,28]); if(x % 3 === 0) for(let y = 25; y < 28; y++) p.put(x, y, [44,42,38]); }
    for(let x = 7; x < 25; x++) p.put(x, 28, [34,32,28]);
  });
  addTex('m_skelett_brust', p => {
    p.klar();
    // Rippen mit Lücken, dazwischen sieht man durch
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      const wirbel = x >= 14 && x <= 17;
      const rippe = y % 6 < 3 && y < 24;
      const becken = y >= 26;
      const rand = y < 2;
      if(wirbel || rippe || becken || rand) p.quant(x, y, .45 + (vnoise(x, y, 8, 8, 374) - .5)*.4 + (y % 6 === 0 ? .25 : 0) + (y % 6 === 2 ? -.25 : 0), KNOCHEN, .5);
    }
  });
  addTex('m_bogen', p => {
    // der Bogen in der Hand: senkrecht, Bauch nach links, Sehne rechts
    p.klar();
    for(let y = 1; y < 31; y++){
      const t = (y - 16)/15, bauch = Math.round(4 + 10*(1 - t*t));
      for(let k = 0; k < 3; k++) p.set(24 - bauch - k, y, HOLZ[k === 0 ? 3 : (k === 1 ? 2 : 1)]);
      p.set(26, y, [220,220,212]);
    }
    for(let y = 13; y < 19; y++) for(let x = 8; x < 12; x++) p.set(x, y, [70,44,20]);
  });
  /* — Huhn: weißes Gefieder mit angedeuteten Federreihen — */
  const FEDER = pal('#a9a9a0','#c9c9c0','#dededa','#efefea','#fdfdfb');
  const gefieder = (p, s) => {
    p.fuell((x, y) => .55*fbm(x, y, 4, 4, s, 3) + .45*vnoise(x, y, 16, 16, s + 1), FEDER, [4,12,30,36,18], .6);
    for(let y = 3; y < TS; y += 6) for(let x = 0; x < TS; x++) if(h2(x >> 1, y, s + 2) < .45) p.put(x, y + ((x >> 2) & 1), FEDER[1]);
  };
  addTex('m_huhn', p => gefieder(p, 381));
  addTex('m_huhn_face', p => {
    gefieder(p, 382);
    for(const x0 of [0, 25]){ p.rect(x0, 5, 7, 5, [26,24,22]); p.put(x0 + (x0 ? 1 : 5), 6, [104,100,96]); }   // Augen außen
  });
  addTex('m_huhn_fluegel', p => {
    gefieder(p, 383);
    for(let x = 2; x < TS; x += 5) for(let y = 12; y < TS; y++) p.put(x, y, FEDER[1]);   // Schwungfedern
    for(let x = 0; x < TS; x++){ const tief = 27 + ((h2(x >> 1, 0, 384)*4) | 0); for(let y = tief; y < TS; y++) p.put(x, y, FEDER[0]); }
  });
  addTex('m_huhn_schnabel', p => {
    const S = pal('#8a5410','#c47a12','#e0981e','#f0b43a','#f8cc5a');
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++) p.quant(x, y, (y < 15 ? .75 : .45) + (vnoise(x, y, 8, 8, 385) - .5)*.3, S, .5);
    for(let x = 0; x < TS; x++) p.put(x, 15, S[0]);
  });
  addTex('m_huhn_lappen', p => haut(pal('#6a0c0c','#961616','#b82020','#d23430','#e8554c'), 386)(p));
  const HUHNBEIN = pal('#9a5c14','#c07a1c','#d8962a','#e8b040','#f4c860');
  addTex('m_huhn_bein', p => haut(HUHNBEIN, 387)(p));
  addTex('m_huhn_fuss', p => {
    // drei Zehen nach vorn, eine nach hinten, dazwischen durchsichtig
    p.klar();
    const zeh = (x1, y1) => { for(let i = 0; i <= 24; i++){ const t = i/24; p.rect(Math.round(16 + (x1 - 16)*t) - 2, Math.round(22 + (y1 - 22)*t) - 2, 4, 4, HUHNBEIN[1 + (i & 1)]); } };
    zeh(3, 2); zeh(16, 1); zeh(29, 2); zeh(16, 30);
  });
  /* — Ei im Flug, Schalen und Dotter beim Zerbrechen — */
  addTex('m_ei', p => {
    p.fuell((x, y) => fbm(x, y, 4, 4, 391, 2), pal('#cdb68e','#e2cfaa','#efe2c4','#f7eed8','#fbf4e2'), [6,18,34,28,14], .6);
    for(let i = 0; i < 10; i++) p.put(p.r()*TS, p.r()*TS, [176,150,112]);
  });
  sprite('p_schale', S => {
    const L = S.lage(pal('#8a7454','#cdb68e','#e2cfaa','#efe2c4','#fbf4e2'));
    S.poly(L, [[5,12],[17,4],[28,11],[24,27],[8,24]]);
  });
  sprite('p_dotter', S => {
    const L = S.lage(pal('#8a5a08','#d89010','#f0b020','#f8cc40','#fce27a'));
    S.oval(L, 16, 16, 12, 10);
    L.glanz = [[11,11],[12,10],[11,12]];
  });
  /* Drachenatem: ein lila Wölkchen, das Teilchen für die Atemwolke und die Drachenfeuerbälle */
  sprite('p_atem', S => {
    const L = S.lage(pal('#4a0e6e','#7a1eb0','#a838e0','#cc66f4','#f0b8ff'));
    S.oval(L, 16, 16, 11, 10); S.oval(L, 10, 12, 6, 5); S.oval(L, 22, 20, 6, 5);
    L.muster = (x, y) => (h2(x, y, 1371) < .25 ? -1 : h2(x, y, 1372) > .8 ? 1 : 0);
    L.glanz = [[12,10],[13,10],[12,11]];
  });
  sprite('p_herz', S => {
    const L = S.lage(pal('#6a0c16','#b01c2c','#e0303c','#f25a5e','#ff9c9c'));
    S.oval(L, 11, 12, 6.5, 6.5); S.oval(L, 21, 12, 6.5, 6.5); S.poly(L, [[5,14],[27,14],[16,27]]);
    L.glanz = [[8,9],[9,8],[10,8],[8,10]];
  });
  addTex('m_pfeil', p => {
    // längs: Spitze links, Schaft, Federn rechts
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      if(x < 6) p.put(x, y, x < 2 ? [200,202,208] : [120,122,130]);
      else if(x < 25) p.quant(x, y, .5 + (y < 10 ? .3 : y > 22 ? -.3 : 0), HOLZ, .4);
      else p.put(x, y, (x + y) % 3 ? [236,236,232] : [200,200,196]);
    }
  });
  /* — aus fertigen Bildern umgefärbt: Kornblume (die Blüte des Mohns in Blau)
     und die Decken der farbigen Betten — */
  addTex('kornblume', p => umfaerben(p, texData[TEX.rose], istRot, [74, 112, 238]));
  for(const b of BETTEN) addTex('bett_' + b.key, p => umfaerben(p, texData[TEX.bed_top], istRot, b.farbe));

  /* — Obsidian: fast schwarz, darin violette Schlieren und helle Splitter;
     in 16 × 16 gemalt, scharf vergrößert — */
  const fein = (p, fn) => { const f = TS/16; for(let y = 0; y < 16; y++) for(let x = 0; x < 16; x++){ const c = fn(x, y); if(c) for(let j = 0; j < f; j++) for(let i = 0; i < f; i++) p.put(x*f + i, y*f + j, c, c[3] === undefined ? 255 : c[3]); } };
  addTex('obsidian', p => fein(p, (x, y) => {
    const n = fbm(x*TS/16, y*TS/16, 4, 4, 701, 3), k = h2(x, y, 703);
    if(k > .93) return [124, 96, 168];                                  // Splitter
    return n > .62 ? [62, 44, 98] : n > .5 ? [38, 26, 60] : n > .38 ? [22, 16, 34] : [14, 10, 22];
  }));
  /* — Lava: glühendes Orange mit gelben Adern und dunkleren, erstarrenden
     Flecken; kachelbar, denn der Shader schiebt sie langsam durch — */
  addTex('lava', p => fein(p, (x, y) => {
    const n = fbm(x*TS/16, y*TS/16, 8, 8, 911, 2), k = h2(x, y, 913);
    if(n > .7) return [255, 214, 96];
    if(n > .58) return [246, 150, 36];
    if(n > .4) return k > .85 ? [196, 66, 10] : [222, 104, 20];
    return k > .7 ? [150, 40, 8] : [186, 62, 12];
  }));
  /* — Netherrack: rotbraun, grob, mit dunklen Rissen — */
  addTex('netherrack', p => fein(p, (x, y) => {
    const n = fbm(x*TS/16, y*TS/16, 8, 8, 931, 2), k = h2(x, y, 933);
    if(k > .9) return [74, 22, 22];
    return n > .62 ? [140, 58, 54] : n > .48 ? [114, 42, 40] : n > .34 ? [98, 34, 34] : [82, 26, 28];
  }));
  /* — Netherportal: violett, wirbelnd; halb durchsichtig gezeichnet — */
  addTex('portal', p => fein(p, (x, y) => {
    const n = fbm(x*TS/16, y*TS/16, 4, 4, 951, 3), w = Math.sin((x + y*0.7)*0.9 + n*6);
    const v = .5 + .5*w;
    return [Math.round(88 + 90*v), Math.round(24 + 40*v), Math.round(170 + 80*v), 200];
  }));
  /* — Feuerzeug: ein Stahlbügel und ein Stück Feuerstein — */
  sprite('i_feuerzeug', S => {
    const stahl = S.lage(pal('#2c2c30', '#55565e', '#8a8c96', '#b7b9c2', '#dcdee6'));
    S.rechteck(stahl, 6, 8, 12, 4); S.rechteck(stahl, 6, 8, 4, 14); S.rechteck(stahl, 14, 8, 4, 10);
    const stein = S.lage(pal('#1a1a1c', '#2e2e34', '#46464e', '#5e5e68', '#7a7a86'));
    S.rechteck(stein, 16, 18, 10, 9);
  });
  /* — Wirrwald: blaugrün statt rot. Nezel oben, an der Seite hängt der
     Bewuchs über das Netherrack; Stiele dunkel mit leuchtenden Adern;
     Warzenblöcke fleischig türkis; Pilzlicht orange und warm — */
  const WIRR = [[14, 84, 90], [20, 112, 116], [26, 140, 140], [44, 170, 160], [96, 214, 196]];
  const wirrTon = (n, k) => WIRR[Math.max(0, Math.min(4, Math.floor(n*5.2 - .6 + (k > .9 ? 1 : 0))))];
  addTex('wirr_nyzel', p => fein(p, (x, y) => wirrTon(fbm(x*TS/16, y*TS/16, 8, 8, 1201, 2), h2(x, y, 1203))));
  addTex('wirr_nyzel_seite', p => fein(p, (x, y) => {
    const tief = 3 + Math.floor(h2(x, 0, 1205)*3) + (h2(x, 1, 1206) > .75 ? 2 : 0);
    if(y < tief) return wirrTon(fbm(x*TS/16, y*TS/16, 8, 8, 1201, 2), h2(x, y, 1203));
    const n = fbm(x*TS/16, y*TS/16, 8, 8, 931, 2), k = h2(x, y, 933);
    if(k > .9) return [74, 22, 22];
    return n > .62 ? [140, 58, 54] : n > .48 ? [114, 42, 40] : n > .34 ? [98, 34, 34] : [82, 26, 28];
  }));
  addTex('wirr_stiel', p => fein(p, (x, y) => {
    const ader = Math.sin(x*1.7 + h2(x, 0, 1211)*2 + Math.sin(y*0.5 + x)*0.6);
    const k = h2(x, y, 1213);
    if(ader > .82) return k > .5 ? [36, 186, 172] : [24, 150, 146];
    return ader > .3 ? [60, 52, 84] : k > .8 ? [32, 26, 48] : [46, 40, 66];
  }));
  addTex('wirr_stiel_oben', p => fein(p, (x, y) => {
    const dx = x - 7.5, dy = y - 7.5, r = Math.max(Math.abs(dx), Math.abs(dy));
    if(r > 6.5) return h2(x, y, 1221) > .5 ? [24, 150, 146] : [46, 40, 66];
    const ring = (Math.floor(r) & 1) === 0;
    return ring ? [104, 48, 98] : [78, 34, 76];
  }));
  addTex('wirr_warze', p => fein(p, (x, y) => {
    const n = fbm(x*TS/16, y*TS/16, 4, 4, 1231, 3), k = h2(x, y, 1233);
    if(k > .92) return [120, 236, 214];
    return n > .62 ? [44, 196, 176] : n > .48 ? [24, 160, 150] : n > .34 ? [18, 132, 128] : [14, 104, 104];
  }));
  addTex('pilzlicht', p => fein(p, (x, y) => {
    const n = fbm(x*TS/16, y*TS/16, 4, 4, 1241, 3), k = h2(x, y, 1243);
    if(k > .9) return [255, 236, 176];
    return n > .6 ? [255, 206, 120] : n > .45 ? [246, 168, 76] : n > .32 ? [226, 132, 52] : [190, 96, 36];
  }));
  addTex('wirr_wurzeln', p => fein(p, (x, y) => {
    // fünf dünne Halme von unten, oben leicht gebogen
    for(const [x0, h, s] of [[3, 9, 1], [6, 12, -1], [8, 14, 1], [10, 11, 1], [13, 8, -1]]){
      if(y < 16 - h) continue;
      const t = (15 - y)/h, xx = Math.round(x0 + s*t*t*2);
      if(x === xx) return t > .7 ? [70, 206, 190] : t > .35 ? [28, 160, 150] : [18, 112, 112];
    }
    return null;
  }));
  addTex('wirr_pilz', p => fein(p, (x, y) => {
    // Hut oben (türkis, orange Punkte), dünner Stiel darunter
    const hut = y >= 3 && y <= 7 && Math.abs(x - 7.5) <= 6 - (y === 3 ? 3 : y === 4 ? 1 : 0);
    if(hut) return h2(x, y, 1251) > .8 ? [246, 128, 40] : y === 7 ? [16, 112, 110] : [28, 160, 150];
    if(y > 7 && y <= 14 && (x === 7 || x === 8)) return x === 7 ? [196, 168, 186] : [156, 126, 150];
    return null;
  }));
  /* — Feuer: Flammenzungen, unten weißgelb, oben dunkelrot, dazwischen durchsichtig — */
  addTex('feuer', p => fein(p, (x, y) => {
    const zunge = 5 + 9*h2(x >> 1, 0, 1291) + 2*Math.sin(x*1.3);
    const hoehe = 15 - y;
    if(hoehe > zunge || (hoehe > zunge - 3 && h2(x, y, 1292) > .6)) return null;
    const t = hoehe/zunge;
    return t < .25 ? [255, 236, 150] : t < .5 ? [252, 184, 48] : t < .75 ? [234, 110, 20] : [180, 46, 10];
  }));
  /* — Das End: Endstein (blassgelb, gesprenkelt), Rahmen (oben grünlich mit
     Mulde für das Auge, an den Seiten ein dunkler Streifen), Portal (schwarz
     mit Sternen), Drachenei (schwarz, lila Tupfen) — */
  const endTon = (x, y, s) => { const n = fbm(x*TS/16, y*TS/16, 8, 8, s, 2), k = h2(x, y, s + 1);
    if(k > .92) return [186, 188, 128]; return n > .62 ? [236, 238, 184] : n > .45 ? [222, 224, 166] : n > .3 ? [208, 210, 150] : [196, 198, 140]; };
  addTex('endstein', p => fein(p, (x, y) => endTon(x, y, 1301)));
  const rahmenOben = (x, y) => {
    const r = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
    if(r > 6.5) return h2(x, y, 1311) > .5 ? [62, 104, 84] : [48, 86, 70];
    if(r > 3.5) return h2(x, y, 1312) > .7 ? [70, 120, 96] : [40, 74, 62];
    return [22, 40, 36];
  };
  addTex('endrahmen_oben', p => fein(p, rahmenOben));
  addTex('endrahmen_auge', p => fein(p, (x, y) => {
    const d = Math.hypot(x - 7.5, y - 7.5);
    if(d < 1.6) return [8, 14, 10];
    if(d < 3.6) return d < 2.6 ? [36, 132, 86] : [26, 96, 64];
    return rahmenOben(x, y);
  }));
  addTex('endrahmen_seite', p => fein(p, (x, y) => y < 3 ? (h2(x, y, 1313) > .5 ? [62, 104, 84] : [40, 74, 62]) : y === 3 ? [30, 54, 46] : endTon(x, y, 1314)));
  addTex('endportal', p => fein(p, (x, y) => {
    const k = h2(x, y, 1321);
    if(k > .95) return [200, 250, 230]; if(k > .9) return [60, 200, 180]; if(k > .86) return [40, 110, 160];
    return h2(x >> 2, y >> 2, 1322) > .5 ? [10, 16, 22] : [4, 8, 12];
  }));
  addTex('drachenei', p => fein(p, (x, y) => h2(x, y, 1331) > .88 ? [110, 40, 140] : h2(x, y, 1332) > .6 ? [24, 18, 30] : [12, 8, 16]));
  /* — Netherziegel: kleine, dunkelrote Ziegel mit fast schwarzen Fugen — */
  addTex('netherziegel', p => fein(p, (x, y) => {
    const reihe = y >> 2, v = (x + (reihe & 1)*4) & 7;
    if((y & 3) === 3 || v === 7) return [26, 12, 15];
    const k = h2(x, y, 1271), stein = h2((x + (reihe & 1)*4) >> 3, reihe, 1272);
    const c = stein > .6 ? [72, 34, 40] : stein > .3 ? [60, 28, 34] : [50, 24, 29];
    return (y & 3) === 0 ? hell(c, 1.18) : k > .85 ? hell(c, .82) : c;
  }));
  /* — Monsterspawner: ein Käfig aus dunklem Eisen, innen leer — */
  addTex('spawner', p => fein(p, (x, y) => {
    const rand = x === 0 || y === 0 || x === 15 || y === 15, stab = (x % 5 === 0) || (y % 5 === 0);
    if(rand) return (x + y) & 1 ? [44, 54, 66] : [32, 40, 50];
    if(stab) return h2(x, y, 1281) > .7 ? [70, 84, 100] : [36, 44, 56];
    return null;
  }));
  sprite('i_enderauge', S => {
    const L = S.lage(pal('#0c2a1c','#1c5a34','#2f8a4a','#5cbc6a','#b8f0a8'), { kante:true });
    S.oval(L, 16, 16, 10, 10);
    const A = S.lage(pal('#101418','#1c2a22','#2e4a34','#3e6a44','#58905a'));
    S.oval(A, 16, 16, 3.2, 6);
    L.glanz = [[11,10],[12,10],[11,11],[10,12]];
  });
  sprite('i_netherziegel', S => {
    const L = S.lage(pal('#1e0c10','#36161c','#4e2228','#682e36','#86424a'), { kante:true });
    S.poly(L, [[4,14],[22,9],[28,15],[10,22]]); S.poly(L, [[4,14],[10,22],[10,26],[4,18]]); S.poly(L, [[10,22],[28,15],[28,19],[10,26]]);
  });
  /* — Lohenrute, Lohenstaub, Enderperle — */
  sprite('i_lohenrute', S => {
    const L = S.lage(pal('#7a3a00','#c06a00','#f0a400','#ffd23a','#fff4a0'));
    S.strich(L, [[7,26],[25,8]], 1.8);
    L.glanz = [[10,22],[14,18],[18,14],[22,10]];
  });
  sprite('i_lohenstaub', S => {
    const L = S.lage(pal('#8a3800','#c86400','#f09a10','#ffc83a','#fff09a'), { kante:true });
    S.poly(L, [[5,25],[10,17],[16,13],[22,16],[27,25],[16,28]]);
    S.oval(L, 9, 11, 2, 2); S.oval(L, 24, 10, 1.6, 1.6); S.oval(L, 17, 7, 1.4, 1.4);
    L.muster = (x, y) => (h2(x, y, 1261) < .3 ? -1 : h2(x, y, 1262) > .75 ? 1 : 0);
  });
  sprite('i_enderperle', S => {
    const L = S.lage(pal('#062a26','#0c4a42','#167a6a','#2fa890','#a0f0dc'), { kante:true });
    S.oval(L, 16, 16, 10, 10);
    L.muster = (x, y) => (Math.hypot(x - 16, y - 16) < 4 ? -2 : 0);
    L.glanz = [[11,10],[12,10],[11,11],[10,12],[13,9]];
  });
  /* — Braustand: in der Mitte der Stab (oben golden, unten glühend), oben die
     Arme mit den Haken für die Flaschen, unten der Sockel. Die Arme nimmt das
     Modell aus der rechten Hälfte, den Stab aus den Spalten 7 und 8 (wie beim
     Vorbild); das ganze Bild ist zugleich das Symbol im Inventar. */
  addTex('braustand', p => {
    const E = [52, 52, 56], G = [118, 118, 122], H = [158, 158, 164];
    const bild = {};
    const set = (x, y, c) => { bild[y*16 + x] = c; };
    for(let x = 1; x <= 14; x++){ set(x, 3, x === 1 || x === 14 ? E : H); set(x, 4, E); }
    for(const x of [2, 3, 12, 13]){ set(x, 2, G); set(x, 5, G); set(x, 6, E); }
    for(let x = 5; x <= 10; x++) set(x, 11, x === 5 || x === 10 ? E : H);
    for(let x = 4; x <= 11; x++) set(x, 12, x === 4 || x === 11 ? E : G);
    for(let x = 2; x <= 13; x++) set(x, 13, x === 2 || x === 13 ? E : G);
    for(let x = 1; x <= 14; x++) set(x, 14, E);
    for(let y = 2; y <= 13; y++){
      const t = (y - 2)/11, c = [Math.round(246 - 18*t), Math.round(222 - 112*t), Math.round(96 - 60*t)];
      set(7, y, c); set(8, y, hell(c, .8));
    }
    fein(p, (x, y) => bild[y*16 + x]);
  });

  buildTexturenMehr();

  /* — Gleiche Bilder teilen sich eine Lage: Lagen sind knapp (höchstens 256,
     und das Gitter der Chunks zählt sie in Bytes). Nur, wenn sie wirklich
     gleich sind. — */
  const gleich = [['i_hebel', 'hebel'], ['m_bogen', 'i_bow']].filter(([n, z]) => {
    const a = texData[TEX[n]], b = texData[TEX[z]];
    return a && b && a.length === b.length && a.every((v, i) => v === b[i]);
  });
  // dazu Bilder, die ähnlich genug sind: die Splitter eines zerbrochenen Eis zeigen die Eierschale
  gleich.push(['p_schale', 'm_ei']);
  for(const [n] of gleich){ const i = texNames.indexOf(n); texNames.splice(i, 1); texData.splice(i, 1); }
  /* Die Chunks zählen ihre Bildlagen in einem Byte: alles, was in der Welt
     als Block liegt, gehört nach vorn (unter 256). Wesen, Gegenstände und
     Teilchen (i_, m_, p_) zeichnen mit eigenen Nummern und dürfen dahinter
     liegen, soweit die Grafikkarte so viele Lagen kann. */
  const nurWesen = n => /^(i_|m_|p_)/.test(n);
  const ordnung = texNames.map((n, i) => i).sort((a, b) => (nurWesen(texNames[a]) - nurWesen(texNames[b])) || a - b);
  const namen = ordnung.map(i => texNames[i]), daten = ordnung.map(i => texData[i]);
  texNames.length = 0; texData.length = 0; texNames.push(...namen); texData.push(...daten);
  for(const k of Object.keys(TEX)) delete TEX[k];
  texNames.forEach((n, i) => { TEX[n] = i; });
  for(const [n, z] of gleich) TEX[n] = TEX[z];
}

/* ── Symbole für die Oberfläche ────────────────────────────────────── */
const _layerCanvas = new Map();
function layerCanvas(name){
  if(_layerCanvas.has(name)) return _layerCanvas.get(name);
  const cv = document.createElement('canvas'); cv.width = TS; cv.height = TS;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(TS, TS);
  const L = TEX[name];
  if(L !== undefined) img.data.set(texData[L]);
  ctx.putImageData(img, 0, 0);
  _layerCanvas.set(name, cv);
  return cv;
}
const _iconCache = new Map();
/** Bilder haben sich geändert: auf die Karte, Symbole neu malen */
function texturenNeuLaden(namen){
  if(typeof R !== 'undefined') R.lagenNeu(namen);
  _layerCanvas.clear(); _iconCache.clear();
  // Leiste und Fächer merken sich, was sie zeigen — vergessen lassen
  if(typeof HUD !== 'undefined') HUD.lastHot = null;
  if(typeof document !== 'undefined') for(const d of document.querySelectorAll('#hotbar *, #beh *')) if(d._sig !== undefined) d._sig = null;
  if(typeof symboleVorwaermen === 'function') symboleVorwaermen();
  if(typeof Game !== 'undefined' && Game.player && Game.running){ HUD.refreshHotbar(); if(Screens.open) Screens.render(); }
}
/** flaches Symbol: die Textur selbst */
function iconURL(texName){
  const k = 'f:' + texName;
  if(_iconCache.has(k)) return _iconCache.get(k);
  const url = layerCanvas(texName).toDataURL();
  _iconCache.set(k, url);
  return url;
}
/**
 * Würfel in Iso-Ansicht: oben, links (Vorderseite), rechts. Die Seiten
 * werden abgedunkelt wie im Spiel, damit der Block im Inventar so aussieht
 * wie in der Welt. hoehe < 1 für flache Blöcke.
 */
/** Symbol aus Kästen in derselben Ansicht wie isoIconURL. Jeder Kasten:
    k = [x0, y0, z0, x1, y1, z1] im Block (0…1), dazu die Bilder für oben,
    links (+Z) und rechts (+X), zugeschnitten wie im Chunk; ohne Bild bleibt
    eine Fläche weg. Hinten liegende Kästen zuerst angeben. */
function isoKaestenURL(schluessel, kaesten){
  const k0 = 'k:' + schluessel;
  if(_iconCache.has(k0)) return _iconCache.get(k0);
  const S = 96, cv = document.createElement('canvas'); cv.width = S; cv.height = S;
  const c = cv.getContext('2d');
  c.imageSmoothingEnabled = false;
  const e = S/2 - 2, q = e/2, H = S - 4 - e, k32 = 1/TS;
  // Punkt (x, y, z) im Block (0…1) → Bild; x läuft nach rechts vorn, z nach links vorn
  const P = (x, y, z) => [S/2 + e*x - e*z, 2 + q*x + q*z + H*(1 - y)];
  /* Ausschnitt [u0, v0]…[u1, v1] (0…1) des Bildes name; o ist der Bildpunkt
     von (u0, v0), du und dv die Wege für ein ganzes Bild in u und v */
  const flaeche = (name, o, du, dv, u0, v0, u1, v1, dunkel) => {
    const sx = u0*TS, sy = v0*TS, sw = (u1 - u0)*TS, sh = (v1 - v0)*TS;
    c.save();
    c.setTransform(du[0]*k32, du[1]*k32, dv[0]*k32, dv[1]*k32, o[0], o[1]);
    c.drawImage(layerCanvas(name), sx, sy, sw, sh, 0, 0, sw, sh);
    if(dunkel){ c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(0,0,0,' + dunkel + ')'; c.fillRect(0, 0, sw, sh); }
    c.restore();
  };
  for(const { k: [x0, y0, z0, x1, y1, z1], oben, links, rechts } of kaesten){
    if(links) flaeche(links, P(x0, y1, z1), [e, q], [0, H], x0, 1 - y1, x1, 1 - y0, .26);             // +Z, links
    if(rechts) flaeche(rechts, P(x1, y1, z1), [e, -q], [0, H], 1 - z1, 1 - y1, 1 - z0, 1 - y0, .42);  // +X, rechts
    if(oben) flaeche(oben, P(x0, y1, z0), [e, q], [-e, q], x0, z0, x1, z1, 0);                          // Deckel
  }
  const url = cv.toDataURL();
  _iconCache.set(k0, url);
  return url;
}
/** Treppe: hinten die Stufe, vorn die Platte — links sieht man die Stufen, rechts das Profil */
const isoTreppeURL = (oben, seite) => isoKaestenURL('t|' + oben + '|' + seite, [
  { k:[0, .5, 0, 1, 1, .5], oben, links:seite, rechts:seite },
  { k:[0, 0, 0, 1, .5, 1], oben, links:seite, rechts:seite }]);
/** Stufe: die untere Hälfte eines Blocks */
const isoStufeURL = (oben, links, rechts) => isoKaestenURL('s|' + oben + '|' + links + '|' + rechts, [{ k:[0, 0, 0, 1, .5, 1], oben, links, rechts }]);
/** Bett: Rahmen mit Beinen, darauf die Decke, ihr Rand im Bild der Decke */
const isoBettURL = (decke, seite) => isoKaestenURL('b|' + decke, [
  { k:[0, 0, 0, 1, 6/16, 1], links:seite, rechts:seite },
  { k:[0, 6/16, 0, 1, 9/16, 1], oben:decke, links:decke, rechts:decke }]);

function isoIconURL(oben, links, rechts, hoehe = 1){
  const k = 'i:' + oben + '|' + links + '|' + rechts + '|' + hoehe;
  if(_iconCache.has(k)) return _iconCache.get(k);
  const S = 96, cv = document.createElement('canvas'); cv.width = S; cv.height = S;
  const c = cv.getContext('2d');
  c.imageSmoothingEnabled = false;
  const e = S/2 - 2, q = e/2;                         // halbe Breite, Viertel
  const hs = (S - 4 - e) * hoehe;                     // Seitenhöhe
  const y0 = 2 + (S - 4 - e) * (1 - hoehe);
  const k32 = 1/TS;
  const flaeche = (name, a, b, cc, d, x, y, dunkel) => {
    c.save();
    c.setTransform(a*k32, b*k32, cc*k32, d*k32, x, y);
    c.drawImage(layerCanvas(name), 0, 0);
    if(dunkel){ c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(0,0,0,' + dunkel + ')'; c.fillRect(0, 0, TS, TS); }
    c.restore();
  };
  // Seiten erst, dann Deckel — so liegen die Kanten richtig
  flaeche(links,  e, q, 0, hs, 2, y0 + q, .26);
  flaeche(rechts, e, -q, 0, hs, 2 + e, y0 + 2*q, .42);
  flaeche(oben,   e, q, -e, q, S/2, y0, 0);
  const url = cv.toDataURL();
  _iconCache.set(k, url);
  return url;
}

/* ── Seit 26.11: bunte Blöcke, Redstone-Bauteile, neue Waffen ─────────
   Gemalt nach denselben Regeln: feste Paletten, ein Wertfeld verteilt die
   Töne. Mit dem Minecraft-Paket treten dessen Bilder an ihre Stelle. */
function buildTexturenMehr(){
  /** fünf Töne einer Farbe, dunkel → hell; Schwarz bekommt etwas Glanz dazu */
  const toene = (rgb, fs = [.6, .76, .9, 1, 1.12]) => fs.map(f => rgb.map(c => clamp(c*f + (f > 1 ? (f - 1)*70 : 0), 0, 255)));
  const kopie = (name, quelle, fn) => addTex(name, p => {
    const q = texData[TEX[quelle]];
    if(q) p.d.set(q);
    if(fn) fn(p);
  });
  const rahmen = (p, c, dunkel) => {
    for(let i = 0; i < TS; i++){ p.put(i, 0, c); p.put(0, i, c); p.put(i, TS-1, dunkel); p.put(TS-1, i, dunkel); }
  };
  const HOLZ = pal('#2e1d0c','#5c3c1b','#7e5528','#9d6e37','#b88947');
  const MAT = {
    wood:    pal('#3a2410','#6e4d26','#8f6734','#ae8144','#c69c5a'),
    stone:   pal('#2c2d31','#5d5e64','#7c7d83','#9a9ba1','#b9babf'),
    iron:    pal('#3a3b40','#8e9097','#bfc1c7','#dfe1e5','#fbfbfd'),
    gold:    pal('#5c4006','#b98a10','#e5b726','#f8d858','#fff6b4'),
    diamond: pal('#0a4a4c','#1a9492','#33c6c0','#7ae8e0','#dcfffb'),
  };
  const DUNKEL_EISEN = pal('#1e1f23','#34353b','#4a4b52','#62636b','#7d7e86');

  /* — Sechzehn Farben — */
  FARBEN.forEach((f, i) => {
    const P = toene(f.rgb);
    if(f.wolle >= B.WOLLE2) addTex('wolle_' + f.key, p => malWolle(p, P, 301 + i));
    // Beton: glatt und matt, kaum Körnung
    addTex('beton_' + f.key, p => p.fuell((x, y) => .7*vnoise(x, y, 16, 16, 331 + i) + .3*fbm(x, y, 4, 4, 351 + i, 2),
      toene(f.rgb, [.9, .96, 1, 1.04]), [10, 35, 40, 15], .8));
    // Keramik: die Farbe in gebranntem Ton, dazu feine helle und dunkle Sprenkel
    const k = mischen(f.rgb, [150, 92, 66], .42);
    addTex('keramik_' + f.key, p => {
      p.fuell((x, y) => .6*fbm(x, y, 4, 4, 371 + i, 3) + .4*vnoise(x, y, 16, 16, 391 + i), toene(k, [.82, .9, .97, 1.03, 1.08]), [6, 20, 38, 26, 10], .7);
      for(let n = 0; n < 14; n++) p.put(p.r()*TS, p.r()*TS, hell(k, p.r() < .5 ? .8 : 1.15));
    });
    // Glas: durchscheinend, mit Rahmen und zwei Lichtstreifen
    addTex('glas_' + f.key, p => {
      const c = f.rgb;
      for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++) p.put(x, y, c, 118);
      for(let i2 = 0; i2 < TS; i2++){
        p.put(i2, 0, hell(c, 1.25), 220); p.put(0, i2, hell(c, 1.25), 220);
        p.put(i2, TS-1, hell(c, .75), 220); p.put(TS-1, i2, hell(c, .75), 220);
      }
      for(let d = 0; d < 6; d++){ p.put(6 + d, 11 - d, hell(c, 1.5), 170); p.put(9 + d, 12 - d, hell(c, 1.35), 150); p.put(19 + d, 27 - d, hell(c, 1.4), 150); }
    });
    // Farbstoff: ein Häufchen Pulver mit Glanz
    sprite('i_farbe_' + f.key, S => {
      const L = S.lage(toene(f.rgb, [.45, .7, .88, 1, 1.18]), { kante:true });
      S.poly(L, [[5,25],[9,17],[15,12],[21,14],[26,21],[27,26],[16,28]]);
      S.oval(L, 9, 10, 2.4, 2.4); S.oval(L, 23, 9, 1.8, 1.8);
      L.muster = (x, y) => (h2(x, y, 411 + i) < .22 ? -1 : h2(x, y, 431 + i) > .8 ? 1 : 0);
    });
  });
  addTex('keramik', p => {
    p.fuell((x, y) => .6*fbm(x, y, 4, 4, 451, 3) + .4*vnoise(x, y, 16, 16, 452), pal('#7a4630','#87503a','#935a42','#9c6249','#a76c52'), [6, 20, 38, 26, 10], .7);
    for(let n = 0; n < 14; n++) p.put(p.r()*TS, p.r()*TS, p.r() < .5 ? [120, 70, 50] : [180, 120, 92]);
  });
  addTex('ton', p => {
    p.fuell((x, y) => .55*fbm(x, y, 4, 4, 461, 3) + .45*vnoise(x, y, 16, 16, 462), pal('#7f8592','#8f95a2','#9ca2b0','#a8aebb','#b6bcc8'), [6, 20, 38, 26, 10], .7);
    for(let n = 0; n < 10; n++){ const x = p.r()*TS, y = p.r()*TS; p.put(x, y, [196, 200, 210]); p.put(x + 1, y + 1, [120, 126, 138]); }
  });

  /* — Redstone — */
  const platte = (name, P) => sprite(name, S => {
    const L = S.lage(P, { kante:true });
    S.poly(L, [[3,19],[16,13],[29,19],[16,25]]);
    const V = S.lage(P.map(c => hell(c, .7)));
    S.poly(V, [[3,19],[16,25],[16,28],[3,22]]); S.poly(V, [[16,25],[29,19],[29,22],[16,28]]);
  });
  platte('i_platte_holz', MAT.wood); platte('i_platte_gold', MAT.gold); platte('i_platte_eisen', MAT.iron);
  sprite('i_holzknopf', S => { const K = S.lage(MAT.wood, { kante:true }); S.rechteck(K, 9, 12, 14, 9); K.glanz = [[10,13,4],[11,13,4],[12,13,4]]; });

  // Beobachter: dunkler Stein; vorn ein Gesicht mit Schlitzaugen, hinten ein roter Punkt
  const beobGrund = (p, s) => p.fuell((x, y) => .6*fbm(x, y, 4, 4, s, 3) + .4*vnoise(x, y, 16, 16, s + 1),
    pal('#2b2c30','#35363b','#3f4046','#4a4b51','#56575e'), [8, 22, 34, 26, 10], .6);
  addTex('beob_vorne', p => {
    beobGrund(p, 471); rahmen(p, [96, 97, 104], [24, 24, 28]);
    for(let x = 4; x < 28; x++){ p.put(x, 13, [20, 20, 24]); p.put(x, 18, [20, 20, 24]); }
    for(const x0 of [7, 18]) for(let y = 14; y < 18; y++) for(let x = x0; x < x0 + 7; x++) p.put(x, y, y === 14 ? [150, 152, 160] : [96, 98, 106]);
  });
  const beobHinten = an => p => {
    beobGrund(p, 481); rahmen(p, [96, 97, 104], [24, 24, 28]);
    for(let y = 12; y < 20; y++) for(let x = 12; x < 20; x++){
      const r = Math.max(Math.abs(x - 15.5), Math.abs(y - 15.5));
      p.put(x, y, r > 3 ? [30, 30, 34] : an ? (r < 2 ? [255, 120, 90] : [230, 40, 24]) : (r < 2 ? [110, 20, 16] : [70, 12, 10]));
    }
  };
  addTex('beob_hinten', beobHinten(false)); addTex('beob_hinten_an', beobHinten(true));
  addTex('beob_seite', p => {
    beobGrund(p, 491); rahmen(p, [96, 97, 104], [24, 24, 28]);
    for(let k = 0; k < 5; k++) for(let x = 15 - k; x <= 16 + k; x++) p.put(x, 6 + k, [150, 152, 160]);
    for(let y = 11; y < 26; y++){ p.put(15, y, [130, 132, 140]); p.put(16, y, [110, 112, 120]); }
  });
  addTex('beob_oben', p => {
    beobGrund(p, 501); rahmen(p, [96, 97, 104], [24, 24, 28]);
    for(let y = 3; y < 29; y++) for(const x of [10, 21]) p.put(x, y, [20, 20, 24]);
    for(let y = 4; y < 28; y += 3) for(let x = 11; x < 21; x++) p.put(x, y, [70, 72, 78]);
  });
  // Tageslichtsensor: Holzrahmen, darin blaue Glasfelder (umgekehrt: dunkel)
  const tagOben = um => p => {
    malBretter(p, 511, PAL.brett, false);
    const G = um ? pal('#1c2236','#26304a','#33405e') : pal('#6a8cb0','#8fb2d6','#c4e0f6');
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      const fx = x % 10, fy = y % 10;
      if(x > 1 && y > 1 && x < 30 && y < 30 && fx > 1 && fy > 1) p.put(x, y, G[fx === 2 || fy === 2 ? 2 : (fx + fy) % 5 === 0 ? 0 : 1]);
    }
  };
  addTex('tag_oben', tagOben(false)); addTex('tag_oben_um', tagOben(true));
  addTex('tag_seite', p => { malBretter(p, 513, PAL.brett, false); for(let y = 0; y < 20; y++) for(let x = 0; x < TS; x++) p.tone(x, y, .85); });
  // Zielblock: Heu mit roten Ringen
  const heu = p => p.fuell((x, y) => .7*fbm(x, y, 2, 12, 521, 3) + .3*vnoise(x, y, 32, 4, 522), pal('#9c7a1c','#b89426','#cfab36','#dcbd4a','#ead068'), [6, 18, 34, 28, 14], .6);
  addTex('ziel_seite', p => {
    heu(p);
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      const d = Math.hypot(x - 15.5, y - 15.5);
      if(d < 3) p.put(x, y, [196, 30, 30]); else if(d < 6) p.put(x, y, [236, 230, 220]); else if(d < 10) p.put(x, y, [196, 30, 30]);
      else if(d < 13) p.put(x, y, [236, 230, 220]);
    }
  });
  addTex('ziel_oben', p => { heu(p); for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){ const d = Math.hypot(x - 15.5, y - 15.5); if(d > 6 && d < 10) p.put(x, y, [196, 30, 30]); } });
  // Notenblock: dunkles Holz im Rahmen, wie ein Plattenspieler ohne Deckel
  addTex('notenblock', p => {
    malBretter(p, 531, pal('#3c2412','#4a2e18','#58381e','#664226','#744c2c'), true);
    rahmen(p, [96, 62, 36], [28, 16, 8]);
    for(let i = 2; i < TS - 2; i++){ p.put(i, 2, [40, 24, 12]); p.put(2, i, [40, 24, 12]); p.put(i, TS - 3, [110, 74, 44]); p.put(TS - 3, i, [110, 74, 44]); }
  });
  // TNT: rote Stangen, ein weißes Band mit Schrift
  addTex('tnt_seite', p => {
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      const st = x % 8;
      p.put(x, y, st === 0 ? [120, 20, 16] : st === 1 ? [230, 70, 50] : [200 - (h2(x, y, 541) * 20 | 0), 42, 32]);
    }
    for(let y = 11; y < 21; y++) for(let x = 0; x < TS; x++) p.put(x, y, y === 11 || y === 20 ? [170, 170, 170] : [232, 232, 226]);
    const T = ['###.#..#.###', '.#..##.#..#.', '.#..#.##..#.', '.#..#..#..#.'];
    T.forEach((r, j) => [...r].forEach((c, i) => { if(c === '#') { p.put(4 + i*2, 13 + j, [30, 30, 30]); p.put(5 + i*2, 13 + j, [30, 30, 30]); } }));
  });
  addTex('tnt_oben', p => {
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++) p.put(x, y, (x % 8 === 0 || y % 8 === 0) ? [120, 20, 16] : [206, 48, 36]);
    for(let y = 13; y < 19; y++) for(let x = 13; x < 19; x++) p.put(x, y, [60, 50, 40]);
  });
  addTex('tnt_unten', p => { for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++) p.put(x, y, (x % 8 === 0 || y % 8 === 0) ? [120, 20, 16] : [176, 40, 30]); });
  // Eisentür und Eisenfalltür: Platten mit Nieten
  const eisenFlaeche = (p, s) => {
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++)
      p.quant(x, y, .55 + (fbm(x, y, 1, 16, s, 2) - .5)*.3 + (x === 0 || y === 0 ? .3 : x === TS-1 || y === TS-1 ? -.35 : 0), MAT.iron, .5);
  };
  addTex('eisentuer_oben', p => {
    eisenFlaeche(p, 551);
    for(const x0 of [6, 18]) for(let y = 6; y < 16; y++) for(let x = x0; x < x0 + 8; x++) p.put(x, y, x === x0 || y === 6 ? [70, 72, 78] : [200, 206, 214], 255);
    for(let x = 2; x < 30; x++) p.put(x, 22, [110, 112, 118]);
  });
  addTex('eisentuer_unten', p => {
    eisenFlaeche(p, 552);
    for(let x = 2; x < 30; x++){ p.put(x, 6, [110, 112, 118]); p.put(x, 20, [110, 112, 118]); }
    for(const [x, y] of [[4,3],[27,3],[4,28],[27,28]]) p.put(x, y, [80, 82, 88]);
    p.rect(24, 12, 3, 4, [70, 72, 78]);
  });
  sprite('i_eisentuer', S => {
    const L = S.lage(MAT.iron, { kante:true }); S.rechteck(L, 9, 2, 14, 28);
    const f = S.lage(pal('#1a1a20','#3a5a70','#6a9ab4','#a8d4e8','#e0f4fc'), { kante:true });
    S.rechteck(f, 11, 5, 4, 6); S.rechteck(f, 17, 5, 4, 6);
    const g = S.lage(DUNKEL_EISEN); S.rechteck(g, 19, 18, 2, 2);
  });
  // Falltüren: ein Gitter mit Löchern
  const falltuer = (P, s) => p => {
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      const rand = x < 3 || y < 3 || x > 28 || y > 28;
      const loch = !rand && ((x - 3) % 9 > 5 || (y - 3) % 9 > 5) === false && (x % 9 > 3 && y % 9 > 3);
      if(loch){ p.put(x, y, [0, 0, 0], 0); continue; }
      p.quant(x, y, .5 + (fbm(x, y, 2, 8, s, 2) - .5)*.5 + (rand && (x < 1 || y < 1) ? .25 : 0), P, .5);
    }
  };
  addTex('falltuer', falltuer(PAL.brett, 561)); addTex('eisenfalltuer', falltuer(MAT.iron, 562));
  // Spender und Werfer: Ofen-Seite mit einem Maul
  const maul = (gross, rund) => p => {
    const q = texData[TEX.furn_side]; if(q) p.d.set(q);
    const r = gross ? 6 : 4;
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      const dx = x - 15.5, dy = y - 15.5, d = rund ? Math.hypot(dx, dy) : Math.max(Math.abs(dx), Math.abs(dy));
      if(d < r) p.put(x, y, d < r - 1.5 ? [18, 18, 20] : [70, 70, 76]);
    }
    if(gross) for(const x of [9, 22]) { p.put(x, 9, [20, 20, 24]); p.put(x, 10, [20, 20, 24]); }
  };
  addTex('spender_vorne', maul(true, false)); addTex('spender_vorne_hoch', maul(true, true));
  addTex('werfer_vorne', maul(false, false)); addTex('werfer_vorne_hoch', maul(false, true));
  // Trichter: dunkles Eisen
  addTex('trichter_aussen', p => { for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++) p.quant(x, y, .5 + (fbm(x, y, 4, 4, 571, 2) - .5)*.4 + (x === 0 || y === 0 ? .3 : 0), DUNKEL_EISEN, .5); });
  addTex('trichter_innen', p => { for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++) p.quant(x, y, .25 + (fbm(x, y, 4, 4, 572, 2) - .5)*.3, DUNKEL_EISEN, .5); });
  addTex('trichter_oben', p => {
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      const r = Math.min(x, y, TS - 1 - x, TS - 1 - y);
      p.quant(x, y, r < 4 ? .7 - (r === 3 ? .3 : 0) : .12, DUNKEL_EISEN, .4);
    }
  });
  sprite('i_trichter', S => {
    const L = S.lage(DUNKEL_EISEN, { kante:true });
    S.poly(L, [[4,6],[28,6],[28,13],[22,20],[10,20],[4,13]]);
    S.rechteck(L, 12, 20, 8, 5); S.rechteck(L, 14, 25, 4, 4);
    const I = S.lage(pal('#0c0c0e','#141416','#1c1c20','#24242a','#2c2c32')); S.rechteck(I, 7, 7, 18, 4);
  });
  // Komparator: wie der Verstärker, mit drei Fackeln
  const komparator = an => p => {
    malStein(p, 581, PAL.stein);
    for(let i = 0; i < TS; i++){ p.put(i, 0, [70,71,76]); p.put(i, TS-1, [70,71,76]); p.put(0, i, [70,71,76]); p.put(TS-1, i, [70,71,76]); }
    const R = an ? [255, 60, 40] : [90, 14, 12];
    for(let y = 6; y < 26; y++){ p.put(15, y, R); p.put(16, y, R); }
    for(const [x, y] of [[9, 23], [22, 23], [15, 6]]) p.rect(x - 1, y - 1, 3, 3, an ? [255, 120, 80] : [120, 24, 18]);
  };
  addTex('rs_komparator', komparator(false)); addTex('rs_komparator_an', komparator(true));
  sprite('i_komparator', S => {
    const L = S.lage(PAL.stein, { kante:true }); S.poly(L, [[3,19],[16,13],[29,19],[16,25]]);
    const V = S.lage(pal('#34353a','#44454b','#54555b','#63646a','#727379'));
    S.poly(V, [[3,19],[16,25],[16,28],[3,22]]); S.poly(V, [[16,25],[29,19],[29,22],[16,28]]);
    for(const [x, y] of [[9, 20], [22, 20], [15, 16]]){
      const F = S.lage(HOLZ); S.rechteck(F, x, y - 6, 2, 6);
      const K = S.lage(pal('#6a0a08','#b8140e','#e8321e','#ff7250','#ffd0b8')); S.rechteck(K, x, y - 8, 2, 3);
    }
  });
  // Kupferleuchte: Kupferrahmen, innen ein Glaskolben
  const kupfer = an => p => {
    const K = pal('#6a3418','#94502a','#b8683a','#d4844e','#e8a06a');
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      const r = Math.min(x, y, TS - 1 - x, TS - 1 - y);
      if(r < 5 || (r < 7 && (x === 15 || x === 16 || y === 15 || y === 16))) { p.quant(x, y, .5 + (r === 0 ? .4 : r === 4 ? -.3 : 0) + (fbm(x, y, 4, 4, 591, 2) - .5)*.4, K, .5); continue; }
      const d = Math.hypot(x - 15.5, y - 15.5);
      p.put(x, y, an ? (d < 5 ? [255, 246, 200] : [250, 200, 110]) : (d < 5 ? [90, 70, 50] : [60, 44, 32]));
    }
  };
  addTex('kupferleuchte', kupfer(false)); addTex('kupferleuchte_an', kupfer(true));
  // Schleim und Honig: durchscheinend, innen ein dichterer Kern
  const gelee = (rgb, s, kern) => p => {
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      const r = Math.min(x, y, TS - 1 - x, TS - 1 - y), innen = kern && r > 5 && r < 26;
      const v = .85 + (fbm(x, y, 4, 4, s, 2) - .5)*.3;
      p.put(x, y, hell(rgb, r === 0 ? 1.2 : innen ? v*.85 : v), r === 0 ? 230 : innen ? 215 : 150);
    }
  };
  addTex('schleimblock', gelee([112, 192, 92], 601, true));
  addTex('honig_seite', gelee([236, 160, 40], 602, true)); addTex('honig_oben', gelee([240, 170, 48], 603, true));
  addTex('honig_unten', gelee([214, 140, 32], 604, false));
  // Skulk-Sensor: dunkles Türkis mit leuchtenden Adern
  const skulk = (s, adern) => p => {
    p.fuell((x, y) => .6*fbm(x, y, 4, 4, s, 3) + .4*vnoise(x, y, 16, 16, s + 1), pal('#051a20','#08252e','#0b3038','#0f3b44','#134a54'), [10, 24, 32, 22, 12], .6);
    if(adern) for(let i = 0; i < 18; i++){ const x = p.r()*TS, y = p.r()*TS; p.put(x, y, [40, 220, 220]); p.put(x + 1, y, [20, 150, 160]); }
  };
  addTex('skulk_oben', skulk(611, true)); addTex('skulk_seite', skulk(612, true)); addTex('skulk_unten', skulk(613, false));
  // Redstone-Truhe: wie die Truhe, das Schloss mit einem roten Haken
  kopie('fallentruhe_oben', 'chest_top'); kopie('fallentruhe_seite', 'chest_side');
  kopie('fallentruhe_vorne', 'chest_front', p => { for(let y = 9; y < 17; y++) for(let x = 14; x < 18; x++) if(y > 13 || x === 14 || x === 17) p.put(x, y, [190, 30, 24]); });

  /* — Gegenstände — */
  addTex('i_lava_bucket', p => {
    const q = texData[TEX.i_water_bucket]; if(q) p.d.set(q);
    const L = pal('#a02a00','#d84800','#f87a10','#ffb030','#ffe080');
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      const i = (y*TS + x)*4, r = p.d[i], g = p.d[i+1], b = p.d[i+2];
      if(p.d[i+3] && b > r*1.3 && b > g*1.05) p.put(x, y, L[clamp(Math.floor(b/256*5 + h2(x, y, 621)*.6), 0, 4)], p.d[i+3]);
    }
  });
  sprite('i_schwarzpulver', S => {
    const L = S.lage(pal('#18181a','#2e2e32','#48484e','#64646c','#8a8a92'), { kante:true });
    S.poly(L, [[4,26],[9,17],[16,13],[23,16],[28,26],[16,28]]);
    L.muster = (x, y) => (h2(x, y, 631) < .3 ? -1 : h2(x, y, 632) > .75 ? 1 : 0);
  });
  sprite('i_windrute', S => {
    const L = S.lage(pal('#4a5a8a','#7c8ec4','#a8b8ea','#d0dcfc','#f4f8ff'), { kante:true });
    S.strich(L, [[6,27],[26,5]], 1.6);
    const W = S.lage(pal('#3a8aa0','#5cc0d4','#8ee0ec','#c4f4fa','#ffffff'));
    for(const t of [.25, .5, .75]){ const cx = 6 + 20*t, cy = 27 - 22*t; S.strich(W, [[cx - 4, cy - 1], [cx, cy - 3], [cx + 3, cy + 1]], .6); }
  });
  sprite('i_schwerer_kern', S => {
    const L = S.lage(pal('#1a1a1e','#2c2c32','#3e3e46','#56565e','#74747e'), { kante:true });
    S.poly(L, [[16,6],[27,12],[27,22],[16,28],[5,22],[5,12]]);
    const O = S.lage(pal('#2c2c32','#46464e','#5e5e68','#7a7a84','#9a9aa4')); S.poly(O, [[16,6],[27,12],[16,18],[5,12]]);
  });
  sprite('i_streitkolben', S => {
    const st = S.lage(HOLZ); S.strich(st, [[6,27],[17,15]], 1.5);
    const g = S.lage(MAT.iron, { kante:true }); S.strich(g, [[15,17],[18,14]], 2.2);
    const k = S.lage(pal('#1e1f24','#3a3b42','#585a62','#7c7e86','#a8aab2'), { kante:true });
    S.oval(k, 22, 9, 6, 6);
    for(const [x, y] of [[22,1.5],[29.5,9],[22,16.5],[14.5,9],[27,4],[27,14]]) S.oval(k, x, y, 1.4, 1.4);
    k.glanz = [[20,6],[21,6],[20,7]];
  });
  sprite('i_windkugel', S => {
    const L = S.lage(pal('#4a7a9a','#7ab0cc','#a8d6ea','#d4f0fa','#ffffff'), { kante:true });
    S.oval(L, 16, 16, 10, 10);
    L.muster = (x, y) => { const a = Math.atan2(y - 16, x - 16), d = Math.hypot(x - 16, y - 16); return Math.sin(a*2 + d*.7) > .5 ? 1 : Math.sin(a*2 + d*.7) < -.6 ? -1 : 0; };
  });
  for(const m of ['wood', 'stone', 'iron', 'gold', 'diamond']){
    sprite('i_' + m + '_speer', S => {
      const st = S.lage(HOLZ); S.strich(st, [[4,28],[22,10]], 1.2);
      const sp = S.lage(MAT[m], { kante:true }); S.poly(sp, [[20,8],[28,4],[24,12],[22,13],[19,10]]);
      sp.glanz = [[24,7],[25,6]];
    });
  }
  for(const m of ['iron', 'gold', 'diamond']){
    sprite('i_' + m + '_scheibe', S => {
      const L = S.lage(MAT[m], { kante:true });
      S.oval(L, 16, 16, 12, 12); S.oval(L, 16, 16, 4, 4, 0);
      L.muster = (x, y) => (Math.hypot(x - 16, y - 16) > 10 ? 1 : 0);
      const G = S.lage(HOLZ); S.oval(G, 16, 16, 7, 7); S.oval(G, 16, 16, 4, 4, 0);
      L.glanz = [[9,9],[10,8],[9,10]];
    });
  }
  /* — Kessel: dunkles Gusseisen; oben nur der Rand (die Mitte ist offen), innen dunkler — */
  const guss = pal('#222226','#2e2e33','#3a3a40','#47474e','#56565e');
  const gussFlaeche = (p, s, hell0) => { for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++)
    p.quant(x, y, hell0 + (fbm(x, y, 4, 4, s, 2) - .5)*.35 + (vnoise(x, y, 16, 16, s + 1) - .5)*.12, guss, .5); };
  addTex('kessel_seite', p => {
    gussFlaeche(p, 651, .55);
    for(let x = 0; x < TS; x++){ p.put(x, 0, guss[4]); p.put(x, 1, guss[3]); p.put(x, 6, guss[0]); p.put(x, 7, guss[3]); }
    for(const x of [5, 26]) for(let y = 8; y < 32; y++){ p.put(x, y, guss[0]); p.put(x + 1, y, guss[3]); }
    for(let y = 26; y < TS; y++) for(let x = 8; x < 24; x++) p.put(x, y, [0, 0, 0], 0);      // zwischen den Füßen offen
  });
  addTex('kessel_oben', p => {
    for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++){
      const r = Math.min(x, y, TS - 1 - x, TS - 1 - y);
      if(r >= 4){ p.put(x, y, [0, 0, 0], 0); continue; }
      p.quant(x, y, r === 0 ? .9 : r === 3 ? .15 : .55 + (h2(x, y, 652) - .5)*.2, guss, .4);
    }
  });
  addTex('kessel_innen', p => gussFlaeche(p, 653, .25));
  addTex('kessel_unten', p => { gussFlaeche(p, 654, .4); for(let y = 0; y < TS; y++) for(let x = 0; x < TS; x++) if(x > 7 && x < 24 || y > 7 && y < 24){ if(!(x > 3 && x < 28 && y > 3 && y < 28)) continue; p.tone(x, y, .8); } });
  sprite('i_kessel', S => {
    const L = S.lage(guss, { kante:true });
    S.poly(L, [[4,6],[28,6],[27,24],[24,27],[8,27],[5,24]]);
    S.rechteck(L, 5, 27, 4, 3); S.rechteck(L, 23, 27, 4, 3);
    const I = S.lage(pal('#0c0c0e','#141418','#1c1c20','#24242a','#2c2c32')); S.rechteck(I, 7, 7, 18, 3);
    L.glanz = [[6,8],[6,9],[6,10]];
  });
  // Glasflasche und Wasserflasche
  const flasche = voll => S => {
    const G = S.lage(pal('#5a6a7a','#9fb4c8','#c8dcec','#e4f0fa','#ffffff'), { kante:true });
    S.oval(G, 16, 21, 8, 8); S.rechteck(G, 13, 6, 6, 9);
    const K = S.lage(pal('#4a2e14','#7a5028','#9a6a38','#b88448','#d0a060')); S.rechteck(K, 13, 3, 6, 4);
    if(voll){ const W = S.lage(pal('#14306a','#1f4a9c','#3062c8','#4f80e0','#8ab4f4')); S.oval(W, 16, 22, 6.5, 6); }
    G.glanz = [[11,17],[11,18],[12,16]];
  };
  sprite('i_glasflasche', flasche(false)); sprite('i_wasserflasche', flasche(true));
  // Teilchen: Noten, Wind, Rauch
  sprite('p_note', S => {
    const L = S.lage(pal('#0a4010','#18801e','#30c030','#70e060','#c0ffb0'));
    S.oval(L, 11, 23, 5, 4); S.rechteck(L, 14, 5, 3, 18); S.poly(L, [[14,5],[26,9],[26,14],[17,11]]);
  });
  sprite('p_wind', S => {
    const L = S.lage(pal('#90a8c0','#c0d4e6','#dceaf6','#f0f8ff','#ffffff'));
    S.strich(L, [[4,20],[10,10],[20,8],[26,14],[22,20],[16,18]], 1.4);
  });
  sprite('p_rauch', S => {
    const L = S.lage(pal('#3a3a3e','#5a5a60','#7a7a80','#9a9aa0','#c0c0c6'));
    S.oval(L, 16, 16, 11, 10); S.oval(L, 10, 12, 6, 5); S.oval(L, 22, 20, 6, 5);
    L.muster = (x, y) => (h2(x, y, 641) < .25 ? -1 : h2(x, y, 642) > .8 ? 1 : 0);
  });
}
