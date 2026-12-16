/* Schemabau — 3D-Ansicht mit Minecrafts eigenen Modellen und Texturen.
   Alle Blocktexturen liegen in einem Atlas. Aus der Schematic entstehen
   drei Meshes (deckend, mit Löchern, durchscheinend). Flächen, die an
   einen vollen deckenden Nachbarn stoßen, fallen weg (wie im Spiel). */
'use strict';
(function(){
const SB = window.SB;
const RICHT = { up: [0, 1, 0], down: [0, -1, 0], north: [0, 0, -1], south: [0, 0, 1], west: [-1, 0, 0], east: [1, 0, 0] };
const HELL = { up: 1, down: .5, north: .8, south: .8, west: .6, east: .6 };

/* ── Atlas aus Mojangs Texturen ─────────────────────────────────── */
async function bild(ab){
  const blob = new Blob([ab], { type: 'image/png' });
  if(window.createImageBitmap){ try { return await createImageBitmap(blob); } catch(e){} }
  return new Promise((ok, nein) => {
    const url = URL.createObjectURL(blob), im = new Image();
    im.onload = () => { URL.revokeObjectURL(url); ok(im); };
    im.onerror = () => { URL.revokeObjectURL(url); nein(new Error('Bild kaputt')); };
    im.src = url;
  });
}

async function baueAtlas(paket, status){
  const namen = Object.keys(paket.texturen).sort();
  const SP = 64, G = 16;
  const reihen = Math.ceil((namen.length + 1) / SP);
  let hoehe = 1; while(hoehe < reihen * G) hoehe *= 2;
  const cv = document.createElement('canvas');
  cv.width = SP * G; cv.height = hoehe;
  const ctx = cv.getContext('2d');
  /* Platz 0: die lila-schwarze „fehlt“-Textur wie im Spiel */
  ctx.fillStyle = '#f800f8'; ctx.fillRect(0, 0, 16, 16);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 8, 8); ctx.fillRect(8, 8, 8, 8);
  const index = new Map([['fehlt', 0]]);
  let n = 1;
  for(let i = 0; i < namen.length; i += 48){
    const teil = namen.slice(i, i + 48);
    const bilder = await Promise.all(teil.map(k => bild(paket.texturen[k]).catch(() => null)));
    teil.forEach((k, j) => {
      const im = bilder[j];
      if(!im) return;
      const slot = n++;
      const w = im.width, h = Math.min(im.height, im.width); // Animationen: erstes Bild
      ctx.drawImage(im, 0, 0, w, h, (slot % SP) * G, Math.floor(slot / SP) * G, G, G);
      index.set(k, slot);
      if(im.close) im.close();
    });
    status && status(Math.min(1, (i + 48) / namen.length));
  }
  /* Je Textur: deckend, mit Löchern oder durchscheinend? */
  const px = ctx.getImageData(0, 0, cv.width, cv.height).data;
  const art = new Map();
  for(const [k, slot] of index){
    const x0 = (slot % SP) * G, y0 = Math.floor(slot / SP) * G;
    let loch = false, halb = false;
    for(let y = 0; y < G; y++) for(let x = 0; x < G; x++){
      const a = px[((y0 + y) * cv.width + x0 + x) * 4 + 3];
      if(a === 0) loch = true; else if(a < 250) halb = true;
    }
    art.set(k, halb ? 'durch' : loch ? 'schnitt' : 'fest');
  }
  return {
    canvas: cv, art,
    slot: k => index.has(k) ? index.get(k) : 0,
    /* Texturpixel (0…16) → Atlas-UV */
    uv(k, u, v){
      const s = this.slot(k);
      const fu = 1 / SP, fv = G / cv.height;
      return [(s % SP) * fu + Math.max(0, Math.min(16, u)) / 16 * fu, 1 - (Math.floor(s / SP) * fv + Math.max(0, Math.min(16, v)) / 16 * fv)];
    },
    /* Eine Kachel als kleines Canvas, wahlweise eingefärbt */
    kachel(k, farbe){
      const s = this.slot(k), c = document.createElement('canvas');
      c.width = c.height = G;
      const x = c.getContext('2d');
      x.drawImage(cv, (s % SP) * G, Math.floor(s / SP) * G, G, G, 0, 0, G, G);
      if(farbe){
        x.globalCompositeOperation = 'multiply';
        x.fillStyle = `rgb(${farbe.map(v => Math.round(v * 255)).join(',')})`;
        x.fillRect(0, 0, G, G);
        x.globalCompositeOperation = 'destination-in';
        x.drawImage(cv, (s % SP) * G, Math.floor(s / SP) * G, G, G, 0, 0, G, G);
      }
      return c;
    },
  };
}

/* Welche Blöcke Minecraft beim Färben mit Biomfarbe tönt */
function getoent(id){ return /grass|fern|leaves|vine|sugar_cane|water|bubble_column|redstone_wire|lily_pad|_stem$/.test(id); }

/* Ersatzformen für Blöcke, die Minecraft als Objekt zeichnet */
function ersatzBoxen(i, id, p){
  const f = p.facing;
  if(/chest$/.test(id)) return [[1, 0, 1, 15, 14, 15]];
  if(/_bed$/.test(id)) return [[0, 3, 0, 16, 9, 16]];
  if(/shulker_box$/.test(id)) return [[0, 0, 0, 16, 16, 16]];
  if(/_wall_sign$|_wall_hanging_sign$/.test(id)){
    const b = { north: [0, 4, 14, 16, 12, 16], south: [0, 4, 0, 16, 12, 2], west: [14, 4, 0, 16, 12, 16], east: [0, 4, 0, 2, 12, 16] }[f || 'north'];
    return [b];
  }
  if(/_sign$/.test(id)) return [[7, 0, 7, 9, 9, 9], [0, 9, 7, 16, 16, 9]];
  if(/_hanging_sign$/.test(id)) return [[1, 0, 7, 15, 10, 9]];
  if(/_banner$/.test(id)) return [[7, 0, 7, 9, 16, 9], [1, 4, 7.5, 15, 16, 8.5]];
  if(/_(head|skull)$/.test(id)) return [[4, 0, 4, 12, 8, 12]];
  if(/conduit/.test(id)) return [[5, 5, 5, 11, 11, 11]];
  if(/decorated_pot/.test(id)) return [[1, 0, 1, 15, 16, 15]];
  return [[0, 0, 0, 16, 16, 16]];
}
SB.ersatzBoxen = ersatzBoxen;

/* ── Gemeinsam für WebGL- und Canvas-Ansicht ───────────────────── */
/* Palette vorbereiten: Modell, Tönung, deckend */
function bereitePalette(modelle, atlas, palette){
  return palette.map(st => {
    const e = modelle.fuer(st);
    const farbe = getoent(e.id) ? SB.toenung(e.id, e.p) : null;
    const deckend = e.voll && e.flaechen.every(f => atlas.art.get(f.tex) === 'fest');
    return Object.assign({}, e, { farbe, deckend });
  });
}

/* Alle sichtbaren Flächen der Ebenen yMin…yMax. Für jede Fläche ruft
   aus(art, ecken, uv, tex, farbe) — ecken in Blockeinheiten, Mitte bei 0. */
function sammle(s, pal, atlas, yMin, yMax, aus){
  const { w, l, daten } = s;
  const ox = -w / 2, oz = -l / 2;
  const at = (x, y, z) => (x < 0 || y < yMin || z < 0 || x >= w || y > yMax || z >= l) ? null : pal[daten[x + z * w + y * w * l]];
  const weiter = (f, X, Y, Z, farbe, hell, art) => {
    const c = f.tint && farbe ? farbe : [1, 1, 1];
    aus(art, f.pos.map(p => [X + p[0] / 16, Y + p[1] / 16, Z + p[2] / 16]), f.uv, f.tex, [c[0] * hell, c[1] * hell, c[2] * hell]);
  };
  for(let y = yMin; y <= yMax; y++) for(let z = 0; z < l; z++) for(let x = 0; x < w; x++){
    const e = pal[daten[x + z * w + y * w * l]];
    if(!e || e.luft) continue;
    const nb = {};
    for(const d in RICHT){ const r = RICHT[d]; nb[d] = at(x + r[0], y + r[1], z + r[2]); }
    if(e.fluessig){
      /* Flüssigkeiten haben kein Modell: Quader, oben etwas tiefer */
      const oben = nb.up && nb.up.id === e.id ? 16 : 14;
      const box = { north: [[16, oben, 0], [0, oben, 0], [0, 0, 0], [16, 0, 0]], south: [[0, oben, 16], [16, oben, 16], [16, 0, 16], [0, 0, 16]], west: [[0, oben, 0], [0, oben, 16], [0, 0, 16], [0, 0, 0]], east: [[16, oben, 16], [16, oben, 0], [16, 0, 0], [16, 0, 16]], up: [[0, oben, 0], [16, oben, 0], [16, oben, 16], [0, oben, 16]], down: [[0, 0, 16], [16, 0, 16], [16, 0, 0], [0, 0, 0]] };
      for(const d in box){
        const n = nb[d];
        if(n && (n.id === e.id || n.deckend)) continue;
        weiter({ pos: box[d], uv: [[0, 0], [16, 0], [16, 16], [0, 16]], tex: e.fluessig, tint: true }, ox + x, y, oz + z, e.farbe, HELL[d], e.id === 'lava' ? 'fest' : 'durch');
      }
    }
    for(const f of e.flaechen){
      if(f.cull){
        const n = nb[f.cull];
        if(n && (n.deckend || (n.id === e.id && n.voll))) continue;
      }
      weiter(f, ox + x, y, oz + z, e.farbe, f.licht ? 1 : HELL[f.dir] || 1, atlas.art.get(f.tex) || 'fest');
    }
  }
}

function Gruppe(){ return { pos: [], uv: [], col: [], idx: [] }; }

/* WebGL starten: erst mit Kantenglättung, dann schlichter, dann WebGL 1.
   Scheitert alles, kommt ein echter Fehler zurück (die App nimmt dann
   die Canvas-Ansicht). */
function webgl(leinwand){
  if(typeof THREE === 'undefined') throw new Error('three.js wurde nicht geladen');
  const versuche = [{ antialias: true }, { antialias: false }, { antialias: false, powerPreference: 'default', failIfMajorPerformanceCaveat: false, precision: 'mediump' }];
  let fehler = null;
  for(const o of versuche){
    try {
      const r = new THREE.WebGLRenderer(Object.assign({ canvas: leinwand }, o));
      if(r.getContext() && !r.getContext().isContextLost()) return r;
    } catch(e){ fehler = e; }
  }
  if(THREE.WebGL1Renderer){
    try { return new THREE.WebGL1Renderer({ canvas: leinwand }); } catch(e){ fehler = e; }
  }
  throw fehler || new Error('WebGL ist nicht verfügbar');
}

function Ansicht(leinwand, paket, atlasDaten){
  const renderer = webgl(leinwand);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const szene = new THREE.Scene();
  szene.background = new THREE.Color(0xeef1ee);
  const kamera = new THREE.PerspectiveCamera(45, 1, .1, 4000);
  const steuer = new THREE.OrbitControls(kamera, leinwand);
  steuer.enableDamping = true; steuer.dampingFactor = .12; steuer.screenSpacePanning = true;
  const atlas = atlasDaten;
  const tex = new THREE.CanvasTexture(atlas.canvas);
  tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
  tex.flipY = true;
  const mFest = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true });
  const mSchnitt = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, alphaTest: .5, side: THREE.DoubleSide });
  const mDurch = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const modelle = SB.Modelle(paket);
  const inhalt = new THREE.Group();
  szene.add(inhalt);
  let rahmen = null, boden = null, ebenenRahmen = null;
  let s = null, pal = null, bisY = Infinity, nurEbene = false, schmutzig = true;

  function mesh(g, mat, order){
    if(!g.idx.length) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(g.col, 3));
    geo.setIndex(g.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(g.idx, 1) : new THREE.Uint16BufferAttribute(g.idx, 1));
    const m = new THREE.Mesh(geo, mat);
    m.renderOrder = order;
    inhalt.add(m);
  }
  function leeren(){ for(const m of inhalt.children.slice()){ inhalt.remove(m); m.geometry.dispose(); } }

  const bereite = palette => bereitePalette(modelle, atlas, palette);
  function flaeche(g, ecken, uv, texName, c){
    const n = g.pos.length / 3;
    for(let k = 0; k < 4; k++){
      const p = ecken[k];
      g.pos.push(p[0], p[1], p[2]);
      const t = atlas.uv(texName, uv[k][0], uv[k][1]);
      g.uv.push(t[0], t[1]);
      g.col.push(c[0], c[1], c[2]);
    }
    g.idx.push(n, n + 3, n + 2, n, n + 2, n + 1);
  }

  function bauen(){
    leeren();
    if(!s) return;
    const { w, h, l } = s;
    const yMax = Math.min(h - 1, bisY), yMin = nurEbene ? yMax : 0;
    const G = { fest: Gruppe(), schnitt: Gruppe(), durch: Gruppe() };
    sammle(s, pal, atlas, yMin, yMax, (art, ecken, uv, texName, farbe) => flaeche(G[art], ecken, uv, texName, farbe));
    mesh(G.fest, mFest, 0); mesh(G.schnitt, mSchnitt, 1); mesh(G.durch, mDurch, 2);
    if(ebenenRahmen){ szene.remove(ebenenRahmen); ebenenRahmen.geometry.dispose(); ebenenRahmen = null; }
    if(bisY < h - 1 || nurEbene){
      ebenenRahmen = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w + .04, 1.02, l + .04)), new THREE.LineBasicMaterial({ color: 0x12a04e }));
      ebenenRahmen.position.set(0, yMax + .5, 0);
      szene.add(ebenenRahmen);
    }
    schmutzig = true;
  }

  function setze(neu){
    s = neu; pal = s ? bereite(s.palette) : null; bisY = Infinity; nurEbene = false;
    for(const o of [rahmen, boden]) if(o){ szene.remove(o); o.geometry.dispose(); }
    rahmen = boden = null;
    if(s){
      rahmen = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(s.w, s.h, s.l)), new THREE.LineBasicMaterial({ color: 0xb9c0b9 }));
      rahmen.position.set(0, s.h / 2, 0);
      szene.add(rahmen);
      let n = Math.max(s.w, s.l) + 6; if(n % 2) n++;
      boden = new THREE.GridHelper(n, n, 0xc9cfc9, 0xdde2dd);
      boden.position.set(s.w % 2 ? .5 : 0, -.002, s.l % 2 ? .5 : 0);
      szene.add(boden);
    }
    bauen(); zuruecksetzen();
  }
  function zuruecksetzen(){
    if(!s) return;
    const r = Math.max(s.w, s.h, s.l);
    steuer.target.set(0, s.h / 2, 0);
    kamera.position.set(r * 1.15 + 3, s.h / 2 + r * .9 + 2, r * 1.35 + 4);
    kamera.far = r * 20 + 200; kamera.updateProjectionMatrix();
    steuer.update(); schmutzig = true;
  }
  function groesse(){
    const w = leinwand.clientWidth, h = leinwand.clientHeight;
    if(!w || !h) return;
    renderer.setSize(w, h, false);
    kamera.aspect = w / h; kamera.updateProjectionMatrix(); schmutzig = true;
  }
  if(window.ResizeObserver) new ResizeObserver(groesse).observe(leinwand);
  window.addEventListener('resize', groesse);
  steuer.addEventListener('change', () => { schmutzig = true; });
  groesse();
  renderer.render(szene, kamera); // Probelauf: scheitert er, fliegt der Fehler noch hier
  const gl = renderer.getContext();
  if(gl.getError && gl.getError() === gl.CONTEXT_LOST_WEBGL) throw new Error('WebGL-Kontext verloren');
  (function schleife(){
    requestAnimationFrame(schleife);
    if(steuer.update()) schmutzig = true;
    if(schmutzig){ renderer.render(szene, kamera); schmutzig = false; }
  })();

  return {
    setze, zuruecksetzen, groesse,
    ebene(y, nur){ bisY = y; nurEbene = !!nur; bauen(); },
    modelle,
  };
}

SB.baueAtlas = baueAtlas;
SB.sammleFlaechen = sammle;
SB.bereitePalette = bereitePalette;
SB.Ansicht = Ansicht;
SB.getoent = getoent;
})();
