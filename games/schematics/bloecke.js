/* Schemabau — Blöcke.
   Aussehen und Namen kommen von Mojang (siehe mc.js, modell.js). Diese
   Tabelle liefert nur noch Ersatznamen und sagt der Materialliste, welcher
   Gegenstand zu einem Block gehört (Faden statt Stolperdraht usw.). */
'use strict';
(function(){

const B = {};
/* tex: 'muster:farbe[:farbe2]' für alle Seiten, oder {top, side, bottom, front, back}
   form: voll | glas | fluessig | kreuz | platte | teppich | staub | fackel | hebel
         | knopf | falltuer | tuer | leiter | zaun | scheibe | mauer | stufe | treppe
         | verstaerker | trichter | kiste | haken | faden | sensor | laterne | stab
         | kolbenkopf | bett | acker | schnee | kaktus | amboss | kessel | glocke
   mat: fest (Standard) | durch (durchsichtig) | schnitt (Löcher)              */
function d(id, name, tex, form, extra){
  B[id] = Object.assign({ name, tex, form: form || 'voll', mat: 'fest' }, extra || {});
}

/* ── Gestein & Erde ─────────────────────────────────────────────── */
d('stone', 'Stein', 'n:#7f7f7f');
d('cobblestone', 'Bruchstein', 'bruch:#7a7a7a');
d('mossy_cobblestone', 'Bemooster Bruchstein', 'bruch:#6f7a62');
d('stone_bricks', 'Steinziegel', 'steinziegel:#7b7b7b');
d('mossy_stone_bricks', 'Bemooste Steinziegel', 'steinziegel:#6f7c63');
d('cracked_stone_bricks', 'Rissige Steinziegel', 'steinziegel:#767676');
d('chiseled_stone_bricks', 'Gemeißelte Steinziegel', 'rahmen:#7b7b7b');
d('smooth_stone', 'Glatter Stein', 'glatt:#a3a3a3');
d('andesite', 'Andesit', 'n:#888a8b');
d('polished_andesite', 'Polierter Andesit', 'glatt:#848786');
d('diorite', 'Diorit', 'n:#bdbdbd');
d('granite', 'Granit', 'n:#9a6b58');
d('deepslate', 'Tiefenschiefer', 'n:#4d4d52');
d('cobbled_deepslate', 'Tiefenschiefer-Bruchstein', 'bruch:#4a4a4f');
d('deepslate_bricks', 'Tiefenschieferziegel', 'steinziegel:#4c4c50');
d('tuff', 'Tuffstein', 'n:#6c6d66');
d('calcite', 'Calcit', 'n:#dcdcd6');
d('blackstone', 'Schwarzstein', 'n:#2e292f');
d('polished_blackstone_bricks', 'Polierte Schwarzsteinziegel', 'steinziegel:#302b31');
d('bedrock', 'Grundgestein', 'bruch:#555555');
d('obsidian', 'Obsidian', 'n:#1b1328');
d('crying_obsidian', 'Weinender Obsidian', 'erz:#1b1328:#7d34d8');
d('dirt', 'Erde', 'n:#866043');
d('coarse_dirt', 'Grobe Erde', 'n:#77553b');
d('rooted_dirt', 'Wurzelerde', 'n:#90694c');
d('grass_block', 'Grasblock', { top: 'n:#6aa53f', side: 'grasseite:#866043:#6aa53f', bottom: 'n:#866043' });
d('podzol', 'Podsol', { top: 'n:#5b3d1e', side: 'grasseite:#866043:#5b3d1e', bottom: 'n:#866043' });
d('mycelium', 'Myzel', { top: 'n:#6f6268', side: 'grasseite:#866043:#6f6268', bottom: 'n:#866043' });
d('dirt_path', 'Trampelpfad', { top: 'n:#94793f', side: 'grasseite:#866043:#94793f', bottom: 'n:#866043' }, 'acker');
d('farmland', 'Ackerboden', { top: 'acker:#5a3a20', side: 'n:#866043', bottom: 'n:#866043' }, 'acker');
d('mud', 'Schlamm', 'n:#3c393c');
d('clay', 'Ton', 'n:#a0a6b3');
d('sand', 'Sand', 'n:#dbcf9f');
d('red_sand', 'Roter Sand', 'n:#be6621');
d('sandstone', 'Sandstein', { top: 'glatt:#d8cb9b', side: 'sandstein:#d8cb9b', bottom: 'glatt:#d8cb9b' });
d('smooth_sandstone', 'Glatter Sandstein', 'glatt:#dccf9f');
d('cut_sandstone', 'Geschnittener Sandstein', 'rahmen:#d8cb9b');
d('gravel', 'Kies', 'kies:#857f7c');
d('snow_block', 'Schneeblock', 'glatt:#f2f8f8');
d('snow', 'Schnee', 'glatt:#f2f8f8', 'schnee');
d('ice', 'Eis', 'glatt:#93b4f5', 'glas', { mat: 'durch', alpha: 0.75 });
d('packed_ice', 'Packeis', 'n:#8db1f3');
d('blue_ice', 'Blaueis', 'n:#74a7f9');
d('netherrack', 'Netherrack', 'n:#6f3534');
d('soul_sand', 'Seelensand', 'seelen:#513e32');
d('soul_soil', 'Seelenerde', 'n:#4b3a2f');
d('magma_block', 'Magmablock', 'magma:#8c3a12:#f0901d');
d('glowstone', 'Leuchtstein', 'erz:#a9824d:#f8e7a6', 'voll', { licht: 1 });
d('end_stone', 'Endstein', 'n:#dbdea1');
d('nether_bricks', 'Netherziegel', 'ziegel:#2d1619:#1c0d0f');
d('quartz_block', 'Quarzblock', 'glatt:#ece6df');
d('prismarine', 'Prismarin', 'n:#5fa497');
d('sea_lantern', 'Seelaterne', 'rahmen:#d4e8e0', 'voll', { licht: 1 });
d('bricks', 'Ziegelsteine', 'ziegel:#96503c:#b5ab9f');
d('terracotta', 'Terrakotta', 'n:#985e43');
d('moss_block', 'Moosblock', 'n:#59722c');
d('sponge', 'Schwamm', 'erz:#c3bf4b:#9d9a35');

/* ── Erze & Metalle ─────────────────────────────────────────────── */
d('coal_ore', 'Steinkohle', 'erz:#7f7f7f:#2a2a2a');
d('iron_ore', 'Eisenerz', 'erz:#7f7f7f:#d8af93');
d('gold_ore', 'Golderz', 'erz:#7f7f7f:#fcee4b');
d('diamond_ore', 'Diamanterz', 'erz:#7f7f7f:#5decf5');
d('redstone_ore', 'Redstone-Erz', 'erz:#7f7f7f:#b10000');
d('emerald_ore', 'Smaragderz', 'erz:#7f7f7f:#17dd62');
d('lapis_ore', 'Lapislazulierz', 'erz:#7f7f7f:#1c4ab5');
d('coal_block', 'Kohleblock', 'n:#191919');
d('iron_block', 'Eisenblock', 'metall:#dcdcdc');
d('gold_block', 'Goldblock', 'metall:#f5d43e');
d('diamond_block', 'Diamantblock', 'metall:#62e6dd');
d('emerald_block', 'Smaragdblock', 'metall:#2dd36a');
d('lapis_block', 'Lapislazuliblock', 'n:#1f43a3');
d('netherite_block', 'Netheritblock', 'metall:#433e40');
d('copper_block', 'Kupferblock', 'metall:#c06b4f');
d('redstone_block', 'Redstone-Block', 'metall:#b0180c', 'voll', { strom: 1 });
d('amethyst_block', 'Amethystblock', 'n:#8662bf');

/* ── Holz ───────────────────────────────────────────────────────── */
const HOLZ = {
  oak: ['Eichen', '#a2834f', '#6b5130', '#b0905c'],
  spruce: ['Fichten', '#735531', '#3b2712', '#6e5230'],
  birch: ['Birken', '#c5b077', '#d8d5ce', '#c8b27a'],
  jungle: ['Tropen', '#a07351', '#554419', '#9a6e4b'],
  acacia: ['Akazien', '#a85a32', '#676157', '#ad5d32'],
  dark_oak: ['Schwarzeichen', '#4a3018', '#3e2f17', '#4f3219'],
  mangrove: ['Mangroven', '#773632', '#544332', '#76362f'],
  cherry: ['Kirsch', '#e2b3ac', '#3b1d26', '#e4b8b0'],
  crimson: ['Karmesin', '#653046', '#5c1a1e', '#6b344a'],
  warped: ['Wirr', '#2b6963', '#3a3b4e', '#2c6c66'],
};
for(const [h, [n, brett, rinde, innen]] of Object.entries(HOLZ)){
  const stamm = (h === 'crimson' || h === 'warped') ? 'stem' : 'log';
  d(`${h}_planks`, `${n}holzbretter`, `pl:${brett}`);
  d(`${h}_${stamm}`, `${n}stamm`, { top: `ring:${rinde}:${innen}`, side: `rinde:${rinde}`, bottom: `ring:${rinde}:${innen}` }, 'voll', { achse: 1 });
  d(`stripped_${h}_${stamm}`, `Entrindeter ${n}stamm`, { top: `ring:${innen}:${innen}`, side: `rinde:${innen}`, bottom: `ring:${innen}:${innen}` }, 'voll', { achse: 1 });
  d(`${h}_${stamm === 'log' ? 'wood' : 'hyphae'}`, `${n}holz`, `rinde:${rinde}`);
  d(`${h}_slab`, `${n}holzstufe`, `pl:${brett}`, 'stufe');
  d(`${h}_stairs`, `${n}holztreppe`, `pl:${brett}`, 'treppe');
  d(`${h}_fence`, `${n}holzzaun`, `pl:${brett}`, 'zaun');
  d(`${h}_fence_gate`, `${n}holzzauntor`, `pl:${brett}`, 'zauntor');
  d(`${h}_door`, `${n}holztür`, `tuerholz:${brett}`, 'tuer', { mat: 'schnitt' });
  d(`${h}_trapdoor`, `${n}holzfalltür`, `fallholz:${brett}`, 'falltuer', { mat: 'schnitt' });
  d(`${h}_pressure_plate`, `${n}holzdruckplatte`, `pl:${brett}`, 'platte', { strom: 1 });
  d(`${h}_button`, `${n}holzknopf`, `pl:${brett}`, 'knopf', { strom: 1 });
  d(`${h}_sign`, `${n}holzschild`, `pl:${brett}`, 'schild');
  d(`${h}_wall_sign`, `${n}holzschild`, `pl:${brett}`, 'wandschild');
  if(h !== 'crimson' && h !== 'warped'){
    const laub = { oak: '#4a7a24', spruce: '#3b5a3a', birch: '#6a8f45', jungle: '#3f8a17', acacia: '#5b8a22', dark_oak: '#3f6a1c', mangrove: '#5e8c27', cherry: '#e7a8c3' }[h];
    d(`${h}_leaves`, `${n}laub`, `laub:${laub}`, 'voll', { mat: 'schnitt', laub: 1 });
    d(`${h}_sapling`, `${n}setzling`, `pflanze:${laub}`, 'kreuz', { mat: 'schnitt' });
  }
}

/* ── Glas & Durchsichtiges ──────────────────────────────────────── */
d('glass', 'Glas', 'glas:#dbeef2', 'glas', { mat: 'durch', alpha: 0.45 });
d('tinted_glass', 'Getöntes Glas', 'glas:#3a2f3f', 'glas', { mat: 'durch', alpha: 0.85 });
d('glass_pane', 'Glasscheibe', 'glas:#dbeef2', 'scheibe', { mat: 'durch', alpha: 0.45 });
d('slime_block', 'Schleimblock', 'schleim:#7ac65c', 'glas', { mat: 'durch', alpha: 0.75 });
d('honey_block', 'Honigblock', 'schleim:#f6a91d', 'glas', { mat: 'durch', alpha: 0.8 });
d('water', 'Wasser', 'wasser:#3f76e4', 'fluessig', { mat: 'durch', alpha: 0.6 });
d('lava', 'Lava', 'lava:#d4570e:#f9b233', 'fluessig', { licht: 1 });
d('bubble_column', 'Blasensäule', 'wasser:#3f76e4', 'fluessig', { mat: 'durch', alpha: 0.6 });
d('cobweb', 'Spinnennetz', 'netz:#e8e8e8', 'kreuz', { mat: 'schnitt' });
d('iron_bars', 'Eisengitter', 'gitter:#6b6b6b', 'scheibe', { mat: 'schnitt' });
d('chain', 'Kette', 'gitter:#3d4149', 'stab', { mat: 'schnitt' });
d('scaffolding', 'Gerüst', 'geruest:#c6a663', 'voll', { mat: 'schnitt' });
d('ladder', 'Leiter', 'leiter:#8d6b3a', 'leiter', { mat: 'schnitt' });
d('vine', 'Ranken', 'laub:#3c7a19', 'leiter', { mat: 'schnitt' });

/* ── Wolle, Beton, Teppich in 16 Farben ─────────────────────────── */
const FARBEN = {
  white: ['Weiß', '#e9ecec'], orange: ['Orange', '#f07613'], magenta: ['Magenta', '#bd44b3'],
  light_blue: ['Hellblau', '#3aafd9'], yellow: ['Gelb', '#f8c527'], lime: ['Hellgrün', '#70b919'],
  pink: ['Rosa', '#ed8dac'], gray: ['Grau', '#3e4447'], light_gray: ['Hellgrau', '#8e8e86'],
  cyan: ['Türkis', '#158991'], purple: ['Violett', '#792aac'], blue: ['Blau', '#35399d'],
  brown: ['Braun', '#724728'], green: ['Grün', '#546d1b'], red: ['Rot', '#a12722'], black: ['Schwarz', '#141519'],
};
for(const [f, [n, c]] of Object.entries(FARBEN)){
  d(`${f}_wool`, `${n}e Wolle`, `wolle:${c}`);
  d(`${f}_carpet`, `${n}er Teppich`, `wolle:${c}`, 'teppich');
  d(`${f}_concrete`, `${n}er Beton`, `glatt:${c}`);
  d(`${f}_concrete_powder`, `${n}er Trockenbeton`, `n:${c}`);
  d(`${f}_terracotta`, `${n}e Keramik`, `n:${c}`);
  d(`${f}_stained_glass`, `${n}es Glas`, `glas:${c}`, 'glas', { mat: 'durch', alpha: 0.55 });
  d(`${f}_bed`, `${n}es Bett`, { top: `bett:${c}`, side: `wolle:${c}`, bottom: 'pl:#a2834f' }, 'bett');
}

/* ── Redstone ───────────────────────────────────────────────────── */
d('redstone_wire', 'Redstone-Staub', 'glatt:#b3140a', 'staub', { strom: 1, item: 'redstone' });
d('redstone_torch', 'Redstone-Fackel', 'fackel:#d61b0b', 'fackel', { strom: 1, licht: 1 });
d('redstone_wall_torch', 'Redstone-Fackel', 'fackel:#d61b0b', 'fackel', { strom: 1, licht: 1, item: 'redstone_torch' });
d('torch', 'Fackel', 'fackel:#ffd76a', 'fackel', { licht: 1 });
d('wall_torch', 'Fackel', 'fackel:#ffd76a', 'fackel', { licht: 1, item: 'torch' });
d('soul_torch', 'Seelenfackel', 'fackel:#6ce0e6', 'fackel', { licht: 1 });
d('soul_wall_torch', 'Seelenfackel', 'fackel:#6ce0e6', 'fackel', { licht: 1, item: 'soul_torch' });
d('lever', 'Hebel', 'hebel:#7a7a7a', 'hebel', { strom: 1 });
d('stone_button', 'Steinknopf', 'n:#7f7f7f', 'knopf', { strom: 1 });
d('stone_pressure_plate', 'Steindruckplatte', 'glatt:#8b8b8b', 'platte', { strom: 1 });
d('polished_blackstone_pressure_plate', 'Schwarzstein-Druckplatte', 'glatt:#38333a', 'platte', { strom: 1 });
d('light_weighted_pressure_plate', 'Wägeplatte (leicht)', 'metall:#f5d43e', 'platte', { strom: 1 });
d('heavy_weighted_pressure_plate', 'Wägeplatte (schwer)', 'metall:#cfcfcf', 'platte', { strom: 1 });
d('repeater', 'Redstone-Verstärker', 'verstaerker:#a5a5a5:#c11a0a', 'verstaerker', { strom: 1 });
d('comparator', 'Redstone-Komparator', 'komparator:#a5a5a5:#c11a0a', 'verstaerker', { strom: 1 });
d('piston', 'Kolben', { front: 'kolben:#a2834f', back: 'kolbenrueck:#6e6e6e', side: 'kolbenseite:#7a7a7a:#a2834f' }, 'voll', { gerichtet: 1, strom: 1 });
d('sticky_piston', 'Klebriger Kolben', { front: 'kolben:#a2834f:#7ac65c', back: 'kolbenrueck:#6e6e6e', side: 'kolbenseite:#7a7a7a:#a2834f' }, 'voll', { gerichtet: 1, strom: 1 });
d('piston_head', 'Kolbenkopf', { front: 'kolben:#a2834f', back: 'pl:#a2834f', side: 'pl:#a2834f' }, 'kolbenkopf', { gerichtet: 1, ohneItem: 1 });
d('moving_piston', 'Bewegter Kolben', 'n:#7a7a7a', 'voll', { ohneItem: 1 });
d('observer', 'Beobachter', { front: 'beobachter:#5c5c5c', back: 'beobrueck:#5c5c5c', side: 'beobseite:#6a6a6a', top: 'beobseite:#6a6a6a', bottom: 'beobseite:#6a6a6a' }, 'voll', { gerichtet: 1, strom: 1 });
d('dispenser', 'Werfer', { front: 'werfer:#7a7a7a', side: 'bruch:#7a7a7a' }, 'voll', { gerichtet: 1, strom: 1 });
d('dropper', 'Spender', { front: 'spender:#7a7a7a', side: 'bruch:#7a7a7a' }, 'voll', { gerichtet: 1, strom: 1 });
d('hopper', 'Trichter', 'trichter:#424242', 'trichter', { strom: 1 });
d('redstone_lamp', 'Redstone-Lampe', 'lampe:#5f3a1f:#ad6a37', 'voll', { strom: 1 });
d('note_block', 'Notenblock', 'noten:#6a4430', 'voll', { strom: 1 });
d('tnt', 'TNT', { top: 'tntoben:#db3b23', side: 'tnt:#db3b23', bottom: 'tntoben:#db3b23' }, 'voll', { strom: 1 });
d('target', 'Zielblock', { top: 'ziel:#e3dbcf:#c02b2b', side: 'ziel:#e3dbcf:#c02b2b', bottom: 'ziel:#e3dbcf:#c02b2b' }, 'voll', { strom: 1 });
d('daylight_detector', 'Tageslichtsensor', { top: 'sensor:#c8b48a:#3a5f8a', side: 'pl:#a2834f', bottom: 'pl:#a2834f' }, 'sensor', { strom: 1 });
d('tripwire_hook', 'Haken', 'haken:#8a8a8a', 'haken', { strom: 1 });
d('tripwire', 'Stolperdraht (Faden)', 'glatt:#e8e8e8', 'faden', { strom: 1, item: 'string' });
d('sculk_sensor', 'Sculk-Sensor', { top: 'erz:#0f3846:#3fe0d6', side: 'n:#0f3846', bottom: 'n:#0f3846' }, 'sensor', { strom: 1 });
d('lectern', 'Lesepult', 'pl:#a2834f', 'sensor', { strom: 1 });
d('lightning_rod', 'Blitzableiter', 'metall:#c06b4f', 'stab', { strom: 1 });
d('copper_bulb', 'Kupferleuchte', 'lampe:#9c5a3c:#f0a060', 'voll', { strom: 1 });
d('crafter', 'Werkbank-Automat', 'rahmen:#7a6a5a', 'voll', { strom: 1 });
d('iron_door', 'Eisentür', 'tuereisen:#d3d3d3', 'tuer', { mat: 'schnitt', strom: 1 });
d('iron_trapdoor', 'Eisenfalltür', 'falleisen:#d3d3d3', 'falltuer', { mat: 'schnitt', strom: 1 });
d('rail', 'Schiene', 'schiene:#8a8a8a:#6b5130', 'teppich', { mat: 'schnitt' });
d('powered_rail', 'Antriebsschiene', 'schiene:#d9b23a:#6b5130', 'teppich', { mat: 'schnitt', strom: 1 });
d('detector_rail', 'Sensorschiene', 'schiene:#8a8a8a:#9a2a1a', 'teppich', { mat: 'schnitt', strom: 1 });
d('activator_rail', 'Aktivierungsschiene', 'schiene:#8a8a8a:#b0180c', 'teppich', { mat: 'schnitt', strom: 1 });

/* ── Einrichtung & Nützliches ───────────────────────────────────── */
d('chest', 'Truhe', 'kiste:#a2702e', 'kiste');
d('trapped_chest', 'Redstone-Truhe', 'kiste:#a2702e:#c11a0a', 'kiste', { strom: 1 });
d('barrel', 'Fass', { top: 'fassdeckel:#7a5a34', side: 'fass:#7a5a34', bottom: 'fassdeckel:#7a5a34' });
d('crafting_table', 'Werkbank', { top: 'werkbank:#a2834f', side: 'pl:#9a6e3f', bottom: 'pl:#a2834f' });
d('furnace', 'Ofen', { front: 'ofen:#7a7a7a', side: 'bruch:#7a7a7a', top: 'glatt:#8b8b8b' }, 'voll', { gerichtet: 1 });
d('blast_furnace', 'Schmelzofen', { front: 'ofen:#5a5a5a', side: 'rahmen:#6a6a6a', top: 'glatt:#6b6b6b' }, 'voll', { gerichtet: 1 });
d('smoker', 'Räucherofen', { front: 'ofen:#5a4a3a', side: 'rinde:#5a4a3a', top: 'glatt:#6b5b4b' }, 'voll', { gerichtet: 1 });
d('bookshelf', 'Bücherregal', { top: 'pl:#a2834f', side: 'buecher:#a2834f', bottom: 'pl:#a2834f' });
d('anvil', 'Amboss', 'metall:#444444', 'amboss');
d('cauldron', 'Kessel', 'metall:#3c3c3c', 'kessel');
d('water_cauldron', 'Wasserkessel', 'metall:#3c3c3c', 'kessel', { item: 'cauldron' });
d('lava_cauldron', 'Lavakessel', 'metall:#3c3c3c', 'kessel', { item: 'cauldron' });
d('enchanting_table', 'Zaubertisch', { top: 'erz:#9a1f2a:#2bd6d2', side: 'n:#1b1328', bottom: 'n:#1b1328' }, 'sensor');
d('lantern', 'Laterne', 'laterne:#3c3c3c:#ffd76a', 'laterne', { licht: 1 });
d('soul_lantern', 'Seelenlaterne', 'laterne:#3c3c3c:#6ce0e6', 'laterne', { licht: 1 });
d('campfire', 'Lagerfeuer', { top: 'lava:#c45a0e:#ffd76a', side: 'rinde:#6b5130', bottom: 'rinde:#6b5130' }, 'sensor', { licht: 1 });
d('bell', 'Glocke', 'metall:#f5d43e', 'glocke');
d('flower_pot', 'Blumentopf', 'n:#7c4535', 'topf');
d('hay_block', 'Heuballen', { top: 'ring:#a88a14:#c9a823', side: 'rinde:#b5961c', bottom: 'ring:#a88a14:#c9a823' }, 'voll', { achse: 1 });
d('melon', 'Melone', { top: 'ring:#6f9a20:#8fb22a', side: 'melone:#6f9a20:#9cc23a', bottom: 'ring:#6f9a20:#8fb22a' });
d('pumpkin', 'Kürbis', { top: 'ring:#c4731a:#e3901d', side: 'kuerbis:#d47d18', bottom: 'ring:#c4731a:#e3901d' });
d('carved_pumpkin', 'Geschnitzter Kürbis', { front: 'kuerbisgesicht:#d47d18', side: 'kuerbis:#d47d18', top: 'ring:#c4731a:#e3901d' }, 'voll', { gerichtet: 1 });
d('jack_o_lantern', 'Kürbislaterne', { front: 'kuerbisgesicht:#d47d18:#ffd76a', side: 'kuerbis:#d47d18', top: 'ring:#c4731a:#e3901d' }, 'voll', { gerichtet: 1, licht: 1 });
d('cactus', 'Kaktus', { top: 'ring:#5a8a29:#6aa53a', side: 'kaktus:#5a8a29', bottom: 'ring:#5a8a29:#6aa53a' }, 'kaktus');
d('sugar_cane', 'Zuckerrohr', 'rohr:#8fbf5a', 'kreuz', { mat: 'schnitt' });
d('bamboo', 'Bambus', 'rohr:#5a8a29', 'stab');
d('wheat', 'Weizen', 'pflanze:#c2b23a', 'kreuz', { mat: 'schnitt', item: 'wheat_seeds' });
d('carrots', 'Karotten', 'pflanze:#4f9a2a', 'kreuz', { mat: 'schnitt', item: 'carrot' });
d('potatoes', 'Kartoffeln', 'pflanze:#4f9a2a', 'kreuz', { mat: 'schnitt', item: 'potato' });
d('melon_stem', 'Melonenstiel', 'pflanze:#8fa03a', 'kreuz', { mat: 'schnitt', item: 'melon_seeds' });
d('attached_melon_stem', 'Melonenstiel', 'pflanze:#8fa03a', 'kreuz', { mat: 'schnitt', item: 'melon_seeds' });
d('pumpkin_stem', 'Kürbisstiel', 'pflanze:#8fa03a', 'kreuz', { mat: 'schnitt', item: 'pumpkin_seeds' });
d('attached_pumpkin_stem', 'Kürbisstiel', 'pflanze:#8fa03a', 'kreuz', { mat: 'schnitt', item: 'pumpkin_seeds' });
d('short_grass', 'Gras', 'pflanze:#6aa53f', 'kreuz', { mat: 'schnitt' });
d('grass', 'Gras', 'pflanze:#6aa53f', 'kreuz', { mat: 'schnitt' });
d('fern', 'Farn', 'pflanze:#5a8f3a', 'kreuz', { mat: 'schnitt' });
d('dandelion', 'Löwenzahn', 'blume:#4f9a2a:#f8e24a', 'kreuz', { mat: 'schnitt' });
d('poppy', 'Mohn', 'blume:#4f9a2a:#d32c1f', 'kreuz', { mat: 'schnitt' });
d('cornflower', 'Kornblume', 'blume:#4f9a2a:#4a6ce0', 'kreuz', { mat: 'schnitt' });
d('sweet_berry_bush', 'Süßbeerenstrauch', 'blume:#3c6a2a:#b0182a', 'kreuz', { mat: 'schnitt', item: 'sweet_berries' });
d('end_rod', 'Endstab', 'glatt:#f0eee6', 'stab', { licht: 1 });
d('stone_brick_wall', 'Steinziegelmauer', 'steinziegel:#7b7b7b', 'mauer');
d('cobblestone_wall', 'Bruchsteinmauer', 'bruch:#7a7a7a', 'mauer');
d('stone_slab', 'Steinstufe', 'glatt:#a3a3a3', 'stufe');
d('smooth_stone_slab', 'Glatte Steinstufe', 'glatt:#a3a3a3', 'stufe');
d('cobblestone_slab', 'Bruchsteinstufe', 'bruch:#7a7a7a', 'stufe');
d('stone_brick_slab', 'Steinziegelstufe', 'steinziegel:#7b7b7b', 'stufe');
d('brick_slab', 'Ziegelstufe', 'ziegel:#96503c:#b5ab9f', 'stufe');
d('sandstone_slab', 'Sandsteinstufe', 'glatt:#d8cb9b', 'stufe');
d('stone_stairs', 'Steintreppe', 'n:#7f7f7f', 'treppe');
d('cobblestone_stairs', 'Bruchsteintreppe', 'bruch:#7a7a7a', 'treppe');
d('stone_brick_stairs', 'Steinziegeltreppe', 'steinziegel:#7b7b7b', 'treppe');
d('brick_stairs', 'Ziegeltreppe', 'ziegel:#96503c:#b5ab9f', 'treppe');
d('sandstone_stairs', 'Sandsteintreppe', 'sandstein:#d8cb9b', 'treppe');
d('deepslate_brick_stairs', 'Tiefenschieferziegeltreppe', 'steinziegel:#4c4c50', 'treppe');
d('air', 'Luft', 'n:#000000', 'luft', { ohneItem: 1 });
d('cave_air', 'Luft', 'n:#000000', 'luft', { ohneItem: 1 });
d('void_air', 'Luft', 'n:#000000', 'luft', { ohneItem: 1 });
d('structure_void', 'Strukturleere', 'n:#000000', 'luft', { ohneItem: 1 });

/* Unbekannte Blöcke: Farbe aus dem Namen, Form aus Wortteilen. */
function raten(id){
  let h = 2166136261;
  for(let i = 0; i < id.length; i++){ h ^= id.charCodeAt(i); h = Math.imul(h, 16777619); }
  const farbe = `hsl(${(h >>> 0) % 360},${30 + (h >>> 9) % 30}%,${38 + (h >>> 17) % 25}%)`;
  let form = 'voll', mat = 'fest';
  if(/_slab$/.test(id)) form = 'stufe';
  else if(/_stairs$/.test(id)) form = 'treppe';
  else if(/_fence$/.test(id)) form = 'zaun';
  else if(/_wall$/.test(id)) form = 'mauer';
  else if(/_carpet$/.test(id)) form = 'teppich';
  else if(/_pressure_plate$/.test(id)) form = 'platte';
  else if(/_button$/.test(id)) form = 'knopf';
  else if(/_trapdoor$/.test(id)) { form = 'falltuer'; mat = 'schnitt'; }
  else if(/_door$/.test(id)) { form = 'tuer'; mat = 'schnitt'; }
  else if(/_pane$/.test(id)) { form = 'scheibe'; mat = 'durch'; }
  else if(/glass/.test(id)) { form = 'glas'; mat = 'durch'; }
  else if(/(flower|tulip|orchid|allium|bluet|daisy|sapling|mushroom|roots|sprouts|bush|grass|fern|seagrass|kelp|coral(?!_block))/.test(id)) { form = 'kreuz'; mat = 'schnitt'; }
  else if(/_sign$/.test(id)) form = 'schild';
  else if(/candle/.test(id)) form = 'laterne';
  else if(/_head$|_skull$/.test(id)) form = 'topf';
  const muster = /log|stem|wood/.test(id) ? 'rinde' : /planks/.test(id) ? 'pl' : /bricks/.test(id) ? 'steinziegel' : 'n';
  const name = id.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  return { name, tex: muster + ':' + farbe, form, mat, geraten: 1, alpha: mat === 'durch' ? 0.5 : 1 };
}

/* Blockzustand "minecraft:piston[facing=up,extended=false]" zerlegen */
function zerlege(state){
  let s = String(state).trim();
  let props = {};
  const k = s.indexOf('[');
  if(k >= 0){
    const inner = s.slice(k + 1, s.lastIndexOf(']'));
    s = s.slice(0, k);
    for(const teil of inner.split(',')){
      const [a, b] = teil.split('=');
      if(a && b !== undefined) props[a.trim()] = b.trim();
    }
  }
  if(s.indexOf(':') < 0) s = 'minecraft:' + s;
  const [ns, id] = s.split(':');
  return { ns, id, voll: ns + ':' + id, props };
}
function baue(name, props){
  const keys = Object.keys(props || {}).sort();
  return keys.length ? `${name}[${keys.map(k => k + '=' + props[k]).join(',')}]` : name;
}

function info(id){
  if(B[id]) return B[id];
  if(!raten.cache) raten.cache = {};
  return raten.cache[id] || (raten.cache[id] = raten(id));
}

/* Was man fürs Bauen tatsächlich braucht (Materialliste) */
function itemFuer(z){
  const i = info(z.id);
  if(i.ohneItem) return null;
  if(z.id === 'water' || z.id === 'bubble_column') return { id: 'water_bucket', name: NAMEN['item.minecraft.water_bucket'] || 'Wassereimer', n: z.props.level && z.props.level !== '0' ? 0 : 1 };
  if(z.id === 'lava') return { id: 'lava_bucket', name: NAMEN['item.minecraft.lava_bucket'] || 'Lavaeimer', n: z.props.level && z.props.level !== '0' ? 0 : 1 };
  if(/_door$/.test(z.id) && z.props.half === 'upper') return null;
  if(/_bed$/.test(z.id) && z.props.part === 'head') return null;
  const zahl = /_slab$/.test(z.id) && z.props.type === 'double' ? 2 : 1;
  const itemId = i.item || z.id;
  const namen = { string: 'Faden', redstone: 'Redstone-Staub', wheat_seeds: 'Weizenkörner', carrot: 'Karotte', potato: 'Kartoffel', melon_seeds: 'Melonenkerne', pumpkin_seeds: 'Kürbiskerne', sweet_berries: 'Süßbeeren' };
  return { id: itemId, name: NAMEN['item.minecraft.' + itemId] || NAMEN['block.minecraft.' + itemId] || namen[itemId] || (B[itemId] ? B[itemId].name : i.name), n: zahl };
}

/* Deutsche Namen aus Mojangs Sprachdatei (de_de.json), sonst die eigenen */
let NAMEN = {};
function setzeNamen(n){ NAMEN = n || {}; }
function name(id){ return NAMEN['block.minecraft.' + id] || NAMEN['item.minecraft.' + id] || info(id).name; }

window.SB = window.SB || {};
Object.assign(window.SB, { BLOECKE: B, info, zerlege, baue, itemFuer, setzeNamen, name });
})();
