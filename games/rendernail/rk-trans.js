'use strict';
/* ================= Übergänge zwischen Clips der Hauptspur =================
   Ein Übergang gehört zum hinteren Clip (c.tr = {k, d}). Die Länge des Videos ändert sich nicht:
   Im Übergang läuft der vordere Clip kurz über sein Ende hinaus weiter (oder bleibt stehen), der hintere beginnt etwas früher.
   Liegt vor dem Clip eine Lücke (ab 0,1 s) oder ist er der erste, wird aus dem Hintergrund übergeblendet. */
const VE_TR=[['fade','Überblenden',.6],['black','Schwarz',.7],['white','Weißer Blitz',.5],['slideL','Schieben',.5],['slideU','Nach oben',.5],['whip','Peitsche',.35],
  ['wipe','Wischen',.6],['circle','Kreis',.7],['zoom','Zoom',.5],['spin','Drehen',.6],['blur','Unschärfe',.7],['pixel','Pixel',.7],['glitch','Glitch',.45],
  /* Besonders: aufwendiger, eher filmisch (Grafikkarte, siehe unten) */
  ['lightleak','Lichtleck',1,'pro'],['burn','Filmbrand',1.2,'pro'],['ink','Tinte',1.2,'pro'],['curl','Umblättern',1,'pro'],['cube','Würfel',.8,'pro'],['zoomwhite','Weißer Zoom',.9,'pro'],['zoomblur','Zoom-Blur',.5,'pro'],
  ['spinblur','Wirbel',.6,'pro'],['ripple','Wassertropfen',1,'pro'],['liquid','Verflüssigen',1,'pro'],['shatter','Splitter',1.2,'pro'],['vhs','VHS',.6,'pro']];
const veEaseIO=u=>u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2;
function veTrD(B,A){const d=clamp(+(B.tr&&B.tr.d)||.6,.15,2);return Math.min(d,veL(B),A?veL(A):d)}
/* vorderer Clip, der direkt an B anschließt (oder null) */
function veTrPrev(B){const P=VE.p,i=P.main.indexOf(B);if(i<=0)return null;const A=P.main[i-1];const g=B._s-(A._s+veL(A));return g>-.03&&g<.1?A:null}
function veTrAt(t){const P=VE.p;for(const B of P.main){if(!B.tr||!B.tr.k)continue;const A=veTrPrev(B),d=veTrD(B,A),a=B._s-(A?d/2:0),b=B._s+(A?d/2:d);if(t>=a&&t<b)return{A,B,k:B.tr.k,p:clamp((t-a)/(b-a),0,1),d,s:veTrSeed(B.id)}}return null}
/* fester Zufallswert je Clip: jeder Übergang sieht etwas anders aus, aber immer gleich, wenn man ihn wieder abspielt */
function veTrSeed(id){let h=2166136261;for(const ch of String(id||''))h=Math.imul(h^ch.charCodeAt(0),16777619);return((h>>>0)%10007)/10007}
/* Ist ein Clip gerade im Übergang außerhalb seiner eigenen Zeit? ('head' = Vorlauf, 'tail' = Nachlauf) */
function veTrWin(c,t){const P=VE.p,i=P.main.indexOf(c);if(i<0)return null;
  if(c.tr&&c.tr.k){const A=veTrPrev(c);if(A){const d=veTrD(c,A);if(t>=c._s-d/2&&t<c._s)return'head'}}
  const N=P.main[i+1];if(N&&N.tr&&N.tr.k&&veTrPrev(N)===c){const d=veTrD(N,c),e=c._s+veL(c);if(t>=e&&t<N._s+d/2)return'tail'}return null}
