'use strict';
/* Billys Kleiderschrank: Sachen gibt es für gefundene Disketten, angezogen wird im Hauptmenü. */
const OUTFITS = [
  { id: 'propeller', art: 'hut', name: 'Propellermütze', ab: 1, teile: [[['z', .2, .3, .14, 12], '#a8452f', 0, .97], [['z', .02, .02, .16, 6], '#2b3032', 0, 1.1]], dreh: [[['b', .56, .015, .08], '#d9b44a', 0, 0], [['k', .035], '#eef0ec', 0, .01]] },
  { id: 'orange', art: 'farbe', name: 'Oranger Bildschirm', ab: 3, farbe: '#ffb347' },
  { id: 'schal', art: 'extra', name: 'Schal', ab: 5, teile: [[['b', .88, .13, .64], '#a8452f', 0, .15], [['b', .15, .36, .06], '#a8452f', .1, -.02, .34], [['b', .155, .06, .065], '#eef0ec', .1, -.12, .342], [['b', .89, .03, .65], '#eef0ec', 0, .15]] },
  { id: 'zylinder', art: 'hut', name: 'Zylinder', ab: 7, teile: [[['z', .36, .36, .03, 18], '#22272b', 0, .92], [['z', .25, .22, .38, 18], '#22272b', 0, 1.12], [['z', .235, .23, .08, 18], '#a8452f', 0, .99]] },
  { id: 'stiefel', art: 'extra', name: 'Gummistiefel', ab: 9, bein: [[['b', .2, .2, .21], '#d9b44a', 0, -.23], [['b', .21, .09, .3], '#d9b44a', 0, -.295, .05], [['b', .215, .03, .22], '#eef0ec', 0, -.12]] },
  { id: 'eis', art: 'farbe', name: 'Eisblauer Bildschirm', ab: 11, farbe: '#9fe4ff' },
  { id: 'antenne', art: 'hut', name: 'Zimmerantenne', ab: 13, teile: [[['k', .13, 1, .6, 1], '#2b3032', 0, .92], [['z', .012, .012, .6, 5], '#c9cecb', -.18, 1.2, 0, 0, 0, .6], [['z', .012, .012, .6, 5], '#c9cecb', .18, 1.2, 0, 0, 0, -.6], [['k', .035], '#d9683a', -.35, 1.45], [['k', .035], '#d9683a', .35, 1.45]] },
  { id: 'umhang', art: 'extra', name: 'Umhang', ab: 16, teile: [[['b', .86, .06, .1], '#d9b44a', 0, .88, -.28], [['b', .8, .72, .03], '#a8452f', 0, .55, -.4, .22]] },
  { id: 'krone', art: 'hut', name: 'Krone', ab: 21, teile: [[['z', .27, .25, .13, 16], '#e3bd4e', 0, .96], ...[0, 1, 2, 3, 4, 5].map(i => [['z', 0, .07, .17, 4], '#e3bd4e', Math.sin(i * 1.047) * .24, 1.1, Math.cos(i * 1.047) * .24]), ...[0, 1, 2].map(i => [['k', .035], i % 2 ? '#a8452f' : '#5f8a52', Math.sin(i * 1.047 - 1.047) * .27, .96, Math.cos(i * 1.047 - 1.047) * .27])] }
];
const SCHRANK = { g: new THREE.Group(), beine: [], prop: null };
SCHRANK.g.scale.setScalar(.775); SCHRANK.g.position.y = .643; RUMPEL.g.add(SCHRANK.g); // Kopfgröße des Monitors
function anziehen() {
  const an = STAND.an || (STAND.an = {}); SCHRANK.g.clear(); SCHRANK.prop = null; for (const b of SCHRANK.beine) b.removeFromParent(); SCHRANK.beine.length = 0; RUMPEL.farbe = '#66e048'; RUMPEL.miene = '';
  for (const o of OUTFITS) { if (an[o.art] !== o.id) continue; if (o.farbe) RUMPEL.farbe = o.farbe; if (o.teile) netz(o.form || (o.form = bau(o.teile)), SCHRANK.g); if (o.dreh) SCHRANK.prop = netz(o.form2 || (o.form2 = bau(o.dreh)), SCHRANK.g, 0, 1.19); if (o.bein) for (const b of RUMPEL.beine) SCHRANK.beine.push(netz(o.form || (o.form = bau(o.bein)), b.userData.u, 0, .02)); }
}
function schrankSchritt(dt, tempo) { if (SCHRANK.prop) SCHRANK.prop.rotation.y += dt * (3 + tempo * 2.5); }
function schrankSeite() {
  const n = diskAlle(); el('diskz').textContent = n + ' von ' + LEVELS.length * 3 + ' Disketten gefunden'; el('sachen').replaceChildren(...OUTFITS.map(o => { const b = document.createElement('button'), s = document.createElement('strong'), t = document.createElement('span'), an = STAND.an && STAND.an[o.art] === o.id; s.textContent = o.name; t.textContent = n < o.ab ? 'ab ' + o.ab + (o.ab === 1 ? ' Diskette' : ' Disketten') : an ? 'Angezogen' : 'Anziehen'; b.disabled = n < o.ab; b.className = an ? 'an' : ''; b.append(s, t); b.onclick = () => { tonAn(); const A = STAND.an || (STAND.an = {}); A[o.art] = an ? '' : o.id; sichern(); anziehen(); ton('griff'); MENUE.hopp = 0; jimmy('hopp'); schrankSeite(); }; return b; }));
}
