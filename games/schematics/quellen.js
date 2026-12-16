/* Schemabau — weitere Seiten zum Stöbern.
   Die eigentliche Sammlung steht in sammlung.json: nur Verweise und
   Fakten (Name, Ersteller, Größe, Blockzahl, Materialien), keine Dateien. */
'use strict';
(function(){

/* Seiten, auf denen man selbst weitersuchen kann */
const SEITEN = [
  { name: 'MC Traps', url: 'https://mctraps.com/', text: 'Fallen-Sammlung der Community, mit eigener 3D-Vorschau.' },
  { name: 'mc-mod.net', url: 'https://www.mc-mod.net/category/minecraft-schematics/redstone/', text: 'Viele kostenlose .litematic-Dateien, sortiert nach Redstone, Farmen und Bauten.' },
  { name: 'MinecraftMaps', url: 'https://www.minecraftmaps.com/schematics', text: 'Bauten als .litematic, .schem und .nbt.' },
  { name: 'Choculaterie', url: 'https://choculaterie.com/', text: 'Community-Seite zum Teilen von Litematica-Schematics.' },
  { name: 'MCodex', url: 'https://www.mcodex.net/', text: 'Plattform zum Hoch- und Herunterladen von Schematics.' },
  { name: 'MineMev', url: 'https://www.minemev.com/', text: 'Weitere Sammlung von Schematics, auch Technik und Farmen.' },
  { name: 'Planet Minecraft', url: 'https://www.planetminecraft.com/projects/tag/schematic/', text: 'Riesiges Archiv, viele Projekte mit Schematic-Download.' },
];

/* Fan-Nachbauten von Fallen bekannter Trap-YouTuber. Hochgeladen von
   Community-Mitgliedern auf öffentlichen Seiten, nicht von den YouTubern
   selbst. Größe und Blockzahl wie dort angegeben. */
const TRAPPER = [
  { name: 'Judelow 3x3 Trap', youtuber: 'JudeLow', autor: 'Galaxy_lolz', quelle: 'mineschematic.com', url: 'https://mineschematic.com/s/judelow-3x3-trap-d954da5f', groesse: '9 × 5 × 14', bloecke: 315, format: 'litematic' },
  { name: 'Water Trap by JudeLow', youtuber: 'JudeLow', autor: 'manudugamer', quelle: 'mineschematic.com', url: 'https://mineschematic.com/s/water-trap-by-judelow-3fd149b5', groesse: '9 × 11 × 18', bloecke: 374, format: 'litematic' },
  { name: 'JudeLow Critout Trap', youtuber: 'JudeLow', autor: '', quelle: 'donut.build', url: 'https://www.donut.build/schematic/judelow-critout-trap', groesse: '12 × 10 × 10', format: 'litematic' },
  { name: 'JudeLow Chest Trap', youtuber: 'JudeLow', autor: '', quelle: 'donut.build', url: 'https://www.donut.build/schematic/judelow-chest-trap', groesse: '11 × 20 × 7', format: 'litematic' },
  { name: 'Judelow Crit Out Trap', youtuber: 'JudeLow', autor: 'kendrick', quelle: 'donutsmp-schematics.com', url: 'https://donutsmp-schematics.com/schematic/537', format: 'litematic' },
  { name: 'Judelow Trap', youtuber: 'JudeLow', autor: '', quelle: 'donutsmp-schematics.com', url: 'https://donutsmp-schematics.com/schematic/1677', format: 'litematic' },
  { name: 'JudelowAmazing Trap', youtuber: 'JudeLow', autor: '', quelle: 'donutsmp-schematics.com', url: 'https://donutsmp-schematics.com/schematic/1312', format: 'litematic' },
  { name: '3x3 Shadow Trap (working fast)', youtuber: 'Shadow', autor: '', quelle: 'abfielder.com', url: 'https://abfielder.com/Products/ProductDetails.php?id=11138', groesse: '9 × 5 × 14', bloecke: 315, format: 'litematic' },
];

window.SB = window.SB || {};
window.SB.TRAPPER = TRAPPER;
window.SB.SEITEN = SEITEN;
})();
