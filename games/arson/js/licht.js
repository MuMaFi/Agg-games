'use strict';
/* Licht wie gebacken: Lampenflecken, dunkle Ecken und Spiegelungen werden je Bildpunkt aus der Form der Halle berechnet. */
const LICHT = { hA: { value: new THREE.Vector3() }, hB: { value: new THREE.Vector3() }, lZ: { value: 0 }, lN: { value: 1 }, fZ: { value: 9999 }, hX: { value: Array.from({ length: 10 }, () => new THREE.Vector3(-1e9, -12, 12)) } };
function lichtHalle(z0, z1, y0, y1, H) { LICHT.hX.value.forEach((v, i) => H[i] ? v.set(H[i].z1, H[i].x0, H[i].x1) : v.set(-1e9, -12, 12)); LICHT.hA.value.set(-12, y0, z0); LICHT.hB.value.set(12, y1, z1); LICHT.lZ.value = z1 - 8; LICHT.lN.value = Math.max(1, Math.ceil((z1 - 8 - z0) / 14)); }
function glanz(stoff, staerke, rau) {
  stoff.onBeforeCompile = s => {
    Object.assign(s.uniforms, LICHT, { gS: { value: staerke }, gR: { value: rau } });
    s.vertexShader = 'varying vec3 vWelt;varying vec3 vWN;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvWelt=(modelMatrix*vec4(transformed,1.)).xyz;vWN=mat3(modelMatrix)*objectNormal;');
    s.fragmentShader = 'varying vec3 vWelt;varying vec3 vWN;uniform vec3 hA,hB,hX[10];uniform float lZ,lN,fZ,gS,gR;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `
      { vec3 P=vWelt,N=normalize(vWN),V=normalize(P-cameraPosition),R=reflect(V,N)+vec3(1e-5);
        vec3 A=hA,B=hB;for(int j=0;j<10;j++)if(P.z+N.z*.5<=hX[j].x){A.x=hX[j].y;B.x=hX[j].z;}float mx=(A.x+B.x)*.5,lb=(B.x-A.x)*.5-7.;
        float e=0.,i0=clamp(floor((lZ-P.z)/14.+.5),0.,lN-1.);
        for(int j=-1;j<=1;j++){float i=i0+float(j);if(i<0.||i>lN-1.)continue;vec3 L=vec3(clamp(P.x,mx-lb,mx+lb),hB.y,lZ-i*14.)-P;float d=dot(L,L);L/=sqrt(d);e+=max(dot(N,L)*.85+.15,0.)*max(L.y,0.)*230./(d+140.);}
        vec3 ra=max(min(P-A,B-P),vec3(0.)),w=1.-abs(N),a=1.-.42*w*exp(-ra/1.3);
        outgoingLight*=(.56+.42*min(e,1.9))*a.x*a.y*a.z;
        vec3 tt=(mix(A,B,step(0.,R))-P)/R;float t=min(tt.x,min(tt.y,tt.z));vec3 H=P+R*t;
        vec2 z=floor(vec2(abs(N.x)>.5?P.z:P.x,abs(N.y)>.5?P.z:P.y)/2.);float r=gR*(.6+.9*fract(sin(dot(z,vec2(12.9,78.2)))*43758.5)),u=.08+r*t*.14;
        vec3 c=vec3(.5);if(t==tt.y){if(R.y>0.){float q=(lZ-H.z)/14.;float dz=abs(q-clamp(floor(q+.5),0.,lN-1.))*14.;c=vec3(.13)+vec3(2.6,2.55,2.4)*smoothstep(1.2+u,1.2-u,dz)*smoothstep(lb+u,lb-u,abs(H.x-mx));}else c=vec3(.28);}
        if(fZ<900.&&R.z>0.){float f=(fZ-P.z)/R.z;if(f>0.&&f<t)c=mix(c,vec3(2.2,.62,.09),smoothstep(11.,0.,P.y+R.y*f));}
        float F=.07+.93*pow(1.-max(dot(-V,N),0.),4.);outgoingLight=mix(outgoingLight,c,clamp(F*gS*(N.y>.5?1.:.5),0.,.85)); }
      #include <opaque_fragment>`);
  };
}
glanz(STOFF.hell, .8, .3); glanz(STOFF.dunkel, .55, .7); glanz(STOFF.lauf, .7, .4); glanz(STOFF.holz, .6, .5);
