/* Schemabau — die Sammlung.
   Hier liegen keine fremden Dateien, nur Verweise: Name, Ersteller und
   Link zur Originalseite. Man lädt die Datei dort herunter (so bekommen
   die Ersteller ihre Aufrufe) und öffnet sie hier im Betrachter.
   Neue Einträge: einfach ein Objekt dazuschreiben. Bitte nur Seiten, auf
   denen die Datei kostenlos und öffentlich angeboten wird. */
'use strict';
(function(){

const MCMOD = 'mc-mod.net';

const DESIGNS = [
  { kat: 'falle', name: 'Simple Redstone Trap', autor: 'Romanfakt481', quelle: MCMOD,
    url: 'https://www.mc-mod.net/schematics/simple-redstone-trap/', format: '.litematic',
    kurz: 'Einfache, kompakte Falle, die sich komplett im Überlebensmodus bauen lässt.' },
  { kat: 'falle', name: '3x3 Redstone Trap', autor: 's08967750', quelle: MCMOD,
    url: 'https://www.mc-mod.net/schematics/3x3-redstone-trap/', format: '.litematic', groesse: '9 × 5 × 14',
    kurz: 'Kompakte 3×3-Falle mit Klebekolben und Schleimblöcken, Bauplan Ebene für Ebene.' },
  { kat: 'falle', name: 'Trap V3', autor: 'auf 9Minecraft', quelle: '9minecraft.net',
    url: 'https://www.9minecraft.net/trap-v3-schematic/', format: '.litematic',
    kurz: 'Große Vanilla-Redstone-Falle für 1.21. Braucht einige tausend Blöcke.' },
  { kat: 'redstone', name: 'Compact 2x2 Piston Trap Door', autor: 'medicalsnake773', quelle: MCMOD,
    url: 'https://www.mc-mod.net/schematics/compact-2x2-piston-trap-door/', format: '.litematic', groesse: '4 × 4 × 8',
    kurz: 'Kompakte 2×2-Kolben-Falltür.' },
  { kat: 'redstone', name: 'Simple Redstone Lava Door', autor: '5K1l3r', quelle: MCMOD,
    url: 'https://www.mc-mod.net/schematics/simple-redstone-lava-door/', format: '.litematic', groesse: '17 × 11 × 14',
    kurz: 'Lavatür für Einsteiger: ein Vorhang aus Lava, der sich auf Knopfdruck öffnet.' },
  { kat: 'redstone', name: 'Stateless Pearl Stasis Chamber', autor: 'eigenvectR', quelle: MCMOD,
    url: 'https://www.mc-mod.net/schematics/stateless-pearl-stasis-chamber/', format: '.litematic', groesse: '6 × 5 × 7',
    kurz: 'Kompakte Stasis-Kammer für mehrere Enderperlen.' },
  { kat: 'farm', name: 'Sugarcane Farm', autor: 'SunnyBuilder773 (nach MCBlanky)', quelle: MCMOD,
    url: 'https://www.mc-mod.net/schematics/minecraft-sugarcane-farm-schematic/', format: '.litematic', groesse: '33 × 30 × 26',
    kurz: 'Große Zuckerrohrfarm, umgesetzt nach einem Design des YouTubers MCBlanky.' },
  { kat: 'farm', name: 'Simple Pumpkin and Melon Farm', autor: 'jxtgaming', quelle: MCMOD,
    url: 'https://www.mc-mod.net/schematics/simple-pumpkin-and-melon-farm/', format: '.litematic', groesse: '34 × 11 × 11',
    kurz: 'Unkomplizierte Kürbis- und Melonenfarm.' },
  { kat: 'farm', name: 'Compact Crop Farm', autor: 'oliversjansons2013', quelle: MCMOD,
    url: 'https://www.mc-mod.net/schematics/compact-crop-farm-structure/', format: '.litematic', groesse: '32 × 28 × 54',
    kurz: 'Funktionierende Feldfruchtfarm auf mehreren Stockwerken.' },
  { kat: 'farm', name: 'Tier 2 Bonemeal Farm', autor: 'mc-mod.net-Nutzer', quelle: MCMOD,
    url: 'https://www.mc-mod.net/schematics/tier-2-bonemeal-farm/', format: '.litematic', groesse: '57 × 29 × 27',
    kurz: 'Knochenmehlfabrik der Stufe 2.' },
];

/* Seiten, auf denen man selbst weitersuchen kann */
const SEITEN = [
  { name: 'mc-mod.net', url: 'https://www.mc-mod.net/category/minecraft-schematics/redstone/', text: 'Viele kostenlose .litematic-Dateien, sortiert nach Redstone, Farmen und Bauten.' },
  { name: 'MinecraftMaps', url: 'https://www.minecraftmaps.com/schematics', text: 'Bauten als .litematic, .schem und .nbt.' },
  { name: 'Choculaterie', url: 'https://choculaterie.com/', text: 'Community-Seite zum Teilen von Litematica-Schematics.' },
  { name: 'MCodex', url: 'https://www.mcodex.net/', text: 'Plattform zum Hoch- und Herunterladen von Schematics.' },
  { name: 'MineMev', url: 'https://www.minemev.com/', text: 'Weitere Sammlung von Schematics, auch Technik und Farmen.' },
  { name: 'Planet Minecraft', url: 'https://www.planetminecraft.com/projects/tag/schematic/', text: 'Riesiges Archiv, viele Projekte mit Schematic-Download.' },
];

window.SB = window.SB || {};
window.SB.DESIGNS = DESIGNS;
window.SB.SEITEN = SEITEN;
})();
