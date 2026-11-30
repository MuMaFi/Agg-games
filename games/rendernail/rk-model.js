'use strict';
/* ================= Modelle aus Minecraft-Blöcken =================
   Bauen wie in Minecraft (Klick auf eine Seite setzt daneben einen Block), Blöcke pixelgenau strecken
   und drehen, Texturen selbst bemalen. Ein Modell lässt sich in Thumbnails (als drehbare 3D-Ebene)
   und im Animationsmodus (als bewegliches Objekt) verwenden.
   Maße in Pixeln: 16 = ein Block (so groß wie ein Block im Animationsmodus).
   Modell: {id,name,t,parts:[{id,k,x,y,z,w,h,d,rx,ry,rz,st}],tex:{id:{name,f:[oben,seite,unten,vorne] als PNG-Data-URL}},prev}
   k = Blockname (z. B. 'pk:stone') oder 'tx:<id>' für eine selbst bemalte Textur; st = Textur strecken statt Pixel gleich groß lassen. */
const MD={built:false,list:null,m:null,sel:null,tool:'build',gizmo:'translate',block:null,fine:false,hist:[],fut:[],R:null};
const MD_FACES=[['Oben',0],['Seite',1],['Unten',2],['Vorne',3]];

/* ---------- Speicher ---------- */
function mdList(){if(!MD.list){const a=store.get('md-list',[]);MD.list=Array.isArray(a)?a.filter(m=>m&&m.id&&Array.isArray(m.parts)).map(mdClean):[]}return MD.list}
function mdGet(id){return mdList().find(m=>m.id===id)||null}
function mdClean(m){const n=(v,d,a,b)=>clamp(Number.isFinite(+v)?+v:d,a,b);const tex={};
  for(const[id,t]of Object.entries(m.tex||{}))if(t&&Array.isArray(t.f)&&t.f.length===4&&t.f.every(s=>/^data:image\/png;base64,/.test(s)))tex[id]={name:String(t.name||'Textur').slice(0,40),f:t.f.slice()};
  return{id:String(m.id),name:String(m.name||'Modell').slice(0,40),t:+m.t||Date.now(),prev:/^data:image\/(png|jpeg);base64,/.test(m.prev||'')?m.prev:'',tex,
    parts:(m.parts||[]).filter(p=>p&&typeof p.k==='string').slice(0,600).map(p=>({id:String(p.id||'b'+uid()),k:p.k,x:n(p.x,0,-4096,4096),y:n(p.y,8,-4096,4096),z:n(p.z,0,-4096,4096),
      w:n(p.w,16,1,512),h:n(p.h,16,1,512),d:n(p.d,16,1,512),rx:n(p.rx,0,-360,360),ry:n(p.ry,0,-360,360),rz:n(p.rz,0,-360,360),st:!!p.st}))}}
let mdSaveT=0;
function mdSaveNow(){clearTimeout(mdSaveT);try{store.set('md-list',mdList())}catch{toast('Der Speicher ist voll. Lösche alte Modelle.')}const st=$('#md-state');if(st)st.textContent=tr('Gespeichert')}
function mdCommit(){const m=MD.m;if(!m)return;m.t=Date.now();const s=JSON.stringify(m);if(MD.hist[MD.hist.length-1]!==s){MD.hist.push(s);if(MD.hist.length>80)MD.hist.shift();MD.fut=[]}
  const st=$('#md-state');if(st)st.textContent=tr('Speichert…');clearTimeout(mdSaveT);mdSaveT=setTimeout(()=>{mdThumb();mdSaveNow();mdLeft()},700)}
function mdUndo(dir){const H=MD.hist,F=MD.fut;if(dir<0){if(H.length<2)return;F.push(H.pop())}else{if(!F.length)return;H.push(F.pop())}
  const m=mdClean(JSON.parse(H[H.length-1])),i=mdList().findIndex(x=>x.id===m.id);if(i>=0)mdList()[i]=m;MD.m=m;if(!m.parts.some(p=>p.id===MD.sel))MD.sel=null;mdScene();mdPanels();clearTimeout(mdSaveT);mdSaveT=setTimeout(mdSaveNow,500)}
function mdNew(name){const m={id:'m'+uid(),name:name||'Mein Modell',t:Date.now(),prev:'',tex:{},parts:[{id:'b'+uid(),k:mdDefBlock(),x:0,y:8,z:0,w:16,h:16,d:16,rx:0,ry:0,rz:0,st:false}]};mdList().unshift(m);mdOpen(m.id);mdSaveNow();return m}
function mdOpen(id){const m=mdGet(id);if(!m)return;MD.m=m;MD.sel=null;MD.hist=[JSON.stringify(m)];MD.fut=[];store.set('md-cur',id);mdScene();mdPanels();mdFrame()}
function mdDefBlock(){const p=typeof anPalette==='function'?anPalette():[];const want=['pk:oak_planks','planks','pk:stone','stone'];for(const w of want)if(p.some(x=>x[0]===w))return w;return p.length?p[0][0]:'stone'}

/* ---------- Texturen und Bauteile (für Editor, Thumbnails und Animation) ---------- */
const mdImgC=new Map();let mdImgT=0;/* Data-URL → Canvas */
function mdImg(url){let c=mdImgC.get(url);if(c)return c;const e=getImg(url);if(!e||!e.ok){if(e&&e.p)e.p.then(()=>{if(typeof liveWake==='function')liveWake(400);clearTimeout(mdImgT);mdImgT=setTimeout(()=>{if(MD.built&&view==='model'){mdLeft();if(MD.R&&MD.m&&MD.m.parts.some(p=>!mdMeshOf(p.id)))mdScene()}},120)});return null}c=mk(e.img.naturalWidth,e.img.naturalHeight);c.getContext('2d').drawImage(e.img,0,0);mdImgC.set(url,c);return c}
/* [oben, seite, unten, vorne] als Zeichenflächen */
function mdFaces(m,k){if(k.startsWith('tx:')){const t=m&&m.tex[k.slice(3)];if(!t)return null;const f=t.f.map(mdImg);return f.every(Boolean)?f:null}
  const t=blockTex(k)||{},s=t.side||t.top;if(!s)return null;return[t.top||s,s,t.bottom||t.top||s,t.front||s]}