/* Quellzeit auch außerhalb von in/out (Material davor/danach nutzen, sonst stehen bleiben) */
function veSrcTx(c,t){const m=veMedia(c.asset),dur=m&&m.dur?m.dur:c.out;return clamp(c.in+(t-c._s)*(c.speed||1),0,Math.max(0,dur-.03))}
const veTrC={};function veTrCan(k,w,h){let c=veTrC[k];if(!c)c=veTrC[k]=mk(w,h);if(c.width!==w||c.height!==h){c.width=w;c.height=h}return c}
/* A und B (je ein fertiges Bild) zu einem Übergangsbild zusammensetzen; p = Fortschritt 0…1 */
function veTrComp(x,A,B,k,p,W,H,sd){x.globalAlpha=1;x.globalCompositeOperation='source-over';x.imageSmoothingEnabled=true;
  if(k==='shatter'){veTrShatter(x,A,B,p,W,H,sd);return}
  if(VE_TRFX[k]){const o=veTrGLRun(k,A,B,p,W,H,sd);if(o){x.drawImage(o,0,0,W,H);return}k='fade'}/* ohne WebGL: einfach überblenden */
  const e=veEaseIO(p),sn=Math.sin(p*Math.PI);
  if(k==='fade'){x.drawImage(A,0,0,W,H);x.globalAlpha=e;x.drawImage(B,0,0,W,H)}
  else if(k==='black'||k==='white'){x.drawImage(p<.5?A:B,0,0,W,H);x.globalAlpha=veEaseIO(clamp(p<.5?p*2:(1-p)*2,0,1));x.fillStyle=k==='black'?'#000':'#fff';x.fillRect(0,0,W,H)}
  else if(k==='slideL'){x.drawImage(A,-e*W,0,W,H);x.drawImage(B,(1-e)*W,0,W,H)}
  else if(k==='slideU'){x.drawImage(A,0,-e*H,W,H);x.drawImage(B,0,(1-e)*H,W,H)}
  else if(k==='whip'){const n=7,bl=sn*W*.12;for(let i=0;i<n;i++){const o=(i/(n-1)-.5)*bl;x.globalAlpha=i===(n>>1)?1:.22;x.drawImage(A,-e*W+o,0,W,H);x.drawImage(B,(1-e)*W+o,0,W,H)}}
  else if(k==='wipe'){x.drawImage(A,0,0,W,H);const xw=W*(1-e),f=W*.04;x.save();x.beginPath();x.rect(xw,0,W-xw+1,H);x.clip();x.drawImage(B,0,0,W,H);x.restore();
    if(sn>.02){const g=x.createLinearGradient(xw-f,0,xw+f,0);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(.5,'rgba(0,0,0,.35)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(xw-f,0,f*2,H)}}
  else if(k==='circle'){x.drawImage(A,0,0,W,H);const r=e*Math.hypot(W,H)/2;if(r>0){x.save();x.beginPath();x.arc(W/2,H/2,r,0,Math.PI*2);x.clip();x.drawImage(B,0,0,W,H);x.restore();x.strokeStyle='rgba(255,255,255,'+(.5*sn)+')';x.lineWidth=Math.max(2,W*.006);x.beginPath();x.arc(W/2,H/2,r,0,Math.PI*2);x.stroke()}}
  else if(k==='zoom'){const dz=(C,s,a)=>{for(let i=2;i>=0;i--){const ss=s*(1+i*.035*sn);x.globalAlpha=a*(i?.28:1);x.drawImage(C,W/2-W*ss/2,H/2-H*ss/2,W*ss,H*ss)}};dz(A,1+e*.9,1);const aB=clamp((p-.35)/.3,0,1);if(aB>0)dz(B,1.9-.9*e,aB)}
  else if(k==='spin'){const th=e*Math.PI/2,dr=(C,a,al)=>{const c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a)),sc=Math.max((W*c+H*s)/W,(W*s+H*c)/H);x.save();x.globalAlpha=al;x.translate(W/2,H/2);x.rotate(a);x.scale(sc,sc);x.drawImage(C,-W/2,-H/2,W,H);x.restore()};
    dr(A,th,1);const aB=clamp((p-.4)/.2,0,1);if(aB>0)dr(B,th-Math.PI/2,aB)}
  else if(k==='blur'){const f=1+sn*20,w=Math.max(4,Math.round(W/f)),h=Math.max(4,Math.round(H/f)),t=veTrCan('s',w,h),tx=t.getContext('2d'),m=veTrCan('m',Math.max(4,Math.round(W/3)),Math.max(4,Math.round(H/3))),mx=m.getContext('2d');
    tx.imageSmoothingEnabled=true;tx.globalAlpha=1;tx.drawImage(A,0,0,w,h);tx.globalAlpha=e;tx.drawImage(B,0,0,w,h);tx.globalAlpha=1;mx.imageSmoothingEnabled=true;mx.drawImage(t,0,0,m.width,m.height);x.imageSmoothingQuality='high';x.drawImage(m,0,0,W,H)}
  else if(k==='pixel'){const bs=Math.max(1,Math.round(1+sn*Math.min(W,H)/14)),w=Math.max(2,Math.round(W/bs)),h=Math.max(2,Math.round(H/bs)),t=veTrCan('s',w,h),tx=t.getContext('2d');tx.imageSmoothingEnabled=true;tx.clearRect(0,0,w,h);tx.drawImage(p<.5?A:B,0,0,w,h);x.imageSmoothingEnabled=false;x.drawImage(t,0,0,W,H);x.imageSmoothingEnabled=true}
  else if(k==='glitch'){const C=p<.5?A:B;x.drawImage(C,0,0,W,H);let sd=(Math.floor(p*24)+1)*7919;const rnd=()=>{sd=(sd*16807)%2147483647;return sd/2147483647};
    for(let i=0;i<Math.round(12*sn);i++){const y=rnd()*H,h=(.015+rnd()*.07)*H,dx=(rnd()-.5)*W*.18*sn;x.drawImage(C,0,y,W,h,dx,y,W,h)}
    x.globalCompositeOperation='screen';x.globalAlpha=.45*sn;x.drawImage(C,W*.015*sn,0,W,H);x.drawImage(C,-W*.015*sn,0,W,H);x.globalCompositeOperation='source-over';
    for(let i=0;i<Math.round(5*sn);i++){x.globalAlpha=.25+.35*rnd();x.fillStyle=rnd()<.5?'#00e5ff':'#ff2bd6';x.fillRect(0,rnd()*H,W,(.004+rnd()*.012)*H)}}
  else{x.drawImage(p<.5?A:B,0,0,W,H)}
  x.globalAlpha=1;x.globalCompositeOperation='source-over'}

/* ---------- Besondere Übergänge auf der Grafikkarte (WebGL) ----------
   Jeder Shader bekommt beide Bilder (A = vorher, B = nachher), den Fortschritt p (0–1), die Größe R
   und einen festen Zufallswert S je Clip. Gemeinsam: Rauschen (fbm) für organische Formen, weiche Kurven. */
const VE_TRGL_HEAD=`#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v;uniform sampler2D A,B;uniform float p,S;uniform vec2 R;
const float PI=3.14159265;
vec4 ta(vec2 q){return texture2D(A,clamp(q,0.,1.));}
vec4 tb(vec2 q){return texture2D(B,clamp(q,0.,1.));}
vec2 mir(vec2 q){return 1.-abs(1.-mod(q,2.));}
float h21(vec2 q){q=fract(q*vec2(123.34,456.21));q+=dot(q,q+45.32);return fract(q.x*q.y);}
float nz(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 x){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*nz(x);x=x*2.03+vec2(17.1,9.2);a*=.5;}return s;}
float eio(float t){return t<.5?4.*t*t*t:1.-pow(-2.*t+2.,3.)/2.;}
`;
const VE_TRFX={
/* warmes Filmlicht zieht durchs Bild, darunter wird übergeblendet */
lightleak:`void main(){vec2 asp=vec2(R.x/R.y,1.),w=(v-.5)*asp;float e=pow(sin(PI*p),1.2);
 vec3 c=mix(ta(v).rgb,tb(v).rgb,smoothstep(.35,.65,p));
 vec2 nw=w+(vec2(fbm(w*1.6+S*9.+p*.5),fbm(w*1.6+S*9.+5.2-p*.5))-.5)*.5;
 float x=mix(-1.,1.,p)*(asp.x*.5+.55);
 float L1=exp(-dot((nw-vec2(x-.15,-.28))*vec2(.85,1.5),(nw-vec2(x-.15,-.28))*vec2(.85,1.5))*3.);
 float L2=exp(-dot((nw-vec2(x*.75+.3,.3))*vec2(1.2,1.),(nw-vec2(x*.75+.3,.3))*vec2(1.2,1.))*5.);
 float L3=exp(-pow(nw.x-x*1.1+.12+nw.y*.25,2.)*7.);
 vec3 lk=(vec3(1.,.38,.1)*L1+vec3(.95,.16,.22)*L2*.85+vec3(1.,.62,.3)*L3*.45)*e*.85;
 c=1.-(1.-c)*(1.-clamp(lk,0.,.92));
 c=mix(c,c*vec3(1.06,.98,.88),e*.8)+.04*e;
 c+=(h21(v*R+fract(p*13.)*91.)-.5)*.05*e;
 gl_FragColor=vec4(clamp(c,0.,1.),1.);}`,
/* Loch brennt durchs Bild: verkohlter Rand, glühende Kante, warmes Flackern */
burn:`void main(){vec2 asp=vec2(R.x/R.y,1.),w=(v-.5)*asp;
 vec2 o=vec2(cos(S*6.28),sin(S*6.28))*vec2(.3,.18)*asp;
 float n=fbm(w*3.+S*31.),n2=fbm(w*11.-S*17.);
 float f=length(w-o)*.8+n*.55+n2*.1;
 float mx=(length(.5*asp)+length(o))*.8+.75;
 float t=mix(-.1,mx,p*p*(3.-2.*p)*.7+p*.3),e=f-t;
 vec3 a=ta(v).rgb,b=tb(v).rgb;
 a=mix(a,a*vec3(.5,.3,.16),smoothstep(.26,0.,e)*.9);
 a=mix(a,vec3(.16,.08,.04),smoothstep(.035,0.,e));
 vec3 c=mix(b,a,smoothstep(-.004,.004,e));
 float life=smoothstep(0.,.06,p)*smoothstep(1.,.9,p);
 vec3 glow=mix(vec3(1.,.3,.03),vec3(1.,.86,.55),exp(-abs(e)*150.));
 c+=glow*exp(-abs(e)*50.)*1.5*life;
 c+=vec3(.35,.12,.02)*sin(PI*p)*.16*(.85+.15*sin(p*70.+S*20.));
 c+=(h21(v*R+fract(p*7.)*50.)-.5)*.04*sin(PI*p);
 gl_FragColor=vec4(clamp(c,0.,1.),1.);}`,
/* Ein Tintenfleck breitet sich aus und zeigt darin gleich das neue Bild, mit weichem, nassem Rand (keine schwarze Fläche) */
ink:`void main(){vec2 asp=vec2(R.x/R.y,1.),w=(v-.5)*asp;
 float n=fbm(w*2.2+S*13.),n2=fbm(w*7.+S*29.);
 vec2 o=vec2(sin(S*6.28),cos(S*6.28))*vec2(.15,.1)*asp;
 float f=length((w-o)*vec2(1.,1.15))+(n-.5)*.75+(n2-.5)*.16;
 float mx=length(.5*asp)+length(o)+.6,t=mix(-.4,mx,p*p*(3.-2.*p)*.75+p*.25),x=f-t;
 vec3 a=ta(v).rgb,b=tb(v+(vec2(n2,n)-.5)*.012*exp(-x*x*90.)).rgb;
 vec3 c=mix(a,b,smoothstep(.012,-.012,x));
 c*=1.-.28*exp(-pow(x/.022,2.));
 c+=.05*exp(-pow((x+.035)/.018,2.));
 gl_FragColor=vec4(c,1.);}`,
/* Seite rollt sich von unten rechts weg: Vorderseite, Papierrückseite, Schatten */
curl:`void main(){vec2 asp=vec2(R.x/R.y,1.),P=(v-.5)*asp,n=normalize(vec2(1.,.55)),hw=.5*asp;float r=.12;
 float mx=dot(abs(n),hw),d=mix(mx+.01,-mx-PI*r*.5-.03,eio(p)),s=dot(P,n)-d;
 vec3 c=tb(v).rgb;if(s>r)c*=1.-.45*exp(-(s-r)*14.);
 bool done=false;
 if(s<0.){vec2 Q=P+n*(PI*r-2.*s);if(abs(Q.x)<=hw.x&&abs(Q.y)<=hw.y){vec3 a=ta(Q/asp+.5).rgb;c=mix(a,vec3(.93,.92,.9),.78)*(.8+.2*smoothstep(0.,.12,-s));done=true;}
  else{c=ta(v).rgb;vec2 Q2=P+n*(PI*r-2.*(s-.03));if(abs(Q2.x)<=hw.x&&abs(Q2.y)<=hw.y)c*=.82;done=true;}}
 if(!done&&s<=r){float as=asin(clamp(s/r,-1.,1.));vec2 Q2=P+n*(r*(PI-as)-s),Q1=P+n*(r*as-s);
  if(abs(Q2.x)<=hw.x&&abs(Q2.y)<=hw.y){vec3 a=ta(Q2/asp+.5).rgb;c=mix(a,vec3(.93,.92,.9),.78)*(.72+.28*cos(as));}
  else if(abs(Q1.x)<=hw.x&&abs(Q1.y)<=hw.y){c=ta(Q1/asp+.5).rgb*(1.-.35*s/r)+.08*pow(1.-s/r,6.);}}
 gl_FragColor=vec4(c,1.);}`,
/* Würfel dreht sich nach links, die Kamera geht dabei kurz zurück */
cube:`void main(){vec2 asp=vec2(R.x/R.y,1.),P=(v-.5)*asp;float hw=asp.x*.5,f=1.7,ph=-eio(p)*PI*.5,z=1.+.38*sin(PI*p);
 float cs=cos(ph),sn=sin(ph);vec3 rd=vec3(P,f),C0=vec3(0.,0.,f*z+hw);
 vec3 NA=vec3(sn,0.,-cs),UA=vec3(cs,0.,sn),NB=vec3(cs,0.,sn),UB=vec3(-sn,0.,cs);
 vec3 CA=C0+NA*hw,CB=C0+NB*hw;
 vec3 bg=vec3(0.);float jr=h21(v*R)*6.28;for(int i=0;i<16;i++){float a=jr+float(i)*2.4,r=.012*sqrt(float(i)+.5);vec2 o=vec2(cos(a),sin(a))*r*vec2(1.,asp.x)*2.2;bg+=mix(ta(v+o).rgb,tb(v+o).rgb,eio(p));}
 vec3 col=bg/16.*.5;float best=1e9;
 float dA=dot(rd,NA);if(dA<0.){float t=dot(CA,NA)/dA;vec3 H=rd*t-CA;vec2 l=vec2(dot(H,UA)/(2.*hw)+.5,H.y+.5);if(t>0.&&l.x>=0.&&l.x<=1.&&l.y>=0.&&l.y<=1.){best=t;col=ta(l).rgb*(.45+.55*(-NA.z));}}
 float dB=dot(rd,NB);if(dB<0.){float t=dot(CB,NB)/dB;vec3 H=rd*t-CB;vec2 l=vec2(dot(H,UB)/(2.*hw)+.5,H.y+.5);if(t>0.&&t<best&&l.x>=0.&&l.x<=1.&&l.y>=0.&&l.y<=1.){col=tb(l).rgb*(.45+.55*(-NB.z));}}
 gl_FragColor=vec4(col,1.);}`,
/* Weißer Zoom: langsam rein, immer schneller, überbelichtet zu Weiß; drüben schnell raus und sanft auslaufen.
   Die Unschärfe folgt der Geschwindigkeit, der Schnitt liegt im ganz weißen Moment. */
zoomwhite:`void main(){float t=p<.5?p*2.:(p-.5)*2.,u=p<.5?t:1.-t,z=1.+1.5*u*u*u,bl=clamp(4.5*u*u*.07,0.,.32);
 vec2 c=vec2(.5),q=c+(v-c)/z;vec3 s=vec3(0.);
 for(int i=0;i<24;i++){float k=float(i)/23.;vec2 qq=mir(c+(q-c)*(1.-bl*k));s+=p<.5?ta(qq).rgb:tb(qq).rgb;}
 s/=24.;float w=pow(smoothstep(.5,1.,u),1.8);
 s=mix(s*(1.+w*1.6)+w*.15,vec3(1.),w*w);
 gl_FragColor=vec4(clamp(s,0.,1.),1.);}`,
/* Reinzoomen mit Strahlenunschärfe, harter Schnitt im unschärfsten Moment */
zoomblur:`void main(){float t=p<.5?p*2.:(p-.5)*2.,z=p<.5?1.+1.8*t*t*t:1.+1.8*pow(1.-t,3.),bl=pow(sin(PI*p),1.5)*.38;
 vec2 c=vec2(.5)+(vec2(h21(vec2(S,1.)),h21(vec2(1.,S)))-.5)*.06,q=c+(v-c)/z;vec3 s=vec3(0.);
 for(int i=0;i<28;i++){float k=float(i)/27.;vec2 qq=mir(c+(q-c)*(1.-bl*k));s+=p<.5?ta(qq).rgb:tb(qq).rgb;}
 s/=28.;s+=pow(sin(PI*p),12.)*.22;gl_FragColor=vec4(s,1.);}`,
/* Drehung mit Bewegungsunschärfe auf dem Kreisbogen */
spinblur:`void main(){vec2 asp=vec2(R.x/R.y,1.);float t=p<.5?p*2.:(p-.5)*2.,dir=S<.5?1.:-1.;
 float ang=dir*(p<.5?PI*.65*t*t*t:-PI*.65*pow(1.-t,3.)),z=1.+.35*sin(PI*p),bl=.55*sin(PI*p);
 vec2 c=.5*asp,Q=(v*asp-c)/z;vec3 s=vec3(0.);
 for(int i=0;i<24;i++){float a=ang+dir*bl*(float(i)/23.-.5),cs=cos(a),sn=sin(a);vec2 q=mir((vec2(cs*Q.x-sn*Q.y,sn*Q.x+cs*Q.y)+c)/asp);s+=p<.5?ta(q).rgb:tb(q).rgb;}
 gl_FragColor=vec4(s/24.,1.);}`,
/* Tropfen fällt ins Bild: Welle läuft nach außen, dahinter das neue Bild */
ripple:`void main(){vec2 asp=vec2(R.x/R.y,1.),o=(vec2(h21(vec2(S,3.)),h21(vec2(3.,S)))-.5)*.3,d=(v-.5-o)*asp;float r=length(d);
 float Rt=eio(p)*(length(.5*asp)+length(o*asp)+.3),x=r-Rt;
 float wave=sin(x*60.-p*10.)*exp(-x*x*40.)*((1.-p)*.6+.15);
 float trail=sin(r*38.-p*30.)*.22*exp(-r*1.5)*sin(PI*p)*step(x,0.);
 float wv=wave+trail;vec2 off=(r>1e-4?d/r:vec2(0.))*wv*.03/asp;
 vec3 c=mix(ta(v+off).rgb,tb(v+off).rgb,smoothstep(.03,-.03,x));
 c*=1.+wv*.32;c+=vec3(.92,.96,1.)*pow(max(wv,0.),3.)*.14;
 gl_FragColor=vec4(c,1.);}`,
/* Bild zerfließt und läuft in das neue hinüber */
liquid:`void main(){vec2 asp=vec2(R.x/R.y,1.),w=(v-.5)*asp;float e=sin(PI*p);
 vec2 fl=vec2(fbm(w*2.+vec2(S*7.,p*.7)),fbm(w*2.+vec2(S*7.+4.1,-p*.7)))-.5;
 vec2 fl2=vec2(fbm(w*5.+vec2(p,S*5.)),fbm(w*5.+vec2(S*5.,p)))-.5;
 vec2 dsp=(fl*.55+fl2*.1+vec2(0.,-.08*(fl.x+.5)))*e/asp;float th=fbm(w*1.4+S*11.+9.);
 float m=smoothstep(th-.2,th+.2,mix(-.25,1.25,eio(p)));
 vec3 c=mix(ta(mir(v+dsp*(.6+p))).rgb,tb(mir(v-dsp*(1.6-p))).rgb,m);
 c+=pow(max(0.,fl.x+fl.y),2.)*e*.15;
 gl_FragColor=vec4(c,1.);}`,
/* Bandstörung wie bei einer alten Videokassette */
vhs:`void main(){float e=sin(PI*p),sw=smoothstep(.42,.58,p),y=v.y,line=floor(y*R.y/2.);
 float roll=fract(y*1.3+p*3.+S),band=exp(-pow((roll-.5)*12.,2.))*e;
 float j=(h21(vec2(line,floor(p*45.)+S*99.))-.5)*.012*e+band*.04*sin(y*90.+p*40.);
 vec2 q=vec2(v.x+j,y);float ca=.004+.012*e;
 vec3 a=vec3(ta(q+vec2(ca,0.)).r,ta(q).g,ta(q-vec2(ca,0.)).b),b=vec3(tb(q+vec2(ca,0.)).r,tb(q).g,tb(q-vec2(ca,0.)).b);
 vec3 c=mix(a,b,sw);float l=dot(c,vec3(.3,.59,.11));c=mix(c,vec3(l)*vec3(1.05,1.,.94),.35*e);
 c+=(h21(v*R*.5+p*77.)-.5)*.14*e;c+=band*.3;c*=1.-.08*e*step(.5,fract(v.y*R.y/3.));
 gl_FragColor=vec4(clamp(c,0.,1.),1.);}`};
const veTRG={tried:false,gl:null};
function veTrGLInit(){if(veTRG.tried)return veTRG.gl&&!veTRG.lost?veTRG.gl:null;veTRG.tried=true;
  try{const c=document.createElement('canvas'),gl=c.getContext('webgl',{alpha:false,premultipliedAlpha:false,preserveDrawingBuffer:true,antialias:false,depth:false,stencil:false});if(!gl)return null;
    const sh=(t,src)=>{const o=gl.createShader(t);gl.shaderSource(o,src);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)){console.warn('Übergang:',gl.getShaderInfoLog(o));return null}return o};
    const vs=sh(gl.VERTEX_SHADER,'attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}');if(!vs)return null;
    const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
    const tex=()=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);return t};
    c.addEventListener('webglcontextlost',e=>{e.preventDefault();veTRG.lost=true});
    Object.assign(veTRG,{gl,c,sh,vs,buf,tA:tex(),tB:tex(),progs:{},max:gl.getParameter(gl.MAX_TEXTURE_SIZE)});return gl}catch{return null}}
