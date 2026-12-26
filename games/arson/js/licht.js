'use strict';
/* Licht je Bildpunkt aus der Form der Halle: Lampen mit Lichtkegel, Neonstreifen an den Wänden, ein Blitzlicht für Explosionen und ein Boden, der spiegelt. */
const LICHT = { hX: { value: Array.from({ length: 8 }, () => new THREE.Vector4(-1e9, -1e9, -12, 12)) }, hY: { value: new THREE.Vector2(-14, 18) }, lZ: { value: 0 }, lT: { value: new THREE.Vector3(1, 1, 1) }, gB: { value: new THREE.Vector3(.2, .22, .26) }, aF: { value: new THREE.Vector3(.2, .7, 1) }, kF: { value: new THREE.Color('#f2b21e') }, bP: { value: new THREE.Vector4(0, 0, 0, 0) }, bF: { value: new THREE.Vector3(1, .5, .15) }, sT: { value: null }, sM: { value: new THREE.Matrix4() }, sA: { value: 0 } };
let HALLEN = [];
function lichtHalle(z0, z1, y0, y1, H) { HALLEN = H; LICHT.hY.value.set(y0, y1); LICHT.lZ.value = z1 - 8; lichtNah(0); }
// Nur die acht Hallen rund um die Figur kommen in den Schattierer
function lichtNah(z) { let n = HALLEN.findIndex(h => z > h.z0); if (n < 0) n = HALLEN.length - 1; const a = Math.max(0, Math.min(HALLEN.length - 8, n - 2)); LICHT.hX.value.forEach((v, i) => { const h = HALLEN[a + i]; h ? v.set(h.z1, h.z0, h.x0, h.x1) : v.set(-1e9, -1e9, -12, 12); }); }
const BLITZ = { t: 0, d: 1, k: 0 };
function blitzlicht(x, y, z, k = 30, d = .35, f = [1, .5, .15]) { if (BLITZ.t > 0 && BLITZ.k * BLITZ.t / BLITZ.d > k) return; Object.assign(BLITZ, { t: d, d, k }); LICHT.bP.value.set(x, y, z, k); LICHT.bF.value.set(...f); }
function blitzSchritt(dt) { if (BLITZ.t > 0) { BLITZ.t -= dt; LICHT.bP.value.w = Math.max(0, BLITZ.k * BLITZ.t / BLITZ.d); } else LICHT.bP.value.w = 0; }
const RAUMLICHT = `
uniform vec4 hX[8]; uniform vec2 hY; uniform float lZ; uniform vec3 lT, gB, aF, bF, kF; uniform vec4 bP;
vec4 halle(float z) { vec4 h = hX[0]; for (int i = 1; i < 8; i++) if (z <= hX[i].x && z > hX[i].y) h = hX[i]; return h; }
vec3 raumlicht(vec3 p, vec3 n, vec4 h, float dreh) {
  float m = (h.z + h.w) * .5, b = max(.5, (h.w - h.z) * .5 - 7.), z0 = lZ - floor((lZ - p.z) / 14. + .5) * 14.;
  vec3 E = gB * (.8 + .35 * n.y);
  for (int j = -1; j < 2; j++) { vec3 L = vec3(clamp(p.x, m - b, m + b), hY.y - .3, z0 + 14. * float(j)) - p; float d2 = dot(L, L), i = inversesqrt(d2); L *= i; float w = max(dot(n, L), .3 * (1. - abs(n.y))); w = mix(w, w * .5 + .5, dreh) * (1. + .7 * (1. - abs(n.y))) * (1. - .42 * max(n.y, 0.)); E += lT * (smoothstep(.86, .985, L.y) * w * 300. / (d2 + 60.) + smoothstep(.2, .9, L.y) * w * 34. / (d2 + 60.)); }
  /* Strahler dicht an der Wand werfen die Bögen */
  float zs = lZ - 7. - floor((lZ - 7. - p.z) / 14. + .5) * 14., xs = p.x < m ? h.z + 1.3 : h.w - 1.3; { vec3 L = vec3(xs, 13.2, zs) - p; float d2 = dot(L, L), i = inversesqrt(d2); L *= i; E += lT * smoothstep(.80, .93, L.y) * max(dot(n, L), .22 * (1. - abs(n.y))) * 150. / (d2 + 22.); }
  for (int s = 0; s < 2; s++) { vec2 r = vec2((s == 0 ? h.z + .12 : h.w - .12) - p.x, 5.58 - p.y); float d = length(r); E += aF * (max(dot(n.xy, r / max(d, .01)), 0.) * .7 + .3) * (1.5 / (1. + d * d * 1.1) + .12 / (1. + d * .25)); }
  if (bP.w > 0.) { vec3 r = bP.xyz - p; float d2 = dot(r, r); E += bF * bP.w * (max(dot(n, r) * inversesqrt(d2), 0.) * .8 + .2) / (d2 + 1.5); }
  float t = smoothstep(0., hY.x, p.y); return E * (1. - t * .72) + kF * (t * t * (.75 - .5 * n.y) * .8);
}`;
/* art 1: Boden, spiegelt und hat farbige Seiten. art 2: Figuren und Zeug mit weichem Randlicht. art 0: Wände */
function glanz(stoff, art = 0) {
  stoff.onBeforeCompile = s => {
    Object.assign(s.uniforms, LICHT);
    s.vertexShader = 'varying vec3 vWelt, vNw;' + (art === 1 ? 'uniform mat4 sM; varying vec4 vSp;' : '') + '\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 wp = vec4(transformed, 1.); vec3 wn = objectNormal;
      #ifdef USE_INSTANCING
        wp = instanceMatrix * wp; wn = mat3(instanceMatrix) * wn;
      #endif
      wp = modelMatrix * wp; vWelt = wp.xyz; vNw = mat3(modelMatrix) * wn;` + (art === 1 ? 'vSp = sM * wp;' : ''));
    s.fragmentShader = 'varying vec3 vWelt, vNw;' + RAUMLICHT + (art === 1 ? 'uniform sampler2D sT; uniform float sA; varying vec4 vSp;' : '') + '\n' + s.fragmentShader.replace('#include <opaque_fragment>', `
      { vec3 nw = normalize(vNw), zu = normalize(cameraPosition - vWelt); vec4 h = halle(vWelt.z + nw.z * .2); float ndv = max(dot(nw, zu), 0.); vec3 farbe = diffuseColor.rgb;
        ${art === 1 ? 'if (abs(nw.y) < .5 && vWelt.y < 0.) farbe = vec3(dot(farbe, vec3(.333)) * .4 + .5);' : ''}
        vec3 E = raumlicht(vWelt, nw, h, ${art === 2 ? '.55' : '0.'}); ${art === 2 ? '' : 'float ecke = min(min(vWelt.y - hY.x, hY.y - vWelt.y), 5.) * .2; E *= mix(1., .45 + .55 * ecke, 1. - abs(nw.y));'}
        outgoingLight = farbe * E + reflectedLight.directDiffuse * ${art === 2 ? '.5' : '.55 * smoothstep(.4, .7, nw.y)'} + totalEmissiveRadiance;
        ${art === 2 ? 'outgoingLight += (aF * .5 + lT * .25) * pow(1. - ndv, 3.) * .55;' : `
        /* Lampen und Neon als Glanz: wo trifft der gespiegelte Blick die Decke? */
        vec3 r = reflect(-zu, nw); float f = .05 + .6 * pow(1. - ndv, 4.), m = (h.z + h.w) * .5, b = max(.5, (h.w - h.z) * .5 - 7.);
        ${art === 1 ? 'if (nw.y > .9 && sA > 0.) { vec2 u = vSp.xy / vSp.w; vec3 R = textureLod(sT, u, .6).rgb * .4 + textureLod(sT, u, 1.8).rgb * .35 + textureLod(sT, u, 3.2).rgb * .25; float g = (.13 + .62 * pow(1. - ndv, 3.)) * sA * (.45 + .55 * smoothstep(.25, .75, diffuseColor.g)); outgoingLight = outgoingLight * (1. - g * .55) + R * g; } else' : ''}
        if (r.y > .03) { float t = (hY.y - vWelt.y) / r.y; vec2 q = vWelt.xz + r.xz * t; float dz = abs(fract((lZ - q.y) / 14. + .5) - .5) * 14., dx = max(abs(q.x - m) - b, 0.), w = ${art === 1 ? '.5' : '2.2'} + t * .035; outgoingLight += lT * ${art === 1 ? '2.4' : '.5'} * f * smoothstep(1.2 + w, 1.2 - w * .6, dz) * smoothstep(w, 0., dx) * step(t, 120.); }`}
      }
      #include <opaque_fragment>`);
  };
  stoff.customProgramCacheKey = () => 'glanz' + art; return stoff;
}
for (const k of ['hell', 'dunkel', 'lauf', 'holz']) glanz(STOFF[k]); glanz(NETZSTOFF, 2);
/* Beobachtungsfenster: hinter der Scheibe liegt ein gefliester Raum, der nur aus dem Blickwinkel gerechnet wird */
function fensterStoff(w, h) {
  return new THREE.ShaderMaterial({ uniforms: { aF: LICHT.aF, lT: LICHT.lT }, vertexShader: 'varying vec3 vW, vN; varying vec2 vU; void main() { vec4 p = modelMatrix * vec4(position, 1.); vW = p.xyz; vN = mat3(modelMatrix) * normal; vU = uv * 4.; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `uniform vec3 aF, lT; varying vec3 vW, vN; varying vec2 vU; void main() { vec3 d = normalize(vW - cameraPosition), n = normalize(vN); float s = n.x > 0. ? -1. : 1.; vec3 r = vec3(d.z * s, d.y, max(-dot(d, n), .02)), o = vec3(vU, 0.), a = vec3(-2., -1.6, 0.), b = vec3(${(w + 2).toFixed(1)}, ${(h + 1.2).toFixed(1)}, 6.);
      vec3 t = (mix(a, b, step(0., r)) - o) / r; float k = min(t.x, min(t.y, t.z)); vec3 q = o + r * k; vec2 g = k == t.x ? q.zy : k == t.y ? q.xz : q.xy; vec2 f = abs(fract(g) - .5), e = fwidth(g) * .8 + .012; float fuge = max(smoothstep(.5 - e.x, .5, f.x), smoothstep(.5 - e.y, .5, f.y)) * clamp(1.2 - k * .05, 0., 1.);
      float hell = k == t.y ? (r.y > 0. ? .1 : .42) : .34 * (.4 + .6 * (q.y - a.y) / (b.y - a.y)); hell *= .45 + .55 * smoothstep(0., 1.6, min(q.z, 6.6 - q.z)); vec3 c = mix(vec3(.75, .8, .88), aF + .25, .35) * hell * (1. - .75 * fuge);
      if (k == t.y && r.y > 0. && abs(q.z - 3.) < .22 && fract(q.x / 3.5) > .2) c = lT * 2.6; if (k == t.z && abs(q.y - ${(h * .5).toFixed(2)}) < .07) c = aF * 2.2;
      float fr = pow(1. - abs(dot(d, n)), 4.); c = c * (1. - fr * .6) + (aF * .3 + .12) * fr; c += .035 * smoothstep(.0, .3, fract((vU.x + vU.y) * .16)) * step(fract((vU.x + vU.y) * .16), .34); gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
}
STOFF.fenster.dispose(); STOFF.fenster = fensterStoff(7, 2); STOFF.schau = fensterStoff(14, 5);