function mdName(m,k){if(k.startsWith('tx:')){const t=m&&m.tex[k.slice(3)];return t?t.name:'Textur'}const p=(typeof anPalette==='function'?anPalette():[]).find(x=>x[0]===k);return p?p[1]:k.replace(/^pk:/,'').replace(/_/g,' ')}
const mdTexC=new Map(),mdMatC=new Map();
function mdTex(c){let t=mdTexC.get(c);if(t)return t;const T=THREE;t=new T.CanvasTexture(c);t.magFilter=T.NearestFilter;t.minFilter=T.NearestFilter;t.generateMipmaps=false;t.wrapS=t.wrapT=T.RepeatWrapping;t.encoding=T.sRGBEncoding;mdTexC.set(c,t);return t}
function mdMats(m,k){const f=mdFaces(m,k);if(!f)return null;const key=f.map(c=>mdTexC.get(c)?mdTexC.get(c).id:'n').join(',')+'|'+k+'|'+(typeof packTick!=='undefined'?packTick:0);let r=mdMatC.get(key);if(r&&r.f.every((c,i)=>c===f[i]))return r.m;
  const T=THREE,alpha=f.some(c=>typeof hasAlpha==='function'&&hasAlpha(c)),water=/water/.test(k),bright=/lava|glowstone|sea_lantern|shroomlight|froglight|magma/.test(k);
  const mat=c=>{const o={map:mdTex(c)};if(alpha&&!water){o.alphaTest=.5;o.side=T.DoubleSide}if(water){o.transparent=true;o.opacity=.8}return bright?new T.MeshBasicMaterial(o):new T.MeshLambertMaterial(o)};
  const[top,side,bot,front]=f.map(mat);const mm=[side,side,top,bot,front,side];if(mdMatC.size>400)mdMatC.clear();mdMatC.set(key,{f,m:mm});return mm}
/* Quader mit Pixel-Abmessungen. Ohne „strecken“ bleiben die Pixel gleich groß wie in Minecraft (halber Block = halbe Textur) */
function mdGeo(p){const T=THREE,g=new T.BoxGeometry(p.w,p.h,p.d);if(p.st)return g;const uv=g.attributes.uv,S=[[p.d,p.h],[p.d,p.h],[p.w,p.d],[p.w,p.d],[p.w,p.h],[p.w,p.h]];
  for(let f=0;f<6;f++){const[su,sv]=S[f];for(let i=0;i<4;i++){const j=f*4+i;uv.setXY(j,uv.getX(j)*su/16,uv.getY(j)*sv/16)}}uv.needsUpdate=true;return g}
function mdMesh(m,p){const mats=mdMats(m,p.k);if(!mats)return null;const T=THREE,me=new T.Mesh(mdGeo(p),mats);me.position.set(p.x,p.y,p.z);me.rotation.order='YXZ';me.rotation.set(p.rx*Math.PI/180,p.ry*Math.PI/180,p.rz*Math.PI/180);me.castShadow=true;me.receiveShadow=true;me.userData.part=p.id;return me}
/* ganzes Modell als Gruppe; base: Unterkante in der Mitte auf y = base (für die Animation) */
function mdGroup(m,base){const T=THREE,g=new T.Group(),inner=new T.Group();g.add(inner);for(const p of m.parts){const me=mdMesh(m,p);if(me)inner.add(me)}
  if(base!=null&&inner.children.length){inner.updateMatrixWorld(true);const b=new T.Box3().setFromObject(inner),c=b.getCenter(new T.Vector3());inner.position.set(-c.x,base-b.min.y,-c.z)}return g}
function mdDisposeGroup(g){g.traverse(o=>{if(o.geometry)o.geometry.dispose()})}

/* ---------- Bild eines Modells (Thumbnails, Vorschau) ---------- */
const mdShotC=new Map();
function mdShot(m,yaw=-35,pitch=25,size=640){if(!m||!m.parts.length)return null;const F=typeof figRenderer==='function'?figRenderer():null;if(!F)return null;
  const key=m.id+'|'+m.t+'|'+Math.round(yaw)+'|'+Math.round(pitch)+'|'+size+'|'+(typeof packTick!=='undefined'?packTick:0);let c=mdShotC.get(key);if(c)return c;
  if(m.parts.some(p=>!mdFaces(m,p.k)))return null;const T=THREE,g=mdGroup(m,0);F.sc.add(g);g.updateMatrixWorld(true);const box=new T.Box3().setFromObject(g),ctr=box.getCenter(new T.Vector3()),sz=box.getSize(new T.Vector3());
  const rad=Math.max(1,sz.length()/2)*1.04,dist=rad/Math.sin(T.MathUtils.degToRad(F.cam.fov/2)),Y=yaw*Math.PI/180,P=pitch*Math.PI/180,dir=new T.Vector3(Math.sin(Y)*Math.cos(P),Math.sin(P),Math.cos(Y)*Math.cos(P));
  F.cam.aspect=1;F.cam.position.copy(ctr).addScaledVector(dir,dist);F.cam.lookAt(ctr);F.cam.near=dist/20;F.cam.far=dist*20;F.cam.updateProjectionMatrix();
  const ps=F.r.getSize(new T.Vector2());F.r.setSize(size,size,false);F.r.setClearColor(0x000000,0);F.r.render(F.sc,F.cam);c=trimCanvas(F.r.domElement);F.r.setSize(ps.x,ps.y,false);F.cam.aspect=ps.x/ps.y;F.cam.updateProjectionMatrix();
  F.sc.remove(g);mdDisposeGroup(g);if(mdShotC.size>60)mdShotC.clear();mdShotC.set(key,c);return c}
function mdThumb(){const m=MD.m;if(!m)return;const c=mdShot(m,-35,25,256);if(!c)return;const o=mk(96,96),x=o.getContext('2d'),s=Math.min(88/c.width,88/c.height);x.imageSmoothingQuality='high';x.drawImage(c,(96-c.width*s)/2,(96-c.height*s)/2,c.width*s,c.height*s);m.prev=o.toDataURL('image/png')}
function mdPrevCanvas(m,n=56){const c=mk(n,n);if(m&&m.prev){const im=mdImg(m.prev);if(im)c.getContext('2d').drawImage(im,0,0,n,n)}return c}