function veTrProg(k){const T=veTRG,gl=T.gl;if(k in T.progs)return T.progs[k];T.progs[k]=null;const fs=T.sh(gl.FRAGMENT_SHADER,VE_TRGL_HEAD+VE_TRFX[k]);if(!fs)return null;
  const pr=gl.createProgram();gl.attachShader(pr,T.vs);gl.attachShader(pr,fs);gl.bindAttribLocation(pr,0,'a');gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))return null;
  const U=n=>gl.getUniformLocation(pr,n);return T.progs[k]={pr,A:U('A'),B:U('B'),p:U('p'),S:U('S'),R:U('R')}}
function veTrGLRun(k,A,B,p,W,H,sd){const gl=veTrGLInit();if(!gl||W>veTRG.max||H>veTRG.max)return null;const P=veTrProg(k);if(!P)return null;const T=veTRG,c=T.c;
  if(c.width!==W||c.height!==H){c.width=W;c.height=H}gl.viewport(0,0,W,H);gl.useProgram(P.pr);
  try{gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,T.tA);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,A);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,T.tB);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,B)}catch{return null}
  gl.uniform1i(P.A,0);gl.uniform1i(P.B,1);gl.uniform1f(P.p,clamp(p,0,1));gl.uniform1f(P.S,sd==null?.37:sd);gl.uniform2f(P.R,W,H);
  gl.bindBuffer(gl.ARRAY_BUFFER,T.buf);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);return c}

