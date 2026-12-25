// Maps, Schwierigkeiten und Wellen. Jede Schwierigkeit ist genau eine Runde: Bronze runden[0], Silber runden[1], Gold runden[2], mit eigener Uhrzeit und eigenem Boss. Zeiten in Sekunden, TEMPO: wie schnell Gegner und Beute reifen
// biss: Schaden je Berührung, takt: Pause je Gegner, zeit/eile: Zuwachs je Reifeminute, menge: Gegner je Reifesekunde, start: Schonfrist in Sekunden, boss: Bossleben, wach: danach wird er müde
// Überfüllt: vw Wut am Anfang, vj Sekunden je weitere Wut, vh Tempo am Anfang, vz Tempo je Sekunde, vr Sekunden, bis alle springen und Heilung versiegt
const HART = { biss: 1.2, takt: .8, zeit: .23, eile: .05, menge: .85, start: 90, boss: 1, wach: 75, vw: -.3, vj: 18, vh: .92, vz: .03, vr: 36 };
const RUNDE = 300, TEMPO = 1.05;
// Wellen sind für 180 Sekunden geschrieben und werden auf die Rundenlänge gestreckt. MENGE: Gegner am Anfang und am Ende der Runde, es wird erst spät voll. LAHM: ihr Tempo, EINZELN: Schaden je Treffer
const DEHN = RUNDE / 180, MENGE = [6, 300], LAHM = .76, EINZELN = 1.3;
// Fahrplan jeder Runde in Sekunden: zwei Mini-Bosse und zwei angekündigte Schwärme als feste Höhepunkte. Dazwischen ist bewusst weniger los
const PLAN = [[90, 'mini', 0], [120, 'schwarm'], [210, 'schwarm'], [240, 'mini', 1]];
const MINIS = { frei: [['flamingo', 'Dicke Dörte'], ['hai', 'Hai-Heiko']], see: [['grill', 'Grill-Gunnar'], ['zelt', 'Zelt-Zorro']], eis: [['schneemann', 'Frosti der Große'], ['eisbaer', 'Eisbär Bernd']] };
const STUFEN = [
  { n: 'Bronze', c: '#d08a4a', hp: .92, dmg: .95, v: 1, mehr: 1, boss: 1, lohn: 1 },
  { n: 'Silber', c: '#b9c7d6', hp: 1.08, dmg: 1.05, v: 1, mehr: 1.03, boss: 1.4, lohn: 1.3 },
  { n: 'Gold', c: '#ffc928', hp: 1.2, dmg: 1.12, v: 1, mehr: 1.06, boss: 1.95, lohn: 1.6 }];