/* ---------- Editor ---------- */
const MD_IC={build:'<rect x="4" y="9" width="11" height="11" rx="1"/><path d="M15 13l5-3V5l-5 3M4 9l5-4h11"/><path d="M18 16v6M15 19h6" stroke-width="2.2"/>',
  erase:'<rect x="4" y="9" width="11" height="11" rx="1"/><path d="M15 13l5-3V5l-5 3M4 9l5-4h11"/><path d="M15 19h6" stroke-width="2.2"/>',
  select:'<path d="M5 3l12 7-5 1.6L9.5 17z"/><path d="M12.5 12.5 18 18"/>',move:'<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>',
  size:'<rect x="4" y="8" width="9" height="9"/><path d="M13 12.5h7M17 9.5l3 3-3 3"/>',rot:'<path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v5h-5"/>'};
function mdBuild(){if(MD.built)return;MD.built=true;const root=$('#v-model');
  root.innerHTML=`<div class="sk md"><header class="ve-top sk-top"><button class="ve-name" id="md-name" type="button"><span></span><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button><span class="hstat" id="md-state" role="status"></span><span class="grow"></span>
    <button class="btn ghost sm icon" id="md-undo" type="button" aria-label="Rückgängig" title="Rückgängig (⌘Z)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg></button><button class="btn ghost sm icon" id="md-redo" type="button" aria-label="Wiederholen" title="Wiederholen (⇧⌘Z)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/></svg></button>
    <button class="btn primary" id="md-use" type="button" aria-haspopup="menu">Verwenden</button></header>
    <div class="sk-main"><aside class="sk-left an-side" id="md-left"></aside><div class="sk-center"><div class="sk-bar"><div class="seg" id="md-tools" aria-label="Werkzeug"></div><div class="seg" id="md-giz" aria-label="Pfeile"></div></div>
      <div class="sk-views md-views"><div class="sk-pane sk-3d" id="md-3d"><p class="sk-hint" id="md-hint"></p></div></div><div class="sk-status" id="md-status" role="status"></div></div>
      <aside class="sk-right an-side" id="md-right"></aside></div></div>`;
  $('#md-undo').addEventListener('click',()=>mdUndo(-1));$('#md-redo').addEventListener('click',()=>mdUndo(1));
  $('#md-name').addEventListener('click',async()=>{if(!MD.m)return;const n=await askText('Name des Modells',MD.m.name,{ok:'Umbenennen'});if(n){MD.m.name=n.slice(0,40);mdCommit();mdPanels()}});
  $('#md-use').addEventListener('click',e=>{e.stopPropagation();mdUseMenu(e.currentTarget)});
  $('#md-tools').addEventListener('click',e=>{const b=e.target.closest('button[data-k]');if(b)mdTool(b.dataset.k)});
  $('#md-giz').addEventListener('click',e=>{const b=e.target.closest('button[data-k]');if(!b)return;MD.gizmo=b.dataset.k;mdBar();mdSelUI()});
  document.addEventListener('keydown',e=>{if(view!=='model')return;const t=e.target;if(t.closest&&t.closest('input,textarea,select,dialog'))return;const mod=e.metaKey||e.ctrlKey,k=e.key.toLowerCase();
    if(mod&&k==='z'){e.preventDefault();mdUndo(e.shiftKey?1:-1);return}if(mod&&k==='d'){e.preventDefault();mdDup();return}if(mod)return;
    if(k==='b')mdTool('build');else if(k==='e')mdTool('erase');else if(k==='v')mdTool('select');else if((k==='delete'||k==='backspace')&&MD.sel){e.preventDefault();mdDel()}else if(k==='escape'){MD.sel=null;mdSelUI()}});
  mdInit3d();const cur=store.get('md-cur',null);if(cur&&mdGet(cur))mdOpen(cur);else if(mdList().length)mdOpen(mdList()[0].id);else mdNew('Mein Modell')}
function mdStart(){mdBuild();if(!MD.running){MD.running=true;requestAnimationFrame(mdLoop)}setTimeout(()=>{mdSize();liveWake(500)},30)}
function mdInit3d(){const T=THREE,wrap=$('#md-3d');let r;try{r=new T.WebGLRenderer({antialias:true})}catch{wrap.append(Object.assign(document.createElement('p'),{className:'sub',textContent:'Dein Browser kann hier kein 3D (WebGL) darstellen.'}));return}
  r.outputEncoding=T.sRGBEncoding;wrap.prepend(r.domElement);const scene=new T.Scene();scene.background=new T.Color(0x24262a);const cam=new T.PerspectiveCamera(40,1,1,4000);cam.position.set(46,40,62);
  const ctl=new T.OrbitControls(cam,r.domElement);ctl.target.set(0,8,0);ctl.enableDamping=true;ctl.dampingFactor=.16;ctl.minDistance=10;ctl.maxDistance=900;ctl.mouseButtons={LEFT:T.MOUSE.ROTATE,MIDDLE:T.MOUSE.DOLLY,RIGHT:T.MOUSE.PAN};ctl.addEventListener('change',()=>liveWake(400));
  scene.add(new T.AmbientLight(0xffffff,.62));const d1=new T.DirectionalLight(0xffffff,.55);d1.position.set(30,60,40);scene.add(d1);const d2=new T.DirectionalLight(0xffffff,.2);d2.position.set(-40,20,-30);scene.add(d2);
  const grid=new T.GridHelper(256,16,0x5a5e66,0x3a3d43);scene.add(grid);const fine=new T.GridHelper(32,32,0x34373c,0x34373c);fine.position.y=.02;fine.visible=false;scene.add(fine);
  const ground=new T.Mesh(new T.PlaneGeometry(4096,4096),new T.MeshBasicMaterial({visible:false}));ground.rotation.x=-Math.PI/2;scene.add(ground);
  const ghost=new T.Mesh(new T.BoxGeometry(16.3,16.3,16.3),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.22,depthWrite:false}));ghost.visible=false;scene.add(ghost);
  const outline=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1,1,1)),new T.LineBasicMaterial({color:0xffffff}));outline.visible=false;scene.add(outline);
  const tc=new T.TransformControls(cam,r.domElement);tc.setSize(.85);tc.addEventListener('dragging-changed',e=>{ctl.enabled=!e.value;if(!e.value)mdGizmoDone()});tc.addEventListener('change',()=>{liveWake(300);mdOutline()});scene.add(tc);
  MD.R={r,scene,cam,ctl,grid,fine,ground,ghost,outline,tc,group:null,ray:new T.Raycaster(),v2:new T.Vector2()};mdEvents();if(window.ResizeObserver)new ResizeObserver(mdSize).observe(wrap);mdSize()}