/* ---------- Splitter: das Bild zerspringt wie Glas (Zeichenfläche, ohne WebGL) ---------- */
const veShardC={};
function veShards(W,H,sd){const key=W+'x'+H+':'+sd;if(veShardC.k===key)return veShardC.v;let z=Math.floor((sd==null?.37:sd)*1e6)%2147483646+1;const rnd=()=>{z=(z*16807)%2147483647;return z/2147483647};
  /* wie echtes Glas: Risse laufen strahlenförmig vom Einschlag weg, dazu Ringe; innen kleine, außen große Scherben */
  const ix=W*(.38+rnd()*.24),iy=H*(.36+rnd()*.24),D=Math.hypot(W,H),N=13+Math.floor(rnd()*4),ang=[],a0=rnd()*Math.PI*2;
  for(let i=0;i<N;i++)ang.push(a0+(i+(rnd()-.5)*.6)/N*Math.PI*2);
  const ringR=[0,.035,.085,.16,.27,.43,.68,1.25].map(r=>r*D),P=ringR.map((r,k)=>ang.map(a=>{const rr=k?r*(1+(rnd()-.5)*.35):0,aa=a+(k?(rnd()-.5)*.12:0);return[ix+Math.cos(aa)*rr,iy+Math.sin(aa)*rr]}));
  const tris=[];for(let k=0;k<ringR.length-1;k++)for(let i=0;i<N;i++){const j=(i+1)%N,poly=k?[P[k][i],P[k][j],P[k+1][j],P[k+1][i]]:[P[0][0],P[1][i],P[1][j]];
    const parts=k>1&&rnd()<.55?(rnd()<.5?[[poly[0],poly[1],poly[2]],[poly[0],poly[2],poly[3]]]:[[poly[0],poly[1],poly[3]],[poly[1],poly[2],poly[3]]]):[poly];
    for(const t of parts){const cx=t.reduce((s,q)=>s+q[0],0)/t.length,cy=t.reduce((s,q)=>s+q[1],0)/t.length,dx=cx-ix,dy=cy-iy,dl=Math.hypot(dx,dy)||1,dn=dl/D,sp=.3+.9*Math.exp(-dn*4)+rnd()*.3;
      tris.push({t,cx,cy,dn,k,vx:dx/dl*sp*W*.3,vy:dy/dl*sp*H*.22-H*(.05+rnd()*.15),rot:(rnd()-.5)*(1.9-dn*1.1),sc:.05+rnd()*.22})}}
  tris.sort((a,b)=>b.dn-a.dn);return veShardC.k=key,veShardC.v={tris,ix,iy}}
