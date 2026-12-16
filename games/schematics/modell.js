/* Schemabau — Minecrafts Blockmodelle auswerten.
   Blockzustand → passende Variante(n) aus blockstates/*.json →
   Modell mit allen Eltern → Elemente → Flächen (je 4 Ecken in
   Sechzehnteln, UV in Texturpixeln, Textur, Cullface, Tönung).
   Blöcke ohne Modell-Elemente (Truhen, Betten, Schilder …) zeichnet
   Minecraft als Objekt; die bekommen hier eine einfache Ersatzform. */
'use strict';
(function(){
const SB = window.SB;

const DREH_Y = { north: 'east', east: 'south', south: 'west', west: 'north', up: 'up', down: 'down' };
const DREH_X = { north: 'down', down: 'south', south: 'up', up: 'north', east: 'east', west: 'west' };
const NORMALE = { up: [0, 1, 0], down: [0, -1, 0], north: [0, 0, -1], south: [0, 0, 1], west: [-1, 0, 0], east: [1, 0, 0] };

function Modelle(paket){
  const zCache = new Map(), mCache = new Map();
  const ohneNs = s => String(s).replace(/^minecraft:/, '');

  /* Modell samt Eltern zusammenführen */
  function modell(name){
    name = ohneNs(name);
    if(mCache.has(name)) return mCache.get(name);
    let roh = paket.modelle[name];
    const kette = [];
    let tiefe = 0;
    while(roh && tiefe++ < 20){ kette.push(roh); roh = roh.parent ? paket.modelle[ohneNs(roh.parent)] : null; }
    const texturen = {};
    let elemente = null;
    for(let i = kette.length - 1; i >= 0; i--){
      Object.assign(texturen, kette[i].textures || {});
      if(kette[i].elements) elemente = kette[i].elements;
    }
    const m = { texturen, elemente: elemente || [] };
    mCache.set(name, m);
    return m;
  }
  /* Texturverweis auflösen. Seit 26.x kann ein Eintrag auch ein Objekt
     sein: { "sprite": "minecraft:block/glass", "force_translucent": true } */
  function textur(m, ref){
    let t = ref, n = 0;
    const text = v => v && typeof v === 'object' ? v.sprite : v;
    t = text(t);
    while(t && t[0] === '#' && n++ < 10) t = text(m.texturen[t.slice(1)]);
    return typeof t === 'string' && t[0] !== '#' ? ohneNs(t) : null;
  }

  /* Varianten für einen Zustand finden */
  function passt(bed, p){
    if(bed.OR) return bed.OR.some(b => passt(b, p));
    if(bed.AND) return bed.AND.every(b => passt(b, p));
    for(const k of Object.keys(bed)){
      const erlaubt = String(bed[k]).split('|');
      if(!erlaubt.includes(p[k] === undefined ? '' : String(p[k]))) return false;
    }
    return true;
  }
  function anwendungen(id, p){
    const bs = paket.zustaende[id];
    if(!bs) return null;
    const erst = a => Array.isArray(a) ? a[0] : a;
    if(bs.variants){
      const keys = Object.keys(bs.variants);
      for(const k of keys){
        if(k === '' || k.split(',').every(kv => { const [a, b] = kv.split('='); return String(p[a]) === b; })) return [erst(bs.variants[k])];
      }
      return keys.length ? [erst(bs.variants[keys[0]])] : [];
    }
    if(bs.multipart) return bs.multipart.filter(t => !t.when || passt(t.when, p)).map(t => erst(t.apply));
    return [];
  }

  /* Punkt drehen: Element-Rotation, dann Varianten-Drehung um x und y */
  function elementDrehung(pkt, rot){
    if(!rot || !rot.angle) return pkt;
    const a = rot.angle * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    const o = rot.origin || [8, 8, 8];
    let [x, y, z] = [pkt[0] - o[0], pkt[1] - o[1], pkt[2] - o[2]];
    const f = rot.rescale ? 1 / Math.cos(a) : 1;
    if(rot.axis === 'x'){ [y, z] = [y * c - z * s, y * s + z * c]; y *= f; z *= f; }
    else if(rot.axis === 'y'){ [x, z] = [x * c + z * s, -x * s + z * c]; x *= f; z *= f; }
    else { [x, y] = [x * c - y * s, x * s + y * c]; x *= f; y *= f; }
    return [x + o[0], y + o[1], z + o[2]];
  }
  function variantenDrehung(pkt, vx, vy){
    let [x, y, z] = pkt;
    for(let i = 0; i < ((vx || 0) / 90 & 3); i++) [y, z] = [z, 16 - y];
    for(let i = 0; i < ((vy || 0) / 90 & 3); i++) [x, z] = [16 - z, x];
    return [x, y, z];
  }
  function richtungDrehen(d, vx, vy){
    if(!d) return d;
    for(let i = 0; i < ((vx || 0) / 90 & 3); i++) d = DREH_X[d];
    for(let i = 0; i < ((vy || 0) / 90 & 3); i++) d = DREH_Y[d];
    return d;
  }

  function flaechen(m, vx, vy, aus){
    for(const el of m.elemente){
      const [x1, y1, z1] = el.from, [x2, y2, z2] = el.to;
      const ecken = {
        north: [[x2, y2, z1], [x1, y2, z1], [x1, y1, z1], [x2, y1, z1]],
        south: [[x1, y2, z2], [x2, y2, z2], [x2, y1, z2], [x1, y1, z2]],
        west: [[x1, y2, z1], [x1, y2, z2], [x1, y1, z2], [x1, y1, z1]],
        east: [[x2, y2, z2], [x2, y2, z1], [x2, y1, z1], [x2, y1, z2]],
        up: [[x1, y2, z1], [x2, y2, z1], [x2, y2, z2], [x1, y2, z2]],
        down: [[x1, y1, z2], [x2, y1, z2], [x2, y1, z1], [x1, y1, z1]],
      };
      const stdUv = {
        north: [16 - x2, 16 - y2, 16 - x1, 16 - y1], south: [x1, 16 - y2, x2, 16 - y1],
        west: [z1, 16 - y2, z2, 16 - y1], east: [16 - z2, 16 - y2, 16 - z1, 16 - y1],
        up: [x1, z1, x2, z2], down: [x1, 16 - z2, x2, 16 - z1],
      };
      for(const dir of Object.keys(el.faces || {})){
        const f = el.faces[dir];
        const tex = textur(m, f.texture);
        if(!tex || !ecken[dir]) continue;
        const uv = f.uv || stdUv[dir];
        const uvE = [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]];
        const r = ((f.rotation || 0) / 90) & 3;
        const pos = ecken[dir].map(p => variantenDrehung(elementDrehung(p, el.rotation), vx, vy));
        const uvs = [0, 1, 2, 3].map(k => uvE[(k - r + 4) & 3]);
        const n = richtungDrehen(dir, vx, vy);
        aus.push({ pos, uv: uvs, tex, cull: richtungDrehen(f.cullface, vx, vy) || null, tint: f.tintindex !== undefined && f.tintindex >= 0, dir: n, licht: el.shade === false });
      }
    }
  }

  /* Ersatzform für Objekt-Blöcke: Quader mit der Partikeltextur */
  function ersatz(id, p, tex, aus){
    const i = SB.info(id);
    const boxen = SB.ersatzBoxen ? SB.ersatzBoxen(i, id, p) : [[0, 0, 0, 16, 16, 16]];
    for(const b of boxen) flaechen({ texturen: { all: tex }, elemente: [{ from: [b[0], b[1], b[2]], to: [b[3], b[4], b[5]], faces: { north: { texture: '#all' }, south: { texture: '#all' }, west: { texture: '#all' }, east: { texture: '#all' }, up: { texture: '#all' }, down: { texture: '#all' } } }] }, 0, 0, aus);
  }

  const FLUESSIG = { water: 'block/water_still', lava: 'block/lava_still', bubble_column: 'block/water_still' };

  /* Ergebnis je Zustand: Flächen, ob voll und deckend, Draufsicht */
  function fuer(state){
    if(zCache.has(state)) return zCache.get(state);
    const z = SB.zerlege(state), id = z.id, p = z.props;
    const aus = [];
    let fluessig = null;
    if(FLUESSIG[id]){
      fluessig = FLUESSIG[id];
    } else if(!/^(air|cave_air|void_air|structure_void|light|barrier|moving_piston)$/.test(id)){
      const anw = anwendungen(id, p);
      if(anw === null){
        ersatz(id, p, 'fehlt', aus);
      } else {
        for(const a of anw){
          if(!a || !a.model) continue;
          const m = modell(a.model);
          if(m.elemente.length) flaechen(m, a.x, a.y, aus);
          else {
            const part = textur(m, '#particle');
            let tex = part || 'fehlt';
            const farbe = (id.match(/^([a-z_]+?)_(bed|banner|wall_banner|shulker_box)$/) || [])[1];
            if(/_bed$/.test(id) && farbe) tex = 'block/' + farbe + '_wool';
            ersatz(id, p, tex, aus);
          }
        }
      }
    }
    /* voll und deckend? Dann darf der Nachbar seine Seite weglassen */
    const volleSeiten = new Set();
    for(const f of aus){
      const xs = f.pos.map(q => q[0]), ys = f.pos.map(q => q[1]), zs = f.pos.map(q => q[2]);
      const flach = (a) => Math.max(...a) - Math.min(...a) < .001;
      const deckt = (a, b) => Math.min(...a) <= 0 && Math.max(...a) >= 16 && Math.min(...b) <= 0 && Math.max(...b) >= 16;
      if(flach(xs) && deckt(ys, zs)) volleSeiten.add(xs[0] <= 0 ? 'west' : xs[0] >= 16 ? 'east' : '');
      if(flach(ys) && deckt(xs, zs)) volleSeiten.add(ys[0] <= 0 ? 'down' : ys[0] >= 16 ? 'up' : '');
      if(flach(zs) && deckt(xs, ys)) volleSeiten.add(zs[0] <= 0 ? 'north' : zs[0] >= 16 ? 'south' : '');
    }
    const voll = ['up', 'down', 'north', 'south', 'west', 'east'].every(d => volleSeiten.has(d));
    /* Textur für den Bauplan: die oberste nach oben zeigende Fläche */
    let oben = null, hoch = -1;
    for(const f of aus) if(f.dir === 'up'){ const y = f.pos[0][1]; if(y > hoch){ hoch = y; oben = f.tex; } }
    if(!oben && aus.length) oben = aus[0].tex;
    if(fluessig) oben = fluessig;
    let seite = null;
    for(const f of aus) if(f.dir === 'south' || f.dir === 'north'){ seite = f.tex; break; }
    const e = { id, p, flaechen: aus, voll, fluessig, oben, seite: seite || oben, luft: !aus.length && !fluessig };
    zCache.set(state, e);
    return e;
  }

  return { fuer };
}

/* Tönung wie im Spiel (Ebenen-Farben der Ebene Plains) */
function toenung(id, p){
  const hex = h => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
  if(id === 'redstone_wire'){
    const f = (+p.power || 0) / 15;
    return [f * .6 + (f > 0 ? .4 : .3), Math.max(0, Math.min(1, f * f * .7 - .5)), Math.max(0, Math.min(1, f * f * .6 - .7))];
  }
  if(id === 'birch_leaves') return hex(0x80a755);
  if(id === 'spruce_leaves') return hex(0x619961);
  if(/leaves$|^vine$/.test(id)) return hex(0x48b518);
  if(/water|bubble_column/.test(id)) return hex(0x3f76e4);
  if(id === 'lily_pad') return hex(0x208030);
  if(/^(melon|pumpkin)_stem$/.test(id)){ const a = +p.age || 0; return [a * 32 / 255, (255 - a * 8) / 255, a * 4 / 255]; }
  if(/^attached_(melon|pumpkin)_stem$/.test(id)) return hex(0xe0c71c);
  return hex(0x91bd59);
}

window.SB.Modelle = Modelle;
window.SB.toenung = toenung;
})();