function mdSize(){const R=MD.R;if(!R)return;const w=$('#md-3d').clientWidth,h=$('#md-3d').clientHeight;if(!w||!h)return;R.r.setPixelRatio(Math.min(2,window.devicePixelRatio||1,Math.sqrt(3.5e6/(w*h))));R.r.setSize(w,h,false);R.cam.aspect=w/h;R.cam.updateProjectionMatrix();liveWake(300)}
function mdLoop(now){if(view!=='model'){MD.running=false;return}requestAnimationFrame(mdLoop);const R=MD.R;if(!R)return;R.ctl.update();if(!liveFrame('md',now,false,60))return;R.r.render(R.scene,R.cam)}
function mdScene(){const R=MD.R,m=MD.m;if(!R||!m)return;if(R.group){R.tc.detach();R.scene.remove(R.group);mdDisposeGroup(R.group)}const T=THREE,g=new T.Group();
  for(const p of m.parts){const me=mdMesh(m,p);if(me)g.add(me)}R.group=g;R.scene.add(g);mdSelUI();liveWake(400);if(m.parts.some(p=>!mdFaces(m,p.k)))setTimeout(()=>{if(MD.m===m&&MD.R.group===g)mdScene()},400)}
function mdFrame(){const R=MD.R,m=MD.m;if(!R||!m||!m.parts.length)return;const T=THREE;R.group.updateMatrixWorld(true);const b=new T.Box3().setFromObject(R.group),c=b.getCenter(new T.Vector3()),r=Math.max(16,b.getSize(new T.Vector3()).length()/2);
  R.ctl.target.copy(c);const d=r/Math.sin(R.cam.fov*Math.PI/360)*1.1,dir=new T.Vector3(.55,.48,.68).normalize();R.cam.position.copy(c).addScaledVector(dir,d);R.ctl.update();liveWake(400)}
function mdPart(){return MD.m&&MD.m.parts.find(p=>p.id===MD.sel)||null}
function mdMeshOf(id){const R=MD.R;return R&&R.group&&R.group.children.find(o=>o.userData.part===id)}
function mdOutline(){const R=MD.R,me=MD.sel&&mdMeshOf(MD.sel);if(!R)return;R.outline.visible=!!me;if(!me)return;const p=mdPart();R.outline.position.copy(me.position);R.outline.rotation.copy(me.rotation);R.outline.scale.set(p.w*me.scale.x+.25,p.h*me.scale.y+.25,p.d*me.scale.z+.25)}
function mdSelUI(){const R=MD.R;if(!R)return;const me=MD.sel&&mdMeshOf(MD.sel);if(me&&MD.tool==='select'){R.tc.setMode(MD.gizmo==='size'?'scale':MD.gizmo==='rot'?'rotate':'translate');R.tc.space=MD.gizmo==='translate'?'world':'local';
    const sn=mdSnap();R.tc.setTranslationSnap(sn?(MD.fine?1:4):null);R.tc.setRotationSnap(sn?Math.PI/12:null);R.tc.attach(me)}else R.tc.detach();R.fine.visible=MD.fine&&mdSnap();mdOutline();mdRight();liveWake(300)}
/* Ziehen der Pfeile fertig: Lage, Größe oder Drehung übernehmen */
/* Einrasten an/aus (bleibt gespeichert). Aus = frei bewegen; beim Wiedereinschalten bleibt alles, wo es ist */
function mdSnap(){return store.get('md-snap',true)!==false}
function mdGizmoDone(){const p=mdPart(),me=p&&mdMeshOf(p.id);if(!me)return;const r=v=>Math.round(v*100)/100,q=mdSnap()?(MD.fine?1:4):0;
  if(MD.gizmo==='size'){const sz=v=>clamp(q?Math.round(v/q)*q||q:Math.round(v*100)/100,.25,512);p.w=sz(p.w*me.scale.x);p.h=sz(p.h*me.scale.y);p.d=sz(p.d*me.scale.z)}
  else if(MD.gizmo==='rot'){p.rx=r(me.rotation.x*180/Math.PI);p.ry=r(me.rotation.y*180/Math.PI);p.rz=r(me.rotation.z*180/Math.PI)}
  else{p.x=r(me.position.x);p.y=r(me.position.y);p.z=r(me.position.z)}mdCommit();mdScene()}
function mdTool(t){MD.tool=t;if(t!=='select')MD.R&&MD.R.tc.detach();mdBar();mdSelUI()}
function mdBar(){const T=$('#md-tools'),G=$('#md-giz');if(!T)return;const b=(k,n,on,ic)=>`<button type="button" data-k="${k}" aria-pressed="${on}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ic}</svg>${tr(n)}</button>`;
  T.innerHTML=b('build','Bauen',MD.tool==='build',MD_IC.build)+b('erase','Abbauen',MD.tool==='erase',MD_IC.erase)+b('select','Auswählen',MD.tool==='select',MD_IC.select);
  G.hidden=MD.tool!=='select';G.innerHTML=b('translate','Verschieben',MD.gizmo==='translate',MD_IC.move)+b('size','Strecken',MD.gizmo==='size',MD_IC.size)+b('rot','Drehen',MD.gizmo==='rot',MD_IC.rot);
  const h=$('#md-hint');if(h)h.textContent=tr(MD.tool==='build'?'Klick auf eine Blockseite oder den Boden setzt einen Block · daneben ziehen dreht die Ansicht':MD.tool==='erase'?'Klick auf einen Block entfernt ihn':'Klick wählt einen Block · mit den Pfeilen verschieben, strecken oder drehen')}