function veTrShatter(x,A,B,p,W,H,sd){const S=veShards(W,H,sd),t=clamp((p-.17)/.83,0,1),cr=clamp(p/.1,0,1);
  {const zb=1.1-.1*veEaseIO(t);x.save();x.translate(W/2,H/2);x.scale(zb,zb);x.drawImage(B,-W/2,-H/2,W,H);x.restore()}
  x.save();if(p<.22){const k=Math.sin(p*140)*(1-p/.22)*W*.006;x.translate(k,-k*.6)}
  for(const q of S.tris){const lt=clamp(t*1.3-q.dn*.45,0,1),e=lt*lt,al=1-clamp((lt-.6)/.4,0,1);if(al<=0)continue;
    const r=q.rot*e*2.6,sc=1+q.sc*e;x.save();x.globalAlpha=al;x.translate(q.cx+q.vx*e,q.cy+q.vy*e+H*2.1*e*e);x.rotate(r);x.scale(sc,sc);x.translate(-q.cx,-q.cy);
    x.beginPath();x.moveTo(q.t[0][0],q.t[0][1]);for(let m=1;m<q.t.length;m++)x.lineTo(q.t[m][0],q.t[m][1]);x.closePath();
    x.save();x.clip();x.drawImage(A,0,0,W,H);const sh=Math.sin(r*1.7)*.22;if(Math.abs(sh)>.01){x.fillStyle=sh>0?`rgba(255,255,255,${sh})`:`rgba(0,0,0,${-sh})`;x.fillRect(0,0,W,H)}x.restore();
    const la=t>0?.18*(1-lt):cr*clamp(1-q.k/5,0,1)*.75;if(la>.01){x.strokeStyle=`rgba(255,255,255,${la})`;x.lineWidth=Math.max(1,W/800)/sc;x.stroke()}x.restore()}
  if(p<.25){const f=Math.max(0,1-p/.12)*cr;if(f>.01){const g=x.createRadialGradient(S.ix,S.iy,0,S.ix,S.iy,Math.hypot(W,H)*.12);g.addColorStop(0,`rgba(255,255,255,${.55*f})`);g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,W,H)}}
  x.restore()}

