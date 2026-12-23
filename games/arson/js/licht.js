'use strict';
/* Licht wie gebacken: Lampenflecken, dunkle Ecken und Spiegelungen werden je Bildpunkt aus der Form der Halle berechnet. */
const LICHT = { hA: { value: new THREE.Vector3() }, hB: { value: new THREE.Vector3() }, lZ: { value: 0 }, lN: { value: 1 }, fZ: { value: 9999 }, lT: { value: new THREE.Vector3(1, 1, 1) }, gB: { value: new THREE.Vector3(.56, .56, .56) }, hX: { value: Array.from({ length: 10 }, () => new THREE.Vector3(-1e9, -12, 12)) } };
function lichtHalle(z0, z1, y0, y1, H) { LICHT.hX.value.forEach((v, i) => H[i] ? v.set(H[i].z1, H[i].x0, H[i].x1) : v.set(-1e9, -12, 12)); LICHT.hA.value.set(-12, y0, z0); LICHT.hB.value.set(12, y1, z1); LICHT.lZ.value = z1 - 8; LICHT.lN.value = Math.max(1, Math.ceil((z1 - 8 - z0) / 14)); }
/* Web-Fassung für schwache Geräte: keine Spiegelung, nur Lampenflecken und dunkle Kanten */
function glanz(stoff) {
  stoff.onBeforeCompile = s => {
    Object.assign(s.uniforms, LICHT);
    s.vertexShader = 'varying vec3 vWelt;varying float vNy;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvWelt=(modelMatrix*vec4(transformed,1.)).xyz;vNy=(mat3(modelMatrix)*objectNormal).y;');
    s.fragmentShader = 'varying vec3 vWelt;varying float vNy;uniform vec3 hA,hB,lT,gB;uniform float lZ;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `
      { float dz=(fract((lZ-vWelt.z)/14.+.5)-.5)*14.,e=(.35+80./(64.+dz*dz))*clamp(.6+vNy*.5,0.,1.),k=max(0.,min(vWelt.y-hA.y,hB.y-vWelt.y));
        outgoingLight*=(gB*1.07+.42*e*lT)*(1.-.2*max(vNy,0.))*(1.-.4*(1.-abs(vNy))*max(0.,1.-k*.45)); }
      #include <opaque_fragment>`);
  };
}
glanz(STOFF.hell, .8, .3); glanz(STOFF.dunkel, .55, .7); glanz(STOFF.lauf, .7, .4); glanz(STOFF.holz, .6, .5);
