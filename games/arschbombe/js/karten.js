// Maps, Schwierigkeitsstufen, Runden und Wellen. Zeiten in Sekunden, TEMPO: wie schnell Gegner und Beute reifen
// biss: Schaden je Berührung, takt: Pause je Gegner, zeit/eile: Zuwachs je Reifeminute, menge: Gegner je Reifesekunde, start: Schonfrist in Sekunden, boss: Bossleben, wach: danach wird er müde
// Überfüllt: vw Wut am Anfang, vj Sekunden je weitere Wut, vh Tempo am Anfang, vz Tempo je Sekunde, vr Sekunden, bis alle springen und Heilung versiegt
const HART = { biss: 1.2, takt: .8, zeit: .23, eile: .05, menge: .85, start: 90, boss: 1, wach: 75, vw: -.3, vj: 18, vh: .92, vz: .03, vr: 36 };
const RUNDE = 180, TEMPO = 1.75;
const STUFEN = [
  { n: 'Bronze', c: '#d08a4a', runden: 1, hp: 1, dmg: 1, v: 1, mehr: 1, lohn: 1, d: 'Eine Runde, ein Boss' },
  { n: 'Silber', c: '#b9c7d6', runden: 2, hp: 1.18, dmg: 1.1, v: 1.03, mehr: 1.06, lohn: 1.5, d: 'Zwei Runden, stärkere Gegner' },
  { n: 'Gold', c: '#ffc928', runden: 3, hp: 1.4, dmg: 1.22, v: 1.06, mehr: 1.12, lohn: 2.2, d: 'Drei Runden, keine Gnade' }];
const KARTEN = {
  frei: {
    n: 'Freibad', d: 'Chlor, Pommes und viel zu viele Enten.', hp: 1, dmg: 1, lohn: 1, luft: ['wespe', 'wespe', 'moewe'],
    ev: { parade: ['ente', 'Entenparade!', 'Immer schön in Zweierreihen.'], kessel: [['ente', 'ente', 'ball'], 'Eingekesselt!', 'Raus hier, am besten durch die Luft.'], regen: ['ball', 'Ballregen!', 'Achte auf die Schatten.'], schwarm: ['wespe', 'Wespennest!', 'Wer hat das Eis stehen lassen?'], luft: ['moewe', 'Möwenalarm!', 'Halt die Pommes fest.'], jagd: ['hai', 'Haialarm!', 'Alle raus aus dem … egal.'], sturm: [['ente', 'ball', 'ente', 'donut'], 'Ansturm!', 'Die kommen alle von einer Seite.'] },
    runden: [
      { n: 'Hitzefrei', t: 'Überlebe. Und zieh den Stöpsel im Sportbecken.', boss: 'koenig', bs: 4.5, hp: 1, v: 1, bt: 'Herrscher der Badewanne', elite: [['ente', 'ball', 'ente'], ['qualle', 'krabbe', 'donut']], ev: ['parade', 'kessel', 'regen', 'schwarm', 'sturm'],
        wellen: [[0, { ente: 1 }], [15, { ente: 4, ball: 2 }], [36, { ente: 4, ball: 3, wespe: 2 }], [62, { ente: 3, donut: 2, wespe: 2, qualle: 1 }], [92, { ball: 3, krabbe: 2, qualle: 2, ente: 3 }], [126, { donut: 3, kugel: 2, wespe: 3, ente: 3, krabbe: 1 }]] },
      { n: 'Feierabend', t: 'Die Sonne geht, die Flamingos kommen.', boss: 'diva', bs: 3.1, hp: 3.6, v: 1.03, bt: 'Hat hier Hausverbot', elite: [['qualle', 'krabbe', 'flamingo', 'donut']], ev: ['parade', 'kessel', 'regen', 'schwarm', 'luft', 'sturm'],
        wellen: [[0, { ente: 3, wespe: 2, ball: 2 }], [20, { donut: 3, kugel: 2, krabbe: 1, ente: 2 }], [48, { moewe: 2, qualle: 2, ente: 4 }], [78, { flamingo: 1, kugel: 2, ball: 4, wespe: 2 }], [112, { flamingo: 2, moewe: 3, donut: 3, krabbe: 2 }]] },
      { n: 'Nachtschwimmen', t: 'Letzte Runde. Unten wartet Karl.', boss: 'karl', bs: 3.8, hp: 10, v: 1.1, bt: 'Käpt’n ohne Schiff', elite: [['hai', 'flamingo', 'qualle', 'krabbe']], ev: ['parade', 'kessel', 'regen', 'schwarm', 'luft', 'jagd', 'sturm'],
        wellen: [[0, { qualle: 2, kugel: 2, moewe: 2, ente: 3 }], [22, { hai: 1, donut: 3, wespe: 3 }], [52, { hai: 2, flamingo: 1, qualle: 3, krabbe: 2 }], [88, { hai: 3, moewe: 3, kugel: 3, donut: 2 }], [122, { hai: 3, flamingo: 3, moewe: 3, wespe: 4, kugel: 2 }]] }]
  },
  see: { n: 'Baggersee', d: 'Zelte, Mücken und ein Bagger mit Laune.', hp: 1.3, dmg: 1.15, lohn: 1.25, bed: ['frei', 1], bald: 1, runden: [], ev: {} },
  eis: { n: 'Winterbad', d: 'Eisbaden für Fortgeschrittene.', hp: 1.65, dmg: 1.3, lohn: 1.5, bed: ['see', 1], bald: 1, runden: [], ev: {} }
};
const KT = () => KARTEN[G.map], RD = () => KARTEN[G.map].runden[G.stage], ST = () => STUFEN[G.tier];