/* ---------- Ton unter Übergängen ----------
   Der Ton blendet über wie das Bild (Sinus/Kosinus, gleich laut): der vordere Clip spielt im Übergang weiter und wird leiser,
   der hintere beginnt schon vorher und wird lauter. Dazu 6 ms an jeder Clipkante, damit harte Schnitte nicht knacken. */
/* zwei Teile derselben Datei, die nahtlos aneinanderpassen: beide spielen im Übergang dasselbe, daher linear blenden (bleibt gleich laut) */
const veAudSame=(A,B)=>A&&B&&A.asset===B.asset&&(A.speed||1)===(B.speed||1)&&Math.abs(A.out-B.in)<.05;
function veAudSpan(c){const P=VE.p,t0=c._s,L=veL(c),i=P.main.indexOf(c);let a0=t0,a1=t0+L,fi=null,fo=null,li=false,lo=false;
  if(i>=0){if(c.tr&&c.tr.k){const A=veTrPrev(c),d=veTrD(c,A);if(A){a0=t0-d/2;fi=[t0-d/2,t0+d/2];li=veAudSame(A,c)}else fi=[t0,t0+d]}
    const N=P.main[i+1];if(N&&N.tr&&N.tr.k&&veTrPrev(N)===c){const d=veTrD(N,c);a1=N._s+d/2;fo=[N._s-d/2,N._s+d/2];lo=veAudSame(c,N)}
    /* Material davor/danach reicht nicht ganz: Blende so verkürzen, dass sie innerhalb der Datei auf null kommt (kein Abreißen) */
    const m=veMedia(c.asset),sp=c.speed||1;if(m&&m.dur){const s0=t0-c.in/sp,s1=t0+(m.dur-c.in)/sp;
      if(a0<s0-1e-3){a0=Math.min(s0,t0);if(fi)fi=[a0,Math.max(a0+.02,fi[1])]}if(a1>s1+1e-3){a1=Math.max(s1,t0+L);if(fo)fo=[Math.min(fo[0],a1-.02),a1]}}}
  return{a0,a1,fi,fo,li,lo}}
function veTrGain(c,t,S){S=S||veAudSpan(c);let g=clamp((t-S.a0)/.006,0,1)*clamp((S.a1-t)/.006,0,1);
  if(S.fi){const u=clamp((t-S.fi[0])/(S.fi[1]-S.fi[0]),0,1);g*=S.li?u:Math.sin(Math.PI/2*u)}if(S.fo){const u=clamp((t-S.fo[0])/(S.fo[1]-S.fo[0]),0,1);g*=S.lo?1-u:Math.cos(Math.PI/2*u)}return g}

/* ---------- Kleine Vorschaubilder der Übergänge (bewegen sich beim Drüberfahren) ---------- */
let veTrSmp=null;
function veTrSamples(){if(veTrSmp)return veTrSmp;const W=96,H=60,a=mk(W,H),b=mk(W,H);let x=a.getContext('2d'),g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,'#1f7a8c');g.addColorStop(1,'#163a5f');x.fillStyle=g;x.fillRect(0,0,W,H);x.fillStyle='#e9f5f2';x.beginPath();x.arc(34,30,13,0,7);x.fill();x.fillStyle='#7fd1b9';x.fillRect(58,14,24,32);
  x=b.getContext('2d');g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,'#f2a65a');g.addColorStop(1,'#c4405b');x.fillStyle=g;x.fillRect(0,0,W,H);x.fillStyle='#fff3d6';x.fillRect(18,16,26,26);x.fillStyle='#ffd166';x.beginPath();x.moveTo(62,44);x.lineTo(74,16);x.lineTo(86,44);x.fill();return veTrSmp={a,b}}
function veTrTile(k,n,on,click){const S=veTrSamples(),b=document.createElement('button');b.type='button';b.className='ve-trt';b.setAttribute('aria-pressed',!!on);b.title=n;const cv=mk(96,60),cx=cv.getContext('2d');veTrComp(cx,S.a,S.b,k,.45,96,60);
  const sp=document.createElement('span');sp.textContent=n;b.append(cv,sp);let raf=0,t0=0;const go=now=>{if(!t0)t0=now;const p=((now-t0)/1400)%1;veTrComp(cx,S.a,S.b,k,p<.15?0:p>.85?1:(p-.15)/.7,96,60);raf=requestAnimationFrame(go)};
  const stop=()=>{cancelAnimationFrame(raf);raf=0;t0=0;veTrComp(cx,S.a,S.b,k,.45,96,60)};b.addEventListener('mouseenter',()=>{if(!raf)raf=requestAnimationFrame(go)});b.addEventListener('mouseleave',stop);b.addEventListener('focus',()=>{if(!raf)raf=requestAnimationFrame(go)});b.addEventListener('blur',stop);b.addEventListener('click',click);return b}

/* ---------- Anwenden ---------- */
/* Ziel: ausgewählter Clip der Hauptspur, sonst der Schnitt am nächsten zum Zeitregler */
function veTrTarget(){const P=VE.p;if(!P||!P.main.length)return null;veLayout();const sel=veFind(VE.sel);if(sel&&P.main.includes(sel))return sel;const c=P.main.slice(1);if(!c.length)return P.main[0];return c.reduce((a,b)=>Math.abs(b._s-VE.t)<Math.abs(a._s-VE.t)?b:a)}
function veTrSet(c,k){if(!c)return;if(!k){delete c.tr}else{const def=(VE_TR.find(x=>x[0]===k)||[])[2]||.6;c.tr={k,d:c.tr&&c.tr.k?c.tr.d:def}}veCommit();veAll()}
function veTrApply(k){const c=veTrTarget();if(!c){toast('Füge zuerst zwei Clips auf der Hauptspur hinzu.');return}veTrSet(c,k);VE.sel=c.id;VE.tool='trans';veTimeline();veProps();veTrPreview(c);
  toastAct(tr('Übergang')+': '+tr((VE_TR.find(x=>x[0]===k)||[])[1]||''),'Nochmal',()=>veTrPreview(c))}