/* Treffer unter dem Zeiger: Block (mit Seite) oder Boden */
function mdHit(e){const R=MD.R,cv=R.r.domElement,rc=cv.getBoundingClientRect();R.cam.updateMatrixWorld();R.v2.set((e.clientX-rc.left)/rc.width*2-1,-(e.clientY-rc.top)/rc.height*2+1);R.ray.setFromCamera(R.v2,R.cam);
  const h=R.group?R.ray.intersectObjects(R.group.children,false):[];if(h.length)return{part:h[0].object.userData.part,obj:h[0].object,face:h[0].face,point:h[0].point};
  const g=R.ray.intersectObject(R.ground,false);return g.length?{ground:g[0].point}:null}
/* wo käme ein neuer Block hin? Neben die getroffene Seite, sonst auf den Boden ins Raster */
function mdPlaceAt(hit){const T=THREE,q=16;if(hit.ground){const s=v=>Math.floor(v/q)*q+q/2;return new T.Vector3(s(hit.ground.x),8,s(hit.ground.z))}
  const p=MD.m.parts.find(x=>x.id===hit.part),me=hit.obj,n=hit.face.normal.clone(),loc=n.clone();const half=Math.abs(loc.x)>.5?p.w/2:Math.abs(loc.y)>.5?p.h/2:p.d/2;
  n.transformDirection(me.matrixWorld);const P=me.position.clone().addScaledVector(n,half+8);
  /* den Treffpunkt auf der Seite berücksichtigen, damit große (gestreckte) Blöcke an der richtigen Stelle besetzt werden */
  const loc2=me.worldToLocal(hit.point.clone());for(const ax of['x','y','z'])if(Math.abs(loc[ax])<.5){const L=ax==='x'?p.w:ax==='y'?p.h:p.d;if(L>16){const off=clamp(Math.floor((loc2[ax]+L/2)/16)*16+8-L/2,-L/2+8,L/2-8),v=new T.Vector3();v[ax]=off;v.applyQuaternion(me.quaternion);P.add(v)}}
  return P}
function mdEvents(){const R=MD.R,cv=R.r.domElement;let down=null;
  cv.addEventListener('pointerdown',e=>{if(R.tc.dragging)return;down={x:e.clientX,y:e.clientY,b:e.button}});
  cv.addEventListener('pointermove',e=>{if(down||MD.tool!=='build'||e.pointerType==='touch'){R.ghost.visible=false;return}const h=mdHit(e);if(h){const P=mdPlaceAt(h);R.ghost.position.copy(P);R.ghost.visible=true}else R.ghost.visible=false;liveWake(200)});
  cv.addEventListener('pointerleave',()=>{R.ghost.visible=false;liveWake(200)});
  cv.addEventListener('pointerup',e=>{const d=down;down=null;if(!d||Math.hypot(e.clientX-d.x,e.clientY-d.y)>6||R.tc.dragging||(R.tc.axis&&MD.tool==='select'))return;const h=mdHit(e);
    if(MD.tool==='erase'||(MD.tool==='build'&&(d.b===2||e.altKey))){if(h&&h.part){mdRemove(h.part)}return}
    if(MD.tool==='build'){if(!h)return;const P=mdPlaceAt(h);mdAdd({x:Math.round(P.x*100)/100,y:Math.round(P.y*100)/100,z:Math.round(P.z*100)/100});return}
    MD.sel=h&&h.part||null;mdSelUI()});
  cv.addEventListener('contextmenu',e=>{if(MD.tool==='build')e.preventDefault()})}
function mdAdd(pos,from){const m=MD.m;if(m.parts.length>=600){toast('Mehr als 600 Teile gehen nicht.');return}const p={k:MD.block||mdDefBlock(),w:16,h:16,d:16,rx:0,ry:0,rz:0,st:false,...(from||{}),...pos,id:'b'+uid()};m.parts.push(p);mdCommit();mdScene();mdLeft()}
function mdRemove(id){const m=MD.m;if(m.parts.length<=1){toast('Ein Modell braucht mindestens einen Block.');return}m.parts=m.parts.filter(p=>p.id!==id);if(MD.sel===id)MD.sel=null;mdCommit();mdScene()}
function mdDel(){if(MD.sel)mdRemove(MD.sel)}
function mdDup(){const p=mdPart();if(!p)return;mdAdd({x:p.x+16,y:p.y,z:p.z},p);MD.sel=MD.m.parts[MD.m.parts.length-1].id;mdSelUI()}

/* ---------- Seitenleisten ---------- */
function mdPanels(){const n=$('#md-name span');if(n&&MD.m)n.textContent=MD.m.name;mdBar();mdLeft();mdRight()}
function mdLeft(){const P=$('#md-left');if(!P||!MD.m)return;const sc=P.scrollTop;P.innerHTML='';const m=MD.m,sec=(t,sub)=>{const s=el('section','an-sec');s.append(el('h4',null,t));if(sub)s.append(el('p','sub',sub));P.append(s);return s};
  let s=sec('Meine Modelle');const g=el('div','sk-new');
  for(const x of mdList()){const b=el('button','sk-skin sk-mine');b.type='button';b.setAttribute('aria-pressed',x.id===m.id);b.title=x.name;b.append(mdPrevCanvas(x,32),el('span',null,x.name));b.addEventListener('click',()=>mdOpen(x.id));
    const del=el('button','sk-del','×');del.type='button';del.title=tr('Löschen');del.setAttribute('aria-label',x.name+' löschen');del.addEventListener('click',ev=>{ev.stopPropagation();if(!confirm(tr('Modell löschen?')+' '+x.name))return;MD.list=mdList().filter(y=>y.id!==x.id);mdSaveNow();if(MD.m.id===x.id){if(MD.list.length)mdOpen(MD.list[0].id);else mdNew()}else mdLeft()});b.append(del);g.append(b)}
  s.append(g);const nb=el('button','btn sm','+ Neues Modell');nb.type='button';nb.addEventListener('click',async()=>{const n=await askText('Name des Modells','Mein Modell',{ok:'Anlegen'});if(n)mdNew(n.slice(0,40))});s.append(nb);
  s=sec('Block zum Bauen','Wähle einen Block, dann klick im Bild auf eine Seite.');
  const own=Object.entries(m.tex);if(own.length){const og=el('div','an-pal');for(const[id,t]of own)og.append(mdBlockBtn('tx:'+id,t.name));s.append(el('p','sk-rlab sub','Selbst bemalt'),og)}
  const q=el('input');q.type='search';q.placeholder=tr('Block suchen');q.className='an-search';const grid=el('div','an-pal');s.append(q,grid);
  const pal=typeof anPalette==='function'?anPalette():[],fill=()=>{grid.innerHTML='';const f=q.value.trim().toLowerCase();for(const[k,n]of pal.filter(([k,n])=>!f||n.toLowerCase().includes(f)||k.includes(f)).slice(0,f?80:48))grid.append(mdBlockBtn(k,n))};
  q.addEventListener('input',fill);fill();if(!PACK)s.append(el('p','sub','Mit den Minecraft-Texturen (Thumbnails → Elemente) stehen dir alle Blöcke zur Verfügung.'));P.scrollTop=sc}