const KARTEN = {
  frei: {
    n: 'Freibad', d: 'Chlor, Pommes und viel zu viele Enten.', hp: 1, dmg: 1, lohn: 1, luft: ['wespe', 'wespe', 'moewe'], wo: 'Zieh den Stöpsel im leeren Becken.', ende: ['Freibad gerettet!', 'Und jetzt erst mal Pommes.'],
    ev: { parade: ['ente', 'Entenparade', 'Eine lange Reihe Enten kommt auf dich zu.'], kessel: [['ente', 'ente', 'ball'], 'Eingekesselt', 'Spring aus dem Kreis heraus.'], regen: ['ball', 'Ballregen', 'Weich den Schatten am Boden aus.'], schwarm: ['wespe', 'Wespennest', 'Viele schnelle Gegner auf einmal.'], luft: ['moewe', 'Möwenalarm', 'Sie greifen aus der Luft an.'], jagd: ['hai', 'Haialarm', 'Große Gegner mit viel Leben.'], sturm: [['ente', 'ball', 'ente', 'donut'], 'Ansturm', 'Alle kommen von einer Seite.'] },
    runden: [
      { n: 'Hitzefrei', uhr: '14:00', t: 'Überlebe. Und zieh den Stöpsel im Sportbecken.', boss: 'koenig', bs: 4.5, v: 1, bt: 'Herrscher der Badewanne', elite: [['ente', 'ball', 'ente'], ['qualle', 'krabbe', 'donut']], ev: ['parade', 'kessel', 'regen', 'schwarm', 'sturm'],
        wellen: [[0, { ente: 1 }], [15, { ente: 4, ball: 2 }], [36, { ente: 4, ball: 3, wespe: 2 }], [62, { ente: 3, donut: 2, wespe: 2, qualle: 1 }], [92, { ball: 3, krabbe: 2, qualle: 2, ente: 3 }], [126, { donut: 3, kugel: 2, wespe: 3, ente: 3, krabbe: 1 }]] },
      { n: 'Feierabend', uhr: '19:30', t: 'Die Sonne geht, die Flamingos kommen.', boss: 'diva', bs: 3.1, v: 1.03, bt: 'Hat hier Hausverbot', elite: [['qualle', 'krabbe', 'flamingo', 'donut']], ev: ['parade', 'kessel', 'regen', 'schwarm', 'luft', 'sturm'],
        wellen: [[0, { ente: 3, wespe: 2, ball: 2 }], [20, { donut: 3, kugel: 2, krabbe: 1, ente: 2 }], [48, { moewe: 2, qualle: 2, ente: 4 }], [78, { flamingo: 1, kugel: 2, ball: 4, wespe: 2 }], [112, { flamingo: 2, moewe: 3, donut: 3, krabbe: 2 }]] },
      { n: 'Nachtschwimmen', uhr: '23:00', t: 'Das Bad ist zu. Unten wartet Karl.', boss: 'karl', bs: 3.8, v: 1.1, bt: 'Käpt’n ohne Schiff', elite: [['hai', 'flamingo', 'qualle', 'krabbe']], ev: ['parade', 'kessel', 'regen', 'schwarm', 'luft', 'jagd', 'sturm'],
        wellen: [[0, { qualle: 2, kugel: 2, moewe: 2, ente: 3 }], [22, { hai: 1, donut: 3, wespe: 3 }], [52, { hai: 2, flamingo: 1, qualle: 3, krabbe: 2 }], [88, { hai: 3, moewe: 3, kugel: 3, donut: 2 }], [122, { hai: 3, flamingo: 3, moewe: 3, wespe: 4, kugel: 2 }]] }]
  },
  see: {
    n: 'Baggersee', d: 'Zelte, Mücken und ein Bagger mit Laune.', hp: 1.2, dmg: 1.27, lohn: 1.25, bed: ['frei', 1], luft: ['muecke', 'muecke', 'frosch'], wo: 'Zieh den Stöpsel in der Kiesgrube.', ende: ['Baggersee gerettet!', 'Und jetzt Stockbrot.'],
    ev: { parade: ['frosch', 'Froschparade', 'Eine lange Reihe Frösche kommt auf dich zu.'], kessel: [['frosch', 'frosch', 'gas'], 'Eingekesselt', 'Spring aus dem Kreis heraus.'], regen: ['frosch', 'Froschregen', 'Weich den Schatten am Boden aus.'], schwarm: ['muecke', 'Mückenschwarm', 'Viele schnelle Gegner auf einmal.'], luft: ['waschbaer', 'Waschbärbande', 'Sie klauen dein Pfand.'], jagd: ['zelt', 'Camper-Aufstand', 'Große Gegner mit viel Leben.'], sturm: [['frosch', 'gas', 'frosch', 'maulwurf'], 'Ansturm', 'Alle kommen von einer Seite.'] },
    runden: [
      { n: 'Frühschwimmen', uhr: '6:30', t: 'Nebel über dem See. Der Stöpsel steckt in der Kiesgrube.', boss: 'schwan', bs: 3, v: 1, bt: 'Primadonna vom Schilf', elite: [['frosch', 'gas', 'frosch'], ['maulwurf', 'grill', 'waschbaer']], ev: ['parade', 'kessel', 'regen', 'schwarm', 'sturm'],
        wellen: [[0, { frosch: 1 }], [15, { frosch: 4, muecke: 2 }], [36, { frosch: 4, muecke: 3, waschbaer: 1 }], [62, { frosch: 3, gas: 2, muecke: 2, maulwurf: 1 }], [92, { frosch: 4, grill: 1, maulwurf: 2, muecke: 3 }], [126, { frosch: 4, gas: 3, muecke: 3, grill: 1, waschbaer: 1 }]] },
      { n: 'Grillzeit', uhr: '18:00', t: 'Die Kohle glüht, die Zelte auch.', boss: 'wels', bs: 3.3, v: 1.03, bt: 'Schrecken der Angler', elite: [['maulwurf', 'grill', 'zelt', 'gas']], ev: ['parade', 'kessel', 'regen', 'schwarm', 'luft', 'sturm'],
        wellen: [[0, { frosch: 4, muecke: 3 }], [20, { gas: 3, maulwurf: 2, frosch: 3 }], [48, { grill: 2, waschbaer: 1, frosch: 5 }], [78, { zelt: 1, gas: 2, frosch: 4, muecke: 3 }], [112, { zelt: 2, maulwurf: 2, gas: 3, grill: 2, frosch: 2 }]] },
      { n: 'Lagerfeuer', uhr: '22:30', t: 'In der Grube läuft ein Motor.', boss: 'bagger', bs: 3.5, v: 1.1, bt: 'Baggert jeden an', elite: [['zelt', 'grill', 'maulwurf']], ev: ['parade', 'kessel', 'regen', 'schwarm', 'luft', 'jagd', 'sturm'],
        wellen: [[0, { gas: 2, maulwurf: 2, frosch: 4, muecke: 2 }], [22, { zelt: 1, muecke: 4, frosch: 3 }], [52, { zelt: 2, grill: 2, maulwurf: 2, frosch: 2 }], [88, { zelt: 3, gas: 3, waschbaer: 1, muecke: 3 }], [122, { zelt: 4, grill: 2, gas: 3, muecke: 4, maulwurf: 2 }]] }]
  },
  eis: {
    n: 'Winterbad', d: 'Eisbaden für Fortgeschrittene.', hp: 1.26, dmg: 1.16, lohn: 1.5, bed: ['see', 1], luft: ['eule', 'pinguin', 'eule'], wo: 'Zieh den Stöpsel im leeren Außenbecken.', ende: ['Winterbad gerettet!', 'Und jetzt ab in die Sauna.'],
    ev: { parade: ['pinguin', 'Pinguinparade', 'Eine lange Reihe Pinguine kommt auf dich zu.'], kessel: [['lebkuchen', 'lebkuchen', 'pinguin'], 'Eingekesselt', 'Spring aus dem Kreis heraus.'], regen: ['schneeball', 'Schneeballschlacht', 'Weich den Schatten am Boden aus.'], schwarm: ['eule', 'Eulenflug', 'Sie greifen aus der Luft an.'], luft: ['kugler', 'Baumschmuck', 'Halt Abstand, die Kugeln platzen.'], jagd: ['eisbaer', 'Eisbärenalarm', 'Große Gegner mit viel Leben.'], sturm: [['pinguin', 'lebkuchen', 'schneeball', 'pinguin'], 'Ansturm', 'Alle kommen von einer Seite.'] },
    runden: [
      { n: 'Anbaden', uhr: '9:00', t: 'Minus acht Grad, Badehose sitzt. Der Stöpsel steckt im Außenbecken.', boss: 'moehre', bs: 3, v: 1, bt: 'Oberbefehl über den Schnee', elite: [['pinguin', 'lebkuchen', 'pinguin'], ['schneemann', 'tasse', 'schneeball']], ev: ['parade', 'kessel', 'regen', 'schwarm', 'sturm'],
        wellen: [[0, { pinguin: 1 }], [15, { pinguin: 4, lebkuchen: 2 }], [36, { pinguin: 4, lebkuchen: 3, schneeball: 1 }], [62, { lebkuchen: 4, schneeball: 2, schneemann: 1, pinguin: 2 }], [92, { pinguin: 4, tasse: 2, schneemann: 1, eule: 1, lebkuchen: 3 }], [126, { schneeball: 3, kugler: 2, tasse: 1, pinguin: 4, lebkuchen: 3 }]] },
      { n: 'Schneesturm', uhr: '16:00', t: 'Man sieht die eigene Hand kaum. Die Pinguine sehen dich.', boss: 'kaiser', bs: 3.1, v: 1.03, bt: 'Majestät auf glattem Parkett', elite: [['schneemann', 'tasse', 'eisbaer', 'kugler']], ev: ['parade', 'kessel', 'regen', 'schwarm', 'luft', 'sturm'],
        wellen: [[0, { pinguin: 4, lebkuchen: 3 }], [20, { schneeball: 3, schneemann: 1, lebkuchen: 4 }], [48, { eule: 2, tasse: 2, pinguin: 5 }], [78, { eisbaer: 1, kugler: 2, lebkuchen: 5, schneeball: 1 }], [112, { eisbaer: 1, eule: 2, schneemann: 2, tasse: 2, pinguin: 4 }]] },
      { n: 'Polarnacht', uhr: '22:00', t: 'Im Becken wird aufgegossen.', boss: 'udo', bs: 3.3, v: 1.1, bt: 'Meister der dritten Kelle', elite: [['eisbaer', 'tasse', 'schneemann']], ev: ['parade', 'kessel', 'regen', 'schwarm', 'luft', 'jagd', 'sturm'],
        wellen: [[0, { schneeball: 2, tasse: 2, lebkuchen: 4, pinguin: 3 }], [22, { eisbaer: 1, eule: 2, pinguin: 4 }], [52, { eisbaer: 2, kugler: 2, schneemann: 2, lebkuchen: 4 }], [88, { eisbaer: 2, eule: 3, tasse: 3, schneeball: 3 }], [122, { eisbaer: 3, kugler: 3, eule: 3, schneemann: 2, lebkuchen: 4 }]] }]
  }
};
const KT = () => KARTEN[G.map], RD = () => KARTEN[G.map].runden[G.tier], ST = () => STUFEN[G.inf ? Math.min(2, G.welt) : G.tier];
// Infinity: Nach jedem Boss führt der Strudel in eine neu gewürfelte Welt. G.tier läuft Bronze, Silber, Gold durch und bestimmt Uhrzeit, Gegner und Boss.
// REIFE: So viele Sekunden älter sind die Gegner zu Beginn jeder weiteren Welt
// ZAEH, WUCHT: dazu wachsen Leben und Schaden mit jeder Welt um diesen Faktor, damit es nie bequem wird
const REIFE = 230, ZAEH = 1.3, WUCHT = 1.32, reif = () => G.inf ? G.t - G.t0 + G.welt * REIFE : G.t;
