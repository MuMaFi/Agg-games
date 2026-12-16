/* Schemabau — Minecraft-Daten von Mojang.
   Die Seite bringt keine Minecraft-Dateien mit. Beim ersten Öffnen holt
   der Browser selbst die aktuelle client.jar von Mojangs Servern und
   die deutschen Namen aus Mojangs Asset-Speicher. Behalten wird nur,
   was der Betrachter braucht (rund 3 MB): Blocktexturen, Blockzustände,
   Blockmodelle und die Namen. Alles bleibt in diesem Browser (IndexedDB). */
'use strict';
(function(){
const SB = window.SB;
const DB_NAME = 'schemabau-mc', STORE = 'paket', SCHLUESSEL = 'daten', FORMAT = 1;

function db(){
  return new Promise((ok, nein) => {
    if(!window.indexedDB) return nein(new Error('Dieser Browser kann nichts dauerhaft speichern (privates Fenster?).'));
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => nein(r.error || new Error('Speicher nicht verfügbar'));
  });
}
async function holen(){
  const d = await db();
  return new Promise((ok, nein) => {
    const q = d.transaction(STORE).objectStore(STORE).get(SCHLUESSEL);
    q.onsuccess = () => { d.close(); ok(q.result && q.result.format === FORMAT ? q.result : null); };
    q.onerror = () => { d.close(); nein(q.error); };
  });
}
async function ablegen(paket){
  const d = await db();
  return new Promise((ok, nein) => {
    const tx = d.transaction(STORE, 'readwrite');
    if(paket) tx.objectStore(STORE).put(paket, SCHLUESSEL); else tx.objectStore(STORE).delete(SCHLUESSEL);
    tx.oncomplete = () => { d.close(); ok(); };
    tx.onerror = () => { d.close(); nein(tx.error || new Error('Speichern fehlgeschlagen (Speicher voll?)')); };
  });
}

/* ── ZIP lesen (eine .jar ist eine ZIP-Datei) ───────────────────── */
async function zip(blob){
  const n = blob.size, tail = Math.min(n, 65557);
  const end = new DataView(await blob.slice(n - tail).arrayBuffer());
  let p = -1;
  for(let i = tail - 22; i >= 0; i--) if(end.getUint32(i, true) === 0x06054b50){ p = i; break; }
  if(p < 0) throw new Error('Die Datei ist keine client.jar (kein ZIP-Archiv).');
  const anzahl = end.getUint16(p + 10, true), cdLen = end.getUint32(p + 12, true), cdStart = end.getUint32(p + 16, true);
  const cd = new DataView(await blob.slice(cdStart, cdStart + cdLen).arrayBuffer());
  const td = new TextDecoder(), liste = new Map();
  let q = 0;
  for(let i = 0; i < anzahl && q + 46 <= cd.byteLength; i++){
    if(cd.getUint32(q, true) !== 0x02014b50) break;
    const nl = cd.getUint16(q + 28, true), xl = cd.getUint16(q + 30, true), kl = cd.getUint16(q + 32, true);
    liste.set(td.decode(new Uint8Array(cd.buffer, cd.byteOffset + q + 46, nl)), { m: cd.getUint16(q + 10, true), len: cd.getUint32(q + 20, true), at: cd.getUint32(q + 42, true) });
    q += 46 + nl + xl + kl;
  }
  const mitStrom = typeof DecompressionStream === 'function' && (() => { try { new DecompressionStream('deflate-raw'); return true; } catch(e){ return false; } })();
  return {
    namen: () => [...liste.keys()],
    async lies(k){
      const e = liste.get(k);
      if(!e) return null;
      const h = new DataView(await blob.slice(e.at, e.at + 30).arrayBuffer());
      if(h.getUint32(0, true) !== 0x04034b50) throw new Error('Die client.jar ist beschädigt.');
      const st = e.at + 30 + h.getUint16(26, true) + h.getUint16(28, true);
      const roh = blob.slice(st, st + e.len);
      if(e.m === 0) return new Uint8Array(await roh.arrayBuffer());
      if(e.m !== 8) return null;
      if(mitStrom) return new Uint8Array(await new Response(roh.stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
      return SB.formate.inflateRoh(new Uint8Array(await roh.arrayBuffer()), 0);
    },
  };
}

/* ── Aus der Jar das Nötige herausziehen ────────────────────────── */
async function ausJar(blob, version, status){
  const z = await zip(blob), pre = 'assets/minecraft/';
  const td = new TextDecoder();
  const paket = { format: FORMAT, version: version || '?', zeit: Date.now(), texturen: {}, zustaende: {}, modelle: {}, namen: {} };
  const reTex = /^assets\/minecraft\/textures\/block\/([a-z0-9_\/]+)\.png$/;
  const reZ = /^assets\/minecraft\/blockstates\/([a-z0-9_]+)\.json$/;
  const reM = /^assets\/minecraft\/models\/(block\/[a-z0-9_\/]+)\.json$/;
  const alle = z.namen().filter(k => k.startsWith(pre) && (reTex.test(k) || reZ.test(k) || reM.test(k)));
  if(!alle.some(k => reZ.test(k))) throw new Error('In der Datei stecken keine Minecraft-Blöcke. Ist es wirklich die client.jar?');
  let n = 0;
  for(const k of alle){
    const b = await z.lies(k);
    if(++n % 150 === 0) status(`Wird entpackt … ${n} von ${alle.length}`, n / alle.length);
    if(!b) continue;
    let m;
    if((m = k.match(reTex))) paket.texturen['block/' + m[1]] = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
    else if((m = k.match(reZ))) { try { paket.zustaende[m[1]] = JSON.parse(td.decode(b)); } catch(e){} }
    else if((m = k.match(reM))) { try { paket.modelle[m[1]] = JSON.parse(td.decode(b)); } catch(e){} }
  }
  return paket;
}

async function json(url){
  let r;
  try { r = await fetch(url, { cache: 'no-cache' }); }
  catch(e){ throw new Error('Mojangs Server sind nicht erreichbar. Bist du online?'); }
  if(!r.ok) throw new Error('Mojangs Server antwortet nicht (' + r.status + ').');
  return r.json();
}

/* Deutsche Namen der Blöcke und Gegenstände aus Mojangs Asset-Speicher */
async function deutscheNamen(info){
  try {
    const index = await json(info.assetIndex.url);
    const o = index.objects['minecraft/lang/de_de.json'];
    if(!o) return {};
    const alle = await json(`https://resources.download.minecraft.net/${o.hash.slice(0, 2)}/${o.hash}`);
    const namen = {};
    for(const k of Object.keys(alle)) if(/^(block|item)\.minecraft\.[a-z0-9_]+$/.test(k)) namen[k] = alle[k];
    return namen;
  } catch(e){ return {}; } // ohne Namen geht es auch
}

async function vonMojang(status){
  status('Mojang wird gefragt …', 0);
  const m = await json('https://piston-meta.mojang.com/mc/game/version_manifest_v2.json');
  const id = m.latest.release, v = m.versions.find(x => x.id === id);
  const info = await json(v.url), c = info.downloads.client;
  let r;
  try { r = await fetch(c.url); } catch(e){ throw new Error('Der Download von Mojang ist fehlgeschlagen.'); }
  if(!r.ok) throw new Error('Der Download von Mojang ist fehlgeschlagen (' + r.status + ').');
  const gesamt = +r.headers.get('content-length') || c.size || 0;
  let blob;
  if(r.body && r.body.getReader){
    const teile = [], rd = r.body.getReader();
    let da = 0;
    for(;;){
      const { done, value } = await rd.read();
      if(done) break;
      teile.push(value); da += value.length;
      status(`Minecraft ${id} wird geladen: ${Math.round(da / 1048576)} von ${Math.round(gesamt / 1048576)} MB`, gesamt ? da / gesamt * .85 : 0);
    }
    blob = new Blob(teile);
  } else {
    status(`Minecraft ${id} wird geladen …`, .3);
    blob = await r.blob();
  }
  const paket = await ausJar(blob, id, (t, f) => status(t, .85 + f * .1));
  status('Deutsche Namen werden geholt …', .96);
  paket.namen = await deutscheNamen(info);
  status('Wird gespeichert …', .99);
  await ablegen(paket);
  return paket;
}

async function ausDatei(datei, status){
  status('client.jar wird gelesen …', .1);
  const v = (datei.name.match(/(\d+\.\d+(?:\.\d+)?)/) || [])[1];
  const paket = await ausJar(datei, v || 'aus Datei', (t, f) => status(t, .1 + f * .85));
  status('Wird gespeichert …', .99);
  await ablegen(paket);
  return paket;
}

window.SB.mc = { holen, vonMojang, ausDatei, entfernen: () => ablegen(null) };
})();
