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

window.SB = window.SB || {};
window.SB.SEITEN = SEITEN;
})();