/* Übergang einmal vorspielen (kurz davor bis kurz danach), dann anhalten */
function veTrPreview(c){if(!c||!c.tr||!c.tr.k)return;veLayout();const A=veTrPrev(c),d=veTrD(c,A),a=c._s-(A?d/2:0),b=c._s+(A?d/2:d);vePause();veGoto(Math.max(0,a-.4));vePlay();VE.stopAt=Math.min(veDur(),b+.4)}
function veTrAll(c){const P=VE.p;veLayout();let n=0;for(const B of P.main.slice(1)){if(veTrPrev(B)){B.tr={...c.tr};n++}}veCommit();veAll();veUndoToast(n+' '+tr(n===1?'Schnitt':'Schnitte')+' '+tr('mit Übergang.'))}
function veLibTrans(box){box.append(Object.assign(document.createElement('p'),{className:'sub',textContent:'Antippen setzt den Übergang an den ausgewählten Clip oder an den Schnitt am Zeitregler. Fahr mit der Maus darüber, um ihn zu sehen.'}));
  const T=veTrTarget(),cur=T&&T.tr?T.tr.k:null;veTrGroups(box,cur,k=>veTrApply(k),false)}
/* Kacheln in zwei Gruppen: „Besonders“ (aufwendig) zuerst, dann „Einfach“ */
function veTrGroups(box,cur,pick,none){if(none){const g=document.createElement('div');g.className='ve-trgrid';g.append(veTrTile('','Keiner',!cur,()=>pick(null)));box.append(g)}
  for(const[grp,title]of[['pro','Besonders'],['','Einfach']]){const h=document.createElement('h4');h.className='ve-h4';h.textContent=title;box.append(h);
    const g=document.createElement('div');g.className='ve-trgrid';
    for(const[k,n,,gg]of VE_TR)if((gg||'')===grp)g.append(veTrTile(k,n,cur===k,()=>pick(k)));box.append(g)}}
function veTransProps(P,c){const s=vSec(P,'Übergang',veTrPrev(c)?'Vom vorherigen Clip zu diesem.':'Davor ist kein Clip: Der Übergang kommt aus dem Hintergrund.');veTrGroups(s,c.tr&&c.tr.k||null,k=>{veTrSet(c,k);if(k)veTrPreview(c)},true);
  if(c.tr&&c.tr.k){vRange(s,'Dauer',.15,2,.05,()=>c.tr.d,v=>{c.tr.d=v},v=>String(Math.round(v*100)/100).replace('.',',')+' s');const r=document.createElement('div');r.className='btnrow';vBtn(r,'▶ Ansehen',()=>veTrPreview(c));vBtn(r,'Auf alle Schnitte anwenden',()=>veTrAll(c));s.append(r)}}

/* ================= Hintergrund hinter dem Video =================
   Sichtbar, wo der Clip das Bild nicht füllt (z. B. Gameplay im Hochformat) und in Lücken.
   P.bg: 'blur' (unscharfe Kopie des Clips, Stärke P.bgBlur 1–4) | 'color' (P.bgColor) | 'grad' (P.bgGrad) | 'black' (alt) */
