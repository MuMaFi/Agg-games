/* Schemabau — 3D-Ansicht ohne WebGL.
   Springt ein, wenn WebGL nicht startet (abgeschaltet, Sperrmodus,
   alte Grafiktreiber …). Zeichnet mit dem normalen 2D-Canvas, den jeder
   Browser kann: parallele Projektion, so wird jede Blockfläche auf dem
   Bildschirm zum Parallelogramm und lässt sich mit einer affinen
   Abbildung exakt texturieren. Reihenfolge: von hinten nach vorn. */
'use strict';
(function(){
const SB = window.SB;

function Ansicht2D(leinwand, paket, atlas){
  const ctx = leinwand.getContext('2d');
  if(!ctx) throw new Error('Canvas fehlt');
  const modelle = SB.Modelle(paket);
  let s = null, pal = null, bisY = Infinity, nurEbene = false;
  let flaechen = [];
  /* Kamera */
  let yaw = .75, pitch = .6, zoom = 20, panX = 0, panY = 0, zielY = 0;
  let W = 1, H = 1, dpr = 1, geplant = false;
  const kacheln = new Map();

  function kachel(tex, farbe){
    const key = tex + '|' + farbe.map(v => Math.round(v * 40)).join(',');
    let c = kacheln.get(key);
    if(!c){
      c = atlas.kachel(tex, farbe.every(v => Math.abs(v - 1) < .02) ? null : farbe.map(v => Math.min(1, v)));
      kacheln.set(key, c);
    }
    return c;
  }

  function bauen(){
    flaechen = [];
    if(!s) return;
    const yMax = Math.min(s.h - 1, bisY), yMin = nurEbene ? yMax : 0;
    SB.sammleFlaechen(s, pal, atlas, yMin, yMax, (art, ecken, uv, tex, farbe) => {
      const [p0, p1, , p3] = ecken;
      const a = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], b = [p3[0] - p0[0], p3[1] - p0[1], p3[2] - p0[2]];
      /* nach außen zeigende Normale (Ecken laufen von außen gesehen im Uhrzeigersinn) */
      const n = [b[1] * a[2] - b[2] * a[1], b[2] * a[0] - b[0] * a[2], b[0] * a[1] - b[1] * a[0]];
      const m = [0, 1, 2].map(i => (ecken[0][i] + ecken[1][i] + ecken[2][i] + ecken[3][i]) / 4);
      flaechen.push({ art, ecken, uv, bild: kachel(tex, farbe), n, m });
    });
    neu();
  }

  function neu(){ if(!geplant){ geplant = true; requestAnimationFrame(zeichne); } }

  function zeichne(){
    geplant = false;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#eef1ee'; ctx.fillRect(0, 0, leinwand.width, leinwand.height);
    if(!s) return;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const kam = [sy * cp, sp, cy * cp], re = [cy, 0, -sy], ob = [-sy * sp, cp, -cy * sp];
    const mx = W / 2 + panX, my = H / 2 + panY;
    const proj = p => { const x = p[0], y = p[1] - zielY, z = p[2]; return [mx + zoom * (x * re[0] + z * re[2]), my - zoom * (x * ob[0] + y * ob[1] + z * ob[2])]; };
    const tiefe = p => p[0] * kam[0] + (p[1] - zielY) * kam[1] + p[2] * kam[2];
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    /* Boden-Raster und Rahmen */
    const linie = (a, b, farbe, breite) => { const A = proj(a), B = proj(b); ctx.strokeStyle = farbe; ctx.lineWidth = breite || 1; ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke(); };
    const hx = s.w / 2, hz = s.l / 2;
    const gx0 = Math.floor(-hx - 3), gx1 = Math.ceil(hx + 3), gz0 = Math.floor(-hz - 3), gz1 = Math.ceil(hz + 3);
    for(let x = gx0; x <= gx1; x++) linie([x + (s.w % 2 ? .5 : 0), 0, gz0], [x + (s.w % 2 ? .5 : 0), 0, gz1], '#dde2dd');
    for(let z = gz0; z <= gz1; z++) linie([gx0, 0, z + (s.l % 2 ? .5 : 0)], [gx1, 0, z + (s.l % 2 ? .5 : 0)], '#dde2dd');
    const kiste = (y0, y1, farbe, breite) => {
      const e = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]];
      for(let i = 0; i < 4; i++){ const a = e[i], b = e[(i + 1) % 4]; linie([a[0], y0, a[1]], [b[0], y0, b[1]], farbe, breite); linie([a[0], y1, a[1]], [b[0], y1, b[1]], farbe, breite); linie([a[0], y0, a[1]], [a[0], y1, a[1]], farbe, breite); }
    };
    kiste(0, s.h, '#c3c9c3');

    /* Flächen: Rückseiten weg (nur deckende), dann von hinten nach vorn */
    const liste = [];
    for(const f of flaechen){
      const zu = f.n[0] * kam[0] + f.n[1] * kam[1] + f.n[2] * kam[2];
      if(f.art === 'fest' && zu <= 0) continue;
      f.t = tiefe(f.m) + (f.art === 'durch' ? .001 : 0);
      liste.push(f);
    }
    liste.sort((a, b) => a.t - b.t);
    ctx.imageSmoothingEnabled = zoom < 10;
    for(const f of liste){
      const P = f.ecken.map(proj);
      const [t0, t1, , t3] = f.uv;
      const du1 = t1[0] - t0[0], dv1 = t1[1] - t0[1], du3 = t3[0] - t0[0], dv3 = t3[1] - t0[1];
      const det = du1 * dv3 - du3 * dv1;
      if(Math.abs(det) < 1e-6) continue;
      const dx1 = P[1][0] - P[0][0], dy1 = P[1][1] - P[0][1], dx3 = P[3][0] - P[0][0], dy3 = P[3][1] - P[0][1];
      if(Math.abs(dx1 * dy3 - dx3 * dy1) < .05) continue; // von der Kante gesehen
      const a = (dx1 * dv3 - dx3 * dv1) / det, c = (dx3 * du1 - dx1 * du3) / det;
      const b = (dy1 * dv3 - dy3 * dv1) / det, d = (dy3 * du1 - dy1 * du3) / det;
      const e = P[0][0] - a * t0[0] - c * t0[1], g = P[0][1] - b * t0[0] - d * t0[1];
      /* Ausschnitt etwas vergrößert, damit keine Haarrisse zwischen Flächen bleiben */
      const cx = (P[0][0] + P[2][0]) / 2, cyy = (P[0][1] + P[2][1]) / 2;
      ctx.save();
      ctx.beginPath();
      for(let k = 0; k < 4; k++){
        const vx = P[k][0] - cx, vy = P[k][1] - cyy, L = Math.hypot(vx, vy) || 1;
        const X = P[k][0] + vx / L * .5, Y = P[k][1] + vy / L * .5;
        if(k) ctx.lineTo(X, Y); else ctx.moveTo(X, Y);
      }
      ctx.closePath();
      ctx.clip();
      ctx.transform(a, b, c, d, e, g);
      ctx.drawImage(f.bild, 0, 0);
      ctx.restore();
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if(bisY < s.h - 1 || nurEbene){
      const y = Math.min(s.h - 1, bisY);
      kiste(y, y + 1, '#12a04e', 1.5);
    }
  }

  function zuruecksetzen(){
    if(!s) return;
    yaw = .75; pitch = .6; panX = panY = 0; zielY = s.h / 2;
    const r = Math.hypot(s.w, s.l, s.h) || 1;
    zoom = Math.max(2, Math.min(64, Math.min(W, H) * .8 / r));
    neu();
  }

  function groesse(){
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = leinwand.clientWidth || 1; H = leinwand.clientHeight || 1;
    leinwand.width = Math.round(W * dpr); leinwand.height = Math.round(H * dpr);
    neu();
  }
  if(window.ResizeObserver) new ResizeObserver(groesse).observe(leinwand);
  window.addEventListener('resize', groesse);

  /* Bedienung: ziehen = drehen, rechte Taste/Umschalt oder zwei Finger = schieben,
     Mausrad/Trackpad/zwei Finger auseinander = zoomen */
  const zeiger = new Map();
  let letzt = null;
  leinwand.style.touchAction = 'none';
  leinwand.addEventListener('contextmenu', e => e.preventDefault());
  leinwand.addEventListener('pointerdown', e => {
    leinwand.setPointerCapture && leinwand.setPointerCapture(e.pointerId);
    zeiger.set(e.pointerId, { x: e.clientX, y: e.clientY, schieben: e.button === 2 || e.shiftKey });
    letzt = null;
  });
  const los = e => { zeiger.delete(e.pointerId); letzt = null; };
  leinwand.addEventListener('pointerup', los);
  leinwand.addEventListener('pointercancel', los);
  leinwand.addEventListener('pointermove', e => {
    const z = zeiger.get(e.pointerId);
    if(!z) return;
    if(zeiger.size === 1){
      const dx = e.clientX - z.x, dy = e.clientY - z.y;
      if(z.schieben){ panX += dx; panY += dy; }
      else { yaw -= dx * .008; pitch = Math.max(-1.5, Math.min(1.5, pitch + dy * .008)); }
      z.x = e.clientX; z.y = e.clientY;
      neu();
      return;
    }
    z.x = e.clientX; z.y = e.clientY;
    const [a, b] = [...zeiger.values()];
    const mitte = [(a.x + b.x) / 2, (a.y + b.y) / 2], abst = Math.hypot(a.x - b.x, a.y - b.y);
    if(letzt){
      panX += mitte[0] - letzt.mitte[0]; panY += mitte[1] - letzt.mitte[1];
      if(letzt.abst > 0) zoom = Math.max(1, Math.min(200, zoom * abst / letzt.abst));
      neu();
    }
    letzt = { mitte, abst };
  });
  leinwand.addEventListener('wheel', e => {
    e.preventDefault();
    const f = Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0015));
    zoom = Math.max(1, Math.min(200, zoom * f));
    neu();
  }, { passive: false });
  /* Safari: Zwei-Finger-Zoom auf dem Trackpad */
  let gStart = 1;
  leinwand.addEventListener('gesturestart', e => { e.preventDefault(); gStart = zoom; });
  leinwand.addEventListener('gesturechange', e => { e.preventDefault(); zoom = Math.max(1, Math.min(200, gStart * e.scale)); neu(); });

  groesse();
  return {
    setze(neu2){ s = neu2; pal = s ? SB.bereitePalette(modelle, atlas, s.palette) : null; bisY = Infinity; nurEbene = false; groesse(); zuruecksetzen(); bauen(); },
    ebene(y, nur){ bisY = y; nurEbene = !!nur; bauen(); },
    zuruecksetzen, groesse, modelle,
    art: 'canvas',
  };
}

SB.Ansicht2D = Ansicht2D;
})();
