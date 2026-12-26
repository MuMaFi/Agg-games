'use strict';
/* Die Stimme der Anlage: erklärt, was zu tun ist. Sie hat keinen Körper, nur Lautsprecher in der Decke. Die Aufnahmen liegen in ton/, welche zu welchem Satz gehört, steht in stimme.js. */
const FUNZEL = { ruhe: 0, gesagt: {}, spielt: null, puffer: {} };
function funk(text, einmal) {
  if (!S.touch) text = text.replace('Haken gedrückt halten', 'Rechte Maustaste halten').replace('Haken einfach gedrückt halten', 'Rechte Maustaste einfach halten'); if (einmal && FUNZEL.gesagt[einmal]) return; if (einmal) FUNZEL.gesagt[einmal] = 1;
  const e = document.getElementById('funk'); e.textContent = text; e.style.opacity = 1; FUNZEL.ruhe = Math.max(3.6, 1.2 + (sprich(text) || 0));
}
function stimmeAus() { const a = FUNZEL.spielt, c = TON.c; FUNZEL.spielt = null; if (a && c) { a.g.gain.setTargetAtTime(0, c.currentTime, .02); a.s.stop(c.currentTime + .1); } }
// spielt die Aufnahme zum Satz und gibt ihre Länge in Sekunden zurück; ein neuer Satz unterbricht den alten
function sprich(text) {
  const F = FUNZEL, c = TON.c, n = STIMMTEXT[text] || (text.startsWith('Neu für Billy') ? STIMMTEXT['Neu für Billy'] : 0); if (!c || !n) return 0; stimmeAus(); const ich = F.nr = (F.nr || 0) + 1;
  const los = b => { if (ich !== F.nr) return; const s = c.createBufferSource(), g = c.createGain(), a = { s, g }; s.buffer = b; g.gain.value = 1.15; s.connect(g); g.connect(TON.s); s.onended = () => { if (F.spielt === a) F.spielt = null; }; F.spielt = a; s.start(); };
  stimmeHolen(n).then(los).catch(() => {}); return n[1];
}
function stimmeHolen(n) { const F = FUNZEL; return F.puffer[n[0]] || (F.puffer[n[0]] = fetch('ton/st_' + n[0] + '.mp3').then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => new Promise((ja, nein) => TON.c.decodeAudioData(b, ja, nein)))); }
function funzelSchritt(dt, p) {
  const F = FUNZEL; if (F.ruhe > 0 && (F.ruhe -= dt) <= 0) document.getElementById('funk').style.opacity = 0;
  if (F.level !== LV && TON.c) { F.level = LV; F.puffer = {}; for (const [, t] of LV.hinweise) if (STIMMTEXT[t]) stimmeHolen(STIMMTEXT[t]).catch(() => {}); } // Sätze dieses Levels schon einmal holen
  LV.hinweise.forEach(([wann, text], i) => { if (!F.gesagt[LV.name + i] && wann(p)) funk(text, LV.name + i); });
}
