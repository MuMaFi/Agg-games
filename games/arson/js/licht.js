'use strict';
/* Licht je Bildpunkt aus der Form der Halle: Lampen mit Lichtkegel, Neonstreifen an den Wänden, ein Blitzlicht für Explosionen und ein Boden, der spiegelt. */
const RAUMZAHL = 6, LICHT = { rA: { value: Array.from({ length: RAUMZAHL }, () => new THREE.Vector4(-1e6, -1e6, -1e6, -1e6)) }, rB: { value: Array.from({ length: RAUMZAHL }, () => new THREE.Vector4(-1e6, -1e6, -1e6, -1e6)) }, rC: { value: Array.from({ length: RAUMZAHL }, () => new THREE.Vector4(1, 1, 1, 1)) }, rD: { value: Array.from({ length: RAUMZAHL }, () => new THREE.Vector4(1, 1, 7.5, 0)) }, eB: { value: 0 }, lT: { value: new THREE.Vector3(1, 1, 1) }, gB: { value: new THREE.Vector3(.2, .22, .26) }, aF: { value: new THREE.Vector3(.2, .7, 1) }, kF: { value: new THREE.Color('#f2b21e') }, bP: { value: new THREE.Vector4(0, 0, 0, 0) }, bF: { value: new THREE.Vector3(1, .5, .15) }, sT: { value: null }, sM: { value: new THREE.Matrix4() }, sA: { value: 0 } };
/* farbe = Ton des Lampenlichts, grund = wie hell es ohne Lampen ist, kegel = wie hart der Lichtbogen, raster = Abstand der Lampen */
/* Jeder Raum leuchtet für sich: { a: [x, y, z], b: [x, y, z], glut: Höhe des heißen Bodens, neon: Höhe der Neonleiste }. Nur die sechs nächsten Räume kommen in den Schattierer */
const RAEUME = [];
function lichtNah(p) { const L = RAEUME.map(r => { let d = 0; for (let i = 0; i < 3; i++) d += Math.pow(Math.max(0, r.a[i] - p[i], p[i] - r.b[i]), 2); return [d, r]; }).sort((a, b) => a[0] - b[0]); LICHT.rA.value.forEach((v, i) => { const r = L[i] && L[i][1], w = LICHT.rB.value[i]; if (r) { v.set(...r.a, r.glut === undefined ? -1e6 : r.glut); w.set(...r.b, r.neon === undefined ? -1e6 : r.neon); LICHT.rC.value[i].set(...(r.farbe || [1, 1, 1]), 1); LICHT.rD.value[i].set(r.grund || 1, r.kegel || 0, r.raster || 7.5, 0); } else { v.setScalar(-1e6); w.setScalar(-1e6); } }); }
// Lampen hängen im Raster unter der Decke; so viele je Richtung
const lampenZahl = (w, r = 7.5) => Math.max(1, Math.floor(w / r + .5));
const BLITZ = { t: 0, d: 1, k: 0 };
function blitzlicht(x, y, z, k = 30, d = .35, f = [1, .5, .15]) { if (BLITZ.t > 0 && BLITZ.k * BLITZ.t / BLITZ.d > k) return; Object.assign(BLITZ, { t: d, d, k }); LICHT.bP.value.set(x, y, z, k); LICHT.bF.value.set(...f); }
function blitzSchritt(dt) { if (BLITZ.t > 0) { BLITZ.t -= dt; LICHT.bP.value.w = Math.max(0, BLITZ.k * BLITZ.t / BLITZ.d); } else LICHT.bP.value.w = 0; }
const RAUMLICHT = `
uniform vec4 rA[${RAUMZAHL}], rB[${RAUMZAHL}], rC[${RAUMZAHL}], rD[${RAUMZAHL}]; uniform float eB; uniform vec3 lT, gB, aF, bF, kF; uniform vec4 bP;
void raumBei(vec3 p, out vec4 a, out vec4 b, out vec4 c, out vec4 e) { c = rC[0]; e = rD[0]; float t = 1e9; for (int i = 0; i < ${RAUMZAHL}; i++) { vec3 q = max(rA[i].xyz - p, p - rB[i].xyz); float d = max(q.x, max(q.y, q.z)); if (d < t - .02) { t = d; a = rA[i]; b = rB[i]; c = rC[i]; e = rD[i]; } } }
vec3 raumlicht(vec3 p, vec3 n, vec4 a, vec4 b, vec4 fa, vec4 ar, float dreh) {
  vec3 W = b.xyz - a.xyz, E = gB * ar.x * (.8 + .35 * n.y); vec2 z = max(vec2(1.), floor(W.xz / ar.z + .5)), s = W.xz / z, g = clamp(floor((p.xz - a.xz) / s - .5), vec2(0.), z - 1.), g2 = min(g + 1., z - 1.); float H2 = W.y * W.y, A = (.74 * H2 + 26.) / (1. + 1.7 * smoothstep(5., 15., W.y) * smoothstep(1., 6., z.x * z.y));
  for (int j = 0; j < 4; j++) { bvec2 zwei = bvec2(j == 1 || j == 3, j > 1); if ((zwei.x && g2.x == g.x) || (zwei.y && g2.y == g.y)) continue; vec2 c = a.xz + (vec2(zwei.x ? g2.x : g.x, zwei.y ? g2.y : g.y) + .5) * s; vec3 L = vec3(c.x, b.y - .2, c.y) - p; float d2 = dot(L, L), i = inversesqrt(d2 + .01); L *= i;
    float w = max(dot(n, L), .3 * (1. - abs(n.y))); w = mix(w, w * .5 + .5, dreh) * (1. + .75 * (1. - abs(n.y))) * (1. - .36 * max(n.y, 0.)); E += lT * fa.rgb * (smoothstep(mix(.74, .8, ar.y), mix(.97, .87, ar.y), L.y) * w * A * (1. + .5 * ar.y) / (d2 + 22.) + smoothstep(.12, .85, L.y) * w * A * .3 * (1. - .45 * ar.y) / (d2 + 22.)); }
  if (b.w > -1e5) for (int k = 0; k < 2; k++) { float u = k == 0 ? (p.x * 2. < a.x + b.x ? a.x - p.x : b.x - p.x) : (p.z * 2. < a.z + b.z ? a.z - p.z : b.z - p.z); vec2 r = vec2(u, b.w - p.y), m = vec2(k == 0 ? n.x : n.z, n.y); float d = length(r) + .05; E += aF * (max(dot(m, r / d), 0.) * .7 + .3) * (1.1 / (1. + d * d * 1.4) + .1 / (1. + d * .3)); }
  if (bP.w > 0.) { vec3 r = bP.xyz - p; float d2 = dot(r, r); E += bF * bP.w * (max(dot(n, r) * inversesqrt(d2), 0.) * .8 + .2) / (d2 + 1.5); }
  if (a.w > -1e5) { float t = exp(-max(0., p.y - a.w) / 2.4); E = E * (1. - .5 * t) + kF * t * (.85 - .6 * n.y); }
  return E;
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
      { vec3 nw = normalize(vNw), zu = normalize(cameraPosition - vWelt); vec4 ra = rA[0], rb = rB[0], rc, rd; raumBei(vWelt + nw * .25, ra, rb, rc, rd); float ndv = max(dot(nw, zu), 0.); vec3 farbe = diffuseColor.rgb;
        ${art === 1 ? 'if (abs(nw.y) < .5) farbe = vec3(dot(farbe, vec3(.333)) * .5 + .42);' : ''}
        vec3 E = raumlicht(vWelt, nw, ra, rb, rc, rd, ${art === 2 ? '.55' : '0.'}); ${art === 2 ? '' : 'float ecke = min(min(vWelt.y - ra.y, rb.y - vWelt.y), 3.) * .333; E *= mix(1., .5 + .5 * clamp(ecke, 0., 1.), 1. - abs(nw.y));'}
        outgoingLight = farbe * E + reflectedLight.directDiffuse * ${art === 2 ? '.5' : '.5 * smoothstep(.4, .7, nw.y)'} + totalEmissiveRadiance;
        ${art === 2 ? 'outgoingLight += (aF * .5 + lT * .25) * pow(1. - ndv, 3.) * .55;' : `
        /* Lampen als Glanz: wo trifft der gespiegelte Blick die Decke? */
        vec3 r = reflect(-zu, nw); float f = .05 + .6 * pow(1. - ndv, 4.);
        ${art === 1 ? 'if (nw.y > .95 && sA > 0. && abs(vWelt.y - eB) < .06) { vec2 u = vSp.xy / vSp.w; vec3 R = textureLod(sT, u, .6).rgb * .4 + textureLod(sT, u, 1.8).rgb * .35 + textureLod(sT, u, 3.2).rgb * .25; float g = (.13 + .62 * pow(1. - ndv, 3.)) * sA * (.45 + .55 * smoothstep(.25, .75, diffuseColor.g)); outgoingLight = outgoingLight * (1. - g * .55) + R * g; } else' : ''}
        if (r.y > .03) { float t = (rb.y - vWelt.y) / r.y; vec2 q = vWelt.xz + r.xz * t, W = rb.xz - ra.xz, z = max(vec2(1.), floor(W / rd.z + .5)), s = W / z, c = ra.xz + (clamp(floor((q - ra.xz) / s), vec2(0.), z - 1.) + .5) * s, d = max(abs(q - c) - vec2(1.5, .3), 0.); float w = ${art === 1 ? '.5' : '1.8'} + t * .035; outgoingLight += lT * ${art === 1 ? '2.' : '.42'} * f * smoothstep(w, 0., length(d)) * step(t, 90.); }`}
      }
      #include <opaque_fragment>`);
  };
  stoff.customProgramCacheKey = () => 'glanz' + art; return stoff;
}
for (const k of ['hell', 'dunkel', 'lauf', 'holz']) glanz(STOFF[k]); glanz(NETZSTOFF, 2);
/* Beobachtungsfenster: hinter der Scheibe liegt ein gefliester Raum, der nur aus dem Blickwinkel gerechnet wird */
function fensterStoff(w, h) {
  return new THREE.ShaderMaterial({ uniforms: { aF: LICHT.aF, lT: LICHT.lT }, vertexShader: 'varying vec3 vW, vN; varying vec2 vU; void main() { vec4 p = modelMatrix * vec4(position, 1.); vW = p.xyz; vN = mat3(modelMatrix) * normal; vU = uv * 4.; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `uniform vec3 aF, lT; varying vec3 vW, vN; varying vec2 vU; void main() { vec3 d = normalize(vW - cameraPosition), n = normalize(vN); vec3 r = vec3(dot(d, vec3(n.z, 0., -n.x)), d.y, max(-dot(d, n), .02)), o = vec3(vU, 0.), a = vec3(-2., -1.6, 0.), b = vec3(${(w + 2).toFixed(1)}, ${(h + 1.2).toFixed(1)}, 6.);
      vec3 t = (mix(a, b, step(0., r)) - o) / r; float k = min(t.x, min(t.y, t.z)); vec3 q = o + r * k; vec2 g = k == t.x ? q.zy : k == t.y ? q.xz : q.xy; vec2 f = abs(fract(g) - .5), e = fwidth(g) * .8 + .012; float fuge = max(smoothstep(.5 - e.x, .5, f.x), smoothstep(.5 - e.y, .5, f.y)) * clamp(1.2 - k * .05, 0., 1.);
      float hell = k == t.y ? (r.y > 0. ? .1 : .42) : .34 * (.4 + .6 * (q.y - a.y) / (b.y - a.y)); hell *= .45 + .55 * smoothstep(0., 1.6, min(q.z, 6.6 - q.z)); vec3 c = mix(vec3(.75, .8, .88), aF + .25, .35) * hell * (1. - .75 * fuge);
      if (k == t.y && r.y > 0. && abs(q.z - 3.) < .22 && fract(q.x / 3.5) > .2) c = lT * 2.6; if (k == t.z && abs(q.y - ${(h * .5).toFixed(2)}) < .07) c = aF * 2.2;
      float fr = pow(1. - abs(dot(d, n)), 4.); c = c * (1. - fr * .6) + (aF * .3 + .12) * fr; c += .035 * smoothstep(.0, .3, fract((vU.x + vU.y) * .16)) * step(fract((vU.x + vU.y) * .16), .34); gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
}
STOFF.fenster.dispose(); STOFF.fenster = fensterStoff(7, 2); STOFF.schau = fensterStoff(8, 3);
