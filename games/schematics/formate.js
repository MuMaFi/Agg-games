/* Schemabau — Dateiformate.
   NBT lesen und schreiben, gzip ein- und auspacken (eigener Code, damit
   es auch auf Safari ohne Compression Streams läuft) und die drei
   üblichen Formate:
     .litematic  Litematica (Fabric/Forge)
     .schem      Sponge-Schematic v2 — WorldEdit, FAWE, Axiom, Litematica
     .nbt        Vanilla-Konstruktion — Konstruktionsblock, ohne Mods
   Inneres Modell: { name, autor, beschreibung, w, h, l, palette[], daten }
   palette[0] ist immer Luft, daten[x + z*w + y*w*l] zeigt in die Palette. */
'use strict';
(function(){

/* ── CRC32 & gzip (gespeicherte Blöcke) ─────────────────────────── */
const CRC = new Int32Array(256);
for(let n = 0; n < 256; n++){ let c = n; for(let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c; }
function crc32(b){ let c = -1; for(let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; }

function gzip(daten){
  const bloecke = Math.max(1, Math.ceil(daten.length / 65535));
  const out = new Uint8Array(10 + daten.length + bloecke * 5 + 8);
  out.set([0x1f, 0x8b, 8, 0, 0, 0, 0, 0, 0, 255]);
  let p = 10;
  for(let b = 0; b < bloecke; b++){
    const start = b * 65535, len = Math.min(65535, daten.length - start);
    out[p++] = b === bloecke - 1 ? 1 : 0;
    out[p++] = len & 255; out[p++] = len >> 8;
    out[p++] = ~len & 255; out[p++] = (~len >> 8) & 255;
    out.set(daten.subarray(start, start + len), p); p += len;
  }
  const c = crc32(daten), n = daten.length;
  out[p++] = c & 255; out[p++] = (c >>> 8) & 255; out[p++] = (c >>> 16) & 255; out[p++] = c >>> 24;
  out[p++] = n & 255; out[p++] = (n >>> 8) & 255; out[p++] = (n >>> 16) & 255; out[p++] = n >>> 24;
  return out;
}

/* ── inflate (nach dem Vorbild von „puff“) ──────────────────────── */
const LBASE = [3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258];
const LEXT = [0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];
const DBASE = [1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577];
const DEXT = [0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];
const ORDNUNG = [16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];

function inflateRoh(d, start){
  let pos = start, buf = 0, cnt = 0;
  let out = new Uint8Array(Math.max(1024, d.length * 4)), op = 0;
  const platz = n => { if(op + n > out.length){ let m = out.length * 2; while(m < op + n) m *= 2; const o = new Uint8Array(m); o.set(out.subarray(0, op)); out = o; } };
  const bits = n => {
    while(cnt < n){ if(pos >= d.length) throw new Error('Datei ist abgeschnitten'); buf |= d[pos++] << cnt; cnt += 8; }
    const v = buf & ((1 << n) - 1); buf >>>= n; cnt -= n; return v;
  };
  const baum = (laengen, n) => {
    const count = new Uint16Array(16), sym = new Uint16Array(n), offs = new Uint16Array(16);
    for(let i = 0; i < n; i++) count[laengen[i]]++;
    count[0] = 0;
    for(let i = 1; i < 16; i++) offs[i] = offs[i - 1] + count[i - 1];
    for(let i = 0; i < n; i++) if(laengen[i]) sym[offs[laengen[i]]++] = i;
    return { count, sym };
  };
  const lies = h => {
    let code = 0, first = 0, index = 0;
    for(let len = 1; len < 16; len++){
      code |= bits(1);
      const c = h.count[len];
      if(code - c < first) return h.sym[index + (code - first)];
      index += c; first += c; first <<= 1; code <<= 1;
    }
    throw new Error('Kaputte Kompression');
  };
  let fixL, fixD;
  let letzter = 0;
  do {
    letzter = bits(1);
    const typ = bits(2);
    if(typ === 0){
      buf = 0; cnt = 0;
      const len = d[pos] | (d[pos + 1] << 8); pos += 4;
      platz(len); out.set(d.subarray(pos, pos + len), op); op += len; pos += len;
      continue;
    }
    let lb, db;
    if(typ === 1){
      if(!fixL){
        const l = new Uint8Array(288);
        for(let i = 0; i < 288; i++) l[i] = i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8;
        fixL = baum(l, 288); fixD = baum(new Uint8Array(30).fill(5), 30);
      }
      lb = fixL; db = fixD;
    } else if(typ === 2){
      const nlen = bits(5) + 257, ndist = bits(5) + 1, ncode = bits(4) + 4;
      const cl = new Uint8Array(19);
      for(let i = 0; i < ncode; i++) cl[ORDNUNG[i]] = bits(3);
      const cb = baum(cl, 19);
      const l = new Uint8Array(nlen + ndist);
      for(let i = 0; i < nlen + ndist;){
        const s = lies(cb);
        if(s < 16) l[i++] = s;
        else {
          let wert = 0, rep;
          if(s === 16){ wert = l[i - 1]; rep = 3 + bits(2); }
          else if(s === 17) rep = 3 + bits(3);
          else rep = 11 + bits(7);
          while(rep--) l[i++] = wert;
        }
      }
      lb = baum(l.subarray(0, nlen), nlen); db = baum(l.subarray(nlen), ndist);
    } else throw new Error('Kaputte Kompression');
    for(;;){
      let s = lies(lb);
      if(s < 256){ platz(1); out[op++] = s; }
      else if(s === 256) break;
      else {
        s -= 257;
        const len = LBASE[s] + bits(LEXT[s]);
        const ds = lies(db);
        const dist = DBASE[ds] + bits(DEXT[ds]);
        platz(len);
        for(let k = 0; k < len; k++){ out[op] = out[op - dist]; op++; }
      }
    }
  } while(!letzter);
  return out.subarray(0, op);
}

async function gunzip(b){
  if(b[0] !== 0x1f || b[1] !== 0x8b) return b; // schon ungepackt
  if(typeof DecompressionStream === 'function'){
    try {
      const s = new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'));
      return new Uint8Array(await new Response(s).arrayBuffer());
    } catch(e){ /* weiter mit eigenem Entpacker */ }
  }
  const flg = b[3];
  let p = 10;
  if(flg & 4) p += 2 + (b[p] | (b[p + 1] << 8));
  if(flg & 8) while(b[p++]);
  if(flg & 16) while(b[p++]);
  if(flg & 2) p += 2;
  return inflateRoh(b, p);
}

/* ── NBT ────────────────────────────────────────────────────────── */
/* Schreiben: Werte sind {t, v}. Lesen: einfache JS-Werte; Long-Arrays
   kommen als Uint32Array [hoch, tief, hoch, tief …]. */
const T = {
  byte: v => ({ t: 1, v }), short: v => ({ t: 2, v }), int: v => ({ t: 3, v }),
  long: v => ({ t: 4, v }), str: v => ({ t: 8, v: String(v) }),
  bytes: v => ({ t: 7, v }), list: (typ, v) => ({ t: 9, typ, v }), comp: v => ({ t: 10, v }),
  ints: v => ({ t: 11, v }), longs: v => ({ t: 12, v }),
};
const enc = new TextEncoder();

function schreibeNbt(name, wurzel){
  let buf = new Uint8Array(1 << 16), p = 0;
  const platz = n => { if(p + n > buf.length){ let m = buf.length * 2; while(m < p + n) m *= 2; const o = new Uint8Array(m); o.set(buf.subarray(0, p)); buf = o; } };
  const u8 = v => { platz(1); buf[p++] = v & 255; };
  const u16 = v => { platz(2); buf[p++] = (v >> 8) & 255; buf[p++] = v & 255; };
  const u32 = v => { platz(4); buf[p++] = (v >>> 24) & 255; buf[p++] = (v >>> 16) & 255; buf[p++] = (v >>> 8) & 255; buf[p++] = v & 255; };
  const s = v => { const b = enc.encode(v); u16(b.length); platz(b.length); buf.set(b, p); p += b.length; };
  const nutz = (t, v) => {
    switch(t){
      case 1: u8(v); break;
      case 2: u16(v); break;
      case 3: u32(v); break;
      case 4: { const hoch = Math.floor(v / 4294967296); u32(hoch); u32(v - hoch * 4294967296); break; }
      case 7: u32(v.length); platz(v.length); buf.set(v, p); p += v.length; break;
      case 8: s(v); break;
      case 9: { const typ = v.typ || (v.length ? v[0].t : 0); u8(typ); u32(v.length); for(const e of v) nutz(e.t, e.v); break; }
      case 10: for(const k of Object.keys(v)){ const e = v[k]; u8(e.t); s(k); nutz(e.t, e.v); } u8(0); break;
      case 11: u32(v.length); for(const x of v) u32(x); break;
      case 12: u32(v.length / 2); for(let i = 0; i < v.length; i++) u32(v[i]); break;
    }
  };
  u8(10); s(name); nutz(10, wurzel.v);
  return buf.subarray(0, p);
}
/* Listen tragen ihren Elementtyp auch dann, wenn sie leer sind */
function liste(typ, werte){ const v = werte.slice(); v.typ = typ; return { t: 9, v }; }

function liesNbt(b){
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const dec = new TextDecoder();
  let p = 0;
  const s = () => { const n = dv.getUint16(p); p += 2; const t = dec.decode(b.subarray(p, p + n)); p += n; return t; };
  const wert = t => {
    switch(t){
      case 1: return dv.getInt8(p++);
      case 2: { const v = dv.getInt16(p); p += 2; return v; }
      case 3: { const v = dv.getInt32(p); p += 4; return v; }
      case 4: { const h = dv.getInt32(p), l = dv.getUint32(p + 4); p += 8; return h * 4294967296 + l; }
      case 5: { const v = dv.getFloat32(p); p += 4; return v; }
      case 6: { const v = dv.getFloat64(p); p += 8; return v; }
      case 7: { const n = dv.getInt32(p); p += 4; const v = b.slice(p, p + n); p += n; return v; }
      case 8: return s();
      case 9: { const typ = b[p++]; const n = dv.getInt32(p); p += 4; const a = []; for(let i = 0; i < n; i++) a.push(wert(typ)); return a; }
      case 10: { const o = {}; for(;;){ const typ = b[p++]; if(!typ) break; const k = s(); o[k] = wert(typ); } return o; }
      case 11: { const n = dv.getInt32(p); p += 4; const a = new Int32Array(n); for(let i = 0; i < n; i++){ a[i] = dv.getInt32(p); p += 4; } return a; }
      case 12: { const n = dv.getInt32(p); p += 4; const a = new Uint32Array(n * 2); for(let i = 0; i < n * 2; i++){ a[i] = dv.getUint32(p); p += 4; } return a; }
      default: throw new Error('Unbekannter NBT-Typ ' + t);
    }
  };
  const typ = b[p++];
  if(typ !== 10) throw new Error('Keine NBT-Datei');
  const name = s();
  return { name, wert: wert(10) };
}

/* ── Hilfen fürs Modell ─────────────────────────────────────────── */
const DATA_VERSION = 3465; // 1.20.1 — neuere Versionen rechnen das selbst hoch
const { zerlege, baue } = window.SB;

function istLuft(state){ const id = zerlege(state).id; return id === 'air' || id === 'cave_air' || id === 'void_air' || id === 'structure_void'; }

function aufraeumen(s){
  /* Palette eindampfen: Luft an Stelle 0, ungenutzte raus */
  const benutzt = new Uint32Array(s.palette.length);
  for(let i = 0; i < s.daten.length; i++) benutzt[s.daten[i]]++;
  const neu = ['minecraft:air'], karte = new Int32Array(s.palette.length);
  const nachName = new Map([['minecraft:air', 0]]);
  for(let i = 0; i < s.palette.length; i++){
    if(istLuft(s.palette[i])){ karte[i] = 0; continue; }
    if(!benutzt[i]){ karte[i] = -1; continue; }
    const z = zerlege(s.palette[i]);
    const name = baue(z.voll, z.props);
    if(!nachName.has(name)){ nachName.set(name, neu.length); neu.push(name); }
    karte[i] = nachName.get(name);
  }
  const daten = new Uint16Array(s.daten.length);
  for(let i = 0; i < daten.length; i++) daten[i] = Math.max(0, karte[s.daten[i]]);
  return Object.assign({}, s, { palette: neu, daten });
}

/* ── Export ─────────────────────────────────────────────────────── */
function alsSchem(s){
  const pal = {};
  s.palette.forEach((st, i) => { pal[st] = T.int(i); });
  const bytes = [];
  for(let i = 0; i < s.daten.length; i++){
    let v = s.daten[i];
    while(v >= 128){ bytes.push((v & 127) | 128); v >>>= 7; }
    bytes.push(v);
  }
  const wurzel = T.comp({
    Version: T.int(2),
    DataVersion: T.int(DATA_VERSION),
    Width: T.short(s.w), Height: T.short(s.h), Length: T.short(s.l),
    Offset: T.ints([0, 0, 0]),
    Metadata: T.comp({ Name: T.str(s.name || 'Schematic'), Author: T.str(s.autor || 'Schemabau'), Date: T.long(Date.now()), WEOffsetX: T.int(0), WEOffsetY: T.int(0), WEOffsetZ: T.int(0) }),
    PaletteMax: T.int(s.palette.length),
    Palette: T.comp(pal),
    BlockData: T.bytes(new Uint8Array(bytes)),
    BlockEntities: liste(10, []),
  });
  return gzip(schreibeNbt('Schematic', wurzel));
}

function zustandNbt(state){
  const z = zerlege(state);
  const o = { Name: T.str(z.voll) };
  const k = Object.keys(z.props);
  if(k.length){ const p = {}; for(const a of k) p[a] = T.str(z.props[a]); o.Properties = T.comp(p); }
  return T.comp(o);
}

function alsLitematic(s){
  const n = s.palette.length;
  const bits = Math.max(2, Math.ceil(Math.log2(n)));
  const vol = s.w * s.h * s.l;
  const nLongs = Math.ceil(vol * bits / 64);
  /* Worte: [hoch, tief] je Long; die Bits laufen über Long-Grenzen hinweg */
  const lo = new Uint32Array(nLongs), hi = new Uint32Array(nLongs);
  const setzeBit = g => { const L = Math.floor(g / 64), b = g % 64; if(b < 32) lo[L] |= (1 << b) >>> 0; else hi[L] |= (1 << (b - 32)) >>> 0; };
  let gesamt = 0;
  for(let y = 0; y < s.h; y++) for(let z = 0; z < s.l; z++) for(let x = 0; x < s.w; x++){
    const v = s.daten[x + z * s.w + y * s.w * s.l];
    if(v) gesamt++;
    const i = (y * s.l + z) * s.w + x;
    const start = i * bits;
    for(let k = 0; k < bits; k++) if((v >> k) & 1) setzeBit(start + k);
  }
  const worte = new Uint32Array(nLongs * 2);
  for(let L = 0; L < nLongs; L++){ worte[L * 2] = hi[L]; worte[L * 2 + 1] = lo[L]; }
  const jetzt = Date.now();
  const groesse = T.comp({ x: T.int(s.w), y: T.int(s.h), z: T.int(s.l) });
  const name = s.name || 'Schematic';
  const wurzel = T.comp({
    Version: T.int(6),
    SubVersion: T.int(1),
    MinecraftDataVersion: T.int(DATA_VERSION),
    Metadata: T.comp({
      Name: T.str(name), Author: T.str(s.autor || 'Schemabau'), Description: T.str(s.beschreibung || ''),
      RegionCount: T.int(1), TotalBlocks: T.int(gesamt), TotalVolume: T.int(vol),
      TimeCreated: T.long(jetzt), TimeModified: T.long(jetzt),
      EnclosingSize: groesse,
    }),
    Regions: T.comp({
      [name]: T.comp({
        Position: T.comp({ x: T.int(0), y: T.int(0), z: T.int(0) }),
        Size: groesse,
        BlockStatePalette: liste(10, s.palette.map(zustandNbt)),
        BlockStates: T.longs(worte),
        TileEntities: liste(10, []), Entities: liste(10, []),
        PendingBlockTicks: liste(10, []), PendingFluidTicks: liste(10, []),
      }),
    }),
  });
  return gzip(schreibeNbt('', wurzel));
}

function alsNbt(s){
  const bloecke = [];
  for(let y = 0; y < s.h; y++) for(let z = 0; z < s.l; z++) for(let x = 0; x < s.w; x++){
    const v = s.daten[x + z * s.w + y * s.w * s.l];
    if(v) bloecke.push(T.comp({ pos: liste(3, [T.int(x), T.int(y), T.int(z)]), state: T.int(v) }));
  }
  const wurzel = T.comp({
    DataVersion: T.int(DATA_VERSION),
    size: liste(3, [T.int(s.w), T.int(s.h), T.int(s.l)]),
    palette: liste(10, s.palette.map(zustandNbt)),
    blocks: liste(10, bloecke),
    entities: liste(10, []),
  });
  return gzip(schreibeNbt('', wurzel));
}

/* ── Import ─────────────────────────────────────────────────────── */
function zustandAus(o){
  const p = {};
  if(o.Properties) for(const k of Object.keys(o.Properties)) p[k] = String(o.Properties[k]);
  return baue(o.Name, p);
}

function ausSponge(r, name){
  const s = r.Schematic && r.Schematic.Blocks ? r.Schematic : r; // v3 steckt eine Ebene tiefer
  const w = s.Width & 0xffff, h = s.Height & 0xffff, l = s.Length & 0xffff;
  let pal, roh;
  if(s.Blocks && s.Blocks.Palette){ pal = s.Blocks.Palette; roh = s.Blocks.Data; }
  else { pal = s.Palette; roh = s.BlockData; }
  if(!pal || !roh){
    if(s.Blocks && s.Data) throw new Error('Das ist eine alte MCEdit-Schematic (vor 1.13). Die kann Schemabau nicht lesen — bitte in WorldEdit neu als .schem speichern.');
    throw new Error('Keine Blöcke in der Datei gefunden');
  }
  const palette = [];
  for(const k of Object.keys(pal)) palette[pal[k]] = k;
  for(let i = 0; i < palette.length; i++) if(palette[i] === undefined) palette[i] = 'minecraft:air';
  const daten = new Uint16Array(w * h * l);
  let p = 0;
  for(let i = 0; i < daten.length && p < roh.length; i++){
    let v = 0, sh = 0, b;
    do { b = roh[p++] & 255; v |= (b & 127) << sh; sh += 7; } while(b & 128);
    daten[i] = v;
  }
  const meta = s.Metadata || {};
  return { name: meta.Name || name, autor: meta.Author || '', w, h, l, palette, daten };
}

function ausLitematic(r, name){
  const regionen = Object.keys(r.Regions || {}).map(k => r.Regions[k]);
  if(!regionen.length) throw new Error('Keine Regionen in der Datei');
  let min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  const boxen = regionen.map(g => {
    const pos = [g.Position.x, g.Position.y, g.Position.z], gr = [g.Size.x, g.Size.y, g.Size.z];
    const a = pos.map((v, i) => gr[i] < 0 ? v + gr[i] + 1 : v);
    const absG = gr.map(Math.abs);
    for(let i = 0; i < 3; i++){ min[i] = Math.min(min[i], a[i]); max[i] = Math.max(max[i], a[i] + absG[i]); }
    return { g, a, absG };
  });
  const w = max[0] - min[0], h = max[1] - min[1], l = max[2] - min[2];
  if(w * h * l > 6e6) throw new Error(`Diese Schematic ist mit ${w}×${h}×${l} zu groß für den Browser.`);
  const palette = ['minecraft:air'], nachName = new Map([['minecraft:air', 0]]);
  const daten = new Uint16Array(w * h * l);
  for(const { g, a, absG } of boxen){
    const pal = (g.BlockStatePalette || []).map(o => {
      const st = zustandAus(o);
      if(!nachName.has(st)){ nachName.set(st, palette.length); palette.push(st); }
      return nachName.get(st);
    });
    const bits = Math.max(2, Math.ceil(Math.log2(pal.length)));
    const worte = g.BlockStates;
    const [sx, sy, sz] = absG;
    const vol = sx * sy * sz;
    for(let i = 0; i < vol; i++){
      const start = i * bits;
      let v = 0;
      for(let k = 0; k < bits; k++){
        const gb = start + k, L = Math.floor(gb / 64), b = gb % 64;
        const wort = b < 32 ? worte[L * 2 + 1] : worte[L * 2];
        if((wort >>> (b & 31)) & 1) v |= 1 << k;
      }
      const x = i % sx, z = Math.floor(i / sx) % sz, y = Math.floor(i / (sx * sz));
      const X = a[0] - min[0] + x, Y = a[1] - min[1] + y, Z = a[2] - min[2] + z;
      const ziel = pal[v] || 0;
      if(ziel) daten[X + Z * w + Y * w * l] = ziel;
    }
  }
  const meta = r.Metadata || {};
  return { name: meta.Name || name, autor: meta.Author || '', beschreibung: meta.Description || '', w, h, l, palette, daten };
}

function ausStruktur(r, name){
  const [w, h, l] = r.size;
  const pal = r.palette || (r.palettes && r.palettes[0]);
  if(!pal) throw new Error('Keine Palette in der Datei');
  const palette = pal.map(zustandAus);
  palette.unshift('minecraft:air');
  const daten = new Uint16Array(w * h * l);
  for(const b of r.blocks || []){
    const [x, y, z] = b.pos;
    daten[x + z * w + y * w * l] = b.state + 1;
  }
  return { name, w, h, l, palette, daten };
}

async function lies(datei){
  const roh = new Uint8Array(await datei.arrayBuffer());
  const name = datei.name.replace(/\.(litematic|schem|schematic|nbt)$/i, '');
  const { wert } = liesNbt(await gunzip(roh));
  let s;
  if(wert.Regions) s = ausLitematic(wert, name);
  else if(wert.blocks && wert.size) s = ausStruktur(wert, name);
  else if(wert.Palette || wert.BlockData || wert.Schematic || wert.Width !== undefined) s = ausSponge(wert, name);
  else throw new Error('Unbekanntes Format. Erwartet: .litematic, .schem oder .nbt');
  return aufraeumen(s);
}

window.SB = window.SB || {};
Object.assign(window.SB, { formate: { alsSchem, alsLitematic, alsNbt, lies, aufraeumen, gunzip, liesNbt, gzip, inflateRoh } });
})();