function mdBlockIcon(k,n=40){const c=mk(n,n);try{const f=mdFaces(MD.m,k);if(f){const t={top:f[0],side:f[1],bottom:f[2],front:f[3]};c.getContext('2d').drawImage(k.startsWith('tx:')?cubeCanvas(t):blockCanvas(k),0,0,n,n)}}catch{}return c}
function mdBlockBtn(k,n){const b=el('button','an-blk');b.type='button';b.title=n;b.setAttribute('aria-label',n);b.setAttribute('aria-pressed',(MD.block||mdDefBlock())===k);b.append(mdBlockIcon(k));
  b.addEventListener('click',()=>{MD.block=k;const p=mdPart();if(p&&MD.tool==='select'){p.k=k;mdCommit();mdScene()}else if(MD.tool!=='build')mdTool('build');document.querySelectorAll('#md-left .an-blk').forEach(x=>x.setAttribute('aria-pressed',x===b))});return b}
function mdRight(){const P=$('#md-right');if(!P||!MD.m)return;P.innerHTML='';const m=MD.m,p=mdPart(),sec=(t,sub)=>{const s=el('section','an-sec');s.append(el('h4',null,t));if(sub)s.append(el('p','sub',sub));P.append(s);return s};
  const row=(s,fn)=>{const r=el('div','btnrow');fn(r);s.append(r);return r},btn=(r,t,fn,cls='btn sm')=>{const b=el('button',cls,t);b.type='button';b.addEventListener('click',fn);r.append(b);return b};
  let s=sec('Ansicht');row(s,r=>{btn(r,'Alles zeigen',mdFrame);const sn=btn(r,mdSnap()?'Einrasten: an':'Einrasten: aus',()=>{store.set('md-snap',!mdSnap());toast(mdSnap()?'Einrasten an. Bestehende Blöcke bleiben, wo sie sind.':'Einrasten aus: Blöcke bewegen sich frei.');mdSelUI()});sn.setAttribute('aria-pressed',mdSnap());sn.title=tr('Pfeile rasten beim Ziehen ein');
    if(mdSnap()){const f=btn(r,MD.fine?'Raster: Pixel':'Raster: 4 Pixel',()=>{MD.fine=!MD.fine;mdSelUI()});f.title=tr('Wie fein die Pfeile einrasten')}});
  if(!p){s=sec('Bauen','Klick auf eine Blockseite setzt daneben einen Block, Rechtsklick (oder „Abbauen“) entfernt ihn. Mit „Auswählen“ verschiebst, streckst und drehst du einzelne Blöcke.');
    s.append(el('p','sub',tr('Teile:')+' '+m.parts.length));return}
  s=sec(mdName(m,p.k));row(s,r=>{btn(r,'Textur bemalen',()=>mdTexEdit(p));btn(r,'Kopie',mdDup);btn(r,'Löschen',mdDel,'btn sm danger')});
  const num=(sec,label,get,set,min,max,step,unit)=>{const w=el('div','field md-num'),id='md-'+uid();w.innerHTML=`<div class="lab"><label for="${id}"></label></div><div class="md-numrow"><button type="button" class="btn sm" data-d="-1">−</button><input id="${id}" type="number"><button type="button" class="btn sm" data-d="1">+</button></div>`;
    w.querySelector('label').textContent=tr(label);const i=w.querySelector('input');i.min=min;i.max=max;i.step=step;i.value=get();const apply=v=>{v=clamp(Math.round(+v*100)/100,min,max);if(!Number.isFinite(v))return;set(v);i.value=v;mdCommit();mdScene()};
    i.addEventListener('change',()=>apply(i.value));w.querySelectorAll('[data-d]').forEach(b=>b.addEventListener('click',()=>apply(+i.value+(+b.dataset.d)*step)));if(unit)w.querySelector('.lab').append(el('span','sub',unit));sec.append(w)};
  s=sec('Größe','16 Pixel = ein Block. „Strecken“ mit den Pfeilen geht auch.');
  num(s,'Breite',()=>p.w,v=>{p.w=v},1,512,1,'px');num(s,'Höhe',()=>p.h,v=>{p.h=v},1,512,1,'px');num(s,'Tiefe',()=>p.d,v=>{p.d=v},1,512,1,'px');
  {const l=el('label','row check');l.innerHTML='<input type="checkbox"><span></span>';l.querySelector('span').textContent=tr('Textur mitstrecken');const i=l.querySelector('input');i.checked=p.st;i.addEventListener('change',()=>{p.st=i.checked;mdCommit();mdScene()});s.append(l,el('p','sub','Aus: Pixel bleiben gleich groß wie in Minecraft (ein halber Block zeigt eine halbe Textur).'))}
  s=sec('Lage');num(s,'Links/rechts',()=>p.x,v=>{p.x=v},-4096,4096,1);num(s,'Oben/unten',()=>p.y,v=>{p.y=v},-4096,4096,1);num(s,'Vorne/hinten',()=>p.z,v=>{p.z=v},-4096,4096,1);
  s=sec('Drehung');num(s,'Um die Hochachse',()=>p.ry,v=>{p.ry=v},-360,360,15,'°');num(s,'Kippen vor/zurück',()=>p.rx,v=>{p.rx=v},-360,360,15,'°');num(s,'Kippen zur Seite',()=>p.rz,v=>{p.rz=v},-360,360,15,'°');
  row(s,r=>btn(r,'Gerade stellen',()=>{p.rx=p.ry=p.rz=0;mdCommit();mdScene()}))}
