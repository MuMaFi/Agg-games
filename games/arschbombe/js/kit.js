if (!Array.prototype.at) Object.defineProperty(Array.prototype, "at", { value(i) { return this[i < 0 ? this.length + i : i]; }, configurable: true, writable: true });
// Werkzeugkasten: Mathe, PS1-Material, Modelle entpacken
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2, PI = Math.PI;
const sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), angd = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
function seeded(s) { return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// PS1-Look: harte Texel, gerasterte Eckpunkte, 5-Bit-Farben mit Dither. In voller Auflösung.
const PS1 = { grid: { value: new THREE.Vector2(400, 225) }, time: { value: 0 } };
const QUANT = '{ vec2 pp = mod(floor(gl_FragCoord.xy / 2.), 2.); gl_FragColor.rgb = floor(gl_FragColor.rgb * 31. + (pp.x + pp.y * 2. - 2. * pp.x * pp.y) / 3. * .75 + .12) / 31.; }';
const SNAP = 'if (gl_Position.w > .3) gl_Position.xy = floor(gl_Position.xy / gl_Position.w * uGrid + .5) / uGrid * gl_Position.w;';
/* o.vat: Vertex-Animation aus Textur, o.arr: Kacheltexturen (Texture-Array), o.fx: Instanz-Attribut aA = Bild A, Bild B, Mischung, Aufblitzen */
function ps1(m, o = {}) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uGrid: PS1.grid, uT: PS1.time }); let vh = 'uniform vec2 uGrid; uniform float uT;\n', bv = '', fh = '', cf = '';
    if (o.vat) { s.uniforms.uVat = { value: o.vat }; vh += 'uniform highp sampler2D uVat; attribute vec4 aA; varying float vFl;\n'; bv = 'vFl = aA.w; transformed = mix(texelFetch(uVat, ivec2(gl_VertexID, int(aA.x)), 0).xyz, texelFetch(uVat, ivec2(gl_VertexID, int(aA.y)), 0).xyz, aA.z);'; fh = 'varying float vFl;\n'; cf = 'if (vFl > 1.) { vec2 zp = floor(gl_FragCoord.xy / 4.); if (fract(sin(dot(zp, vec2(12.9898, 78.233))) * 43758.55) < vFl - 1.) discard; } diffuseColor.rgb = mix(diffuseColor.rgb, vFl > 1. ? vec3(1.1, 1.4, 1.5) : vec3(1.6), min(vFl, 1.));'; /* über 1 zerfällt die Figur zu Pixeln */ }
    if (o.arr) { s.uniforms.uArr = { value: o.arr }; vh += 'attribute vec3 aT; varying vec3 vT;\n'; bv += 'vT = aT;'; fh += 'precision highp sampler2DArray; uniform sampler2DArray uArr; varying vec3 vT;\n'; cf += 'diffuseColor.rgb *= texture(uArr, vec3(vT.xy, floor(vT.z + .5))).rgb * 2.;'; }
    if (o.head) { vh += o.head[0]; fh += o.head[1]; } if (o.begin) bv += o.begin; if (o.color) cf += o.color; if (o.uniforms) Object.assign(s.uniforms, o.uniforms);
    s.vertexShader = vh + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + bv).replace('#include <project_vertex>', '#include <project_vertex>\n' + (o.nosnap ? '' : SNAP));
    s.fragmentShader = fh + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + cf).replace('#include <dithering_fragment>', QUANT);
  };
  m.customProgramCacheKey = () => 'p' + [o.vat ? 1 : 0, o.arr ? 1 : 0, o.key || '', o.nosnap ? 1 : 0]; return m;
}
const lambert = (o, p) => ps1(new THREE.MeshLambertMaterial({ flatShading: true, ...o }), p);

const LOAD = []; // wartet auf alle Bilder
function pixTex(src, o = {}) { const t = new THREE.Texture(), im = new Image(); t.image = im; t.magFilter = THREE.NearestFilter; t.minFilter = o.mip ? THREE.NearestMipmapLinearFilter : THREE.NearestFilter; t.generateMipmaps = !!o.mip; t.colorSpace = THREE.SRGBColorSpace; LOAD.push(new Promise(ok => { im.onload = () => { t.needsUpdate = true; ok(); }; im.onerror = ok; })); im.src = src; return t; }
const raw64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
const uv64 = s => new THREE.BufferAttribute(new Uint16Array(raw64(s)), 2, true);
function unpackMesh(d) {
  const g = new THREE.BufferGeometry(), P = new Float32Array(new Int16Array(raw64(d.p))); for (let i = 0; i < P.length; i++) P[i] /= 2000;
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(P.length).fill(.577), 3)); g.setAttribute('uv', uv64(d.uv)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(raw64(d.i)), 1));
  g.faces = { n: g.attributes.uv }; for (const k in d) if (k.startsWith('uv_')) g.faces[k.slice(3)] = uv64(d[k]); return g;
}
