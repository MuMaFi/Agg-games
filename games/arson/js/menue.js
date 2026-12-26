'use strict';
/* Hauptmenü: Seiten links, rechts steht Billy live in der Halle, schaut dir nach und hüpft, wenn man ihn antippt. */
const MENUE = { seite: 'haupt', t: 0, hopp: 9, blick: 0, ziel: 0, dran: false };
const imMenue = () => !el('start').hidden && !FILM.art;
function menueSeite(n) { MENUE.seite = n; for (const s of document.querySelectorAll('#start section')) s.hidden = s.id !== 'm_' + n; el('start').className = n === 'haupt' ? '' : n === 'jimmy' ? 'schrank' : 'unter'; if (n === 'jimmy') schrankSeite(); if (n === 'level') menueLevel(); if (n === 'haupt') menueStand(); }
function menueStand() { const neuling = !STAND.intro && !STAND.frei; el('los').firstElementChild.textContent = neuling ? 'Spielen' : 'Weiterspielen'; el('lostext').textContent = 'Level ' + (S.nr + 1) + ': ' + LEVELS[S.nr].name; el('intro').hidden = neuling; }
function menueLevel() {
  el('levels').replaceChildren(...LEVELS.map((l, i) => {
    const b = document.createElement('button'), z = document.createElement('b'), n = document.createElement('strong'), m = document.createElement('span'), t = document.createElement('em'), zu = i > STAND.frei;
    z.textContent = i + 1; n.textContent = l.name; m.textContent = zu ? 'Schaff erst Level ' + i : l.motto; t.textContent = zu ? 'Gesperrt' : STAND.best[i] ? komma(STAND.best[i]) + ' s' : 'Noch keine Zeit'; b.disabled = zu; if (i === S.nr) b.className = 'an'; const u = document.createElement('i'); u.textContent = zu ? '' : [1, 2, 4].map(k => diskStand(i) & k ? '●' : '○').join(' ') + (STAND.note && STAND.note[i] >= 0 && STAND.note[i] !== null ? '   Note ' + NOTEN[STAND.note[i]][0] : ''); if (typeof KARTEN !== 'undefined' && KARTEN[i]) { z.style.backgroundImage = 'url(' + KARTEN[i] + ')'; } b.append(z, n, m, t, u);
    b.onclick = () => { tonAn(); S.nr = i; el('start').hidden = true; if (!STAND.intro && i === 0) mitIntro(); else { neu(); spielStart(); } }; return b;
  })); menueStand();
}
function menueSchritt(echt) {
  if (!imMenue()) { MENUE.dran = false; return false; }
  const M = MENUE, R = RUMPEL, F = FUNZEL, breit = innerWidth / innerHeight; M.t += echt; M.hopp += echt; if (!M.dran) { M.dran = true; M.hopp = 9; seil.visible = false; }
  R.t = M.t; R.g.visible = F.g.visible = true; M.blick += (M.ziel - M.blick) * Math.min(1, 5 * echt); const h = M.hopp < .62 ? Math.sin(M.hopp / .62 * Math.PI) * .55 : 0, u = M.t % 9;
  R.g.position.set(1.25, h, 2); R.g.rotation.set(0, -.28 + M.blick * .5, 0); const q = M.hopp < .62 ? 1 + h * .12 : 1 - Math.max(0, .1 - Math.abs(M.hopp - .68)) * 2; R.g.scale.set(2 - q, q, 2 - q); gesicht(M.hopp < .62 ? 'schreck' : M.hopp < 2 ? 'redet' : u > 7.6 && u < 8.3 ? 'zu' : 'froh');
  F.g.position.set(2.5 + Math.sin(M.t * .7) * .25, 2 + Math.sin(M.t * 1.7) * .08, .4 + Math.cos(M.t * .5) * .3); F.g.rotation.set(0, -.45 + Math.sin(M.t * .6) * .2, Math.sin(M.t * 1.3) * .06); for (const r of F.prop) r.rotation.y += echt * 38; schrankSchritt(echt, 1); ortSchritt(echt, S.p);
  const w = breit < 1 ? 1.25 : .25, d = breit < 1 ? M.seite === 'jimmy' ? 9.6 : 7 : 5.1; kamera(w + Math.sin(M.t * .25) * .12, 1.15, d, w, breit < 1 ? M.seite === 'jimmy' ? 3.1 : 2.05 : .98, 1, 48); tonSchritt(echt, 0); male(true); return true;
}
function menueAuf() {
  for (const b of document.querySelectorAll('[data-seite]')) b.addEventListener('click', () => { tonAn(); ton('griff'); menueSeite(b.dataset.seite); });
  el('start').addEventListener('pointermove', e => { MENUE.ziel = Math.max(-1, Math.min(1, e.clientX / innerWidth * 2 - 1.4)); });
  el('start').addEventListener('click', e => { if ((MENUE.seite !== 'haupt' && MENUE.seite !== 'jimmy') || e.target.closest('button,input') || e.clientX < innerWidth * .5) return; tonAn(); if (MENUE.hopp > .7) { MENUE.hopp = 0; jimmy('hopp'); } });
  menueSeite('haupt');
}