function mdUseMenu(anchor){const items=[['In einem Thumbnail verwenden',()=>mdUse('thumb')],['In einer Animation verwenden',()=>mdUse('anim')]];
  if(typeof showMenu==='function'){showMenu(anchor,items);return}const d=document.createElement('div');d.className='md-menu';for(const[t,fn]of items){const b=el('button','btn',t);b.type='button';b.addEventListener('click',()=>{d.remove();fn()});d.append(b)}
  const r=anchor.getBoundingClientRect();Object.assign(d.style,{position:'fixed',top:r.bottom+6+'px',right:Math.max(8,innerWidth-r.right)+'px',zIndex:60});document.body.append(d);setTimeout(()=>document.addEventListener('click',()=>d.remove(),{once:true}),0)}
function mdUse(where){const m=MD.m;if(!m)return;mdThumb();mdSaveNow();
  if(where==='anim'){location.hash='animation';let n=0;const go=()=>{if(typeof anAddProp!=='function'||!AN.ready){if(++n<40)setTimeout(go,150);return}
      /* zuletzt bearbeitete Animation öffnen (oder eine neue), statt auf der Übersicht zu landen */
      const idx=anIndex(),cur=store.get('rk-anim-cur',null);if(idx.some(x=>x.id===cur))anOpenProject(cur);else if(idx.length)anOpenProject(idx[0].id);else anNewProject('');anHome(false);
      const i=AN_STEPS.findIndex(s=>s[0]==='act');if(typeof anGo==='function'&&i>=0)anGo(i);anAddProp('model:'+m.id);anPane()};setTimeout(go,200);return}
  const go=()=>{if(typeof mdAddLayer==='function')mdAddLayer(m)};if(typeof ED!=='undefined'&&ED.p){location.hash='editor';setTimeout(go,300)}else{toast('Öffne zuerst ein Thumbnail, dann findest du das Modell unter Elemente → Blöcke.');location.hash='thumbnails'}}