const VE_BGCOL=['#000000','#ffffff','#1f2024','#8a8f98','#e53935','#ff7a1a','#ffd23f','#3ddc84','#00bcd4','#2f80ed','#7c4dff','#ff4fa3','#6d4c41','#0b3d2e','#1b2a4a','#f3e5c0'];
const VE_BGGRAD=[['#ff5f6d','#ffc371'],['#2193b0','#6dd5ed'],['#8e2de2','#4a00e0'],['#11998e','#38ef7d'],['#fc466b','#3f5efb'],['#f7971e','#ffd200'],['#0f2027','#2c5364'],['#ee0979','#ff6a00'],['#00c6ff','#0072ff'],['#1d976c','#93f9b9'],['#41295a','#2f0743'],['#232526','#414345']];
const VE_BGBLUR=[[1,'Leicht'],[2,'Mittel'],[3,'Stark'],[4,'Extrem']];
const veBgC={};let veBgF=null;
function veBgFilterOk(){if(veBgF===null){try{const z=mk(2,2).getContext('2d');z.filter='blur(2px)';veBgF=z.filter==='blur(2px)'}catch{veBgF=false}}return veBgF}
function veBgCan(k,w,h){let c=veBgC[k];if(!c||c.width!==w||c.height!==h)c=veBgC[k]=mk(w,h);return c}
/* malt den Hintergrund in (0,0,W,H); src = Bild/Video für die unscharfe Variante */
function veBgPaint(x,W,H,o,src){const k=o.bg;x.save();x.globalAlpha=1;x.globalCompositeOperation='source-over';
  if(k==='grad'){const G=VE_BGGRAD[(o.bgGrad|0)%VE_BGGRAD.length],g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,G[0]);g.addColorStop(1,G[1]);x.fillStyle=g;x.fillRect(0,0,W,H);x.restore();return}
  x.fillStyle=k==='color'?o.bgColor||'#000':'#000';x.fillRect(0,0,W,H);
  const nw=src&&(src.videoWidth||src.naturalWidth||src.width),nh=src&&(src.videoHeight||src.naturalHeight||src.height);if(k!=='blur'||!nw||!nh){x.restore();return}
  const L=clamp(o.bgBlur||2,1,4),F=veBgFilterOk(),sw=F?Math.max(24,Math.round(Math.min(W,1920)/6)):Math.max(6,Math.round(Math.min(W,1920)/[0,7,14,26,42][L])),sh=Math.max(6,Math.round(sw*H/W)),b=veBgCan('b',sw,sh),bx=b.getContext('2d');
  bx.clearRect(0,0,sw,sh);bx.imageSmoothingEnabled=true;bx.imageSmoothingQuality='low';/* wird ohnehin unscharf: billig verkleinern */
  if(F){const r=[0,.8,2.2,4.5,8][L]*sw/180,m=r*2.2,f=Math.max((sw+m*2)/nw,(sh+m*2)/nh);bx.filter=`blur(${r.toFixed(2)}px)`;try{bx.drawImage(src,(sw-nw*f)/2,(sh-nh*f)/2,nw*f,nh*f)}catch{}bx.filter='none';x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';x.drawImage(b,0,0,W,H)}
  else{const f=Math.max(sw/nw,sh/nh);try{bx.drawImage(src,(sw-nw*f)/2,(sh-nh*f)/2,nw*f,nh*f)}catch{}const mw=Math.min(Math.round(W),sw*4),mh=Math.max(1,Math.round(mw*H/W)),m=veBgCan('m',mw,mh),mx=m.getContext('2d');mx.imageSmoothingEnabled=true;mx.imageSmoothingQuality='high';mx.drawImage(b,0,0,mw,mh);x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';x.drawImage(m,0,0,W,H)}
  x.fillStyle=`rgba(0,0,0,${.1+.04*L})`;x.fillRect(0,0,W,H);x.restore()}
/* Wie weit ein Clip der Hauptspur wegen Übergängen vor seinem Start / nach seinem Ende gebraucht wird */
function veTrPad(c){const P=VE.p,i=P.main.indexOf(c);if(i<0)return[0,0];let h=0,tl=0;if(c.tr&&c.tr.k){const A=veTrPrev(c);if(A)h=veTrD(c,A)/2}const N=P.main[i+1];if(N&&N.tr&&N.tr.k&&veTrPrev(N)===c)tl=veTrD(N,c)/2+(N._s-c._s-veL(c));return[h,tl]}
/* Vorschaubild für die Kacheln: aktueller Clip am Zeitregler (sonst ein Beispielbild) */
function veBgSnap(){const P=VE.p;veLayout();const c=P.main.find(x=>veActive(x,VE.t))||P.main[0];let src=null;
  if(c){const g=veGeo(c,veActive(c,VE.t)?VE.t:c._s,null,1);if(g&&g.src){const nw=g.src.videoWidth||g.src.naturalWidth||g.src.width,nh=g.src.videoHeight||g.src.naturalHeight||g.src.height;if(nw&&nh){const f=Math.min(1,240/Math.max(nw,nh)),s=mk(Math.max(2,Math.round(nw*f)),Math.max(2,Math.round(nh*f)));try{s.getContext('2d').drawImage(g.src,0,0,s.width,s.height);src=s}catch{}}}}
  if(!src){const S=veTrSamples();src=mk(160,90);src.getContext('2d').drawImage(S.a,0,0,160,90)}return src}
function veBgTileDraw(cv,o,snap){const x=cv.getContext('2d'),W=cv.width,H=cv.height;veBgPaint(x,W,H,o,snap);const f=Math.min(W/snap.width,H/snap.height),w=snap.width*f,h=snap.height*f;x.imageSmoothingEnabled=true;x.drawImage(snap,(W-w)/2,(H-h)/2,w,h)}
/* Auswahl-Fläche: in der Bibliothek, im Werkzeug „Hintergrund“ und unter „Format und Export“ */
function veBgPanel(box){const P=VE.p,[BW,BH]=veBase(),tw=BW>=BH?96:Math.round(96*BW/BH)+20,th=BW>=BH?Math.round(96*BH/BW):96,snap=veBgSnap();
  const set=(ch,rebuild=true)=>{Object.assign(P,ch);veCommit();liveWake(600);if(rebuild){if(VE.tab==='bg')veLib();veProps()}};
  box.append(Object.assign(document.createElement('p'),{className:'sub',textContent:'Sichtbar, wo dein Video das Bild nicht ganz füllt (z. B. Gameplay im Hochformat). Gilt für das ganze Video.'}));
  const h=t=>{const e=document.createElement('h4');e.className='ve-h4';e.textContent=t;box.append(e)};
  h('Unscharf');const g=document.createElement('div');g.className='ve-bggrid';g.style.setProperty('--tw',tw+'px');
  for(const[l,n]of VE_BGBLUR){const b=document.createElement('button');b.type='button';b.className='ve-trt ve-bgt';b.setAttribute('aria-pressed',P.bg==='blur'&&(P.bgBlur||2)===l);b.title=tr('Unscharf')+': '+tr(n);const cv=mk(tw*2,th*2);veBgTileDraw(cv,{bg:'blur',bgBlur:l},snap);const sp=document.createElement('span');sp.textContent=n;b.append(cv,sp);b.addEventListener('click',()=>set({bg:'blur',bgBlur:l}));g.append(b)}
  box.append(g);
  h('Farbe');const r=document.createElement('div');r.className='ve-sws';const cur=P.bg==='black'?'#000000':P.bg==='color'?String(P.bgColor||'').toLowerCase():null;
  for(const col of VE_BGCOL){const b=document.createElement('button');b.type='button';b.className='ve-sw';b.style.background=col;b.title=col;b.setAttribute('aria-label',tr('Farbe')+' '+col);b.setAttribute('aria-pressed',cur===col);b.addEventListener('click',()=>set({bg:'color',bgColor:col}));r.append(b)}
  {const l=document.createElement('label');l.className='ve-sw ve-swc';l.title=tr('Eigene Farbe');const i=document.createElement('input');i.type='color';i.value=/^#[0-9a-f]{6}$/i.test(P.bgColor||'')?P.bgColor:'#000000';i.setAttribute('aria-label',tr('Eigene Farbe'));
    if(cur&&!VE_BGCOL.includes(cur)){l.setAttribute('aria-pressed','true');l.style.background=cur}i.addEventListener('input',()=>{P.bg='color';P.bgColor=i.value;l.style.background=i.value;liveWake(600)});i.addEventListener('change',()=>set({bg:'color',bgColor:i.value}));l.append(i);r.append(l)}
  box.append(r);
  h('Verlauf');const r2=document.createElement('div');r2.className='ve-sws';VE_BGGRAD.forEach((G,j)=>{const b=document.createElement('button');b.type='button';b.className='ve-sw';b.style.background=`linear-gradient(135deg,${G[0]},${G[1]})`;b.setAttribute('aria-label',tr('Verlauf')+' '+(j+1));b.setAttribute('aria-pressed',P.bg==='grad'&&(P.bgGrad|0)===j);b.addEventListener('click',()=>set({bg:'grad',bgGrad:j}));r2.append(b)});box.append(r2)}
function veLibBg(box){veBgPanel(box)}
function veBgProps(P){const s=vSec(P,'Hintergrund');veBgPanel(s);return s}