/* ---------- Textur bemalen ---------- */
function mdTexEdit(p){const m=MD.m,src=mdFaces(m,p.k);if(!src){toast('Diese Textur ist noch nicht geladen.');return}
  const faces=src.map(c=>{const n=Math.min(64,Math.max(16,c.width)),o=mk(n,n),x=o.getContext('2d');x.imageSmoothingEnabled=false;x.drawImage(c,0,0,n,n);return o});
  const st={f:1,tool:'pen',color:'#5a8f3a',hist:[]},d=document.createElement('dialog');d.className='md-tex';
  d.innerHTML=`<div class="set-head"><h2>${tr('Textur bemalen')}</h2><button class="btn ghost sm icon" type="button" data-x aria-label="${tr('Schließen')}">×</button></div><div class="md-tex-body"><div class="seg md-faces"></div>
    <div class="md-tex-main"><canvas class="md-tex-cv" aria-label="${tr('Textur')}"></canvas><div class="md-tex-side"><div class="seg md-ttools"></div><label class="row"><span>${tr('Farbe')}</span><input type="color"></label><div class="sk-pal md-tpal"></div>
    <div class="btnrow"><button class="btn sm" type="button" data-u>${tr('Rückgängig')}</button><button class="btn sm" type="button" data-all>${tr('Auf alle Seiten')}</button></div><p class="sub">${tr('Klicken und ziehen malt. Die Seiten wechselst du oben.')}</p></div></div>
    <label class="row check"><input type="checkbox" data-same checked><span>${tr('Alle gleichen Blöcke in diesem Modell ändern')}</span></label>
    <div class="btnrow md-tex-ok"><button class="btn" type="button" data-x>${tr('Abbrechen')}</button><button class="btn primary" type="button" data-ok>${tr('Übernehmen')}</button></div></div>`;
  document.body.append(d);const cv=d.querySelector('canvas'),x=cv.getContext('2d'),Z=320;cv.width=cv.height=Z;
  const draw=()=>{const f=faces[st.f],n=f.width,s=Z/n;x.imageSmoothingEnabled=false;x.clearRect(0,0,Z,Z);for(let i=0;i<n;i++)for(let j=0;j<n;j++){x.fillStyle=(i+j)%2?'#3a3a3a':'#2e2e2e';x.fillRect(i*s,j*s,s,s)}x.drawImage(f,0,0,Z,Z);
    x.strokeStyle='rgba(255,255,255,.07)';x.lineWidth=1;x.beginPath();for(let i=1;i<n;i++){x.moveTo(i*s+.5,0);x.lineTo(i*s+.5,Z);x.moveTo(0,i*s+.5);x.lineTo(Z,i*s+.5)}x.stroke();
    const pal=d.querySelector('.md-tpal');pal.innerHTML='';const cols=new Map(),dd=f.getContext('2d').getImageData(0,0,n,n).data;for(let i=0;i<dd.length;i+=4)if(dd[i+3]>0){const h='#'+[dd[i],dd[i+1],dd[i+2]].map(v=>v.toString(16).padStart(2,'0')).join('');cols.set(h,(cols.get(h)||0)+1)}
    for(const[h]of[...cols].sort((a,b)=>b[1]-a[1]).slice(0,20)){const b=el('button','sk-sw');b.type='button';b.style.background=h;b.title=h;b.addEventListener('click',()=>{st.color=h;ci.value=h;if(st.tool!=='pen')setTool('pen')});pal.append(b)}};
  const fs=d.querySelector('.md-faces');for(const[n,i]of MD_FACES){const b=el('button',null,tr(n));b.type='button';b.setAttribute('aria-pressed',i===st.f);b.addEventListener('click',()=>{st.f=i;fs.querySelectorAll('button').forEach(z=>z.setAttribute('aria-pressed',z===b));draw()});fs.append(b)}
  const ts=d.querySelector('.md-ttools'),setTool=t=>{st.tool=t;ts.querySelectorAll('button').forEach(z=>z.setAttribute('aria-pressed',z.dataset.t===t))};
  for(const[k,n]of[['pen','Stift'],['erase','Radierer'],['fill','Füllen'],['pick','Pipette']]){const b=el('button',null,tr(n));b.type='button';b.dataset.t=k;b.addEventListener('click',()=>setTool(k));ts.append(b)}setTool('pen');
  const ci=d.querySelector('input[type=color]');ci.value=st.color;ci.addEventListener('input',()=>{st.color=ci.value});
  const save=()=>{st.hist.push(faces.map(f=>f.getContext('2d').getImageData(0,0,f.width,f.height)));if(st.hist.length>40)st.hist.shift()};
  const at=e=>{const r=cv.getBoundingClientRect(),n=faces[st.f].width;return[Math.floor((e.clientX-r.left)/r.width*n),Math.floor((e.clientY-r.top)/r.height*n)]};
  const paint=([i,j])=>{const f=faces[st.f],n=f.width,c=f.getContext('2d');if(i<0||j<0||i>=n||j>=n)return;
    if(st.tool==='pick'){const q=c.getImageData(i,j,1,1).data;if(q[3]){st.color='#'+[q[0],q[1],q[2]].map(v=>v.toString(16).padStart(2,'0')).join('');ci.value=st.color;setTool('pen')}return}
    if(st.tool==='erase'){c.clearRect(i,j,1,1)}else if(st.tool==='fill'){const im=c.getImageData(0,0,n,n),D=im.data,o=(j*n+i)*4,t=[D[o],D[o+1],D[o+2],D[o+3]],v=parseInt(st.color.slice(1),16),R=[v>>16&255,v>>8&255,v&255,255];if(t.every((x,k)=>x===R[k]))return;
      const stack=[[i,j]];while(stack.length){const[a,b]=stack.pop();if(a<0||b<0||a>=n||b>=n)continue;const q=(b*n+a)*4;if(D[q]!==t[0]||D[q+1]!==t[1]||D[q+2]!==t[2]||D[q+3]!==t[3])continue;D[q]=R[0];D[q+1]=R[1];D[q+2]=R[2];D[q+3]=255;stack.push([a+1,b],[a-1,b],[a,b+1],[a,b-1])}c.putImageData(im,0,0)}
    else{c.fillStyle=st.color;c.fillRect(i,j,1,1)}draw()};
  let drawing=false,last=null;cv.addEventListener('pointerdown',e=>{e.preventDefault();save();drawing=true;try{cv.setPointerCapture(e.pointerId)}catch{}last=at(e);paint(last)});
  cv.addEventListener('pointermove',e=>{if(!drawing||!['pen','erase'].includes(st.tool))return;const q=at(e);if(last&&q[0]===last[0]&&q[1]===last[1])return;
    const[a0,b0]=last||q,[a1,b1]=q,n=Math.max(Math.abs(a1-a0),Math.abs(b1-b0),1);for(let k=1;k<=n;k++)paint([Math.round(a0+(a1-a0)*k/n),Math.round(b0+(b1-b0)*k/n)]);last=q});
  cv.addEventListener('pointerup',()=>{drawing=false;last=null});
  d.querySelector('[data-u]').addEventListener('click',()=>{const h=st.hist.pop();if(!h)return;h.forEach((im,i)=>faces[i].getContext('2d').putImageData(im,0,0));draw()});
  d.querySelector('[data-all]').addEventListener('click',()=>{save();const f=faces[st.f];faces.forEach((g,i)=>{if(i===st.f)return;const c=g.getContext('2d');c.clearRect(0,0,g.width,g.height);c.imageSmoothingEnabled=false;c.drawImage(f,0,0,g.width,g.height)});toast('Auf alle Seiten übertragen.')});
  d.querySelectorAll('[data-x]').forEach(b=>b.addEventListener('click',()=>d.close()));d.addEventListener('close',()=>d.remove());
  d.querySelector('[data-ok]').addEventListener('click',()=>{const same=d.querySelector('[data-same]').checked,old=p.k;let id=old.startsWith('tx:')?old.slice(3):null;
    if(!id||!same){id='t'+uid();m.tex[id]={name:(mdName(m,old).replace(/ \(bemalt\)$/,''))+' (bemalt)',f:[]}}m.tex[id].f=faces.map(f=>f.toDataURL('image/png'));
    for(const q of m.parts)if(q===p||(same&&q.k===old))q.k='tx:'+id;MD.block='tx:'+id;mdCommit();mdScene();mdLeft();d.close();toast('Textur übernommen.')});
  d.showModal();draw()}

/* ---------- Thumbnails: Modell als drehbare 3D-Ebene ---------- */
function mdLayerCanvas(L){const m=L.mdl&&mdClean(L.mdl);return m?mdShot(m,L.yaw??-35,L.pitch??25,720):null}
function mdAddLayer(m){if(typeof baseLayer!=='function'||!ED.p)return;const snap=mdClean(JSON.parse(JSON.stringify(m)));snap.prev='';
  const L=baseLayer('model',{name:m.name,mdl:snap,yaw:-35,pitch:25});L.h=ED.p.h*.5;const c=mdLayerCanvas(L);L.w=L.h*(c?c.width/c.height:1);L.x=ED.p.w*.5;L.y=ED.p.h*.55;pushLayer(L);toast(m.name+' '+tr('hinzugefügt. Drehen und Kippen stellst du rechts ein.'))}
function mdRefit(L){const c=mdLayerCanvas(L);if(c)L.w=L.h*c.width/c.height}
/* Kasten unter Elemente → Blöcke */
function mdEditorBox(){const wrap=el('div','md-edbox'),list=mdList();wrap.append(el('h4','ve-h4','Meine Modelle'));
  if(!list.length)wrap.append(el('p','sub','Baue im Bereich „Modelle“ eigene Modelle aus Blöcken.'));
  else{const g=el('div','agrid');for(const m of list.slice(0,24)){const t=tileFrom(mdPrevCanvas(m,96),m.name,false,()=>mdAddLayer(mdGet(m.id)||m));g.append(t)}wrap.append(g)}
  const b=el('button','btn sm','+ Modell bauen');b.type='button';b.addEventListener('click',()=>{location.hash='modelle'});wrap.append(b);return wrap}
