// =====================================================================
//  ENGINE — math, meshes, cel-shaded WebGL2 renderer with ink outlines
// =====================================================================
const TAU = Math.PI*2;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const clamp01 = x => Math.min(1, Math.max(0, x));
const lerp = (a, b, t) => a + (b - a)*t;
const ss = (a, b, x) => { x = clamp01((x - a)/(b - a)); return x*x*(3 - 2*x); };
const add = (a, b) => [a[0]+b[0], a[1]+b[1], a[2]+b[2]];
const sub = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
const mul = (a, s) => [a[0]*s, a[1]*s, a[2]*s];
const madd = (a, b, s) => [a[0]+b[0]*s, a[1]+b[1]*s, a[2]+b[2]*s];
const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const len = a => Math.hypot(a[0], a[1], a[2]);
const dist = (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]);
const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0]/l, a[1]/l, a[2]/l]; };
const vlerp = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const proj = (v, n) => sub(v, mul(n, dot(v, n)));           // remove the n-component
const hash1 = n => { const x = Math.sin(n*127.1)*43758.5453; return x - Math.floor(x); };
const hash3 = (a, b, c) => { const x = Math.sin(a*127.1 + b*311.7 + c*74.7)*43758.5453; return x - Math.floor(x); };
function vnoise(x, y, z){
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz;
  const u = fx*fx*(3-2*fx), v = fy*fy*(3-2*fy), w = fz*fz*(3-2*fz);
  const h = (a, b, c) => hash3(ix + a, iy + b, iz + c);
  return lerp(lerp(lerp(h(0,0,0), h(1,0,0), u), lerp(h(0,1,0), h(1,1,0), u), v), lerp(lerp(h(0,0,1), h(1,0,1), u), lerp(h(0,1,1), h(1,1,1), u), v), w);
}
const fbm3 = (x, y, z) => vnoise(x, y, z)*0.5 + vnoise(x*2.03, y*2.03, z*2.03)*0.3 + vnoise(x*4.1, y*4.1, z*4.1)*0.2;
// rotate v around unit axis k by angle a
function rotAxis(v, k, a){ const c = Math.cos(a), s = Math.sin(a); return add(add(mul(v, c), mul(cross(k, v), s)), mul(k, dot(k, v)*(1 - c))); }
// orthonormal basis from up and a forward hint
function basisFrom(up, fwdHint){
  let f = proj(fwdHint, up); if(len(f) < 1e-4) f = proj(Math.abs(up[1]) < 0.9 ? [0,1,0] : [1,0,0], up);
  f = norm(f); const r = norm(cross(up, f));
  return [r, up, f];      // x = right, y = up, z = forward
}
// euler (yaw about y, pitch about x, roll about z) -> basis in local space
function euler(yaw, pitch, roll){
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  // R = Ry * Rx * Rz
  const x = [cy*cr + sy*sp*sr, cp*sr, -sy*cr + cy*sp*sr];
  const y = [-cy*sr + sy*sp*cr, cp*cr, sy*sr + cy*sp*cr];
  const z = [sy*cp, -sp, cy*cp];
  return [x, y, z];
}
const bxv = (B, v) => [B[0][0]*v[0] + B[1][0]*v[1] + B[2][0]*v[2], B[0][1]*v[0] + B[1][1]*v[1] + B[2][1]*v[2], B[0][2]*v[0] + B[1][2]*v[1] + B[2][2]*v[2]];
const bxb = (A, B) => [bxv(A, B[0]), bxv(A, B[1]), bxv(A, B[2])];
const IDB = [[1,0,0],[0,1,0],[0,0,1]];

// ---------- mat4 (column-major) ----------
function m4persp(fovy, asp, n, f){ const t = 1/Math.tan(fovy/2), o = new Float32Array(16);
  o[0] = t/asp; o[5] = t; o[10] = (f + n)/(n - f); o[11] = -1; o[14] = 2*f*n/(n - f); return o; }
function m4look(e, c, up){
  const z = norm(sub(e, c)), x = norm(cross(up, z)), y = cross(z, x), o = new Float32Array(16);
  o[0] = x[0]; o[4] = x[1]; o[8] = x[2]; o[1] = y[0]; o[5] = y[1]; o[9] = y[2]; o[2] = z[0]; o[6] = z[1]; o[10] = z[2];
  o[12] = -dot(x, e); o[13] = -dot(y, e); o[14] = -dot(z, e); o[15] = 1; return o;
}
function m4mul(a, b){ const o = new Float32Array(16);
  for(let c = 0; c < 4; c++) for(let r = 0; r < 4; r++){ let s = 0; for(let k = 0; k < 4; k++) s += a[k*4 + r]*b[c*4 + k]; o[c*4 + r] = s; } return o; }
function m4inv(m){
  const inv = new Float32Array(16), a = m;
  inv[0] = a[5]*a[10]*a[15]-a[5]*a[11]*a[14]-a[9]*a[6]*a[15]+a[9]*a[7]*a[14]+a[13]*a[6]*a[11]-a[13]*a[7]*a[10];
  inv[4] = -a[4]*a[10]*a[15]+a[4]*a[11]*a[14]+a[8]*a[6]*a[15]-a[8]*a[7]*a[14]-a[12]*a[6]*a[11]+a[12]*a[7]*a[10];
  inv[8] = a[4]*a[9]*a[15]-a[4]*a[11]*a[13]-a[8]*a[5]*a[15]+a[8]*a[7]*a[13]+a[12]*a[5]*a[11]-a[12]*a[7]*a[9];
  inv[12] = -a[4]*a[9]*a[14]+a[4]*a[10]*a[13]+a[8]*a[5]*a[14]-a[8]*a[6]*a[13]-a[12]*a[5]*a[10]+a[12]*a[6]*a[9];
  inv[1] = -a[1]*a[10]*a[15]+a[1]*a[11]*a[14]+a[9]*a[2]*a[15]-a[9]*a[3]*a[14]-a[13]*a[2]*a[11]+a[13]*a[3]*a[10];
  inv[5] = a[0]*a[10]*a[15]-a[0]*a[11]*a[14]-a[8]*a[2]*a[15]+a[8]*a[3]*a[14]+a[12]*a[2]*a[11]-a[12]*a[3]*a[10];
  inv[9] = -a[0]*a[9]*a[15]+a[0]*a[11]*a[13]+a[8]*a[1]*a[15]-a[8]*a[3]*a[13]-a[12]*a[1]*a[11]+a[12]*a[3]*a[9];
  inv[13] = a[0]*a[9]*a[14]-a[0]*a[10]*a[13]-a[8]*a[1]*a[14]+a[8]*a[2]*a[13]+a[12]*a[1]*a[10]-a[12]*a[2]*a[9];
  inv[2] = a[1]*a[6]*a[15]-a[1]*a[7]*a[14]-a[5]*a[2]*a[15]+a[5]*a[3]*a[14]+a[13]*a[2]*a[7]-a[13]*a[3]*a[6];
  inv[6] = -a[0]*a[6]*a[15]+a[0]*a[7]*a[14]+a[4]*a[2]*a[15]-a[4]*a[3]*a[14]-a[12]*a[2]*a[7]+a[12]*a[3]*a[6];
  inv[10] = a[0]*a[5]*a[15]-a[0]*a[7]*a[13]-a[4]*a[1]*a[15]+a[4]*a[3]*a[13]+a[12]*a[1]*a[7]-a[12]*a[3]*a[5];
  inv[14] = -a[0]*a[5]*a[14]+a[0]*a[6]*a[13]+a[4]*a[1]*a[14]-a[4]*a[2]*a[13]-a[12]*a[1]*a[6]+a[12]*a[2]*a[5];
  inv[3] = -a[1]*a[6]*a[11]+a[1]*a[7]*a[10]+a[5]*a[2]*a[11]-a[5]*a[3]*a[10]-a[9]*a[2]*a[7]+a[9]*a[3]*a[6];
  inv[7] = a[0]*a[6]*a[11]-a[0]*a[7]*a[10]-a[4]*a[2]*a[11]+a[4]*a[3]*a[10]+a[8]*a[2]*a[7]-a[8]*a[3]*a[6];
  inv[11] = -a[0]*a[5]*a[11]+a[0]*a[7]*a[9]+a[4]*a[1]*a[11]-a[4]*a[3]*a[9]-a[8]*a[1]*a[7]+a[8]*a[3]*a[5];
  inv[15] = a[0]*a[5]*a[10]-a[0]*a[6]*a[9]-a[4]*a[1]*a[10]+a[4]*a[2]*a[9]+a[8]*a[1]*a[6]-a[8]*a[2]*a[5];
  let det = a[0]*inv[0] + a[1]*inv[4] + a[2]*inv[8] + a[3]*inv[12]; det = 1/det;
  for(let i = 0; i < 16; i++) inv[i] *= det; return inv;
}

// ---------- GL ----------
let gl, CANVAS;
function initGL(canvas){
  CANVAS = canvas;
  gl = canvas.getContext('webgl2', {antialias: false, alpha: false, powerPreference: 'high-performance'});
  if(!gl) throw new Error('WebGL2 wird nicht unterstützt.');
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
}
function compile(vs, fs){
  const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
    if(!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p); if(!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for(let i = 0; i < n; i++){ const info = gl.getActiveUniform(p, i); u[info.name.replace('[0]', '')] = gl.getUniformLocation(p, info.name); }
  return {p, u};
}
// mesh: positions, normals, colors (Float32Array), indices
function makeMesh(pos, nor, col, idx, ext){
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const put = (data, loc, size) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0); };
  put(new Float32Array(pos), 0, 3); put(new Float32Array(nor), 1, 3);
  put(new Float32Array(col || new Array(pos.length).fill(1)), 2, 3);
  if(ext) put(new Float32Array(ext), 3, 3);
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
  const big = pos.length/3 > 65535;
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, big ? new Uint32Array(idx) : new Uint16Array(idx), gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return {vao, count: idx.length, type: big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, data: pos.length < 9000 ? {pos, nor, col, idx} : null};
}
function smoothNormals(pos, idx){
  const n = new Float32Array(pos.length);
  for(let i = 0; i < idx.length; i += 3){
    const a = idx[i]*3, b = idx[i+1]*3, c = idx[i+2]*3;
    const e1 = [pos[b]-pos[a], pos[b+1]-pos[a+1], pos[b+2]-pos[a+2]], e2 = [pos[c]-pos[a], pos[c+1]-pos[a+1], pos[c+2]-pos[a+2]];
    const f = cross(e1, e2);
    for(const k of [a, b, c]){ n[k] += f[0]; n[k+1] += f[1]; n[k+2] += f[2]; }
  }
  for(let i = 0; i < n.length; i += 3){ const l = Math.hypot(n[i], n[i+1], n[i+2]) || 1; n[i] /= l; n[i+1] /= l; n[i+2] /= l; }
  return Array.from(n);
}
// icosphere (unit)
function icoData(sub){
  const t = (1 + Math.sqrt(5))/2;
  let v = [[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]].map(norm);
  let f = [[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
  for(let s = 0; s < sub; s++){
    const cache = new Map(), nf = [];
    const mid = (a, b) => { const k = a < b ? a*1e6 + b : b*1e6 + a; if(cache.has(k)) return cache.get(k);
      v.push(norm(mul(add(v[a], v[b]), 0.5))); cache.set(k, v.length - 1); return v.length - 1; };
    for(const [a, b, c] of f){ const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); nf.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); }
    f = nf;
  }
  return {v, f};
}
const MESH = {};
function sphereMesh(sub, colorFn){
  const {v, f} = icoData(sub), pos = [], col = [];
  for(const p of v){ pos.push(...p); col.push(...(colorFn ? colorFn(p) : [1,1,1])); }
  return makeMesh(pos, pos.slice(), col, f.flat());
}
// lathe: profile [[r, y], ...] bottom to top, revolved around y
function latheMesh(prof, seg, colorFn){
  const pos = [], col = [], idx = [];
  for(let i = 0; i < prof.length; i++) for(let j = 0; j <= seg; j++){
    const a = j/seg*TAU, [r, y] = prof[i]; pos.push(Math.cos(a)*r, y, Math.sin(a)*r); col.push(...(colorFn ? colorFn(y, a) : [1,1,1]));
  }
  for(let i = 0; i < prof.length - 1; i++) for(let j = 0; j < seg; j++){
    const a = i*(seg + 1) + j, b = a + seg + 1; idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  return makeMesh(pos, smoothNormals(pos, idx), col, idx);
}
function torusMesh(R, r, seg, sides){
  const pos = [], nor = [], idx = [];
  for(let i = 0; i <= seg; i++) for(let j = 0; j <= sides; j++){
    const u = i/seg*TAU, v = j/sides*TAU, cx = Math.cos(u), sx = Math.sin(u);
    pos.push((R + r*Math.cos(v))*cx, r*Math.sin(v), (R + r*Math.cos(v))*sx); nor.push(Math.cos(v)*cx, Math.sin(v), Math.cos(v)*sx);
  }
  for(let i = 0; i < seg; i++) for(let j = 0; j < sides; j++){ const a = i*(sides + 1) + j, b = a + sides + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  return makeMesh(pos, nor, null, idx);
}
function boxMesh(){
  const pos = [], nor = [], idx = [];
  const F = [[[1,0,0],[0,1,0],[0,0,1]],[[-1,0,0],[0,1,0],[0,0,-1]],[[0,1,0],[0,0,1],[1,0,0]],[[0,-1,0],[0,0,-1],[1,0,0]],[[0,0,1],[1,0,0],[0,1,0]],[[0,0,-1],[-1,0,0],[0,1,0]]];
  for(const [n, u, w] of F){ const b = pos.length/3;
    for(const [s, t] of [[-1,-1],[1,-1],[1,1],[-1,1]]){ pos.push(n[0] + u[0]*s + w[0]*t, n[1] + u[1]*s + w[1]*t, n[2] + u[2]*s + w[2]*t); nor.push(...n); }
    const c = cross(u, w), flip = dot(c, n) < 0;
    idx.push(...(flip ? [b, b + 2, b + 1, b, b + 3, b + 2] : [b, b + 1, b + 2, b, b + 2, b + 3])); }
  return makeMesh(pos, nor, null, idx);
}
function starMesh(){
  // a plump five-pointed star, puffed up along z
  const pos = [], idx = [], N = 60, K = 7;
  const rad = a => { const k = Math.PI/5, m = ((a % (2*k)) + 2*k) % (2*k), u = Math.abs(m - k)/k; return 0.5 + 0.5*Math.pow(u, 1.35) - 0.06*Math.pow(u, 8); };
  for(const sg of [1, -1]) for(let r = 0; r <= K; r++) for(let j = 0; j < N; j++){
    const a = j/N*TAU, q = Math.sin(r/K*Math.PI/2), R0 = rad(a - Math.PI/2)*q;
    pos.push(Math.cos(a)*R0, Math.sin(a)*R0, sg*0.36*Math.pow(1 - q*q, 0.6)); }
  for(let sd = 0; sd < 2; sd++) for(let r = 0; r < K; r++) for(let j = 0; j < N; j++){
    const o = sd*(K + 1)*N, a = o + r*N + j, b = o + r*N + (j + 1) % N, c = a + N, d = b + N;
    if(sd === 0) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
  // weld normals of both rims
  const n = smoothNormals(pos, idx), o = (K + 1)*N;
  for(let j = 0; j < N; j++){ const a = (K*N + j)*3, b = (o + K*N + j)*3; const v = norm([n[a] + n[b], n[a+1] + n[b+1], n[a+2] + n[b+2]]); for(let k = 0; k < 3; k++){ n[a+k] = v[k]; n[b+k] = v[k]; } }
  return makeMesh(pos, n, null, idx);
}
function discMesh(seg){
  const pos = [0,0,0], idx = [];
  for(let j = 0; j <= seg; j++){ const a = j/seg*TAU; pos.push(Math.cos(a), 0, Math.sin(a)); }
  for(let j = 1; j <= seg; j++) idx.push(0, j + 1, j);
  const nor = []; for(let i = 0; i < pos.length/3; i++) nor.push(0, 1, 0);
  return makeMesh(pos, nor, null, idx);
}
function cylMesh(seg){ // radius 1, y 0..1, capped
  const prof = [[0, 0], [1, 0], [1, 0], [1, 1], [1, 1], [0, 1]];
  return latheMesh(prof, seg);
}
function coneMesh(seg){ return latheMesh([[0, 0], [1, 0], [1, 0], [0, 1]], seg); }

// ---------- shaders ----------
const VS_MAIN = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec3 aCol; layout(location=3) in vec3 aExt;
uniform mat4 uVP; uniform mat4 uM; uniform mat3 uN; uniform float uOutline; uniform vec3 uCam;
out vec3 vN; out vec3 vW; out vec3 vC; out vec3 vL; out vec2 vE;
void main(){
  vec4 w = uM*vec4(aPos, 1.0);
  vec3 n = normalize(uN*aNor);
  if(uOutline > 0.0){ float d = length(w.xyz - uCam); w.xyz += n*uOutline*aExt.z*clamp(d, 2.0, 400.0); }
  vE = aExt.xy;
  vN = n; vW = w.xyz; vC = aCol; vL = aPos;
  gl_Position = uVP*w;
}`;
const FS_MAIN = `#version 300 es
precision highp float;
in vec3 vN; in vec3 vW; in vec3 vC; in vec3 vL; in vec2 vE;
precision highp sampler2DShadow;
uniform sampler2DShadow uSh; uniform mat4 uSVP; uniform float uShOn; uniform vec3 uUp; uniform vec3 uAmbS; uniform vec3 uAmbG; uniform vec3 uSunC; uniform vec3 uRimC; uniform vec3 uFog; uniform float uBeat;
uniform vec3 uColor; uniform vec3 uSun; uniform vec3 uCam; uniform float uOutline; uniform float uEmis; uniform float uSpec;
uniform vec3 uInk; uniform float uAlpha; uniform float uTime; uniform float uPattern;
out vec4 o;
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }
float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7)))*43758.5453); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
vec3 hue(float h){ return clamp(abs(fract(h + vec3(0.0, 0.667, 0.333))*6.0 - 3.0) - 1.0, 0.0, 1.0); }
void main(){
  if(uOutline > 0.0){ o = vec4(uInk, 0.0); return; }
  vec3 n = normalize(vN);
  vec3 base = uColor*vC;
  // ---- planet surfaces (pattern 10+) ----
  float th = uPattern - 10.0, glint = 0.0, gloss = 0.0, nglow = 0.0; vec3 nadd = vec3(0.0);
  vec3 dir = normalize(vL); float Rr = length(vL);
  float lon = atan(dir.z, dir.x), lat = asin(clamp(dir.y, -1.0, 1.0));
  if(th > -0.5){
    float grain = vn(vL*2.2)*0.6 + vn(vL*7.0)*0.4;
    if(th < 0.5 || (th > 1.5 && th < 2.5)){            // snow (hub / snowball world)
      base *= 0.93 + 0.09*grain;
      float rp = sin(dot(vL, vec3(1.7, 2.3, 1.1)) + vn(vL*0.55)*7.0); base *= 1.0 - 0.035*smoothstep(0.55, 0.95, rp);
      if(th < 0.5 && dir.y > 0.94){                    // cobbled village square
        vec2 g = vL.xz/0.62; float rowo = mod(floor(g.y), 2.0)*0.5; vec2 cc = vec2(g.x + rowo, g.y); vec2 f = fract(cc) - 0.5;
        float stone = smoothstep(0.5, 0.36, max(abs(f.x), abs(f.y)) + 0.08*length(f));
        float k = smoothstep(0.94, 0.955, dir.y);
        vec3 sc = vec3(0.84, 0.8, 0.9)*(0.88 + 0.18*h2(floor(cc)));
        base = mix(base, mix(vec3(0.55, 0.52, 0.66), sc, stone), k);
      }
      vec3 q = floor(vL*9.0); float g = h3(q);
      glint = step(0.93, g)*smoothstep(0.35, 0.0, length(fract(vL*9.0) - 0.5))*(0.5 + 0.5*sin(uTime*3.0 + g*90.0));
    } else if(th < 1.5){                                // bowling moon: polished planks, checker caps
      float pw = 1.15/Rr; float pl = lon/pw; float pid = floor(pl);
      float seam = smoothstep(0.035, 0.0, abs(fract(pl) - 0.5) - 0.465);
      float cut = floor(lat*Rr/3.0 + h2(vec2(pid, 3.0))*3.0);
      float tint = 0.9 + 0.16*h2(vec2(pid, cut));
      float gr = 0.92 + 0.08*sin(lat*Rr*9.0 + vn(vec3(pid, lat*Rr*2.0, 1.0))*5.0);
      base = vec3(0.93, 0.68, 0.40)*tint*gr*(1.0 - 0.35*seam);
      float cap = smoothstep(1.05, 1.08, abs(lat));
      float ck = mod(floor(lon*6.0/3.14159*2.0) + floor(lat*Rr/1.6), 2.0);
      base = mix(base, ck > 0.5 ? vec3(0.92, 0.18, 0.22) : vec3(0.98, 0.95, 0.9), cap);
      float band = smoothstep(0.02, 0.0, abs(abs(lat) - 1.0) - 0.04);
      base = mix(base, vec3(1.0, 0.82, 0.25), band);
      gloss = 0.25;
    } else if(th < 3.5){                                // ice rink
      float sc = smoothstep(0.92, 1.0, sin(lon*Rr*0.9 + sin(lat*7.0 + lon*3.0)*2.5))*0.25 + smoothstep(0.96, 1.0, sin(lat*Rr*1.3 + sin(lon*5.0)*3.0))*0.2;
      base = mix(base, vec3(1.0), sc) * (0.96 + 0.06*grain);
      gloss = 1.0;
      vec3 q = floor(vL*7.0); float g = h3(q);
      glint = step(0.96, g)*smoothstep(0.3, 0.0, length(fract(vL*7.0) - 0.5))*(0.5 + 0.5*sin(uTime*4.0 + g*70.0));
    } else if(th < 4.5){                                // factory plates
      float a = lon*Rr/2.4, b = lat*Rr/2.4; vec2 cell = vec2(a, b);
      vec2 f = fract(cell); float line = smoothstep(0.045, 0.0, min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)));
      float rv = 0.0; for(int i = 0; i < 4; i++){ vec2 c = vec2(i % 2 == 0 ? 0.12 : 0.88, i < 2 ? 0.12 : 0.88); rv = max(rv, smoothstep(0.06, 0.03, length(f - c))); }
      float tone = 0.92 + 0.12*h2(floor(cell));
      base = vec3(0.6, 0.64, 0.72)*tone*(1.0 - 0.4*line) + rv*0.25;
      float hz = step(abs(lat), 0.07);
      float st = step(0.5, fract((lon*Rr + lat*Rr)*0.7));
      base = mix(base, st > 0.5 ? vec3(1.0, 0.78, 0.1) : vec3(0.12, 0.12, 0.14), hz);
      gloss = 0.4;
    } else if(th < 5.5){                                // castle bricks
      float rowH = 0.75/Rr; float row = floor(lat/rowH);
      float bw = 1.5/Rr; float off = mod(row, 2.0)*0.5;
      float bx = lon/bw + off; float bid = floor(bx);
      vec2 f = vec2(fract(bx), fract(lat/rowH));
      float mort = smoothstep(0.06, 0.0, min(min(f.x, 1.0 - f.x)*1.6, min(f.y, 1.0 - f.y)));
      float tint = 0.85 + 0.25*h2(vec2(bid, row));
      base = mix(vec3(0.42, 0.42, 0.72)*tint*(0.92 + 0.1*grain), vec3(0.2, 0.18, 0.38), mort);
    } else if(th < 6.5){                                // crystal garden: iridescent
      vec3 v = normalize(uCam - vW);
      float fr = 1.0 - max(dot(n, v), 0.0);
      base = mix(base, base*0.6 + hue(fr*0.8 + vn(vL*1.5)*0.6 + uTime*0.03)*0.42, 0.4);
      gloss = 0.35;
    } else if(th > 7.5){                                // disco planet: glowing grid + roaming light spots
      base = vec3(0.13, 0.07, 0.26)*(0.9 + 0.2*grain);
      vec2 g = vec2(lon*12.0/3.14159*1.5, lat*12.0/3.14159*1.5), fw = fwidth(g); fw.x = min(fw.x, 0.5);
      vec2 gl = abs(fract(g - 0.5) - 0.5); vec2 ln = smoothstep(fw*1.2 + 0.030, fw*0.2 + 0.018, gl), hz = smoothstep(vec2(0.24), vec2(0.0), gl);
      float cs = cos(lat); ln.x *= smoothstep(0.12, 0.35, cs); hz.x *= smoothstep(0.12, 0.35, cs);
      vec3 nc = mix(vec3(1.0, 0.12, 0.72), vec3(0.08, 0.80, 1.0), 0.5 + 0.5*sin(lat*3.0 + uTime*0.4));
      float wave = exp(-6.0*fract((lat + 1.57)/1.05 - uBeat*0.25)); 
      nadd = nc*(max(ln.x, ln.y)*(0.75 + 0.5*wave) + (hz.x + hz.y)*(0.10 + 0.16*exp(-4.0*fract(uBeat))));
      vec2 cell = floor(g); float hc = h2(cell + floor(uBeat/2.0)*3.1); if(hc > 0.90) nadd += hue(hc*37.0)*0.30*smoothstep(0.0, 0.12, min(gl.x, gl.y))*exp(-1.2*fract(uBeat/2.0));
      float a1 = uTime*0.25; vec3 dd = vec3(cos(a1)*dir.x - sin(a1)*dir.z, dir.y, sin(a1)*dir.x + cos(a1)*dir.z);
      vec2 sp = vec2(atan(dd.z, dd.x)*5.0/3.14159*2.0, dd.y*6.0); vec2 si = floor(sp); float r0 = h2(si); float sd = length((fract(sp) - 0.5)*vec2(max(cs, 0.2)*1.2, 1.0)); nadd += hue(r0 + uTime*0.05)*smoothstep(0.30, 0.18, sd)*step(0.45, r0)*0.42;
      nglow = clamp(max(ln.x, ln.y)*0.8 + 0.2*wave, 0.0, 1.0); gloss = 0.45;
    } else {                                            // tiny planetoids: pastel candy stripes
      float st = step(0.5, fract(lat*Rr*0.6 + lon*0.5));
      base *= mix(1.0, 0.85, st);
    }
  }
  // procedural patterns: 1 = knitted stripes, 2 = sparkle ice, 3 = glow pulse
  if(uPattern > 0.5 && uPattern < 1.5) base *= 0.88 + 0.12*sin(atan(vL.z, vL.x)*26.0);
  if(uPattern > 4.5 && uPattern < 5.5){                 // penguin front: heart-shaped face + belly
    if(vL.z > 0.0){ vec2 q = vec2(abs(vL.x), vL.y);
      float d1 = length((q - vec2(0.088, 1.0))/vec2(0.128, 0.142)), d2 = length((q - vec2(0.0, 0.40))/vec2(0.285, 0.345));
      float a1 = fwidth(d1), a2 = fwidth(d2);
      float m = max(smoothstep(1.0 + a1, 1.0 - a1, d1), smoothstep(1.0 + a2, 1.0 - a2, d2));
      base = mix(base, vec3(1.0, 0.985, 0.95), m);
      float ck = length((q - vec2(0.165, 0.925))/vec2(0.052, 0.036)); base = mix(base, vec3(1.0, 0.55, 0.55), 0.75*smoothstep(1.05, 0.7, ck)); }
  }
  float emis = clamp(uEmis + vE.x, 0.0, 1.0), specA = uSpec*vE.y;
  float d = dot(n, uSun);
  float sh = 1.0;
  if(uShOn > 0.5){
    vec4 q = uSVP*vec4(vW + n*0.05, 1.0); vec3 c = q.xyz*0.5 + 0.5; c.z -= 0.0012;
    if(all(greaterThan(c, vec3(0.0))) && all(lessThan(c, vec3(1.0)))){
      float px = 1.35/float(textureSize(uSh, 0).x); sh = texture(uSh, c)*0.2;
      sh += (texture(uSh, c + vec3(px, 0.4*px, 0)) + texture(uSh, c + vec3(-0.4*px, px, 0)) + texture(uSh, c + vec3(-px, -0.4*px, 0)) + texture(uSh, c + vec3(0.4*px, -px, 0)))*0.2;
      float e = max(abs(q.x), abs(q.y)); sh = mix(sh, 1.0, smoothstep(0.8, 1.0, e)); }
  }
  float cel = (smoothstep(-0.03, 0.12, d)*0.66 + smoothstep(0.38, 0.62, d)*0.34)*sh;
  vec3 v = normalize(uCam - vW), hh = normalize(uSun + v);
  float ndv = max(dot(n, v), 0.0);
  vec3 amb = mix(uAmbG, uAmbS, 0.5 + 0.5*dot(n, uUp));
  vec3 col = base*(amb + uSunC*cel);
  float sp = smoothstep(0.90, 0.97, dot(n, hh))*specA*sh;
  float rim = pow(1.0 - ndv, 3.2)*(0.55 + 0.45*dot(n, uUp));
  if(th > -0.5) col += uRimC*pow(1.0 - ndv, 2.6)*0.5; else col += uRimC*smoothstep(0.12, 0.6, rim)*0.62;
  col += vec3(1.0, 0.98, 0.94)*sp*0.5;
  if(th > -0.5){
    col += vec3(1.0, 0.98, 0.9)*glint*0.9;
    if(gloss > 0.0){ vec3 rf = reflect(-v, n); float up = dot(rf, normalize(vL));
      vec3 env = mix(uFog*1.4 + 0.12, uRimC*0.55 + 0.45, smoothstep(-0.2, 0.7, up));
      float fres = pow(1.0 - ndv, 3.0);
      col = mix(col, env, gloss*(0.10 + 0.42*fres)*(0.5 + 0.5*sh)); }
  }
  if(uPattern > 1.5 && uPattern < 2.5){ float s = step(0.988, h3(floor(vL*vec3(26.0, 26.0, 26.0)))); col += vec3(0.8)*s*(0.5 + 0.5*sin(uTime*4.0 + vL.x*50.0))*ndv; }
  if(uPattern > 2.5 && uPattern < 3.5) col += base*0.35*(0.5 + 0.5*sin(uTime*5.0));
  col += nadd;
  if(uPattern > 5.5 && uPattern < 6.5){ vec2 q = vec2(atan(vL.z, vL.x)*4.8, asin(clamp(vL.y, -1.0, 1.0))*5.0), id = floor(q), fr2 = abs(fract(q) - 0.5); float r = h2(id), tw = pow(0.5 + 0.5*sin(uTime*3.0 + r*40.0), 6.0);
    col = mix(col*(0.45 + 0.7*r) + hue(r*3.0 + uTime*0.1)*0.35 + tw*0.8, vec3(0.12, 0.1, 0.25), smoothstep(0.43, 0.48, max(fr2.x, fr2.y))); nglow = tw*0.7; }
  col = mix(col, base, emis);
  float fd = length(vW - uCam);
  col = mix(col, uFog + uRimC*0.10, smoothstep(60.0, 420.0, fd)*0.6);
  float glow = clamp(emis*1.5, 0.0, 1.0) + sp*0.3 + (uPattern > 2.5 && uPattern < 3.5 ? 0.4 : 0.0) + glint*0.7 + nglow;
  o = vec4(col, clamp(glow, 0.0, 1.0));
}`;
const VS_SKY = `#version 300 es
layout(location=0) in vec3 aPos; out vec2 vP; void main(){ vP = aPos.xy; gl_Position = vec4(aPos.xy, 0.9999, 1.0); }`;
const FS_SKY = `#version 300 es
precision highp float; in vec2 vP; uniform mat4 uIVP; uniform float uTime; uniform vec3 uA; uniform vec3 uB; uniform vec3 uC; uniform vec3 uSunD; out vec4 o;
float h(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7)))*43758.5453); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(h(i), h(i+vec3(1,0,0)), f.x), mix(h(i+vec3(0,1,0)), h(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(h(i+vec3(0,0,1)), h(i+vec3(1,0,1)), f.x), mix(h(i+vec3(0,1,1)), h(i+vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ return n3(p)*0.5 + n3(p*2.1 + 3.0)*0.28 + n3(p*4.3 + 9.0)*0.15 + n3(p*8.7)*0.07; }
vec4 stars(vec3 rd, float sc, float th, float sz){
  vec3 a = abs(rd); vec2 uv; float f; if(a.x > a.y && a.x > a.z){ uv = rd.yz/a.x; f = sign(rd.x); } else if(a.y > a.z){ uv = rd.xz/a.y; f = 2.0*sign(rd.y); } else { uv = rd.xy/a.z; f = 4.0*sign(rd.z); }
  vec2 q = uv*sc, c = floor(q); float r = h(vec3(c, f)); if(r < th) return vec4(0.0);
  vec2 off = vec2(h(vec3(c, f + 11.0)), h(vec3(c, f + 23.0)))*0.6 - 0.3, p = fract(q) - 0.5 - off;
  float k = (r - th)/(1.0 - th), s = sz*(0.5 + k), d = length(p), tw = 0.7 + 0.3*sin(uTime*(1.5 + 3.0*k) + r*900.0);
  float g = smoothstep(s, 0.0, d); if(k > 0.75) g += 0.7*(smoothstep(s*0.35, 0.0, abs(p.x))*smoothstep(s*3.0, 0.0, abs(p.y)) + smoothstep(s*0.35, 0.0, abs(p.y))*smoothstep(s*3.0, 0.0, abs(p.x)));
  vec3 c3 = mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.88, 0.7), h(vec3(c, f + 5.0)));
  return vec4(c3*g*tw, g*(k > 0.75 ? 0.7 : 0.15)); }
void main(){
  vec4 a = uIVP*vec4(vP, -1.0, 1.0), b = uIVP*vec4(vP, 1.0, 1.0);
  vec3 rd = normalize(b.xyz/b.w - a.xyz/a.w);
  vec3 wq = rd*2.2 + 0.6*vec3(n3(rd*3.0 + 4.0), n3(rd*3.0 + 8.0), n3(rd*3.0));
  float n1 = fbm(wq + vec3(0.0, uTime*0.004, 0.0)), n2 = fbm(rd*3.4 + 7.0);
  vec3 c = uA*(0.85 + 0.5*n2);
  c += uB*smoothstep(0.42, 0.85, n1)*1.15;
  c += uC*smoothstep(0.50, 0.9, n2)*(0.35 + 0.65*smoothstep(0.35, 0.7, n1));
  float bd = dot(rd, normalize(vec3(0.35, 0.8, -0.5))), dust = fbm(rd*7.0);
  float band = exp(-pow(bd*3.4, 2.0)); c += mix(uB, vec3(1.0, 0.9, 0.85), 0.45)*band*(0.10 + 0.5*smoothstep(0.35, 0.8, dust));
  vec4 st = stars(rd, 46.0, 0.80, 0.085) + stars(rd, 20.0, 0.90, 0.07) ;
  if(band > 0.05) st += stars(rd, 90.0, 0.80, 0.14)*band;
  c += st.rgb;
  // a shooting star now and then
  float cyc = floor(uTime/5.0), ft = fract(uTime/5.0)*6.0; float gl = 0.0;
  if(ft < 1.0){ vec3 s0 = normalize(vec3(h(vec3(cyc, 1, 2)) - 0.5, h(vec3(cyc, 3, 4)) - 0.2, h(vec3(cyc, 5, 6)) - 0.5)), s1 = normalize(s0 + 0.9*vec3(h(vec3(cyc, 7, 1)) - 0.5, -0.35, h(vec3(cyc, 8, 1)) - 0.5));
    vec3 hd = normalize(mix(s0, s1, ft)), tl = normalize(mix(s0, s1, max(0.0, ft - 0.28))), ab = hd - tl; float u = clamp(dot(rd - tl, ab)/max(dot(ab, ab), 1e-5), 0.0, 1.0);
    gl = smoothstep(0.007*u, 0.0, length(rd - tl - ab*u))*u*sin(ft*3.1416); c += vec3(0.9, 0.95, 1.0)*gl; }
  float sd = dot(rd, uSunD), disc = smoothstep(0.9988, 0.9992, sd);
  c += vec3(1.0, 0.82, 0.55)*(pow(max(sd, 0.0), 90.0)*0.7 + pow(max(sd, 0.0), 9.0)*0.16) + vec3(1.0, 0.96, 0.86)*disc;
  o = vec4(c, clamp(disc + st.a + gl, 0.0, 1.0));
}`;
const VS_DEP = `#version 300 es
layout(location=0) in vec3 aPos; uniform mat4 uVP; uniform mat4 uM; void main(){ gl_Position = uVP*uM*vec4(aPos, 1.0); }`;
const FS_DEP = `#version 300 es
precision mediump float; void main(){}`;
const VS_ATM = `#version 300 es
layout(location=0) in vec3 aPos; uniform mat4 uVP; uniform vec4 uP; out vec3 vW; void main(){ vW = uP.xyz + aPos*uP.w*1.01; gl_Position = uVP*vec4(vW, 1.0); }`;
const FS_ATM = `#version 300 es
precision highp float; in vec3 vW; uniform vec4 uP; uniform float uR; uniform vec3 uCam; uniform vec3 uC; uniform vec3 uSun; out vec4 o;
void main(){ vec3 rd = normalize(vW - uCam), oc = uP.xyz - uCam; float t = max(dot(oc, rd), 0.0); vec3 cp = uCam + rd*t - uP.xyz; float b = length(cp);
  float k = clamp((b - uR)/(uP.w - uR), 0.0, 1.0); float g = pow(1.0 - k, 2.6);
  float l = 0.45 + 0.55*smoothstep(-0.5, 0.6, dot(cp/max(b, 1e-3), uSun));
  o = vec4(mix(uC, vec3(1.0), 0.25*g*g)*g*l*0.85, 1.0); }`;
const VS_SH = `#version 300 es
layout(location=0) in vec3 aPos; uniform mat4 uVP; uniform mat4 uM; out vec2 vR;
void main(){ vR = aPos.xz; gl_Position = uVP*uM*vec4(aPos, 1.0); }`;
const FS_SH = `#version 300 es
precision highp float; in vec2 vR; uniform float uAlpha; out vec4 o;
void main(){ float r = length(vR); o = vec4(0.02, 0.03, 0.12, uAlpha*smoothstep(1.0, 0.55, r)); }`;
const VS_PT = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec4 aCol; layout(location=2) in float aSize;
uniform mat4 uVP; uniform float uH; out vec4 vC;
void main(){ vec4 p = uVP*vec4(aPos, 1.0); gl_PointSize = aSize*uH/max(p.w, 0.1); p.z -= aSize*0.5*p.z/max(p.w, 0.1)*0.02 + aSize*0.012; gl_Position = p; vC = aCol; }`;
const FS_PT = `#version 300 es
precision highp float; in vec4 vC; out vec4 o;
void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d)*2.0; if(r > 1.0) discard;
  float a = smoothstep(1.0, 0.3, r); o = vec4(vC.rgb + (1.0 - r)*0.4, vC.a*a); }`;
const FS_PUFF = `#version 300 es
precision highp float; in vec4 vC; out vec4 o;
void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d)*2.0; if(r > 1.0) discard;
  float l = smoothstep(-0.5, 0.35, -d.y - d.x*0.4); o = vec4(vC.rgb*mix(vec3(0.70, 0.76, 0.95), vec3(1.0), l), vC.a*smoothstep(1.0, 0.86, r)); }`;


// ---------- post-processing: MSAA scene -> bloom -> grade ----------
const VS_FS = `#version 300 es
layout(location=0) in vec3 aPos; out vec2 vUV; void main(){ vUV = aPos.xy*0.5 + 0.5; gl_Position = vec4(aPos.xy, 0.0, 1.0); }`;
const FS_BRIGHT = `#version 300 es
precision highp float; in vec2 vUV; uniform sampler2D uT; out vec4 o;
void main(){ vec4 c = texture(uT, vUV); o = vec4(c.rgb*c.a*1.25, 1.0); }`;
const FS_BLUR = `#version 300 es
precision highp float; in vec2 vUV; uniform sampler2D uT; uniform vec2 uD; out vec4 o;
void main(){ vec3 c = texture(uT, vUV).rgb*0.227;
  c += (texture(uT, vUV + uD*1.384).rgb + texture(uT, vUV - uD*1.384).rgb)*0.316;
  c += (texture(uT, vUV + uD*3.23).rgb + texture(uT, vUV - uD*3.23).rgb)*0.07; o = vec4(c, 1.0); }`;
const FS_COMP = `#version 300 es
precision highp float; in vec2 vUV; uniform sampler2D uT; uniform sampler2D uB; uniform float uBloom; uniform float uTime; uniform float uFlash; uniform float uWarp; out vec4 o;
void main(){
  vec3 c = texture(uT, vUV).rgb + texture(uB, vUV).rgb*uBloom;
  // gentle grade: a touch more saturation and warmth in the highlights
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l), c, 1.12);
  vec3 hi = max(c - 0.78, 0.0); c = min(c, vec3(0.78)) + 0.22*(1.0 - exp(-hi/0.22));
  c = mix(c, c*c*(3.0 - 2.0*c), 0.28);
  vec2 q = vUV - 0.5; c *= 1.0 - dot(q, q)*0.42;
  if(uWarp > 0.001){ float a = atan(q.y, q.x)*18.0, rr = length(q); float id = floor(a), rn = fract(sin(id*91.7)*4375.5), ph = fract(rn*7.0 + uTime*(2.0 + rn*2.0));
    float ln = smoothstep(0.5, 0.0, abs(fract(a) - 0.5)*2.6)*step(0.45, rn)*smoothstep(0.16, 0.6, rr)*smoothstep(0.35, 0.0, abs(rr - ph*0.9)); c += vec3(0.75, 0.88, 1.0)*ln*uWarp; }
  c = mix(c, vec3(1.0), uFlash);
  o = vec4(c, 1.0);
}`;
const POST = {on: true, w: 0, h: 0};
function initPost(){
  POST.bright = compile(VS_FS, FS_BRIGHT); POST.blur = compile(VS_FS, FS_BLUR); POST.comp = compile(VS_FS, FS_COMP);
  POST.samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) || 0);
}
function mkTex(w, h){ const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  return {t, f, w, h}; }
function sizePost(w, h){
  if(POST.w === w && POST.h === h) return;
  POST.w = w; POST.h = h;
  const del = o => { if(o){ gl.deleteTexture(o.t); gl.deleteFramebuffer(o.f); } };
  del(POST.res); del(POST.b1); del(POST.b2);
  if(POST.ms){ gl.deleteFramebuffer(POST.ms); gl.deleteRenderbuffer(POST.msC); gl.deleteRenderbuffer(POST.msD); }
  POST.ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, POST.ms);
  POST.msC = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, POST.msC);
  if(POST.samples > 0) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, POST.samples, gl.RGBA8, w, h); else gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, w, h);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, POST.msC);
  POST.msD = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, POST.msD);
  if(POST.samples > 0) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, POST.samples, gl.DEPTH_COMPONENT24, w, h); else gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, POST.msD);
  POST.res = mkTex(w, h); POST.b1 = mkTex(Math.max(1, w >> 2), Math.max(1, h >> 2)); POST.b2 = mkTex(Math.max(1, w >> 2), Math.max(1, h >> 2));
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
function fsPass(prog, target, w, h, tex, extra){
  gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.f : null); gl.viewport(0, 0, w, h);
  gl.useProgram(prog.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(prog.u.uT, 0);
  if(extra) extra(prog.u);
  gl.bindVertexArray(R.skyVao); gl.drawArrays(gl.TRIANGLES, 0, 3);
}
function postBegin(){
  if(!POST.on){ gl.bindFramebuffer(gl.FRAMEBUFFER, null); return; }
  sizePost(R.w, R.h); gl.bindFramebuffer(gl.FRAMEBUFFER, POST.ms);
}
function postEnd(){
  if(!POST.on) return;
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, POST.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, POST.res.f);
  gl.blitFramebuffer(0, 0, R.w, R.h, 0, 0, R.w, R.h, gl.COLOR_BUFFER_BIT, gl.LINEAR);
  const bw = POST.b1.w, bh = POST.b1.h;
  fsPass(POST.bright, POST.b1, bw, bh, POST.res.t);
  for(let i = 0; i < 2; i++){
    fsPass(POST.blur, POST.b2, bw, bh, POST.b1.t, u => gl.uniform2f(u.uD, (1 + i)/bw, 0));
    fsPass(POST.blur, POST.b1, bw, bh, POST.b2.t, u => gl.uniform2f(u.uD, 0, (1 + i)/bh));
  }
  fsPass(POST.comp, null, R.w, R.h, POST.res.t, u => { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, POST.b1.t); gl.uniform1i(u.uB, 1);
    gl.uniform1f(u.uBloom, 0.8); gl.uniform1f(u.uWarp, R.warp || 0); gl.uniform1f(u.uTime, R.time); gl.uniform1f(u.uFlash, R.flash || 0); gl.activeTexture(gl.TEXTURE0); });
  gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
}

// ---------- renderer ----------
const PALS = {
  hub:    {a: [0.035, 0.07, 0.20], b: [0.12, 0.30, 0.62], c: [0.42, 0.20, 0.62], rim: [0.45, 0.78, 1.0], ambS: [0.56, 0.68, 0.94], ambG: [0.34, 0.38, 0.62], sun: [0.52, 0.44, 0.30]},
  bowl:   {a: [0.13, 0.045, 0.13], b: [0.62, 0.22, 0.26], c: [0.62, 0.40, 0.12], rim: [1.0, 0.66, 0.42], ambS: [0.70, 0.54, 0.62], ambG: [0.42, 0.28, 0.42], sun: [0.52, 0.44, 0.30]},
  snow:   {a: [0.055, 0.05, 0.19], b: [0.30, 0.20, 0.66], c: [0.14, 0.62, 0.58], rim: [0.72, 0.66, 1.0], ambS: [0.62, 0.62, 0.94], ambG: [0.38, 0.34, 0.62], sun: [0.50, 0.42, 0.34]},
  slide:  {a: [0.015, 0.09, 0.19], b: [0.06, 0.46, 0.60], c: [0.22, 0.30, 0.72], rim: [0.45, 1.0, 0.98], ambS: [0.50, 0.74, 0.90], ambG: [0.26, 0.42, 0.62], sun: [0.52, 0.46, 0.34]},
  fact:   {a: [0.11, 0.075, 0.09], b: [0.52, 0.32, 0.14], c: [0.18, 0.34, 0.44], rim: [1.0, 0.80, 0.45], ambS: [0.64, 0.60, 0.64], ambG: [0.36, 0.32, 0.42], sun: [0.54, 0.44, 0.28]},
  castle: {a: [0.09, 0.02, 0.10], b: [0.52, 0.07, 0.24], c: [0.36, 0.14, 0.62], rim: [1.0, 0.42, 0.66], ambS: [0.60, 0.48, 0.80], ambG: [0.38, 0.22, 0.48], sun: [0.52, 0.38, 0.34]},
  garden: {a: [0.10, 0.035, 0.17], b: [0.42, 0.15, 0.46], c: [0.16, 0.34, 0.70], rim: [0.95, 0.62, 0.98], ambS: [0.60, 0.50, 0.86], ambG: [0.38, 0.26, 0.56], sun: [0.48, 0.42, 0.34]},
  neon:   {a: [0.03, 0.01, 0.09], b: [0.52, 0.05, 0.50], c: [0.04, 0.38, 0.62], rim: [1.0, 0.25, 0.85], ambS: [0.46, 0.34, 0.74], ambG: [0.24, 0.12, 0.44], sun: [0.40, 0.34, 0.44]}
};
const palOf = P => PALS[P.pal || (P.group === 'garden' ? 'garden' : P.id)] || PALS.hub;
const WSUN = norm([0.5, 0.75, 0.42]);
function initShadow(n){ if(R.shT){ gl.deleteTexture(R.shT); gl.deleteFramebuffer(R.shF); }
  R.shN = n; R.shT = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, R.shT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, n, n, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
  for(const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  R.shF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, R.shF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, R.shT, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
// one draw call for a whole prop: record its parts once, bake them into a single mesh with per-vertex material
const BAKED = new Map();
function baked(key, fn){ let m = BAKED.get(key); if(m) return m; const keep = DQ, kc = R.ptCount; DQ = []; fn(); const l = DQ; DQ = keep; R.ptCount = kc;
  const pos = [], nor = [], col = [], ext = [], idx = []; for(const d of l){ const g = d.mesh.data, b = pos.length/3, o = d.o;
    for(let i = 0; i < g.pos.length; i += 3){ const p = add(d.p, bxv(d.B, [g.pos[i]*d.s[0], g.pos[i+1]*d.s[1], g.pos[i+2]*d.s[2]])), n = norm(bxv(d.B, [g.nor[i]/d.s[0], g.nor[i+1]/d.s[1], g.nor[i+2]/d.s[2]]));
      pos.push(...p); nor.push(...n); for(let k = 0; k < 3; k++) col.push(d.c[k]*(g.col ? g.col[i+k] : 1)); ext.push(o.emis || 0, o.spec === undefined ? 0.6 : o.spec, o.noOutline ? 0 : 1); }
    for(const q of g.idx) idx.push(q + b); }
  m = makeMesh(pos, nor, col, idx, ext); let r = 0; for(let i = 0; i < pos.length; i += 3) r = Math.max(r, Math.hypot(pos[i], pos[i+1], pos[i+2])); m.rad = r; m.data = null; BAKED.set(key, m); return m; }
const Y = [0, 1, 0];
const R = {
  pal: null, shOn: true, pfData: new Float32Array(8*1200), pfCount: 0, warp: 0,
  prog: null, sky: null, sh: null, pt: null, vp: null, ivp: null, cam: [0,0,0], sun: [0,1,0], time: 0, w: 1, h: 1,
  ptBuf: null, ptVao: null, ptData: new Float32Array(8*4000), ptCount: 0, ink: [0.05, 0.06, 0.16], outlineScale: 1
};
function initRenderer(){
  R.prog = compile(VS_MAIN, FS_MAIN); R.sky = compile(VS_SKY, FS_SKY); R.sh = compile(VS_SH, FS_SH); R.pt = compile(VS_PT, FS_PT); R.puff = compile(VS_PT, FS_PUFF); R.dep = compile(VS_DEP, FS_DEP); R.atm = compile(VS_ATM, FS_ATM); gl.vertexAttrib3f(3, 0, 1, 1); initShadow(2048);
  MESH.sphere = sphereMesh(3); MESH.lowsphere = sphereMesh(2); MESH.box = boxMesh(); MESH.cyl = cylMesh(24); MESH.cone = coneMesh(24);
  MESH.torus = torusMesh(1, 0.25, 40, 12); MESH.thintorus = torusMesh(1, 0.08, 48, 8); MESH.star = starMesh(); MESH.disc = discMesh(32);
  MESH.hemi = latheMesh(Array.from({length: 13}, (_, i) => { const a = i/12*Math.PI/2; return [Math.cos(a), Math.sin(a)]; }).concat([[0, 1]]), 32);
  // a bowling pin
  const pinProf = [[0,0],[0.19,0],[0.21,0.04],[0.29,0.22],[0.31,0.33],[0.28,0.47],[0.18,0.62],[0.13,0.7],[0.12,0.76],[0.14,0.84],[0.16,0.92],[0.14,1.0],[0.08,1.06],[0,1.08]];
  MESH.pin = latheMesh(pinProf, 24, y => (y > 0.66 && y < 0.7) || (y > 0.73 && y < 0.76) ? [1, 0.25, 0.25] : [1, 1, 1]);
  MESH.icepin = latheMesh(pinProf, 24, y => (y > 0.66 && y < 0.7) || (y > 0.73 && y < 0.76) ? [1.25, 1.25, 1.25] : [1, 1, 1]);
  { // Pino: one smooth pear-shaped body, a tapered flipper
    const kn = [[0.0, 0.015], [0.15, 0.02], [0.255, 0.06], [0.33, 0.16], [0.37, 0.30], [0.365, 0.44], [0.325, 0.58], [0.272, 0.70], [0.248, 0.78], [0.258, 0.87], [0.272, 0.97], [0.262, 1.07], [0.21, 1.165], [0.12, 1.225], [0.0, 1.245]], pr = [];
    for(let i = 0; i < kn.length - 1; i++) for(let k = 0; k < 3; k++){ const u = k/3, a = kn[Math.max(0, i - 1)], b = kn[i], c = kn[i + 1], d = kn[Math.min(kn.length - 1, i + 2)];
      pr.push([0, 1].map(j => 0.5*(2*b[j] + (c[j] - a[j])*u + (2*a[j] - 5*b[j] + 4*c[j] - d[j])*u*u + (3*b[j] - a[j] - 3*c[j] + d[j])*u*u*u)).map((v, j) => j ? v : Math.max(0, v))); }
    pr.push([0, 1.245]); MESH.pino = latheMesh(pr, 40);
    const {v, f} = icoData(3), pos = []; for(const p of v){ const y = p[1], w = 0.62 + 0.38*Math.sin(clamp01((1 - y)/2)*Math.PI*0.62 + 0.55); pos.push(p[0]*0.058*w + (y < 0 ? y*y*0.05 : 0), y*0.275 - 0.225, p[2]*0.15*w - (1 - y)*0.02); }
    const ix = f.flat(); MESH.flip = makeMesh(pos, smoothNormals(pos, ix), null, ix); }
  MESH.beanie = latheMesh(Array.from({length: 10}, (_, i) => { const a = i/9*Math.PI/2; return [Math.cos(a)*1.0, Math.sin(a)*0.95]; }).concat([[0, 0.95]]), 28,
    y => y > 0.32 && y < 0.5 ? [0.85, 0.12, 0.1] : [1, 1, 1]);
  const sq = gl.createVertexArray(); gl.bindVertexArray(sq); const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,0, 3,-1,0, -1,3,0]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  R.skyVao = sq;
  initPost();
  R.ptVao = gl.createVertexArray(); gl.bindVertexArray(R.ptVao); R.ptBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, R.ptBuf);
  gl.bufferData(gl.ARRAY_BUFFER, R.ptData.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 12);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 32, 28);
  gl.bindVertexArray(null);
}
// draw queue
let DQ = [], SQ = [];
// item: mesh, B (basis), p (pos), s (scale vec3), c (color), o (opts)
const NOO = {};
function draw(mesh, B, p, s, c, o){ DQ.push({mesh, B, p, s, c, o: o || NOO}); }
function drawBaked(m, B, p, s, o){ draw(m, B, p, [s, s, s], WHITE3, o ? Object.assign({spec: 1, rad: m.rad}, o) : (m.opt || (m.opt = {spec: 1, rad: m.rad}))); }
const WHITE3 = [1, 1, 1];
function shadow(p, up, r, a){ SQ.push({p, up, r, a}); }
// region colours drift from one mood to the next
function setPal(p, k){ if(!R.pal || k >= 1){ R.pal = {}; for(const n in p) R.pal[n] = p[n].slice(); return; } for(const n in p) R.pal[n] = vlerp(R.pal[n], p[n], k); }
function beginFrame(cam, tgt, up, fov, o){
  o = o || {}; DQ = []; SQ = []; R.ptCount = 0; R.pfCount = 0; if(!R.pal) setPal(PALS.hub, 1);
  const w = CANVAS.width, h = CANVAS.height; R.w = w; R.h = h;
  const P = m4persp(fov, w/h, 0.15, 2000), Vw = m4look(cam, tgt, up);
  R.vp = m4mul(P, Vw); R.ivp = m4inv(R.vp); R.cam = cam;
  const f = norm(sub(tgt, cam)), r = norm(cross(f, up)), u = cross(r, f);
  const lu = o.up || up; R.up = lu; R.sun = norm(add(mul(lu, 0.72), mul(proj(WSUN, lu), 0.95)));
  R.shC = o.center || tgt; R.shE = o.ext || 22;
  R.camF = f; R.camR = r; R.camU = u;
}
function modelMat(B, p, s){
  const m = new Float32Array(16);
  for(let i = 0; i < 3; i++){ m[i] = B[0][i]*s[0]; m[4 + i] = B[1][i]*s[1]; m[8 + i] = B[2][i]*s[2]; }
  m[12] = p[0]; m[13] = p[1]; m[14] = p[2]; m[15] = 1; return m;
}
function normalMat(B, s){
  const n = new Float32Array(9);
  for(let i = 0; i < 3; i++){ n[i] = B[0][i]/s[0]; n[3 + i] = B[1][i]/s[1]; n[6 + i] = B[2][i]/s[2]; }
  return n;
}
function shadowPass(){
  const n = R.shN, E = R.shE, L = R.sun, lx = norm(cross(Math.abs(L[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], L)), ly = cross(L, lx), D = 45, c = R.shC;
  const m = new Float32Array(16); for(let i = 0; i < 3; i++){ m[i*4] = lx[i]/E; m[i*4+1] = ly[i]/E; m[i*4+2] = -L[i]/D; } m[12] = -dot(lx, c)/E; m[13] = -dot(ly, c)/E; m[14] = dot(L, c)/D; m[15] = 1; R.svp = m;
  gl.bindFramebuffer(gl.FRAMEBUFFER, R.shF); gl.viewport(0, 0, n, n); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(R.dep.p); gl.uniformMatrix4fv(R.dep.u.uVP, false, m);
  gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); gl.disable(gl.CULL_FACE); let last = null;
  for(const d of DQ){ const o = d.o; if(o.noOutline || o.noShadow || (o.pat || 0) >= 10 || (o.emis || 0) > 0.55) continue;
    const rad = Math.max(d.s[0], d.s[1], d.s[2])*(o.rad || 1.2), r = sub(d.p, c); if(Math.abs(dot(r, lx)) > E + rad || Math.abs(dot(r, ly)) > E + rad || Math.abs(dot(r, L)) > D) continue;
    if(d.mesh !== last){ gl.bindVertexArray(d.mesh.vao); last = d.mesh; }
    gl.uniformMatrix4fv(R.dep.u.uM, false, d.M || (d.M = modelMat(d.B, d.p, d.s))); gl.drawElements(gl.TRIANGLES, d.mesh.count, d.mesh.type, 0); }
  gl.enable(gl.CULL_FACE); gl.disable(gl.POLYGON_OFFSET_FILL);
}
function endFrame(){
  if(R.shOn) shadowPass();
  const pal = R.pal;
  postBegin();
  gl.viewport(0, 0, R.w, R.h);
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  // sky
  gl.useProgram(R.sky.p); gl.depthMask(false); gl.disable(gl.DEPTH_TEST);
  gl.uniformMatrix4fv(R.sky.u.uIVP, false, R.ivp); gl.uniform1f(R.sky.u.uTime, R.time);
  gl.uniform3fv(R.sky.u.uA, pal.a); gl.uniform3fv(R.sky.u.uB, pal.b); gl.uniform3fv(R.sky.u.uC, pal.c); gl.uniform3fv(R.sky.u.uSunD, WSUN);
  gl.bindVertexArray(R.skyVao); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
  // opaque, then the ink outlines (back faces pushed out)
  const P = R.prog, U = P.u; gl.useProgram(P.p);
  gl.uniformMatrix4fv(U.uVP, false, R.vp); gl.uniform3fv(U.uCam, R.cam); gl.uniform3fv(U.uSun, R.sun); gl.uniform1f(U.uTime, R.time);
  gl.uniform1f(U.uBeat, R.beat || 0); gl.uniform3fv(U.uInk, R.ink); gl.uniform3fv(U.uUp, R.up); gl.uniform3fv(U.uAmbS, pal.ambS); gl.uniform3fv(U.uAmbG, pal.ambG); gl.uniform3fv(U.uSunC, pal.sun); gl.uniform3fv(U.uRimC, pal.rim); gl.uniform3fv(U.uFog, pal.a);
  gl.uniform1f(U.uShOn, R.shOn ? 1 : 0); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, R.shT); gl.uniform1i(U.uSh, 2); gl.activeTexture(gl.TEXTURE0); if(R.svp) gl.uniformMatrix4fv(U.uSVP, false, R.svp);
  const cam = R.cam, cf = R.camF;
  for(const pass of [0, 1]){
    gl.cullFace(pass ? gl.FRONT : gl.BACK);
    let lastMesh = null;
    for(const d of DQ){
      if(pass === 1 && d.o.noOutline) continue;
      // cull far things behind the camera
      const rel = sub(d.p, cam), dd = len(rel), rad = Math.max(d.s[0], d.s[1], d.s[2])*(d.o.rad || 1.2);
      if(dot(rel, cf) < -rad && dd > rad) continue;
      // hidden behind the planet we stand on?
      if(R.occ && rad < R.occ.r*0.5){ const o = R.occ, oc = sub(o.c, cam), tca = dot(oc, rel)/dd;
        if(tca > 0 && tca < dd - rad){ const d2 = dot(oc, oc) - tca*tca, rr = o.r*0.985 - rad; if(rr > 0 && d2 < rr*rr) continue; } }
      if(pass === 1 && dd > (d.o.inkFar || 140)) continue;
      if(d.mesh !== lastMesh){ gl.bindVertexArray(d.mesh.vao); lastMesh = d.mesh; }
      gl.uniformMatrix4fv(U.uM, false, d.M || (d.M = modelMat(d.B, d.p, d.s)));
      gl.uniformMatrix3fv(U.uN, false, normalMat(d.B, d.s));
      gl.uniform1f(U.uOutline, pass ? (d.o.ink || 0.0045)*R.outlineScale : 0);
      if(pass === 0){
        gl.uniform3fv(U.uColor, d.c); gl.uniform1f(U.uEmis, d.o.emis || 0); gl.uniform1f(U.uSpec, d.o.spec === undefined ? 0.6 : d.o.spec);
        gl.uniform1f(U.uAlpha, 1); gl.uniform1f(U.uPattern, d.o.pat || 0);
      }
      gl.drawElements(gl.TRIANGLES, d.mesh.count, d.mesh.type, 0);
    }
  }
  // glowing air around every planet
  if(R.atmos){ gl.useProgram(R.atm.p); gl.uniformMatrix4fv(R.atm.u.uVP, false, R.vp); gl.uniform3fv(R.atm.u.uCam, cam); gl.uniform3fv(R.atm.u.uSun, R.sun); gl.cullFace(gl.FRONT); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); gl.depthMask(false);
    gl.bindVertexArray(MESH.sphere.vao); for(const a of R.atmos){ gl.uniform4f(R.atm.u.uP, a.c[0], a.c[1], a.c[2], a.r*(a.k || 1.22)); gl.uniform1f(R.atm.u.uR, a.r*0.985); const ia = len(sub(cam, a.c)) < a.r*(a.k || 1.22) ? 0.7 : 1; gl.uniform3fv(R.atm.u.uC, mul(a.col, ia*(a.r < 7 && a.r > 1.5 && RUNNING ? 0.45 : 0.9))); gl.drawElements(gl.TRIANGLES, MESH.sphere.count, MESH.sphere.type, 0); }
    gl.depthMask(true); gl.disable(gl.BLEND); }
  gl.cullFace(gl.BACK);
  // blob shadows
  gl.useProgram(R.sh.p); gl.uniformMatrix4fv(R.sh.u.uVP, false, R.vp);
  gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false);
  gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -4);
  gl.bindVertexArray(MESH.disc.vao);
  for(const s of SQ){
    const B = basisFrom(s.up, [0, 0, 1]);
    gl.uniformMatrix4fv(R.sh.u.uM, false, modelMat(B, madd(s.p, s.up, 0.03), [s.r, 1, s.r]));
    gl.uniform1f(R.sh.u.uAlpha, s.a); gl.drawElements(gl.TRIANGLES, MESH.disc.count, MESH.disc.type, 0);
  }
  gl.disable(gl.POLYGON_OFFSET_FILL);
  if(R.pfCount){
    gl.useProgram(R.puff.p); gl.uniformMatrix4fv(R.puff.u.uVP, false, R.vp); gl.uniform1f(R.puff.u.uH, R.h*0.9); gl.bindVertexArray(R.ptVao); gl.bindBuffer(gl.ARRAY_BUFFER, R.ptBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, R.pfData.subarray(0, R.pfCount*8)); gl.drawArrays(gl.POINTS, 0, R.pfCount); }
  // particles
  if(R.ptCount){
    gl.useProgram(R.pt.p); gl.uniformMatrix4fv(R.pt.u.uVP, false, R.vp); gl.uniform1f(R.pt.u.uH, R.h*0.9);
    gl.bindVertexArray(R.ptVao); gl.bindBuffer(gl.ARRAY_BUFFER, R.ptBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, R.ptData.subarray(0, R.ptCount*8));
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE); gl.drawArrays(gl.POINTS, 0, R.ptCount);
  }
  gl.depthMask(true); gl.disable(gl.BLEND);
  postEnd();
  gl.bindVertexArray(null);
}
function puffPt(p, c, a, size){ if(R.pfCount >= 1200) return; R.pfData.set([p[0], p[1], p[2], c[0], c[1], c[2], a, size], R.pfCount*8); R.pfCount++; }
function point(p, c, a, size){
  if(R.ptCount >= 4000) return;
  const k = R.ptCount*8; R.ptData.set([p[0], p[1], p[2], c[0], c[1], c[2], a, size], k); R.ptCount++;
}
// project a world point to screen (pixels) — for UI markers
function toScreen(p){
  const m = R.vp, x = m[0]*p[0] + m[4]*p[1] + m[8]*p[2] + m[12], y = m[1]*p[0] + m[5]*p[1] + m[9]*p[2] + m[13], w = m[3]*p[0] + m[7]*p[1] + m[11]*p[2] + m[15];
  if(w <= 0.01) return null;
  return [(x/w*0.5 + 0.5), (1 - (y/w*0.5 + 0.5)), w];
}

// =====================================================================
//  MODELS — characters & props built from primitives (local units, y up, z forward)
// =====================================================================
const COL = {
  black: [0.085, 0.12, 0.25], white: [0.97, 0.97, 0.95], orange: [1.0, 0.55, 0.1], yellow: [1.0, 0.8, 0.15], red: [0.88, 0.15, 0.12],
  ice: [0.62, 0.86, 0.98], deepice: [0.3, 0.62, 0.9], snow: [0.93, 0.96, 1.0], gold: [1.0, 0.78, 0.2], purple: [0.45, 0.15, 0.7],
  seal: [0.5, 0.53, 0.6], sealbelly: [0.82, 0.8, 0.76], wood: [0.55, 0.35, 0.18], grey: [0.55, 0.6, 0.7]
};
// draw a part relative to a root frame
function part(root, mesh, lp, ls, color, lB, opts){
  const sc = root.s || 1;
  const p = add(root.p, bxv(root.B, mul(lp, sc)));
  const B = lB ? bxb(root.B, lB) : root.B;
  draw(mesh, B, p, mul(ls, sc), color, opts);
}
// a hanging limb: pivot, rotation about local z (outward) and x (forward swing)
function limbB(side, out, fwd){ return bxb(euler(0, fwd, side*out), IDB); }

// ---------- Pino (and every other penguin) ----------
// a: {walk, flip:[l,r] outward angles, swing, beak, blink, look:[x,y], pitch, roll, squash, spin, beanie:[c1,c2,pom], chick}
function drawPenguin(root, a){
  a = a || {};
  const sq = a.squash || 1, sx = 1/Math.sqrt(sq);
  // whole-body lean
  const lean = euler(a.spin || 0, a.pitch || 0, a.roll || 0);
  const r = {p: root.p, B: bxb(root.B, lean), s: root.s || 1};
  const body = {p: r.p, B: r.B, s: r.s};
  const bc = a.bodyCol || COL.black;
  // squash: scale y about the feet, widen x/z
  const P = (x, y, z) => [x*sx, y*sq, z*sx];
  const S = (x, y, z) => [x*sx, y*sq, z*sx];
  part(body, MESH.pino, P(0, 0, 0), S(1, 1, 0.94), bc, null, {spec: 0.55, pat: 5, ink: 0.0055});
  // eyes: big glossy ovals
  const bl = clamp01(a.blink || 0), lk = a.look || [0, 0];
  for(const sd of [-1, 1]){
    part(body, MESH.sphere, P(sd*0.09 + lk[0]*0.012, 1.02 + lk[1]*0.012, 0.226), S(0.04, 0.062*(1 - 0.86*bl), 0.026), [0.03, 0.03, 0.07], euler(sd*0.3, 0, 0), {noOutline: true, spec: 0});
    if(bl < 0.6) part(body, MESH.lowsphere, P(sd*0.09 - 0.012 + lk[0]*0.02, 1.046 + lk[1]*0.02, 0.248), S(0.015, 0.02, 0.01), WHITE3, null, {noOutline: true, emis: 0.7});
    if(a.brow !== undefined){ const br = a.brow;
      part(body, MESH.box, P(sd*0.09, 1.13, 0.22), S(0.05, 0.012, 0.012), [0.03, 0.03, 0.07], euler(0, 0, sd*br*0.5), {noOutline: true}); }
  }
  // beak (upper + lower that can open)
  const bo = a.beak || 0;
  part(body, MESH.cone, P(0, 0.965, 0.215), S(0.072, 0.17, 0.05), COL.orange, euler(0, Math.PI/2 - 0.05, 0), {spec: 0.9});
  part(body, MESH.cone, P(0, 0.94, 0.21), S(0.056, 0.135, 0.032), [0.95, 0.45, 0.08], euler(0, Math.PI/2 + 0.15 + bo*0.6, 0), {spec: 0.6});
  // feet
  const w = a.walk || 0;
  for(const sd of [-1, 1]){
    const lift = Math.max(0, Math.sin(w*TAU*(sd > 0 ? 1 : -1)))*0.12*(a.walkAmp || 1);
    part(body, MESH.sphere, P(sd*0.14, 0.04 + lift, 0.1 + lift*0.4), S(0.11, 0.045, 0.17), COL.orange, null, {spec: 0.5});
  }
  // flippers
  const fl = a.flip || [0.15, 0.15], swing = a.swing || 0;
  for(const sd of [-1, 1]){
    const ang = sd < 0 ? fl[0] : fl[1], sw = swing*sd;
    const B = euler(0, sw, sd*(0.12 + ang));
    const piv = P(sd*0.27, 0.72, 0);
    part(body, MESH.flip, piv, [1, 1, 1], a.flipCol || bc, B, {spec: 0.5, rad: 0.6});
  }
  // knitted scarf
  const sc = a.scarf || (a.beanie ? a.beanie[1] : COL.red);
  if(!a.noScarf){ part(body, MESH.torus, P(0, 0.785, 0), [0.238*sx, 0.27, 0.228*sx], sc, euler(0, 0.06, 0), {pat: 1, spec: 0.05});
    if(a.tail){ const T = a.tail; for(let i = 0; i < T.length - 1; i++){ const q = T[i], w = T[i + 1], dv = sub(w, q), l = len(dv); if(l < 1e-3) continue; const f = mul(dv, 1/l);
        draw(MESH.box, basisFrom(norm(proj(add(root.B[1], mul(root.B[0], 0.02)), f)), f), vlerp(q, w, 0.5), [0.075 + i*0.004, 0.02, l*0.56], i === T.length - 2 ? vlerp(sc, WHITE3, 0.75) : sc, {spec: 0.05, ink: 0.0035}); } }
    else { part(body, MESH.box, P(0.13, 0.62, 0.285), [0.055, 0.12, 0.018], sc, euler(0.35, 0.10, 0.1), {spec: 0.05, ink: 0.0035}); part(body, MESH.box, P(0.142, 0.515, 0.312), [0.055, 0.025, 0.02], vlerp(sc, WHITE3, 0.75), euler(0.35, 0.1, 0.1), {spec: 0.05, ink: 0.0035}); } }
  // beanie
  if(a.santa && !a.noHat){ const hb = euler(0, -0.12, 0), R1 = [0.92, 0.12, 0.16];
    part(body, MESH.torus, P(0, 1.13, -0.01), [0.24, 0.27, 0.24], WHITE3, hb, {spec: 0.05});
    let q = P(0, 1.13, -0.02), an = 0; const bob = a.pomBob || 0; for(let i = 0; i < 5; i++){ an += 0.10 + i*0.17; const B = euler(0, -an - bob, 0), r = 0.225*(1 - i*0.17); part(body, MESH.sphere, add(q, bxv(B, [0, 0.05, 0])), [r, 0.115, r], R1, B, {spec: 0.1}); q = add(q, bxv(B, [0, 0.088, 0])); }
    part(body, MESH.sphere, q, [0.075, 0.075, 0.075], WHITE3, null, {spec: 0.05}); }
  else if(!a.noHat){
    const bn = a.beanie || [COL.yellow, COL.red, COL.red];
    const hb = euler(0, -0.15 + (a.hatTilt || 0), 0);
    part(body, MESH.beanie, P(0, 1.08, -0.01), [0.265, 0.27, 0.265], bn[0], hb, {pat: 1, spec: 0.05});
    part(body, MESH.torus, P(0, 1.1, -0.01), [0.25, 0.22, 0.25], bn[0], hb, {pat: 1, spec: 0.05});
    const pom = bxv(hb, [0, 0.29 + (a.pomBob || 0), 0]);
    part(body, MESH.sphere, add(P(0, 1.08, -0.01), pom), [0.085, 0.085, 0.085], bn[2], null, {spec: 0.05});
  }
}
function penguinRoot(p, B, s){ return {p, B, s: s || 1}; }

// ---------- ice pin (with or without face) ----------
function drawIcePin(root, o){
  o = o || {};
  if(!o.raw){ const bl = (o.blink || 0) > 0.55 ? 1 : (o.blink || 0) > 0.15 ? 0.3 : 0, sm = o.smile === undefined || o.smile > 0 ? 1 : -1, c = o.col || COL.ice, em = o.emis || 0.06, fc = o.face !== false;
    drawBaked(baked('pin' + [c, em, bl, sm, !!o.angry, !!o.gold, fc], () => drawIcePin0({p: [0, 0, 0], B: IDB, s: 1}, {col: c, emis: em, blink: bl, smile: sm, angry: o.angry, gold: o.gold, face: fc})), root.B, root.p, root.s || 1); return; }
}
function drawIcePin0(root, o){
  const col = o.col || COL.ice;
  part(root, o.gold ? MESH.pin : MESH.icepin, [0, 0, 0], [1, 1, 1], col, null, {spec: 1.1, emis: o.emis || 0.06});
  if(o.face !== false){
    const bl = o.blink || 0, lk = o.look || [0, 0];
    for(const sd of [-1, 1]){
      part(root, MESH.sphere, [sd*0.055, 0.93, 0.115], [0.042, 0.05*(1 - 0.85*bl) + 0.005, 0.02], COL.white, null, {noOutline: true, spec: 0.2});
      if(bl < 0.6) part(root, MESH.sphere, [sd*0.055 + lk[0]*0.012, 0.93 + lk[1]*0.01, 0.13], [0.022, 0.026, 0.01], [0.03, 0.1, 0.2], null, {noOutline: true});
      if(o.angry) part(root, MESH.box, [sd*0.06, 0.995, 0.13], [0.045, 0.009, 0.01], [0.03, 0.1, 0.2], euler(0, 0, -sd*0.45), {noOutline: true});
    }
    const sm = o.smile === undefined ? 0.6 : o.smile;
    part(root, MESH.box, [0, 0.855, 0.13], [0.04, 0.008, 0.008], [0.03, 0.1, 0.2], euler(0, 0, 0), {noOutline: true});
    if(sm > 0) for(const sd of [-1, 1]) part(root, MESH.box, [sd*0.043, 0.862, 0.128], [0.012, 0.007, 0.007], [0.03, 0.1, 0.2], euler(0, 0, sd*0.8), {noOutline: true});
  }
}
// ---------- golden pin (the collectible) ----------
function drawGoldPin(p, up, t, s){
  const B = basisFrom(up, rotAxis([1, 0, 0], [0, 1, 0], t*2));
  const B2 = basisFrom(up, add(B[2], mul(B[0], Math.sin(t*2))));
  const root = {p: madd(p, up, 0.15 + 0.15*Math.sin(t*3)), B: B2, s: (s || 1)*1.3};
  drawIcePin(root, {gold: true, col: COL.gold, emis: 0.3, smile: 1});
  for(let i = 0; i < 3; i++){ const a = t*2.5 + i*TAU/3;
    point(add(madd(root.p, up, 0.8 + 0.4*Math.sin(t*4 + i)), add(mul(B[0], Math.cos(a)*0.7), mul(B[2], Math.sin(a)*0.7))), [1, 0.85, 0.3], 0.9, 0.18); }
}
// ---------- fish (coin) ----------
function drawFish(p, up, t, gold){ drawBaked(baked('fish' + !!gold, () => drawFish0([0, -0.6, 0], Y, 0, gold)), basisFrom(up, rotAxis(norm(proj([0.3, 0.7, 0.4], up)), up, t*3)), madd(p, up, 0.6 + 0.1*Math.sin(t*4)), 1.15); }
function drawFish0(p, up, t, gold){
  const B = basisFrom(up, rotAxis(norm(proj([0.3, 0.7, 0.4], up)), up, t*3));
  const r = {p: madd(p, up, 0.6 + 0.1*Math.sin(t*4)), B, s: 1};
  const c = gold ? COL.gold : [1.0, 0.55, 0.25];
  part(r, MESH.sphere, [0, 0, 0], [0.09, 0.2, 0.3], c, null, {spec: 1.3, emis: gold ? 0.35 : 0.15});
  part(r, MESH.cone, [0, 0, -0.25], [0.02, 0.22, 0.17], c, euler(0, -Math.PI/2, 0), {spec: 1, emis: 0.15});
  part(r, MESH.sphere, [0.06, 0.06, 0.17], [0.03, 0.035, 0.035], COL.white, null, {noOutline: true});
}
// ---------- snowball bandit ----------
function drawBandit(root, o){
  o = o || {};
  const s = root.s || 1;
  const roll = o.roll || 0;
  part(root, MESH.sphere, [0, 0.6, 0], [0.6, 0.6, 0.6], COL.snow, euler(0, roll, 0), {pat: 2, spec: 0.3});
  part(root, MESH.torus, [0, 0.52, 0], [0.6, 0.35, 0.6], o.band || COL.red, euler(0, 0, 0.1), {spec: 0.2});
  part(root, MESH.cone, [0, 0.47, 0.5], [0.3, 0.32, 0.12], o.band || COL.red, euler(0, Math.PI/2 + 0.9, 0), {spec: 0.2});
  const bl = o.blink || 0;
  for(const sd of [-1, 1]){
    part(root, MESH.sphere, [sd*0.2, 0.78, 0.5], [0.12, 0.12*(1 - 0.85*bl) + 0.01, 0.07], COL.white, null, {spec: 0.1, ink: 0.003});
    if(!o.dizzy && bl < 0.6) part(root, MESH.sphere, [sd*0.19, 0.77, 0.56], [0.055, 0.06, 0.03], [0.02, 0.02, 0.02], null, {noOutline: true});
    if(o.dizzy) part(root, MESH.thintorus, [sd*0.2, 0.78, 0.565], [0.05, 0.05, 0.05], [0.02, 0.02, 0.02], euler(0, Math.PI/2, 0), {noOutline: true});
    part(root, MESH.box, [sd*0.2, 0.95, 0.5], [0.13, 0.025, 0.03], [0.05, 0.05, 0.06], euler(0, 0, sd*0.4), {noOutline: true});
  }
  if(o.hat){
    part(root, MESH.cyl, [0, 1.1, 0], [0.5, 0.03, 0.5], [0.08, 0.08, 0.1], null, {spec: 0.5});
    part(root, MESH.sphere, [0, 1.15, 0], [0.32, 0.3, 0.32], [0.08, 0.08, 0.1], null, {spec: 0.8});
  }
}
// ---------- the seal, Robbi ----------
function drawSeal(root, o){
  o = o || {};
  const bl = o.blink || 0;
  part(root, MESH.sphere, [0, 0.55, 0], [0.75, 0.58, 1.3], COL.seal, null, {spec: 0.9});
  part(root, MESH.sphere, [0, 0.4, -0.05], [0.62, 0.42, 1.15], COL.sealbelly, null, {spec: 0.4});
  part(root, MESH.sphere, [0, 0.35, -1.35], [0.32, 0.25, 0.55], COL.seal, null, {spec: 0.9});
  for(const sd of [-1, 1]){
    part(root, MESH.sphere, [sd*0.18, 0.28, -1.85], [0.2, 0.06, 0.28], COL.seal, euler(sd*0.4, 0, 0), {spec: 0.8});
    part(root, MESH.sphere, [sd*0.68, 0.25, 0.35], [0.12, 0.08, 0.32], COL.seal, euler(sd*0.5 + (o.wave && sd > 0 ? Math.sin(o.wave)*0.8 : 0), 0, sd*0.6), {spec: 0.8});
  }
  const hp = [0, 0.95 + (o.headUp || 0), 1.2];
  part(root, MESH.sphere, hp, [0.48, 0.44, 0.48], COL.seal, null, {spec: 0.9});
  part(root, MESH.sphere, add(hp, [0, -0.1, 0.38]), [0.25, 0.2, 0.2], COL.sealbelly, null, {spec: 0.5});
  part(root, MESH.sphere, add(hp, [0, -0.02, 0.56]), [0.07, 0.05, 0.04], [0.05, 0.05, 0.06], null, {noOutline: true, spec: 1.2});
  for(const sd of [-1, 1]){
    part(root, MESH.sphere, add(hp, [sd*0.2, 0.12, 0.35]), [0.1, 0.12*(1 - 0.9*bl) + 0.01, 0.06], [0.05, 0.05, 0.08], null, {spec: 1.5});
    if(bl < 0.5) part(root, MESH.sphere, add(hp, [sd*0.18, 0.16, 0.4]), [0.03, 0.03, 0.02], COL.white, null, {noOutline: true});
  }
}
// ---------- King Kegel ----------
function drawKing(root, o){
  o = o || {};
  drawIcePin(root, {col: o.hurt ? [1, 0.6, 0.6] : [0.7, 0.88, 1.0], emis: 0.15, face: false});
  // face
  const bl = o.blink || 0;
  for(const sd of [-1, 1]){
    part(root, MESH.sphere, [sd*0.055, 0.93, 0.118], [0.045, 0.05*(1 - 0.85*bl) + 0.004, 0.02], COL.white, null, {noOutline: true});
    if(o.dizzy) part(root, MESH.thintorus, [sd*0.055, 0.93, 0.135], [0.022, 0.022, 0.022], [0.02, 0.02, 0.02], euler(0, Math.PI/2, 0), {noOutline: true});
    else part(root, MESH.sphere, [sd*0.05, 0.925, 0.133], [0.022, 0.026, 0.01], [0.6, 0.05, 0.05], null, {noOutline: true, emis: 0.6});
    part(root, MESH.box, [sd*0.06, 0.99, 0.128], [0.05, 0.01, 0.01], [0.05, 0.05, 0.1], euler(0, 0, -sd*0.5), {noOutline: true});
    part(root, MESH.sphere, [sd*0.04, 0.86, 0.128], [0.045, 0.014, 0.012], [0.25, 0.25, 0.35], euler(0, 0, sd*0.3), {noOutline: true});
  }
  // crown
  part(root, MESH.torus, [0, 1.07, 0], [0.12, 0.12, 0.12], COL.gold, null, {spec: 1.5, emis: 0.2});
  for(let i = 0; i < 5; i++){ const a = i/5*TAU; part(root, MESH.cone, [Math.cos(a)*0.11, 1.08, Math.sin(a)*0.11], [0.03, 0.09, 0.03], COL.gold, null, {spec: 1.5, emis: 0.2}); }
  part(root, MESH.sphere, [0, 1.13, 0.0], [0.035, 0.035, 0.035], [0.9, 0.1, 0.3], null, {emis: 0.5, spec: 2});
}
// ---------- props ----------
function drawLaunchStar(p, up, t, on, col){
  const B = basisFrom(up, [0.3, 0.2, 0.9]);
  const sB = bxb(B, euler(t*1.5, 0, 0));
  const c = on ? (col || COL.gold) : [0.4, 0.45, 0.55];
  draw(MESH.star, bxb(sB, euler(0, -Math.PI/2, 0)), madd(p, up, 1.6 + 0.15*Math.sin(t*2)), [0.9, 0.9, 0.9], c, {emis: on ? 0.35 : 0, spec: 1.5});
  draw(MESH.thintorus, B, madd(p, up, 1.6), [1.6, 1.6, 1.6], on ? [1, 0.9, 0.5] : [0.4, 0.45, 0.55], {emis: on ? 0.5 : 0});
  if(on) for(let i = 0; i < 2; i++){ const a = t*3 + i*Math.PI;
    point(madd(add(p, add(mul(B[0], Math.cos(a)*1.6), mul(B[2], Math.sin(a)*1.6))), up, 1.6), [1, 0.9, 0.4], 0.8, 0.25); }
}
function drawIgloo(p, up, fwd, s){ drawBaked(baked('igloo', () => drawIgloo0([0, 0, 0], Y, [0, 0, 1], 1)), basisFrom(up, fwd), p, s); }
function drawIgloo0(p, up, fwd, s){
  const B = basisFrom(up, fwd);
  draw(MESH.hemi, B, madd(p, up, -0.2), [2.4*s, 2.2*s, 2.4*s], COL.snow, {spec: 0.3});
  const tB = bxb(B, euler(0, Math.PI/2, 0));
  draw(MESH.cyl, tB, add(madd(p, up, 0.0), mul(B[2], 1.8*s)), [0.85*s, 1.4*s, 0.95*s], COL.snow, {spec: 0.3});
  draw(MESH.disc, bxb(B, euler(0, -Math.PI/2, 0)), add(madd(p, up, 0.65*s), mul(B[2], 3.22*s)), [0.6*s, 1, 0.65*s], [0.05, 0.1, 0.25], {noOutline: true});
  for(let k = 1; k < 4; k++) draw(MESH.thintorus, B, madd(p, up, (k*0.5 - 0.2)*s), [2.4*s*Math.cos(Math.asin(k*0.22)), 0.3, 2.4*s*Math.cos(Math.asin(k*0.22))], [0.8, 0.88, 0.98], {noOutline: true});
}
function drawCrystal(p, up, h, col, t, seed){
  const B = basisFrom(up, [Math.sin(seed), 0.3, Math.cos(seed)]);
  const tB = bxb(B, euler(seed, 0.15*Math.sin(seed*3), 0.15*Math.cos(seed*2)));
  draw(MESH.cone, tB, madd(p, up, -0.2), [0.35*h, h, 0.35*h], col || COL.ice, {spec: 1.5, emis: 0.15, pat: 2});
}
function drawRock(p, up, r, col, seed){
  const B = basisFrom(up, [Math.sin(seed*7), 0, Math.cos(seed*7)]);
  draw(MESH.lowsphere, B, madd(p, up, -r*0.3), [r*1.2, r*0.8, r], col || [0.5, 0.58, 0.72], {spec: 0.3});
}
function drawSnowman(p, up, fwd){ drawBaked(baked('snowman', () => drawSnowman0([0, 0, 0], Y, [0, 0, 1])), basisFrom(up, fwd), p, 1); }
function drawSnowman0(p, up, fwd){
  const B = basisFrom(up, fwd);
  draw(MESH.sphere, B, madd(p, up, 0.5), [0.6, 0.6, 0.6], COL.snow, {spec: 0.2});
  draw(MESH.sphere, B, madd(p, up, 1.25), [0.42, 0.42, 0.42], COL.snow, {spec: 0.2});
  draw(MESH.sphere, B, madd(p, up, 1.8), [0.3, 0.3, 0.3], COL.snow, {spec: 0.2});
  draw(MESH.cone, bxb(B, euler(0, Math.PI/2, 0)), add(madd(p, up, 1.8), mul(B[2], 0.25)), [0.05, 0.3, 0.05], COL.orange, {});
  for(const sd of [-1, 1]) draw(MESH.sphere, B, add(add(madd(p, up, 1.9), mul(B[2], 0.26)), mul(B[0], sd*0.1)), [0.04, 0.04, 0.04], [0.05, 0.05, 0.05], {noOutline: true});
  draw(MESH.torus, B, madd(p, up, 1.56), [0.34, 0.5, 0.34], [0.9, 0.2, 0.25], {spec: 0.2});
  draw(MESH.cyl, bxb(B, euler(0, 0, 0.12)), madd(p, up, 2.0), [0.2, 0.32, 0.2], [0.12, 0.12, 0.16], {spec: 0.8});
  draw(MESH.cyl, bxb(B, euler(0, 0, 0.12)), madd(p, up, 2.02), [0.32, 0.03, 0.32], [0.12, 0.12, 0.16], {spec: 0.8});
}
// ---------- scenery ----------
const XMAS = (() => { const d = new Date(), m = d.getMonth(), q = d.getDate(); return m === 11 || (m === 0 && q <= 6); })();
const BAUBLE = [[1, 0.3, 0.3], [1, 0.82, 0.3], [0.4, 0.75, 1], [1, 0.5, 0.85], [0.5, 1, 0.6]];
function pineTier(y, r, h, g){ // a drooping skirt with a snowy cap
  const N = 20, prof = [[0, 0.10], [0.75, 0.0], [1.0, -0.02], [1.02, 0.05], [0.72, 0.30], [0.42, 0.62], [0.17, 0.92], [0, 1.0]], snow = [[0, 0.3], [0.80, 0.27], [0.82, 0.31], [0.47, 0.64], [0.21, 0.95], [0, 1.05]];
  const mk = pr => MESH['pt' + pr.length] || (MESH['pt' + pr.length] = latheMesh(pr, N)); 
  draw(mk(prof), IDB, [0, y, 0], [r, h, r], g, {spec: 0.12}); draw(mk(snow), IDB, [0, y + 0.02, 0], [r, h, r], [0.95, 0.98, 1.0], {spec: 0.2, noOutline: true}); }
function drawPine(p, up, s, seed, col){
  const g = col || [0.13, 0.50, 0.42], v = Math.floor(seed) % 3, xm = XMAS && v !== 1;
  const m = baked('pine' + g + v + xm, () => {
    draw(MESH.cyl, IDB, [0, -0.3, 0], [0.2, 1.1, 0.2], [0.5, 0.32, 0.22], {spec: 0.1});
    const T = [[0.55, 1.25, 1.35], [1.25, 1.0, 1.2], [1.9, 0.72, 1.1]]; T.forEach(([y, r, h], i) => pineTier(y, r*(1 + 0.06*v), h, mul(g, 1 + i*0.12)));
    if(xm){ let n = 0; T.forEach(([y, r]) => { for(let i = 0; i < 7; i++){ const a = i/7*TAU + y; draw(MESH.lowsphere, IDB, [Math.cos(a)*r*1.03, y + 0.03, Math.sin(a)*r*1.03], [0.085, 0.085, 0.085], BAUBLE[n++ % 5], {emis: 0.75, noOutline: true}); } });
      draw(MESH.star, IDB, [0, 3.15, 0], [0.3, 0.3, 0.3], [1, 0.85, 0.3], {emis: 0.6}); } });
  drawBaked(m, basisFrom(up, [Math.sin(seed), 0, Math.cos(seed)]), p, s);
}
function drawFlower(p, up, t, col, seed){
  const B = bxb(basisFrom(up, [Math.sin(seed), 0, Math.cos(seed)]), euler(t*0.6 + seed, 0.12*Math.sin(t*1.7 + seed), 0));
  draw(MESH.cyl, B, madd(p, up, -0.05), [0.04, 0.5, 0.04], [0.3, 0.7, 0.45], {noOutline: true, spec: 0});
  draw(MESH.star, bxb(B, euler(0, Math.PI/2, 0)), madd(p, up, 0.5), [0.32, 0.32, 0.12], col, {spec: 0.6, emis: 0.12, ink: 0.006});
  draw(MESH.sphere, B, madd(p, up, 0.53), [0.1, 0.1, 0.1], [1.0, 0.9, 0.3], {emis: 0.25, noOutline: true});
}
function drawLamp(p, up, t){ drawBaked(baked('lamp', () => drawLamp0([0, 0, 0], Y, 0)), basisFrom(up, [1, 0, 0]), p, 1); }
function drawLamp0(p, up, t){
  const B = basisFrom(up, [1, 0, 0]), c = [0.42, 0.36, 0.6];
  draw(MESH.cyl, B, madd(p, up, -0.1), [0.07, 1.75, 0.07], c, {spec: 1});
  draw(MESH.box, B, madd(p, up, 1.8), [0.21, 0.23, 0.21], c, {spec: 1});
  draw(MESH.sphere, B, madd(p, up, 1.83), [0.17, 0.18, 0.17], [1.0, 0.88, 0.5], {emis: 0.85 + 0.1*Math.sin(t*3), noOutline: true});
  draw(MESH.cone, B, madd(p, up, 2.0), [0.28, 0.22, 0.28], [0.85, 0.25, 0.3], {spec: 1});
}
function drawMushroom(p, up, s, col, seed){ drawBaked(baked('mush' + col, () => drawMushroom0([0, 0, 0], Y, 1, col, 1)), basisFrom(up, [Math.sin(seed), 0, Math.cos(seed)]), p, s); }
function drawMushroom0(p, up, s, col, seed){
  const B = basisFrom(up, [Math.sin(seed), 0, Math.cos(seed)]);
  draw(MESH.cyl, B, madd(p, up, -0.1), [0.22*s, 0.75*s, 0.22*s], [0.98, 0.94, 0.85], {spec: 0.2});
  draw(MESH.hemi, B, madd(p, up, 0.6*s), [0.75*s, 0.5*s, 0.75*s], col, {spec: 0.8});
  for(let i = 0; i < 5; i++){ const a = i*1.3 + seed, q = add(madd(p, up, 0.6*s + 0.38*s), add(mul(B[0], Math.cos(a)*0.42*s), mul(B[2], Math.sin(a)*0.42*s)));
    draw(MESH.sphere, B, q, [0.1*s, 0.06*s, 0.1*s], [1, 1, 1], {noOutline: true}); }
}
function drawPinCluster(p, up, seed){ drawBaked(baked('pcl', () => drawPinCluster0([0, 0, 0], Y, 1)), basisFrom(up, [Math.sin(seed), 0, Math.cos(seed)]), p, 1); }
function drawPinCluster0(p, up, seed){
  const B = basisFrom(up, [Math.sin(seed), 0, Math.cos(seed)]);
  for(let i = 0; i < 3; i++){ const a = i*2.1 + seed, q = add(p, add(mul(B[0], Math.cos(a)*0.45), mul(B[2], Math.sin(a)*0.45)));
    draw(MESH.pin, bxb(B, euler(a, i === 2 ? 1.4 : 0.05, 0)), i === 2 ? madd(q, up, 0.22) : q, [0.42, 1.25, 0.42], [1, 1, 1], {spec: 1.4}); }
}
function drawBallPile(p, up, seed){ drawBaked(baked('bp' + Math.floor(seed) % 4, () => drawBallPile0([0, 0, 0], Y, Math.floor(seed) % 4)), basisFrom(up, [Math.sin(seed), 0, Math.cos(seed)]), p, 1); }
function drawBallPile0(p, up, seed){
  const B = basisFrom(up, [Math.sin(seed), 0, Math.cos(seed)]), cs = [[0.9, 0.2, 0.25], [0.25, 0.45, 0.95], [0.55, 0.25, 0.85], [0.2, 0.75, 0.5]];
  for(let i = 0; i < 3; i++){ const a = i*TAU/3 + seed; drawBall(add(madd(p, up, 0.42), add(mul(B[0], Math.cos(a)*0.48), mul(B[2], Math.sin(a)*0.48))), B, 0.42, cs[(i + Math.floor(seed)) % 4]); }
  drawBall(madd(p, up, 1.05), B, 0.42, cs[(3 + Math.floor(seed)) % 4]);
}
function drawTorch(p, up, t){
  const B = basisFrom(up, [1, 0, 0]);
  draw(MESH.cyl, B, madd(p, up, -0.1), [0.12, 1.7, 0.12], [0.35, 0.3, 0.45], {spec: 0.5});
  draw(MESH.cyl, B, madd(p, up, 1.6), [0.28, 0.25, 0.28], [0.75, 0.6, 0.2], {spec: 1.5});
  const f = 1 + 0.15*Math.sin(t*17 + p[0]);
  draw(MESH.cone, B, madd(p, up, 1.8), [0.22*f, 0.6*f, 0.22*f], [1.0, 0.55, 0.15], {emis: 1, noOutline: true});
  draw(MESH.cone, B, madd(p, up, 1.82), [0.12, 0.38*f, 0.12], [1.0, 0.95, 0.5], {emis: 1, noOutline: true});
  if(Math.random() < 0.06) FX.puff(madd(p, up, 2.4), up, [1.0, 0.7, 0.3], 1);
}
function drawFlag(p, up, col, t){
  const B = basisFrom(up, [1, 0, 0]);
  draw(MESH.cyl, B, p, [0.06, 3, 0.06], [0.8, 0.8, 0.85], {});
  draw(MESH.box, bxb(B, euler(0.3*Math.sin(t*3), 0, 0)), add(madd(p, up, 2.6), mul(B[2], 0.5)), [0.04, 0.3, 0.5], col, {});
}
function drawBall(p, B, r, col){ draw(MESH.sphere, B, p, [r, r, r], col || COL.purple, {spec: 2.2});
  for(const [x, y] of [[-0.25, 0.85], [0.25, 0.85], [0, 0.6]]) draw(MESH.sphere, B, add(p, bxv(B, [x*r, y*r, 0.5*r])), [0.1*r, 0.1*r, 0.1*r], [0.03, 0.02, 0.05], {noOutline: true}); }
function drawBell(p, up, t, rung){
  const B = basisFrom(up, [1, 0, 0]), sw = rung > 0 ? Math.sin(t*14)*0.4*rung : 0;
  const bB = bxb(B, euler(0, sw, 0));
  draw(MESH.cyl, B, p, [0.07, 2.2, 0.07], [0.7, 0.75, 0.85], {});
  draw(MESH.box, B, madd(p, up, 2.2), [0.7, 0.07, 0.07], [0.7, 0.75, 0.85], {});
  const top = madd(p, up, 2.15);
  draw(MESH.hemi, bxb(bB, euler(0, Math.PI, 0)), add(top, bxv(bB, [0, -0.15, 0])), [0.55, 0.7, 0.55], rung > 0 ? COL.gold : COL.ice, {spec: 1.6, emis: rung > 0 ? 0.3 : 0.1});
}
function drawGear(p, up, t){
  const B = basisFrom(up, [1, 0, 0]), gB = bxb(B, euler(t*2, Math.PI/2, 0));
  const c = madd(p, up, 0.9 + 0.12*Math.sin(t*3));
  draw(MESH.torus, gB, c, [0.45, 0.45, 0.45], [0.75, 0.78, 0.85], {spec: 1.5, emis: 0.15});
  for(let i = 0; i < 8; i++) draw(MESH.box, gB, add(c, bxv(gB, [Math.cos(i/8*TAU)*0.55, 0, Math.sin(i/8*TAU)*0.55])), [0.1, 0.1, 0.1], [0.75, 0.78, 0.85], {spec: 1.5});
}
function drawMug(p, up){
  const B = basisFrom(up, [1, 0, 0]);
  draw(MESH.cyl, B, madd(p, up, 0.3), [0.22, 0.4, 0.22], COL.white, {spec: 0.8, emis: 0.1});
  draw(MESH.disc, B, madd(p, up, 0.69), [0.19, 1, 0.19], [0.45, 0.22, 0.08], {noOutline: true});
  draw(MESH.thintorus, bxb(B, euler(0, 0, Math.PI/2)), add(madd(p, up, 0.5), mul(B[0], 0.25)), [0.12, 0.12, 0.12], COL.white, {});
}

// =====================================================================
//  WORLD — planets, terrain, decorations, static colliders
// =====================================================================
const dirLL = (lat, lon) => { lat *= Math.PI/180; lon *= Math.PI/180; return [Math.cos(lat)*Math.cos(lon), Math.sin(lat), Math.cos(lat)*Math.sin(lon)]; };
const PLANETS = [];
const THEMES = {
  hub:    {a: [0.92, 0.95, 1.0], b: [0.56, 0.82, 0.98], c: [0.66, 0.90, 0.84], f: 1.6, amp: 0.55, mix: 0.62, pat: 10, atm: [0.25, 0.62, 1.0]},
  bowl:   {a: [1, 1, 1], b: [1, 1, 1], f: 2.0, amp: 0.12, mix: 0.55, pat: 11, atm: [1.0, 0.48, 0.24]},
  snow:   {a: [0.93, 0.93, 1.0], b: [0.72, 0.74, 0.97], c: [0.97, 0.80, 0.90], f: 2.4, amp: 1.0, mix: 0.5, pat: 12, atm: [0.56, 0.44, 1.0]},
  slide:  {a: [0.36, 0.76, 0.96], b: [0.66, 0.92, 1.0], f: 1.2, amp: 0.25, mix: 0.6, pat: 13, atm: [0.12, 0.85, 0.95]},
  crystal:{a: [0.80, 0.70, 0.98], b: [0.98, 0.68, 0.88], f: 2.5, amp: 0.15, mix: 0.55, pat: 16, atm: [1.0, 0.42, 0.92]},
  factory:{a: [1, 1, 1], b: [1, 1, 1], f: 3.0, amp: 0.0, mix: 0.5, pat: 14, atm: [1.0, 0.62, 0.2]},
  castle: {a: [1, 1, 1], b: [0.85, 0.85, 0.95], f: 2.0, amp: 0.35, mix: 0.55, pat: 15, atm: [0.95, 0.15, 0.42]},
  tiny:   {a: [0.95, 0.9, 1.0], b: [0.7, 0.85, 1.0], f: 3.0, amp: 0.05, mix: 0.5, pat: 17, atm: [0.7, 0.6, 1.0]},
  neon:   {a: [1, 1, 1], b: [1, 1, 1], f: 1.0, amp: 0, mix: 0.5, pat: 18, atm: [1.0, 0.1, 0.8]},
};
function addPlanet(def){
  const th = THEMES[def.theme];
  const P = Object.assign({field: def.r*2.1 + 4, seed: PLANETS.length*13.7, decos: [], cols: [], amp: th.amp, friction: 1}, def);
  P.th = th; P.idx = PLANETS.length;
  PLANETS.push(P); return P;
}
function terrainH(P, d){
  if(P.amp <= 0) return 0;
  const f = P.th.f, s = P.seed;
  let h = (fbm3(d[0]*f + s, d[1]*f + s*0.7, d[2]*f - s) - 0.5)*2*P.amp;
  if(P.flat) for(const fl of P.flat){ const k = ss(fl.r1, fl.r0, Math.acos(clamp(dot(d, fl.d), -1, 1))); h *= 1 - k; }
  return h;
}
const surfR = (P, d) => P.r + terrainH(P, d);
const onSurf = (P, d, off) => add(P.c, mul(d, surfR(P, d) + (off || 0)));
function buildPlanetMesh(P){
  const sub = P.r > 12 ? 5 : P.r > 5 ? 4 : 3;
  const {v, f} = icoData(sub), pos = [], col = [];
  const th = P.th;
  for(const d of v){
    const h = terrainH(P, d), r = P.r + h;
    pos.push(d[0]*r, d[1]*r, d[2]*r);
    let n = fbm3(d[0]*th.f*1.7 + 3.1, d[1]*th.f*1.7 + P.seed, d[2]*th.f*1.7);
    let k = ss(th.mix - 0.04, th.mix + 0.04, n);
    let c = vlerp(th.a, th.b, k);
    if(th.c){ const m = fbm3(d[0]*1.3 - 7.0, d[1]*1.3 + P.seed*0.3, d[2]*1.3 + 2.0); c = vlerp(c, th.c, ss(0.6, 0.66, m)); }
    // valleys a touch bluer, peaks whiter
    if(P.amp > 0.3) c = vlerp(c, [c[0]*0.86, c[1]*0.92, c[2]*1.02], clamp(-h/P.amp, 0, 1)*0.6);
    if(P.theme === 'tiny'){ const hh = (P.idx*0.17) % 1; c = [0.75 + 0.25*Math.cos(TAU*hh), 0.75 + 0.25*Math.cos(TAU*(hh - 0.33)), 0.8 + 0.2*Math.cos(TAU*(hh - 0.67))]; }
    if(P === HUB){ // cobbled village square at the north pole, an ice path ring around it
      const a = Math.acos(clamp(d[1], -1, 1));
      if(a < 0.36) c = vlerp(c, [1, 1, 1], ss(0.36, 0.33, a));
      const ring = Math.abs(a - 0.62); if(ring < 0.05) c = vlerp(c, [0.6, 0.82, 1.0], ss(0.05, 0.03, ring));
    }
    if(P.colorFn) c = P.colorFn(d, c);
    col.push(...c);
  }
  const idx = f.flat();
  P.mesh = makeMesh(pos, smoothNormals(pos, idx), col, idx);
}

// ---------------- the galaxy ----------------
const HUB = addPlanet({id: 'hub', name: 'Heimatscholle', c: [0, 0, 0], r: 20, theme: 'hub', field: 48,
  flat: [{d: [0, 1, 0], r0: 0.35, r1: 0.6}, {d: dirLL(-90, 0), r0: 0.2, r1: 0.35}]});
const BOWL = addPlanet({id: 'bowl', name: 'Bowlingmond', c: [92, 28, -18], r: 14, theme: 'bowl', field: 34});
const SNOW = addPlanet({id: 'snow', name: 'Schneeballwelt', c: [-86, -14, -50], r: 18, theme: 'snow', field: 40,
  flat: [{d: dirLL(-60, 40), r0: 0.35, r1: 0.55}]});
const SLIDE = addPlanet({id: 'slide', name: 'Rutschplanet', c: [18, -38, -112], r: 24, theme: 'slide', field: 52, friction: 0.25});
const FACT = addPlanet({id: 'fact', name: 'Kegelfabrik', c: [100, -24, 92], r: 16, theme: 'factory', field: 38});
const CASTLE = addPlanet({id: 'castle', name: 'Kegelburg', c: [0, 102, 14], r: 19, theme: 'castle', field: 40});
// the crystal garden: a little cluster of mini planets
const GARDEN_C = [-58, 48, 82];
const GARDEN = [];
[[0, 0, 0, 6.5], [13, 3, 4, 4.2], [4, -4, 15, 4.5], [-12, 5, 9, 4], [-6, -2, -13, 4.6], [9, 9, -10, 3.8]].forEach(([x, y, z, r], i) => {
  GARDEN.push(addPlanet({id: 'gard' + i, name: 'Kristallgarten', c: add(GARDEN_C, [x, y, z]), r, theme: 'crystal', field: r + 6.5, group: 'garden'}));
});
// the star-jump chain, a string of tiny planetoids ending far out
const CHAIN = [];
for(let i = 0; i < 6; i++){
  const a = i*0.55, c = add(GARDEN_C, [24 + i*6.2, 4 + Math.sin(a)*4 + i*1.5, -6 + Math.cos(a*1.3)*5 - i*1.5]);
  CHAIN.push(addPlanet({id: 'chain' + i, name: 'Sternensprung', c, r: i === 5 ? 2.6 : 2.0, theme: 'tiny', field: (i === 5 ? 2.6 : 2.0) + 3.9, group: 'garden'}));
}
const PLANET_BY_ID = {}; for(const P of PLANETS) PLANET_BY_ID[P.id] = P;
const REGION = P => P.group === 'garden' ? 'Kristallgarten' : P.name;

// ---------------- decorations (also colliders) ----------------
function deco(P, type, d, o){ const e = Object.assign({type, d: norm(d), P}, o || {}); P.decos.push(e); return e; }
function solid(P, p, r){ P.cols.push({k: 's', p, r}); }
function plat(P, base, up, r, h, o){ const c = Object.assign({k: 'c', p: base, up, r, h}, o || {}); P.cols.push(c); return c; }
let RNG = 12345; const rnd = () => { RNG = (RNG*1664525 + 1013904223) >>> 0; return RNG/4294967296; };
const randDir = () => { const z = rnd()*2 - 1, a = rnd()*TAU, r = Math.sqrt(1 - z*z); return [r*Math.cos(a), z, r*Math.sin(a)]; };
function scatter(P, n, fn, avoid){
  for(let i = 0; i < n; i++){
    let d, tries = 0;
    do { d = randDir(); tries++; } while(avoid && avoid.some(a => Math.acos(clamp(dot(d, a.d), -1, 1)) < a.r) && tries < 40);
    fn(d, i);
  }
}
function buildDecor(){
  // ---- hub: the village at the north pole, the ice tower at the south pole ----
  const hubAvoid = [{d: [0, 1, 0], r: 0.6}, {d: [0, -1, 0], r: 0.45}];
  [[18, 30, 1.0], [24, 150, 1.0], [16, 260, 1.15]].forEach(([lat, lon, s]) => {
    const d = dirLL(90 - lat, lon), p = onSurf(HUB, d), e = deco(HUB, 'igloo', d, {s, fwd: mul(d, -1)});
    solid(HUB, madd(p, d, -0.2), 2.4*s);
  });
  scatter(HUB, 14, (d, i) => { const h = 1.2 + rnd()*2; deco(HUB, 'crystal', d, {h, seed: rnd()*10}); solid(HUB, onSurf(HUB, d, h*0.3), 0.45*h); }, hubAvoid);
  scatter(HUB, 8, (d, i) => { const r = 0.6 + rnd()*0.8; deco(HUB, 'rock', d, {r, seed: rnd()*10}); solid(HUB, onSurf(HUB, d, -r*0.3), r); }, hubAvoid);
  scatter(HUB, 4, (d) => { deco(HUB, 'snowman', d, {}); solid(HUB, onSurf(HUB, d, 0.8), 0.65); }, hubAvoid);
  deco(HUB, 'flag', dirLL(70, 330), {col: COL.red});
  // the ice tower: a spiral of floating ice discs
  const south = [0, -1, 0];
  for(let i = 0; i < 11; i++){
    const a = i*0.95, off = 2.6, side = norm([Math.cos(a), 0, Math.sin(a)]);
    const base = add(add(HUB.c, mul(south, HUB.r + 1.0 + i*1.75)), mul(side, off));
    plat(HUB, base, south, i === 10 ? 2.2 : 1.35, 0.5, {look: 'ice'});
  }
  plat(HUB, add(HUB.c, mul(south, HUB.r - 0.5)), south, 0.9, 19.0, {look: 'pillar'});

  // ---- bowling moon: three lanes, a big decorative pin ----
  scatter(BOWL, 10, (d) => { const h = 1 + rnd()*1.5; deco(BOWL, 'crystal', d, {h, seed: rnd()*10, col: [0.75, 0.85, 1.0]}); solid(BOWL, onSurf(BOWL, d, h*0.3), 0.45*h); },
    [{d: [0, 1, 0], r: 0.9}, {d: [0, -1, 0], r: 0.7}]);
  deco(BOWL, 'bigpin', dirLL(-35, 200), {s: 4}); solid(BOWL, onSurf(BOWL, dirLL(-35, 200), 1.2), 1.3);
  // ---- snowball world: lumpy, rocky, a bandit camp ----
  scatter(SNOW, 16, (d) => { const r = 0.8 + rnd()*1.4; deco(SNOW, 'rock', d, {r, seed: rnd()*10, col: [0.62, 0.66, 0.78]}); solid(SNOW, onSurf(SNOW, d, -r*0.3), r); },
    [{d: dirLL(-60, 40), r: 0.6}, {d: [0, 1, 0], r: 0.3}]);
  scatter(SNOW, 10, (d) => { deco(SNOW, 'snowman', d, {}); solid(SNOW, onSurf(SNOW, d, 0.8), 0.65); }, [{d: dirLL(-60, 40), r: 0.6}, {d: [0, 1, 0], r: 0.3}]);
  // arena pillars around the boss crater
  const arena = dirLL(-60, 40);
  for(let i = 0; i < 6; i++){ const B = basisFrom(arena, [0, 1, 0]); const d = norm(add(arena, add(mul(B[0], Math.cos(i/6*TAU)*0.42), mul(B[2], Math.sin(i/6*TAU)*0.42))));
    deco(SNOW, 'pillar', d, {}); plat(SNOW, onSurf(SNOW, d, -0.5), d, 1.0, 3.5, {look: 'rock'}); }
  // ---- slide planet: crystals, flags ----
  scatter(SLIDE, 18, (d) => { const h = 1.5 + rnd()*2.5; deco(SLIDE, 'crystal', d, {h, seed: rnd()*10, col: [0.6, 0.95, 1.0]}); solid(SLIDE, onSurf(SLIDE, d, h*0.3), 0.45*h); },
    [{d: [0, 1, 0], r: 0.4}]);
  // ---- crystal garden ----
  for(const P of GARDEN) scatter(P, Math.round(P.r*0.8), (d) => { const h = 0.6 + rnd()*1.0; deco(P, 'crystal', d, {h, seed: rnd()*10, col: [0.85, 0.7, 1.0]}); solid(P, onSurf(P, d, h*0.3), 0.45*h); },
    [{d: [0, 1, 0], r: 0.7}]);
  // ---- factory: pipes, chimneys ----
  scatter(FACT, 9, (d) => { deco(FACT, 'chimney', d, {}); plat(FACT, onSurf(FACT, d, -0.3), d, 0.7, 3.2, {look: 'metal'}); },
    [{d: [0, 1, 0], r: 0.5}, {d: [0, -1, 0], r: 0.7}, {d: dirLL(0, 90), r: 0.5}]);
  // the stamping tower at the factory's south pole
  const fs = [0, -1, 0];
  plat(FACT, add(FACT.c, mul(fs, FACT.r - 0.5)), fs, 1.4, 16.5, {look: 'metalpillar'});
  for(let i = 0; i < 9; i++){
    const a = i*1.25, side = norm([Math.cos(a), 0, Math.sin(a)]);
    plat(FACT, add(add(FACT.c, mul(fs, FACT.r + 1.2 + i*1.7)), mul(side, 3.2)), fs, 1.5, 0.45, {look: 'metal', press: i % 3 === 1 ? i : -1});
  }
  plat(FACT, add(FACT.c, mul(fs, FACT.r + 17.0)), fs, 2.6, 0.5, {look: 'metal'});
  // ---- castle: towers with pointy roofs and pennants ----
  for(let i = 0; i < 7; i++){ const d = dirLL(i % 2 ? 10 : 28, i*360/7 + 10); deco(CASTLE, 'tower', d, {h: 5 + (i % 3)*1.5}); plat(CASTLE, onSurf(CASTLE, d, -0.5), d, 1.6, 5.5 + (i % 3)*1.5, {look: 'rock'}); }
  for(let i = 0; i < 3; i++){ const d = dirLL(-30, i*120 + 60); deco(CASTLE, 'tower', d, {h: 4}); plat(CASTLE, onSurf(CASTLE, d, -0.5), d, 1.6, 4.5, {look: 'rock'}); }
  // ---- castle ----
  scatter(CASTLE, 12, (d) => { const h = 1.5 + rnd()*2; deco(CASTLE, 'crystal', d, {h, seed: rnd()*10, col: [0.45, 0.5, 0.95]}); solid(CASTLE, onSurf(CASTLE, d, h*0.3), 0.45*h); },
    [{d: [0, 1, 0], r: 0.9}, {d: [0, -1, 0], r: 0.6}]);
  buildScenery();
}
// soft scenery: trees, flowers, lamps … removed again wherever gameplay needs the room (see declutter)
function softDeco(P, type, d, o, colR, colUp){
  const e = deco(P, type, d, Object.assign({soft: true}, o || {}));
  if(colR){ const c = {k: 's', p: onSurf(P, e.d, colUp || 0.6), r: colR}; P.cols.push(c); e.colRef = c; }
  return e;
}
const FLOWER_COLS = [[1.0, 0.45, 0.7], [1.0, 0.85, 0.25], [0.45, 0.85, 1.0], [0.75, 0.5, 1.0], [1.0, 0.55, 0.35]];
function buildScenery(){
  const hubAvoid = [{d: [0, 1, 0], r: 0.42}, {d: [0, -1, 0], r: 0.5}];
  scatter(HUB, 13, d => { const s = 0.8 + rnd()*0.55; softDeco(HUB, 'pine', d, {s, seed: rnd()*10}, 0.45*s, 0.8); }, hubAvoid);
  scatter(HUB, 26, d => softDeco(HUB, 'flower', d, {seed: rnd()*10, col: FLOWER_COLS[Math.floor(rnd()*5)]}), [{d: [0, 1, 0], r: 0.3}, {d: [0, -1, 0], r: 0.4}]);
  for(let i = 0; i < 6; i++) softDeco(HUB, 'lamp', dirLL(90 - 17.5, i*60 + 15), {}, 0.2, 1.0);
  const snowAvoid = [{d: dirLL(-60, 40), r: 0.62}, {d: [0, 1, 0], r: 0.3}];
  scatter(SNOW, 24, d => { const s = 0.75 + rnd()*0.7; softDeco(SNOW, 'pine', d, {s, seed: rnd()*10, col: [0.14, 0.45, 0.48]}, 0.45*s, 0.8); }, snowAvoid);
  const bowlAvoid = [{d: [0, 1, 0], r: 0.6}, {d: [0, -1, 0], r: 0.5}, {d: dirLL(17, 0), r: 0.62}];
  scatter(BOWL, 6, d => softDeco(BOWL, 'pins', d, {seed: rnd()*10}, 0.7, 0.6), bowlAvoid);
  scatter(BOWL, 4, d => softDeco(BOWL, 'balls', d, {seed: rnd()*10}, 0.9, 0.6), bowlAvoid);
  for(const P of GARDEN){
    scatter(P, 2, d => { const s = 0.7 + rnd()*0.6; softDeco(P, 'mushroom', d, {s, seed: rnd()*10, col: [[1.0, 0.35, 0.5], [0.55, 0.45, 1.0], [1.0, 0.6, 0.25]][Math.floor(rnd()*3)]}, 0.3*s, 0.5); }, [{d: [0, 1, 0], r: 0.7}]);
    scatter(P, 4, d => softDeco(P, 'flower', d, {seed: rnd()*10, col: FLOWER_COLS[Math.floor(rnd()*5)]}), [{d: [0, 1, 0], r: 0.5}]);
  }
  scatter(CASTLE, 7, d => { const s = 0.8 + rnd()*0.4; softDeco(CASTLE, 'pine', d, {s, seed: rnd()*10, col: [0.15, 0.3, 0.38]}, 0.45*s, 0.8); }, [{d: [0, 1, 0], r: 0.95}, {d: [0, -1, 0], r: 0.6}]);
  for(let i = 0; i < 8; i++) softDeco(CASTLE, 'torch', dirLL(42, i*45 + 22), {}, 0.2, 1.0);
}
// keep the scenery out of the way of characters, collectibles, lanes and launch stars
function declutter(){
  const spots = [];
  for(const e of ENTS) if(e.P && e.d) spots.push([e.P, norm(e.d), e.type === 'star' ? 3.2 : e.type === 'npc' || e.type === 'rack' ? 3.0 : 2.2]);
  for(const f of FORMS) if(f.P && f.d) spots.push([f.P, norm(f.d), 4.0]);
  for(let i = 0; i < 6; i++) spots.push([BOWL, dirLL(-30 + (i % 3)*30, i*60 + 20), 2.0]);
  for(const P of PLANETS){
    const mine = spots.filter(s => s[0] === P); if(!mine.length) continue;
    const bad = new Set();
    for(const e of P.decos){ if(!e.soft) continue;
      for(const [, d, r] of mine) if(Math.acos(clamp(dot(e.d, d), -1, 1))*P.r < r + (e.type === 'pine' ? 1.2 : 0.3)){ bad.add(e); break; } }
    P.decos = P.decos.filter(e => !bad.has(e));
    const cols = new Set([...bad].map(e => e.colRef).filter(Boolean));
    P.cols = P.cols.filter(c => !cols.has(c));
  }
}
function drawDecor(P, t, camP){
  for(const e of P.decos){
    const p = onSurf(P, e.d);
    if(e.soft && e.type !== "pine" && dist(p, camP) > 50) continue;
    switch(e.type){
      case 'igloo': drawIgloo(p, e.d, proj(e.fwd || [1, 0, 0], e.d).map(x => x || 0.01), e.s); break;
      case 'crystal': drawCrystal(p, e.d, e.h, e.col, t, e.seed); break;
      case 'rock': drawRock(p, e.d, e.r, e.col, e.seed); break;
      case 'snowman': drawSnowman(p, e.d, [1, 0, 0]); break;
      case 'flag': drawFlag(p, e.d, e.col, t); break;
      case 'bigpin': { const B = basisFrom(e.d, [1, 0, 0]); drawIcePin({p: madd(p, e.d, -0.3), B: bxb(B, euler(0, 0, 0.12)), s: e.s}, {smile: 1}); break; }
      case 'tower': { const B = basisFrom(e.d, [1, 0, 0]);
        draw(MESH.cyl, B, madd(p, e.d, -0.5), [1.6, e.h + 0.5, 1.6], [0.55, 0.62, 0.9], {spec: 0.6, pat: 2});
        for(let k = 0; k < 8; k++){ const a = k/8*TAU; draw(MESH.box, B, add(madd(p, e.d, e.h + 0.25), add(mul(B[0], Math.cos(a)*1.45), mul(B[2], Math.sin(a)*1.45))), [0.28, 0.3, 0.28], [0.5, 0.57, 0.85], {}); }
        draw(MESH.cone, B, madd(p, e.d, e.h + 0.1), [1.8, 2.6, 1.8], [0.85, 0.2, 0.35], {spec: 0.8});
        draw(MESH.cyl, B, madd(p, e.d, e.h + 2.6), [0.05, 1.3, 0.05], [0.8, 0.8, 0.85], {});
        draw(MESH.box, bxb(B, euler(0.3*Math.sin(t*3 + e.h), 0, 0)), add(madd(p, e.d, e.h + 3.6), mul(B[2], 0.45)), [0.03, 0.25, 0.45], COL.gold, {});
        draw(MESH.box, B, add(madd(p, e.d, e.h*0.6), mul(B[2], 1.58)), [0.35, 0.5, 0.05], [0.1, 0.1, 0.25], {noOutline: true}); break; }
      case 'pillar': draw(MESH.cyl, basisFrom(e.d, [1, 0, 0]), madd(p, e.d, -0.5), [1.0, 4.0, 1.0], [0.62, 0.66, 0.78], {spec: 0.3}); break;
      case 'pine': drawPine(p, e.d, e.s, e.seed, e.col); break;
      case 'flower': drawFlower(p, e.d, t, e.col, e.seed); break;
      case 'lamp': drawLamp(p, e.d, t); break;
      case 'mushroom': drawMushroom(p, e.d, e.s, e.col, e.seed); break;
      case 'pins': drawPinCluster(p, e.d, e.seed); break;
      case 'balls': drawBallPile(p, e.d, e.seed); break;
      case 'torch': drawTorch(p, e.d, t); break;
      case 'neon': drawNeonDeco(p, e.d, e.h, e.ci, t); break;
      case 'chimney': { const B = basisFrom(e.d, [1, 0, 0]); draw(MESH.cyl, B, madd(p, e.d, -0.3), [0.7, 3.5, 0.7], [0.55, 0.3, 0.25], {spec: 0.4});
        draw(MESH.torus, B, madd(p, e.d, 3.2), [0.72, 0.6, 0.72], [0.3, 0.3, 0.35], {});
        if(Math.random() < 0.15) FX.puff(madd(p, e.d, 3.4), e.d, [0.8, 0.8, 0.85], 1); break; }
    }
  }
  // platforms / pillars
  for(const c of P.cols){
    if(c.k !== 'c') continue;
    const B = basisFrom(c.up, [1, 0, 0]), off = c.press >= 0 && c.pressY ? c.pressY : 0;
    const col = c.look === 'ice' ? [0.7, 0.9, 1.0] : c.look === 'pillar' ? [0.55, 0.78, 0.95] : c.look === 'rock' ? [0.62, 0.66, 0.78] : c.look === 'metalpillar' ? [0.5, 0.55, 0.65] : [0.68, 0.72, 0.8];
    if(c.look === 'rock' || c.look === 'beat') continue; // drawn as deco pillars
    draw(MESH.cyl, B, c.p, [c.r, c.h, c.r], col, {spec: 1.0, pat: c.look === 'ice' ? 2 : 0});
    if(c.look === 'metal') draw(MESH.thintorus, B, madd(c.p, c.up, c.h), [c.r, 1.5, c.r], [0.95, 0.75, 0.1], {});
  }
}

// =====================================================================
//  AUDIO — orchestral score + sampled effects (pre-rendered, embedded)
// =====================================================================
const Audio0 = {
  ctx: null, master: null, mus: null, musLP: null, sfx: null, musV: 0.62, sfxV: 0.85, bufs: {}, sfxOff: {}, musStart: {}, loading: false,
  init(){
    if(this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext; this.ctx = new AC();
      const c = this.ctx;
      this.master = c.createGain(); this.master.gain.value = 0.95;
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -10; comp.knee.value = 8; comp.ratio.value = 3; comp.attack.value = 0.004; comp.release.value = 0.2;
      this.master.connect(comp); comp.connect(c.destination);
      this.musLP = c.createBiquadFilter(); this.musLP.type = 'lowpass'; this.musLP.frequency.value = 20000; this.musLP.Q.value = 0.5;
      this.mus = c.createGain(); this.mus.gain.value = this.musV; this.mus.connect(this.musLP); this.musLP.connect(this.master);
      this.sfx = c.createGain(); this.sfx.gain.value = this.sfxV; this.sfx.connect(this.master);
      this.load();
    } catch(e) { this.ctx = null; }
  },
  b64(s){ const bin = atob(s), n = bin.length, u = new Uint8Array(n); for(let i = 0; i < n; i++) u[i] = bin.charCodeAt(i); return u.buffer; },
  decode(ab){ return new Promise((res, rej) => { try { const p = this.ctx.decodeAudioData(ab, res, rej); if(p && p.then) p.then(res, rej); } catch(e) { rej(e); } }); },
  async load(){
    if(this.loading || typeof SND === 'undefined') return; this.loading = true;
    // effects first (small), then the track that is wanted right now, then the rest
    await Promise.all(Object.keys(SND.sfx).map(async k => {
      try { const b = await this.decode(this.b64(SND.sfx[k])); this.bufs['s_' + k] = b;
        const d = b.getChannelData(0); let pk = 0; for(let i = 0; i < Math.min(d.length, b.sampleRate*0.3); i++) pk = Math.max(pk, Math.abs(d[i]));
        let i0 = 0; while(i0 < d.length && Math.abs(d[i0]) < pk*0.02) i0++;
        this.sfxOff[k] = Math.max(0, i0/b.sampleRate - 0.002); } catch(e) {}
    }));
    const order = Object.keys(SND.music).sort((a, b) => (b === Music.want()) - (a === Music.want()));
    for(const k of order){
      try { const b = await this.decode(this.b64(SND.music[k])); this.bufs['m_' + k] = b;
        // locate the sync click to find the exact loop start, independent of the decoder's MP3 delay handling
        const d = b.getChannelData(0), lim = Math.min(d.length, Math.floor(b.sampleRate*0.32)); let mi = 0, mv = 0;
        for(let i = 0; i < lim; i++){ const v = Math.abs(d[i]); if(v > mv){ mv = v; mi = i; } }
        this.musStart[k] = mi/b.sampleRate + 0.1;
        Music.ready(k); } catch(e) {}
    }
  },
  setMusic(v){ this.musV = v; if(this.mus) this.mus.gain.value = v*(Music.paused ? 0.55 : 1); },
  setSfx(v){ this.sfxV = v; if(this.sfx) this.sfx.gain.value = v; }
};
document.addEventListener('visibilitychange', () => { const c = Audio0.ctx; if(!c) return; if(document.hidden) c.suspend(); else c.resume(); });
// ---------------- effects ----------------
const SFXV = {}; // active voice counts
function play(name, o){
  const A = Audio0; o = o || {}; if(!A.ctx) return null; const b = A.bufs['s_' + name]; if(!b) return null;
  const lim = o.max || 6; if((SFXV[name] || 0) >= lim) return null;
  const c = A.ctx, src = c.createBufferSource(); src.buffer = b; src.playbackRate.value = (o.rate || 1)*(1 + (o.vary || 0)*(Math.random()*2 - 1));
  const g = c.createGain(); g.gain.value = o.vol === undefined ? 1 : o.vol;
  src.connect(g); g.connect(A.sfx);
  const t = c.currentTime + (o.delay || 0); src.start(t, A.sfxOff[name] || 0);
  if(o.dur){ g.gain.setValueAtTime(g.gain.value, t + o.dur*0.7); g.gain.linearRampToValueAtTime(0.0001, t + o.dur); src.stop(t + o.dur + 0.02); }
  SFXV[name] = (SFXV[name] || 0) + 1; src.onended = () => { SFXV[name]--; };
  return src;
}
const semi = n => Math.pow(2, n/12);
const SFX = {
  step(){ play('step' + (Math.random()*4 | 0), {vol: 0.32, vary: 0.08, max: 2}); },
  jump(k){ k = k || 1; play(k > 1.25 ? 'jump2' : k > 1.05 ? 'jump1' : 'jump0', {vol: 0.55, rate: k > 1.25 ? 1 : 1 + (Math.random() - 0.5)*0.06, max: 2}); play('whoosh', {vol: 0.18, rate: 1.6, max: 2}); },
  land(a){ if(a > 0.25) play('land', {vol: 0.45*Math.min(1, a + 0.2), vary: 0.06, max: 2}); },
  spin(){ play('spin', {vol: 0.6, vary: 0.04, max: 2}); },
  slide(){ play('slide', {vol: 0.5, vary: 0.05, max: 1}); },
  whoosh(){ play('whoosh', {vol: 0.55, vary: 0.08, max: 3}); },
  pound(){ play('pound', {vol: 0.85, max: 2}); },
  coin(k){ play('coin', {vol: 0.5, rate: k || 1, max: 4}); },
  heart(){ play('heart', {vol: 0.6}); },
  ring(n){ play('ring', {vol: 0.6, rate: semi([0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24][Math.min(14, (n || 1) - 1)] - 5), max: 3}); },
  fanfare(){ play('fanfare', {vol: 0.75, max: 1}); Music.duck(2.2); },
  quest(){ play('quest', {vol: 0.75, max: 1}); Music.duck(2.0); },
  pinget(){ play('pinget', {vol: 0.85, max: 1}); Music.duck(4.4); },
  strike(){ play('pins', {vol: 0.9}); play('strike', {vol: 0.8, delay: 0.15, max: 1}); Music.duck(2.3); },
  hurt(){ play('hurt', {vol: 0.6, vary: 0.04, max: 1}); },
  faint(){ play('faint', {vol: 0.7, max: 1}); Music.duck(3.2); },
  pop(){ play('pop', {vol: 0.6, vary: 0.1}); },
  pin(){ play('pin' + (Math.random()*3 | 0), {vol: 0.55, vary: 0.1, max: 3}); },
  pins(){ play('pins', {vol: 0.8, max: 2}); },
  thud(v){ play('thud', {vol: 0.65*(v || 1), vary: 0.08, max: 3}); },
  roll(){ play('roll', {vol: 0.55, vary: 0.05, max: 2}); },
  launch(){ play('launch', {vol: 0.7, max: 1}); },
  bell(i){ play('bell', {vol: 0.7, rate: semi([0, 2, 4, 7, 9, 12][(i || 0) % 6]), max: 3}); },
  blip(v){ if((v || 0) >= 1) play('menu', {vol: 0.5, max: 2}); else play('voice' + (Math.random()*6 | 0), {vol: 0.3, rate: 1, max: 2}); },
  talk(who){ let h = 7; for(const ch of (who || '')) h = (h*31 + ch.charCodeAt(0)) % 997; const r = 0.82 + (h % 13)*0.05;
    play('voice' + (Math.random()*6 | 0), {vol: 0.28, rate: r*(1 + (Math.random() - 0.5)*0.08), max: 1}); },
  menu(){ play('menu', {vol: 0.5, max: 2}); },
  select(){ play('select', {vol: 0.55, max: 2}); },
  back(){ play('back', {vol: 0.5, max: 2}); },
  bossHit(){ play('bossHit', {vol: 0.85, max: 1}); },
  switch(){ play('switch', {vol: 0.6}); },
  zap(){ play('zap', {vol: 0.55}); },
  shatter(){ play('shatter', {vol: 0.8}); },
  squash(){ play('squash', {vol: 0.85}); }
};
// ---------------- music ----------------
const TRACK_ALIAS = {chase: 'challenge', race: 'challenge'};
const Music = {
  cur: null, regionSong: 'hub', override: null, src: null, gain: null, paused: false,
  want(){ const s = this.override || this.regionSong; return TRACK_ALIAS[s] || s; },
  start(){},
  region(name){ this.regionSong = name; this.update(); },
  set(name){ this.override = name; this.update(); },
  ready(k){ if(k === this.want() && !this.src) this.update(true); },
  update(force){
    const A = Audio0, k = this.want(); if(!A.ctx) return;
    if(k === this.cur && !force) return;
    const b = A.bufs['m_' + k]; const c = A.ctx, t = c.currentTime;
    if(this.src){ const g = this.gain, s = this.src; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0.0001, t + 0.9); s.stop(t + 1.0); this.src = null; }
    this.cur = k;
    if(!b) return;   // will start in ready()
    const st = A.musStart[k], L = SND.meta[k];
    const src = c.createBufferSource(); src.buffer = b; src.loop = true; src.loopStart = st; src.loopEnd = st + L;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(1, t + 0.5);
    src.connect(g); g.connect(A.mus); src.start(t + 0.05, st); this.t0 = t + 0.05;
    this.src = src; this.gain = g;
  },
  pause(p){ this.paused = p; const A = Audio0; if(!A.ctx) return; const t = A.ctx.currentTime;
    A.musLP.frequency.cancelScheduledValues(t); A.musLP.frequency.setTargetAtTime(p ? 700 : 20000, t, 0.08);
    A.mus.gain.cancelScheduledValues(t); A.mus.gain.setTargetAtTime(A.musV*(p ? 0.55 : 1), t, 0.08); },
  duck(sec){ const A = Audio0; if(!A.ctx) return; const t = A.ctx.currentTime, g = A.mus.gain;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(A.musV*0.12, t + 0.08);
    g.setValueAtTime(A.musV*0.12, t + sec); g.linearRampToValueAtTime(A.musV*(this.paused ? 0.55 : 1), t + sec + 0.9); }
};
['pointerdown', 'keydown', 'touchstart', 'mousedown'].forEach(ev => addEventListener(ev, () => { Audio0.init(); if(Audio0.ctx && Audio0.ctx.state === 'suspended') Audio0.ctx.resume(); }, {passive: true, capture: true}));

// =====================================================================
//  INPUT — keyboard, mouse, touch, gamepad
// =====================================================================
const IN = {mx: 0, my: 0, cx: 0, cy: 0, jump: false, spin: false, slide: false, jumpP: false, spinP: false, slideP: false, anyP: false,
  keys: {}, kh: {}, hit: {}, prev: {}, touch: false, lockMouse: false, mapP: false, pauseP: false};
const KEYMAP = {jump: ['Space'], spin: ['KeyE', 'KeyJ', 'Enter'], slide: ['ShiftLeft', 'ShiftRight', 'KeyK', 'KeyC'], map: ['KeyM', 'Tab'], pause: ['KeyP', 'Escape']};
addEventListener('keydown', e => { if(!e.repeat) IN.anyKeyHit = true; IN.keys[e.code] = true; if(!e.repeat) IN.kh[e.code] = 1; if(['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); });
addEventListener('keyup', e => { IN.keys[e.code] = false; });
addEventListener('blur', () => { IN.keys = {}; });
let mouseDX = 0, mouseDY = 0, mouseDown = false, mouseClick = false;
addEventListener('mousemove', e => {
  if(document.pointerLockElement || mouseDown){ mouseDX += e.movementX; mouseDY += e.movementY; }
});
addEventListener('mousedown', e => { if(e.target.closest && e.target.closest('.ui, .overlay, #titleUI, button, a')) return; mouseDown = true;
  // first click into the game grabs the mouse (camera on mouse movement); afterwards a click spins
  if(typeof AIM !== 'undefined' && AIM.on) return;
  if(typeof RUNNING !== 'undefined' && RUNNING && !document.pointerLockElement && !IN.touch && e.target.tagName === 'CANVAS' && !PAUSED && !UI.mapOpen && !UI.shopOpen){
    try { const r = e.target.requestPointerLock(); if(r && r.catch) r.catch(() => {}); } catch(err) {}
    if(!IN.lockedOnce){ IN.lockedOnce = true; return; } }
  if(e.button === 0) mouseClick = true; });
addEventListener('mouseup', () => { mouseDown = false; });
document.addEventListener('pointerlockchange', () => {
  if(!document.pointerLockElement && typeof RUNNING !== 'undefined' && RUNNING && !PAUSED && !UI.mapOpen && !UI.shopOpen && !PINGET && !UI.dialog) UI.togglePause();
});
// touch: left half = joystick, right half = camera; buttons are DOM elements
const TOUCH = {joy: null, cam: null, btn: {}};
function setupTouch(root){
  const st = root.querySelector('#touch');
  const knob = st.querySelector('.knob'), base = st.querySelector('.joy');
  const uiHit = el => el && el.closest && el.closest('.ui, .overlay, #titleUI, button, input, select, a');
  root.addEventListener('touchstart', e => {
    IN.touch = true; document.body.classList.add('touchmode');
    if(!RUNNING) return;
    if(UI.dialog && !uiHit(e.target)) UI.advance = true;
    for(const t of e.changedTouches){
      const b = t.target.closest && t.target.closest('[data-btn]');
      if(b){ TOUCH.btn[t.identifier] = b.dataset.btn; IN[b.dataset.btn + 'T'] = true; IN.hit[b.dataset.btn] = 1; b.classList.add('on'); continue; }
      if(uiHit(t.target)) continue;
      if(AIM.on) continue;
      if(t.clientX < innerWidth*0.45 && !TOUCH.joy){ TOUCH.joy = {id: t.identifier, x: t.clientX, y: t.clientY, dx: 0, dy: 0};
        base.style.left = (t.clientX - 60) + 'px'; base.style.top = (t.clientY - 60) + 'px'; base.style.display = 'block'; }
      else if(!TOUCH.cam) TOUCH.cam = {id: t.identifier, x: t.clientX, y: t.clientY};
    }
    if(![...e.changedTouches].some(t => uiHit(t.target) && !(t.target.closest && t.target.closest('[data-btn]')))) e.preventDefault();
  }, {passive: false});
  root.addEventListener('touchmove', e => {
    for(const t of e.changedTouches){
      if(TOUCH.joy && t.identifier === TOUCH.joy.id){
        let dx = t.clientX - TOUCH.joy.x, dy = t.clientY - TOUCH.joy.y; const l = Math.hypot(dx, dy);
        if(l > 55){ dx *= 55/l; dy *= 55/l; }
        TOUCH.joy.dx = dx/55; TOUCH.joy.dy = dy/55; knob.style.transform = `translate(${dx}px, ${dy}px)`;
      } else if(TOUCH.cam && t.identifier === TOUCH.cam.id){
        mouseDX += (t.clientX - TOUCH.cam.x)*1.6; mouseDY += (t.clientY - TOUCH.cam.y)*1.6; TOUCH.cam.x = t.clientX; TOUCH.cam.y = t.clientY;
      }
    }
    if(RUNNING && !(e.target.closest && e.target.closest('.overlay, #map, #shop, #pause, #credits'))) e.preventDefault();
  }, {passive: false});
  const end = e => {
    for(const t of e.changedTouches){
      if(TOUCH.btn[t.identifier]){ const n = TOUCH.btn[t.identifier]; IN[n + 'T'] = false; delete TOUCH.btn[t.identifier];
        st.querySelectorAll(`[data-btn="${n}"]`).forEach(b => b.classList.remove('on')); }
      if(TOUCH.joy && t.identifier === TOUCH.joy.id){ TOUCH.joy = null; knob.style.transform = ''; base.style.display = 'none'; }
      if(TOUCH.cam && t.identifier === TOUCH.cam.id) TOUCH.cam = null;
    }
  };
  root.addEventListener('touchend', end); root.addEventListener('touchcancel', end);
}
function pollInput(){
  const k = IN.keys, any = arr => arr.some(c => k[c] || IN.kh[c]);
  let mx = 0, my = 0;
  if(k.KeyA || k.ArrowLeft) mx -= 1; if(k.KeyD || k.ArrowRight) mx += 1;
  if(k.KeyW || k.ArrowUp) my += 1; if(k.KeyS || k.ArrowDown) my -= 1;
  let cx = 0, cy = 0;
  if(k.KeyL) cx += 1; if(k.KeyH) cx -= 1; if(k.KeyU) cy -= 1; if(k.KeyN) cy += 1;
  let jump = any(KEYMAP.jump) || IN.jumpT || IN.hit.jump, spin = any(KEYMAP.spin) || mouseClick || IN.spinT || IN.hit.spin, slide = any(KEYMAP.slide) || IN.slideT || IN.hit.slide;
  let map = any(KEYMAP.map) || IN.mapT, pause = any(KEYMAP.pause) || IN.pauseT;
  mouseClick = false; IN.hit = {}; IN.kh = {};
  if(TOUCH.joy){ mx += TOUCH.joy.dx; my -= TOUCH.joy.dy; }
  // gamepad
  const gps = navigator.getGamepads ? navigator.getGamepads() : [];
  for(const g of gps){ if(!g) continue;
    const dz = v => Math.abs(v) < 0.18 ? 0 : v;
    mx += dz(g.axes[0]); my -= dz(g.axes[1]); cx += dz(g.axes[2] || 0)*1.2; cy += dz(g.axes[3] || 0)*1.2;
    const b = i => g.buttons[i] && g.buttons[i].pressed;
    jump = jump || b(0); spin = spin || b(2) || b(5); slide = slide || b(1) || b(6) || b(7) || b(4); map = map || b(8); pause = pause || b(9);
    if(b(12)) my += 1; if(b(13)) my -= 1; if(b(14)) mx -= 1; if(b(15)) mx += 1;
  }
  const l = Math.hypot(mx, my); if(l > 1){ mx /= l; my /= l; }
  IN.mx = mx; IN.my = my; IN.cx = cx; IN.cy = cy;
  IN.jumpP = jump && !IN.jump; IN.spinP = spin && !IN.spin; IN.slideP = slide && !IN.slide;
  IN.mapP = map && !IN.map; IN.pauseP = pause && !IN.pause;
  IN.anyP = IN.jumpP || IN.spinP;
  // menu navigation edges
  let nu = !!(k.ArrowUp || k.KeyW), nd = !!(k.ArrowDown || k.KeyS), en = !!(k.Enter || k.NumpadEnter), bk = !!(k.Escape || k.Backspace);
  for(const g of gps){ if(!g) continue; const b = i => g.buttons[i] && g.buttons[i].pressed; nu = nu || b(12) || g.axes[1] < -0.6; nd = nd || b(13) || g.axes[1] > 0.6; en = en || b(0) || b(9); bk = bk || b(1); }
  IN.navUp = nu && !IN._nu; IN.navDown = nd && !IN._nd; IN.enterP = en && !IN._en; IN.backP = bk && !IN._bk;
  IN._nu = nu; IN._nd = nd; IN._en = en; IN._bk = bk;
  IN.anyKeyP = !!IN.anyKeyHit; IN.anyKeyHit = false;
  for(const g of gps){ if(g && g.buttons.some(b => b.pressed)) { if(!IN._gpAny) IN.anyKeyP = true; IN._gpAny = true; } else if(g) IN._gpAny = false; }
  IN.jump = jump; IN.spin = spin; IN.slide = slide; IN.map = map; IN.pause = pause;
  IN.lookX = mouseDX; IN.lookY = mouseDY; mouseDX = 0; mouseDY = 0;
}

// =====================================================================
//  PLAYER — spherical-gravity platformer physics
// =====================================================================
const PL = {
  pos: [0, 21, 0], vel: [0, 0, 0], up: [0, 1, 0], fwd: [0, 0, 1], planet: null, ground: false, groundT: 0, airT: 0,
  jumps: 0, jumpBuf: 0, spinT: 0, spinCD: 0, airSpin: false, slideT: 0, pound: 0, hurtT: 0, hearts: 3, maxHearts: 3,
  walk: 0, speed: 0, anim: {}, onPlat: null, dead: 0, flight: null, lock: false, squashT: 0, landT: 0, checkpoint: null, blinkT: 2
};
const RAD = 0.42, GRAV = 27, JUMP = 11.2, RUN = 8.2, SLIDE_V = 14.5;
function setPlanet(Pn){ PL.planet = Pn; }
function planetAt(p, cur){
  let best = null, ba = 1e9;
  for(const Q of PLANETS){
    if(Q === CASTLE && !STATE.castleOpen) continue;
    const d = dist(p, Q.c); if(d > Q.field) continue;
    const alt = d - Q.r; if(alt < ba){ ba = alt; best = Q; }
  }
  return best || cur;
}
function hurtPlayer(src, amount){
  if(PL.hurtT > 0 || PL.dead > 0 || PL.flight || AIM.on || RIDE.on) return;
  PL.hearts -= amount || 1; PL.hurtT = 1.6; SFX.hurt();
  const away = norm(proj(sub(PL.pos, src), PL.up));
  PL.vel = add(mul(away, 7), mul(PL.up, 7)); PL.ground = false; PL.slideT = 0; PL.pound = 0;
  if(PL.hearts <= 0){ PL.dead = 2.0; UI.toast('Autsch! Pino muss sich kurz ausruhen …'); SFX.faint(); }
}
function respawn(){
  const cp = PL.checkpoint || {P: HUB, d: [0, 1, 0]};
  PL.planet = cp.P; PL.pos = onSurf(cp.P, cp.d, 0.5); PL.vel = [0, 0, 0]; PL.hearts = PL.maxHearts; PL.hurtT = 1.5; PL.dead = 0;
  PL.up = cp.d; PL.fwd = basisFrom(cp.d, [0, 0, 1])[2]; CAM.dir = mul(PL.fwd, 1);
}
function collideStatic(P, pos, vel, up){
  let grounded = null;
  const check = list => {
    for(const c of list){ if(c.off) continue;
      if(c.k === 's'){
        const dd = sub(pos, c.p), l = len(dd), m = c.r + RAD;
        if(l < m && l > 1e-5){ const n = mul(dd, 1/l); pos = madd(pos, n, m - l); const vn = dot(vel, n); if(vn < 0) vel = madd(vel, n, -vn);
          if(dot(n, up) > 0.65) grounded = c; }
      } else if(c.k === 'c'){
        const base = c.press >= 0 && c.pressOff ? madd(c.p, c.up, c.pressOff) : c.p;
        const v = sub(pos, base), y = dot(v, c.up), rad = sub(v, mul(c.up, y)), rl = len(rad);
        if(y > -RAD && y < c.h + RAD && rl < c.r + RAD*0.6){
          const top = c.h + RAD - y, side = c.r + RAD*0.6 - rl;
          if(top < side + 0.15 && y > c.h - 0.35){ pos = madd(pos, c.up, top); const vn = dot(vel, c.up); if(vn < 0){ vel = madd(vel, c.up, -vn); grounded = c; } }
          else if(rl > 1e-4){ const n = mul(rad, 1/rl); pos = madd(pos, n, side); const vn = dot(vel, n); if(vn < 0) vel = madd(vel, n, -vn); }
          else if(y < c.h*0.5){ pos = madd(pos, c.up, -(y + RAD)); }
        }
      }
    }
  };
  check(P.cols);
  if(P.group === 'garden') for(const Q of PLANETS) if(Q !== P && Q.group === 'garden' && dist(Q.c, pos) < Q.r + 6) check(Q.cols);
  for(const c of DYN_COLS) check([c]);
  return {pos, vel, grounded};
}
const DYN_COLS = [];
function stepPlayer(dt){
  if(RIDE.on){ RIDE.step(dt); return; }
  if(PL.flight){ stepFlight(dt); return; }
  if(PL.dead > 0){ PL.dead -= dt; if(PL.dead <= 0) respawn(); return; }
  PL.hurtT = Math.max(0, PL.hurtT - dt); PL.spinCD = Math.max(0, PL.spinCD - dt); PL.jumpBuf = Math.max(0, PL.jumpBuf - dt);
  const P0 = PL.planet; const Pn = planetAt(PL.pos, P0);
  if(Pn !== P0){ PL.planet = Pn; onEnterPlanet(Pn, P0); }
  const P = PL.planet;
  const up = norm(sub(PL.pos, P.c)); PL.up = up;
  // camera-relative input on the tangent plane
  const cf = norm(proj(CAM.dir, up)), cr = norm(cross(cf, up));
  let wish = PL.lock ? [0, 0, 0] : add(mul(cf, IN.my), mul(cr, IN.mx));
  const wl = len(wish);
  let vh = proj(PL.vel, up), vv = dot(PL.vel, up);
  const fr = P.friction;
  if(IN.jumpP) PL.jumpBuf = 0.14;
  // belly slide (ground) / ground pound (air)
  if(IN.slideP && !PL.lock && !PL.carry){
    if(PL.ground && PL.slideT <= 0){ PL.slideT = 0.9; const d = wl > 0.1 ? norm(wish) : PL.fwd; vh = mul(d, Math.max(len(vh), SLIDE_V)); SFX.slide(); }
    else if(!PL.ground && PL.pound === 0 && PL.airT > 0.12){ PL.pound = 1; vh = [0, 0, 0]; vv = 2; PL.poundT = 0; SFX.whoosh(); }
  }
  if(PL.slideT > 0){
    PL.slideT -= dt*(fr < 0.5 ? 0.35 : 1);
    if(PL.slideT <= 0 && IN.slide && PL.ground) PL.slideT = 0.05;
    const sp = len(vh);
    if(wl > 0.1 && sp > 0.1) vh = mul(norm(madd(mul(vh, 1/sp), wish, dt*2.2)), sp);
    vh = mul(vh, Math.max(0, 1 - dt*(fr < 0.5 ? 0.15 : 0.9)));
    if(fr < 0.5 && PL.ground) vh = mul(vh, Math.min(1.035, 1 + dt*0.6));
    if(len(vh) > 22) vh = mul(norm(vh), 22);
    if(PL.jumpBuf > 0 && PL.ground){ PL.slideT = 0; vv = JUMP*0.85; vh = mul(vh, 1.1); PL.ground = false; PL.jumpBuf = 0; SFX.jump(1.1); PL.longJump = true; }
  } else if(PL.pound){
    PL.poundT += dt; vh = [0, 0, 0];
    vv = PL.poundT < 0.22 ? 0.5 : -26;
  } else {
    const target = mul(wish, RUN*(PL.carry ? 0.85 : 1));
    const acc = PL.ground ? (fr < 0.5 ? 9 : 40) : 14;
    const dv = sub(target, vh), dl = len(dv);
    if(dl > 0) vh = madd(vh, dv, Math.min(1, acc*dt/dl));
    // jumping (coyote + buffer), triple-ish rhythm
    if(PL.jumpBuf > 0 && (PL.ground || PL.groundT > -0.12)){
      const chain = PL.landT < 0.25 ? Math.min(PL.jumps + 1, 2) : 0;
      PL.jumps = chain; vv = JUMP*[1, 1.12, 1.3][chain]; PL.ground = false; PL.groundT = -1; PL.jumpBuf = 0; PL.airSpin = false;
      SFX.jump(1 + chain*0.15); PL.flipT = chain === 2 ? 0.0001 : 0;
    }
  }
  // spin attack (and a little hover in the air)
  if(IN.spinP && PL.carry && !PL.lock && !UI.talkTarget){ if(PL.ground) AIM.begin(); else throwBall(); IN.spinP = false; }
  if(IN.spinP && PL.spinCD <= 0 && !PL.lock && !PL.pound && !UI.talkTarget){
    PL.spinT = 0.4; PL.spinCD = 0.5; SFX.spin();
    if(!PL.ground && !PL.airSpin){ PL.airSpin = true; vv = Math.max(vv, 5.5); }
    onSpin();
  }
  if(PL.spinT > 0) PL.spinT -= dt;
  // gravity (lighter at the jump apex while holding jump)
  const g = GRAV*(IN.jump && vv > 0 ? 0.62 : 1)*(PL.spinT > 0 && !PL.ground ? 0.5 : 1);
  if(!PL.ground) vv -= g*dt; else vv = Math.min(vv, 0) - g*dt*0.5;
  vv = Math.max(vv, -30);
  PL.vel = add(vh, mul(up, vv));
  // integrate
  let np = madd(PL.pos, PL.vel, dt);
  // terrain
  const nup = norm(sub(np, P.c)), sr = surfR(P, nup);
  let grounded = false, alt = dist(np, P.c) - sr;
  if(alt < RAD && dot(PL.vel, nup) <= 0.01){ np = add(P.c, mul(nup, sr + RAD)); grounded = true; }
  else if(alt < RAD){ np = add(P.c, mul(nup, sr + RAD)); }
  else if(PL.ground && !PL.onPlat && vv <= 0.01 && !PL.pound && alt < RAD + 0.45){ np = add(P.c, mul(nup, sr + RAD)); grounded = true; }  // stick to slopes & curvature
  const cr2 = collideStatic(P, np, PL.vel, nup);
  np = cr2.pos; PL.vel = cr2.vel; if(cr2.grounded) grounded = true;
  PL.onPlat = cr2.grounded;
  // parallel transport the horizontal velocity and facing onto the new tangent plane
  const up2 = norm(sub(np, P.c));
  const vh2 = proj(PL.vel, up), vv2 = dot(PL.vel, up), hl = len(vh2);
  PL.vel = add(hl > 1e-5 ? mul(norm(proj(vh2, up2)), hl) : [0, 0, 0], mul(up2, vv2));
  if(grounded){ const vn = dot(PL.vel, up2); if(vn < 0) PL.vel = madd(PL.vel, up2, -vn); }
  PL.pos = np;
  const wasGround = PL.ground;
  PL.ground = grounded;
  if(grounded){
    if(!wasGround){ // landing
      PL.landT = 0; PL.squashT = 0.18; PL.longJump = false; SFX.land(PL.airT);
      if(PL.pound){ PL.pound = 0; onPound(); }
      if(PL.airT > 0.35) FX.puff(PL.pos, up2, [0.95, 0.97, 1.0], 6);
    }
    PL.groundT = 0; PL.airT = 0; PL.airSpin = false;
    PL.landT += dt;
  } else { PL.groundT -= dt; PL.airT += dt; if(PL.airT > 0.2 && PL.landT > 0.25) PL.jumps = 0; }
  // facing
  const hv = proj(PL.vel, up2), hs = len(hv);
  PL.fwd = norm(proj(PL.fwd, up2));
  if(hs > 0.6 && !PL.pound){ const tgt = norm(hv); PL.fwd = norm(vlerp(PL.fwd, tgt, Math.min(1, dt*(PL.ground ? 14 : 6)))); }
  else if(wl > 0.1){ PL.fwd = norm(vlerp(PL.fwd, norm(wish), Math.min(1, dt*10))); }
  PL.speed = hs; { const o = PL.fwdO || PL.fwd, tr = dot(cross(o, PL.fwd), up2)/dt; PL.turn = lerp(PL.turn || 0, clamp(-tr*0.12, -1, 1)*Math.min(1, hs/6), 0.18); PL.fwdO = PL.fwd.slice(); }
  const w0 = Math.floor(PL.walk*2); PL.walk += dt*hs*0.28;
  if(PL.ground && hs > 4 && Math.floor(PL.walk*2) !== w0 && PL.slideT <= 0){ FX.puff(madd(PL.pos, up2, -RAD + 0.05), up2, [1, 1, 1], 1); SFX.step(); footprint(); }
  if(PL.slideT > 0 && PL.ground && (PL.trT = (PL.trT || 0) - hs*dt) < 0){ PL.trT = 0.35; footprint(true); }
  PL.up = up2;
  if(PL.flipT > 0) PL.flipT += dt;
  if(PL.squashT > 0) PL.squashT -= dt;
  // snow trail when sliding
  if(PL.slideT > 0 && PL.ground && Math.random() < 0.6) FX.puff(madd(PL.pos, up2, -0.3), up2, [1, 1, 1], 1);
  // fell into nothing for too long?
  if(dist(PL.pos, P.c) > P.field + 25) respawn();
}
// ---------- launch-star flight ----------
function launch(star){
  RIDE.off();
  const T = star.to;
  const sp = onSurf(star.P, star.d), d0 = norm(sub(sp, star.P.c)), p0 = madd(sp, d0, 1.6);
  const p3 = onSurf(T.P, T.d, 0.5);
  const D = dist(p0, p3);
  PL.flight = {t: 0, T: clamp(D/40, 1.8, 4.2), p0, p1: madd(p0, d0, D*0.45), p2: madd(p3, T.d, D*0.4), p3, P: T.P, d: T.d};
  PL.vel = [0, 0, 0]; PL.slideT = 0; PL.pound = 0; SFX.launch(); Music.duck(0.5);
}
function bez(f, u){ const a = 1 - u; return add(add(mul(f.p0, a*a*a), mul(f.p1, 3*a*a*u)), add(mul(f.p2, 3*a*u*u), mul(f.p3, u*u*u))); }
function stepFlight(dt){
  const f = PL.flight; f.t += dt/f.T;
  const u = ss(0, 1, f.t)*0.85 + f.t*0.15;
  const p = bez(f, Math.min(1, u)), pn = bez(f, Math.min(1, u + 0.01));
  PL.fwd = norm(sub(pn, p)); PL.pos = p;
  PL.up = norm(sub(p, (f.t < 0.5 ? PL.planet : f.P).c));
  if(Math.random() < 0.8) point(p, [1, 0.9, 0.4], 0.9, 0.35);
  if(f.t >= 1){
    PL.flight = null; const old = PL.planet; PL.planet = f.P; PL.pos = f.p3; PL.up = f.d; PL.fwd = basisFrom(f.d, PL.fwd)[2];
    PL.vel = [0, 0, 0]; PL.ground = false; CAM.dir = mul(PL.fwd, 1); onEnterPlanet(f.P, old); SFX.land(1);
    PL.checkpoint = {P: f.P, d: f.d};
  }
}

// =====================================================================
//  CAMERA — follows Pino around the little planets
// =====================================================================
const CAM = {dir: [0, 0, 1], pitch: 0.26, dist: 6.6, pos: [0, 25, -8], up: [0, 1, 0], tgt: [0, 21, 0], idle: 0, fov: 1.0, override: null, shake: 0};
function stepCamera(dt){
  const up = PL.up;
  CAM.up = norm(vlerp(CAM.up, up, Math.min(1, dt*(PL.flight ? 3 : 5))));
  // keep the yaw direction tangent (parallel transport)
  CAM.dir = proj(CAM.dir, CAM.up); if(len(CAM.dir) < 0.05) CAM.dir = proj(PL.fwd, CAM.up); CAM.dir = norm(CAM.dir);
  const sens = 0.0042*(CAM.sens || 1), inv = CAM.invert ? -1 : 1;
  let yaw = -IN.lookX*sens - IN.cx*dt*2.4, pit = (IN.lookY*sens*0.8 + IN.cy*dt*1.6)*inv;
  if(Math.abs(yaw) + Math.abs(pit) > 1e-4) CAM.idle = 0; else CAM.idle += dt;
  CAM.dir = norm(rotAxis(CAM.dir, CAM.up, yaw));
  CAM.pitch = clamp(CAM.pitch + pit, -0.1, 1.25);
  // auto-follow behind Pino while he runs
  const cv = RIDE.on ? len(RIDE.e.v) : PL.speed;
  if(CAM.idle > (IN.touch ? 0.45 : 1.0) && cv > 2 && !PL.flight){
    const f = norm(proj(PL.fwd, CAM.up)), side = dot(cross(CAM.dir, f), CAM.up);
    if(dot(CAM.dir, f) > -0.5) CAM.dir = norm(rotAxis(CAM.dir, CAM.up, side*dt*(IN.touch || RIDE.on ? 1.9 : 1.2)));
  }
  if(PL.flight){ CAM.dir = norm(vlerp(CAM.dir, proj(PL.fwd, CAM.up), Math.min(1, dt*3))); }
  let tgt = madd(PL.pos, CAM.up, 1.35);
  if(CAM.ballFollow && CAM.ballFollow.P === PL.planet && CAM.ballFollow.t < 3) tgt = vlerp(tgt, madd(CAM.ballFollow.p, CAM.up, 0.6), 0.45*ss(0, 0.4, CAM.ballFollow.t));
  CAM.tgt = vlerp(CAM.tgt, tgt, Math.min(1, dt*12));
  CAM.ex = lerp(CAM.ex || 0, RIDE.on ? 3.6 : 0, Math.min(1, dt*4));
  let d = CAM.dist*(PL.flight ? 1.4 : 1) + CAM.ex + (PL.planet === CASTLE && BOSS.king && BOSS.king.active ? 4 : 0);
  let pos = add(CAM.tgt, add(mul(CAM.dir, -d*Math.cos(CAM.pitch)), mul(CAM.up, d*Math.sin(CAM.pitch) + 0.6)));
  // stay out of the ground
  const P = PL.planet;
  const cd = norm(sub(pos, P.c)), minR = surfR(P, cd) + 0.8;
  if(dist(pos, P.c) < minR) pos = add(P.c, mul(cd, minR));
  // and out of igloos, rocks, towers
  for(const c of P.cols){
    if(c.k === 's'){ const dd = sub(pos, c.p), l = len(dd), m = c.r + 0.6; if(l < m && l > 1e-4) pos = madd(pos, dd, (m - l)/l); }
    else if(c.k === 'c'){ const v = sub(pos, c.p), y = dot(v, c.up); if(y > -0.5 && y < c.h + 0.6){ const r = sub(v, mul(c.up, y)), rl = len(r), m = c.r + 0.6;
      if(rl < m && rl > 1e-4){ if(y > c.h - 0.4) pos = madd(pos, c.up, c.h + 0.6 - y); else pos = madd(pos, r, (m - rl)/rl); } } }
  }
  CAM.pos = vlerp(CAM.pos, pos, Math.min(1, dt*10));
  if(CAM.shake > 0){ CAM.shake -= dt; const s = CAM.shake*0.4; CAM.pos = add(CAM.pos, [(Math.random() - 0.5)*s, (Math.random() - 0.5)*s, (Math.random() - 0.5)*s]); }
}

// =====================================================================
//  GAME STATE, QUESTS, ENTITIES
// =====================================================================
const DEFAULT_STATE = () => ({name: 'Meine Galaxie', pins: {}, fish: 0, q: {}, castleOpen: false, kingDone: false, beanie: 0, owned: {0: true}, heartUp: false, introDone: false, time: 0, gfish: {}, deaths: 0, got: {}});
const STATE = DEFAULT_STATE();
let CUR_SLOT = 0;
const PIN_TOTAL = 20, PIN_NEED = 10;
const pinCount = () => Object.keys(STATE.pins).length;
const BEANIES = [
  {name: 'Sonnengelb', c: [COL.yellow, COL.red, COL.red], cost: 0},
  {name: 'Rot-Weiß', c: [[0.9, 0.15, 0.15], COL.white, COL.white], cost: 20},
  {name: 'Gletscherblau', c: [[0.2, 0.5, 0.95], COL.white, [0.6, 0.85, 1.0]], cost: 35},
  {name: 'Pinkes Polarlicht', c: [[1.0, 0.45, 0.75], [0.6, 0.2, 0.8], [0.6, 1.0, 0.8]], cost: 50},
  {name: 'Königsgold', c: [COL.gold, [0.6, 0.1, 0.5], [1.0, 1.0, 0.8]], cost: 90}
];
if(XMAS) BEANIES.push({name: 'Weihnachtsmütze', c: [[0.92, 0.12, 0.16], [0.92, 0.12, 0.16], COL.white], cost: 0, santa: true});
function save(){ try { localStorage.setItem(slotKey(CUR_SLOT), JSON.stringify(STATE)); } catch(e) {} }

const ENTS = [];
function ent(o){ ENTS.push(o); return o; }
const surfPos = (P, d, off) => onSurf(P, norm(d), off || 0);
const near = (p, r) => dist(PL.pos, p) < r;
const dirOf = (P, p) => norm(sub(p, P.c));
let FISH_ID = 0;

// ---------- particles ----------
const PARTS = [];
const FX = {
  puff(p, up, c, n){ for(let i = 0; i < n; i++) PARTS.push({p: add(p, [(Math.random() - 0.5)*0.6, (Math.random() - 0.5)*0.6, (Math.random() - 0.5)*0.6]),
    v: add(mul(up, 1 + Math.random()*1.5), [(Math.random() - 0.5)*2, (Math.random() - 0.5)*2, (Math.random() - 0.5)*2]), life: 0.45 + Math.random()*0.3, t: 0, c, s: 0.3 + Math.random()*0.35, g: 0, puff: 1}); },
  burst(p, c, n, sp){ for(let i = 0; i < n; i++){ const d = norm([Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5]);
    PARTS.push({p: p.slice(), v: mul(d, (sp || 6)*(0.5 + Math.random())), life: 0.6 + Math.random()*0.6, t: 0, c, s: 0.3 + Math.random()*0.3, g: 1}); } },
  stars(p, up, n){ for(let i = 0; i < n; i++){ const a = i/n*TAU; const B = basisFrom(up, [1, 0, 0]);
    PARTS.push({p: madd(p, up, 1.5), v: add(mul(B[0], Math.cos(a)*3), add(mul(B[2], Math.sin(a)*3), mul(up, 2))), life: 0.8, t: 0, c: [1, 0.9, 0.3], s: 0.4, g: 0}); } }
};
function stepParts(dt){
  for(let i = PARTS.length - 1; i >= 0; i--){ const q = PARTS[i]; q.t += dt; if(q.t > q.life){ PARTS.splice(i, 1); continue; }
    q.p = madd(q.p, q.v, dt); q.v = mul(q.v, 1 - dt*1.5);
    if(q.g){ const P = PL.planet; q.v = madd(q.v, norm(sub(P.c, q.p)), 12*dt); }
    const k = q.t/q.life; if(q.puff) puffPt(q.p, q.c, k < 0.65 ? 1 : 1 - (k - 0.65)/0.35, q.s*(0.35 + 0.65*ss(0, 0.3, k))*(1 - 0.75*ss(0.45, 1, k))); else point(q.p, q.c, (1 - k)*0.9, q.s*(1 - 0.4*k)); }
  if(PARTS.length > 600) PARTS.splice(0, PARTS.length - 600);
}

// ---------- collectibles ----------
function fishRing(P, d, n, r, gold){
  const B = basisFrom(d, [1, 0, 0]);
  for(let i = 0; i < n; i++){ const a = i/n*TAU; const dd = norm(add(d, add(mul(B[0], Math.cos(a)*r/P.r), mul(B[2], Math.sin(a)*r/P.r))));
    ent({type: 'fish', P, d: dd, id: 'f' + (FISH_ID++), off: 0}); }
}
function fishLine(P, d0, d1, n, off){
  for(let i = 0; i < n; i++) ent({type: 'fish', P, d: norm(vlerp(d0, d1, i/(n - 1))), id: 'f' + (FISH_ID++), off: off || 0});
}
const GOLDPINS = {};
function goldPin(id, P, d, off, show, hint){ const e = ent({type: 'gpin', id, P, d: norm(d), off: off || 0, show: show || (() => true), hint}); GOLDPINS[id] = e; return e; }
let PINGET = null;
function collectPin(e){
  if(STATE.pins[e.id]) return;
  if(RIDE.on) RIDE.off(); if(NM.active) NM.stop(false);
  STATE.pins[e.id] = true; save();
  // the big moment: Pino holds the golden pin up high
  if(PL.carry){ PL.carry = false; }
  PINGET = {t: 0, e, n: pinCount(), fwd: PL.fwd.slice(), popped: false};
  // pick a camera angle with a clear view of Pino
  const up = PL.up; let best = null;
  for(const a of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, Math.PI, 2.5, -2.5]){
    const f = norm(rotAxis(proj(PL.fwd, up), up, a));
    if(camClear(PL.planet, madd(PL.pos, up, 1.0), add(madd(PL.pos, up, 1.25), mul(f, 4.6)))){ best = f; break; } }
  PINGET.fwd = best || PINGET.fwd;
  SFX.pinget(); R.flash = 0.55; FX.stars(PL.pos, PL.up, 18); CAM.shake = 0;
  if(document.pointerLockElement) try { document.exitPointerLock(); } catch(err) {}
}
function camClear(P, a, b){
  for(let i = 1; i <= 10; i++){
    const p = vlerp(a, b, i/10);
    if(dist(p, P.c) < surfR(P, norm(sub(p, P.c))) + 0.5) return false;
    for(const c of P.cols){
      if(c.k === 's'){ if(dist(p, c.p) < c.r + 0.35) return false; }
      else { const v = sub(p, c.p), y = dot(v, c.up); if(y > -0.6 && y < c.h + 0.6 && len(sub(v, mul(c.up, y))) < c.r + 0.4) return false; }
    }
  }
  return true;
}
function stepPinGet(dt){
  const G = PINGET; G.t += dt;
  PL.vel = [0, 0, 0]; PL.slideT = 0; PL.pound = 0; PL.spinT = 0;
  const up = PL.up, f = norm(rotAxis(G.fwd, up, 0.35*Math.sin(G.t*0.9)));
  const camP = add(madd(PL.pos, up, 1.3 - 0.15*ss(0, 2, G.t)), mul(f, 5.4 - 0.7*ss(0, 1.6, G.t)));
  G.cam = {pos: camP, tgt: madd(PL.pos, up, 0.9 + 0.45*ss(0.3, 1.2, G.t))};
  PL.fwd = norm(proj(sub(camP, PL.pos), up));
  if(G.t > 1.25 && !G.popped){ G.popped = true; UI.bigPop('GOLDKEGEL!', `${G.n} / ${PIN_TOTAL}`); FX.stars(madd(PL.pos, up, 2.2), up, 24); R.flash = 0.35; }
  if(Math.random() < 0.5) FX.burst(madd(PL.pos, up, 2.1 + Math.random()*0.4), [1, 0.85, 0.35], 1, 2.5);
  if(G.t > 4.3 || (G.t > 1.8 && (IN.jumpP || IN.spinP))){
    PINGET = null; PL.fwd = G.fwd;
    if(G.n >= PIN_NEED && !STATE.castleOpen){ STATE.castleOpen = true; save();
      UI.say([{who: 'Opa Pingu', t: 'Pino! Zehn Goldkegel leuchten! Die Eiskuppel um die Kegelburg bricht auf!'},
              {who: 'Opa Pingu', t: 'Der große Startstern in unserem Dorf bringt dich jetzt zur Burg. Hol Robbi zurück!'}]); }
  }
}

// ---------- NPCs ----------
function npc(o){ return ent(Object.assign({type: 'npc', off: 0}, o)); }

// =====================================================================
//  CONTENT
// =====================================================================
function buildContent(){
  // ---------------- HUB ----------------
  PL.checkpoint = {P: HUB, d: dirLL(80, 90)};
  npc({name: 'Opa Pingu', P: HUB, d: dirLL(78, 100), beanie: [[0.55, 0.58, 0.65], [0.3, 0.3, 0.35], COL.white], face: [0, -1, 0.2], marker: () => !STATE.q.opaTalked,
    talk(){ STATE.q.opaTalked = true;
      const n = pinCount();
      if(STATE.kingDone) return [{t: 'Du hast es geschafft, Pino! Robbi schnarcht wieder an seinem Lieblingsplatz. Wie schön leise es vorher war … äh, ich meine: wie schön!'}];
      if(STATE.castleOpen) return [{t: 'Die Kuppel ist offen! Spring auf den großen roten Startstern in der Dorfmitte. König Kegel wartet.'}];
      const lines = [{t: `Du hast ${n} Goldkegel. ${n < PIN_NEED ? `Noch ${PIN_NEED - n} bis zur Kegelburg! ` : ''}Die Startsterne rund ums Dorf bringen dich zu allen Planeten – in jeder Reihenfolge.`}];
      const hints = [];
      if(!STATE.pins.hubFish) hints.push('Die kleine Flocke hier im Dorf sucht ihre Goldfische.');
      if(!STATE.pins.hubTower) hints.push('Am Südpol unseres Planeten steht ein hoher Eisturm. Oben glitzert etwas …');
      if(!STATE.pins.bowlStrike || !STATE.pins.bowlChase) hints.push('Auf dem Bowlingmond gibt es zwei Herausforderungen.');
      if(!STATE.pins.snowBandits || !STATE.pins.snowBoss) hints.push('Auf der Schneeballwelt treiben Banditen ihr Unwesen – und ihr Boss Melonen-Max.');
      if(!STATE.pins.slideRace || !STATE.pins.slideCrystal) hints.push('Auf dem Rutschplanet wartet Kreischi die Raubmöwe auf ein Wettrennen.');
      if(!STATE.pins.gardenBells || !STATE.pins.gardenJump) hints.push('Im Kristallgarten klingen fünf Glocken. Und weit draußen gibt es einen Sternensprung.');
      if(!STATE.pins.factTower || !STATE.pins.factGears) hints.push('In der Kegelfabrik stampfen die Pressen. Ingenieurin Schraube braucht Hilfe.');
      if(hints.length) lines.push({t: 'Tipp: ' + hints[Math.floor(STATE.time/7) % hints.length]});
      lines.push({t: 'Folg einfach dem goldenen Pfeil! Mit T wechselst du das Ziel, mit M öffnest du die Galaxiekarte.'});
      return lines; }});
  // Flocke and the five golden fish
  const GF = [dirLL(30, 0), dirLL(-20, 70), dirLL(-45, 160), dirLL(5, 230), dirLL(-30, 300)];
  GF.forEach((d, i) => ent({type: 'gfish', P: HUB, d, i}));
  npc({name: 'Flocke', P: HUB, d: dirLL(72, 40), chick: true, beanie: [[0.5, 0.85, 1.0], COL.white, COL.white], face: [1, 0, 0],
    marker: () => !STATE.pins.hubFish,
    talk(){
      const n = Object.keys(STATE.gfish).length;
      if(STATE.pins.hubFish) return [{t: 'Danke, Pino! Meine Goldfische schwimmen jetzt wieder im Eimer. Blubb!'}];
      if(n >= 5){ STATE.q.hubFishDone = true; return [{t: 'MEINE GOLDFISCHE! Alle fünf! Du bist der Beste!'}, {t: 'Hier, den hab ich beim Spielen gefunden. Glänzt total!'}]; }
      return [{t: `Buhuu … meine fünf Goldfische sind weggehüpft! Überall auf der Heimatscholle!`}, {t: `Du hast schon ${n} von 5 gefunden. Sie glitzern golden!`}]; }});
  goldPin('hubFish', HUB, dirLL(72, 48), 0, () => STATE.q.hubFishDone);
  goldPin('hubTower', HUB, [0, -1, 0], 19.0 + 0.2);
  // the shop
  npc({name: 'Mützen-Mia', P: HUB, d: dirLL(66, 266), beanie: [[1.0, 0.45, 0.75], [0.6, 0.2, 0.8], [0.6, 1.0, 0.8]], face: [0, 0, 1], shop: true,
    talk(){ UI.openShop(); return null; }});
  // Robbi's empty spot
  ent({type: 'robbiSpot', P: HUB, d: dirLL(88, 90)});
  // launch stars from the village
  const toHub = (P, d) => ({P, d});
  ent({type: 'star', P: HUB, d: dirLL(55, 0), to: {P: BOWL, d: dirLL(-10, 175)}, label: 'Bowlingmond'});
  ent({type: 'star', P: HUB, d: dirLL(55, 72), to: {P: SNOW, d: [0, 1, 0]}, label: 'Schneeballwelt'});
  ent({type: 'star', P: HUB, d: dirLL(55, 144), to: {P: SLIDE, d: [0, 1, 0]}, label: 'Rutschplanet'});
  ent({type: 'star', P: HUB, d: dirLL(55, 216), to: {P: GARDEN[0], d: [0, 1, 0]}, label: 'Kristallgarten'});
  ent({type: 'star', P: HUB, d: dirLL(55, 288), to: {P: FACT, d: [0, 1, 0]}, label: 'Kegelfabrik'});
  ent({type: 'star', P: HUB, d: dirLL(88, 300), to: {P: CASTLE, d: dirLL(-70, 0)}, label: 'Kegelburg', col: [1, 0.3, 0.3], locked: () => !STATE.castleOpen, big: true});
  fishRing(HUB, dirLL(20, 100), 6, 2.2); fishRing(HUB, dirLL(-10, 200), 6, 2.2); fishRing(HUB, dirLL(-60, 30), 6, 2.5);
  fishLine(HUB, dirLL(40, 250), dirLL(10, 280), 6); fishLine(HUB, dirLL(-35, 110), dirLL(-55, 140), 5);
  ent({type: 'mug', P: HUB, d: dirLL(0, 140)}); ent({type: 'mug', P: HUB, d: dirLL(-70, 270)});

  // ---------------- BOWLING MOON ----------------
  ent({type: 'star', P: BOWL, d: dirLL(-20, 160), to: {P: HUB, d: dirLL(48, 10)}, label: 'Heimatscholle'});
  ent({type: 'star', P: BOWL, d: dirLL(-45, 260), to: {P: FACT, d: dirLL(30, 200)}, label: 'Kegelfabrik'});
  npc({name: 'Kegelwart Kurt', P: BOWL, d: dirLL(-8, 8), beanie: [[0.12, 0.12, 0.15], COL.white, COL.white], face: [0, 1, 0], marker: () => !STATE.pins.bowlStrike,
    talk(){ if(STATE.pins.bowlStrike) return [{t: 'Na, Kegel-Ass? Die Bahn gehört dir – jederzeit!', then: () => BOWLING.start()}];
      return [{t: 'Willkommen auf der Eisbahn! Am Ende stehen zehn Kegel. Wirf so oft du willst – sobald alle liegen, gehört der Goldkegel dir.'},
        {t: 'Zum Werfen ziehst du mit Maus oder Finger nach hinten und lässt los – wie eine Steinschleuder. Die Punkte zeigen dir, wohin die Kugel rollt. Mit „Aufhören“ kannst du jederzeit raus.', then: () => BOWLING.start()}]; }});
  goldPin('bowlStrike', BOWL, dirLL(-4, 22), 0, () => STATE.q.bowlStrikeDone);
  npc({name: 'Trainer Tom', P: BOWL, d: dirLL(30, 120), beanie: [[0.2, 0.75, 0.3], COL.white, COL.white], face: [1, 0, 0], marker: () => !STATE.pins.bowlChase,
    talk(){ if(STATE.pins.bowlChase) return [{t: 'Meine Kegel stehen wieder brav in Reih und Glied. Fast.'}];
      if(CHASE.active) return [{t: 'Schnell, fang sie! Bauchrutschen (Shift) macht dich schneller!'}];
      return [{t: 'Hilfe! Meine Trainingskegel sind ausgebüxt! Sechs Stück hüpfen über den ganzen Mond!'},
        {t: 'Fang alle sechs in 90 Sekunden – einfach anrempeln oder mit Drehattacke treffen. Los!', then: () => CHASE.start()}]; }});
  goldPin('bowlChase', BOWL, dirLL(34, 128), 0, () => STATE.q.bowlChaseDone);
  fishRing(BOWL, dirLL(10, 90), 6, 2); fishRing(BOWL, dirLL(-50, 40), 6, 2); fishLine(BOWL, dirLL(60, 0), dirLL(60, 120), 6);
  ent({type: 'mug', P: BOWL, d: dirLL(-60, 180)});

  // ---------------- SNOWBALL WORLD ----------------
  ent({type: 'star', P: SNOW, d: dirLL(80, 200), to: {P: HUB, d: dirLL(48, 82)}, label: 'Heimatscholle'});
  ent({type: 'star', P: SNOW, d: dirLL(20, 300), to: {P: GARDEN[3], d: [0, 1, 0]}, label: 'Kristallgarten'});
  npc({name: 'Späher Sepp', P: SNOW, d: dirLL(76, 120), beanie: [[0.6, 0.35, 0.15], COL.white, COL.orange], face: [0, -1, 0], marker: () => !STATE.pins.snowBandits,
    talk(){ const n = ENTS.filter(e => e.type === 'bandit' && e.group === 'snow' && !e.dead).length;
      if(STATE.pins.snowBandits && STATE.pins.snowBoss) return [{t: 'Ruhe auf der Schneeballwelt! Nur noch das Knirschen von Schnee. Herrlich.'}];
      if(n > 0) return [{t: `Die Schneeball-Banditen! Noch ${n} rollen hier herum. Spring drauf, dreh dich in sie rein oder rutsch sie um!`},
        {t: 'Und im großen Krater im Süden haust ihr Anführer: Melonen-Max. Pass bloß auf die Säulen auf … oder lock ihn dagegen!'}];
      return [{t: 'Alle Banditen erledigt! Wahnsinn! Im Krater wartet aber noch Melonen-Max …'}]; }});
  scatter(SNOW, 8, (d, i) => ent({type: 'bandit', P: SNOW, d, group: 'snow', home: d}), [{d: dirLL(-60, 40), r: 0.7}, {d: [0, 1, 0], r: 0.5}]);
  goldPin('snowBandits', SNOW, dirLL(70, 140), 0, () => ENTS.filter(e => e.type === 'bandit' && e.group === 'snow' && !e.dead).length === 0);
  goldPin('snowBoss', SNOW, dirLL(-60, 40), 0, () => STATE.q.maxDone);
  ent({type: 'boss_max', P: SNOW, d: dirLL(-60, 40)});
  fishRing(SNOW, dirLL(30, 40), 6, 2.5); fishRing(SNOW, dirLL(-10, 250), 6, 2.5); fishRing(SNOW, dirLL(40, 200), 6, 2.5); fishLine(SNOW, dirLL(0, 0), dirLL(0, 60), 6);
  ent({type: 'mug', P: SNOW, d: dirLL(-30, 90)}); ent({type: 'mug', P: SNOW, d: dirLL(-35, 350)});

  // ---------------- SLIDE PLANET ----------------
  ent({type: 'star', P: SLIDE, d: dirLL(70, 270), to: {P: HUB, d: dirLL(48, 154)}, label: 'Heimatscholle'});
  ent({type: 'star', P: SLIDE, d: dirLL(-70, 90), to: {P: SNOW, d: dirLL(30, 0)}, label: 'Schneeballwelt'});
  npc({name: 'Kreischi', P: SLIDE, d: dirLL(84, 20), skua: true, face: [0, 0, 1], marker: () => !STATE.pins.slideRace,
    talk(){ if(STATE.pins.slideRace) return [{t: 'KRÄÄH! Glück gehabt. Nächstes Mal flieg ich rückwärts und gewinn trotzdem!'}];
      if(RACE.active) return [{t: 'KRÄÄH! Flieg … äh, rutsch schon!'}];
      return [{t: 'KRÄÄH! Ein Pinguin will gegen MICH antreten? Ich bin die schnellste Raubmöwe der Galaxie!'},
        {t: 'Zwei Runden um den Planeten, durch alle 14 Ringe – der Reihe nach! Bauchrutschen ist auf dem Eis superschnell. Auf die Plätze …', then: () => RACE.start()}]; }});
  goldPin('slideRace', SLIDE, dirLL(80, 40), 0, () => STATE.q.raceDone);
  npc({name: 'Eisläuferin Elsa', P: SLIDE, d: dirLL(-20, 160), beanie: [[0.75, 0.6, 1.0], COL.white, COL.white], face: [0, 1, 0], marker: () => !STATE.pins.slideCrystal,
    talk(){ if(STATE.pins.slideCrystal) return [{t: 'Die Kristalle funkeln wieder an ihrem Platz. Danke dir!'}];
      if(CRYST.active) return [{t: 'Schnell! Die Kristalle schmelzen sonst!'}];
      return [{t: 'Ein Kristallsturm hat zehn blaue Kristalle über den Planeten verstreut! In 80 Sekunden schmelzen sie.'},
        {t: 'Sammelst du sie alle ein? Rutsch, Pino, rutsch!', then: () => CRYST.start()}]; }});
  goldPin('slideCrystal', SLIDE, dirLL(-16, 168), 0, () => STATE.q.crystDone);
  fishLine(SLIDE, dirLL(0, 0), dirLL(0, 90), 8); fishLine(SLIDE, dirLL(-40, 180), dirLL(-40, 270), 8); fishRing(SLIDE, dirLL(45, 135), 6, 2.5); fishRing(SLIDE, dirLL(-60, 300), 6, 2.5);
  ent({type: 'mug', P: SLIDE, d: dirLL(10, 200)});

  // ---------------- CRYSTAL GARDEN ----------------
  ent({type: 'star', P: GARDEN[0], d: dirLL(-60, 0), to: {P: HUB, d: dirLL(48, 226)}, label: 'Heimatscholle'});
  ent({type: 'star', P: GARDEN[0], d: dirLL(-40, 160), to: {P: SNOW, d: dirLL(20, 280)}, label: 'Schneeballwelt'});
  // little hop-stars between the garden planets
  for(let i = 1; i < GARDEN.length; i++){
    const G = GARDEN[i], dOut = norm(sub(G.c, GARDEN[0].c)), dBack = norm(sub(GARDEN[0].c, G.c));
    ent({type: 'star', P: GARDEN[0], d: norm(add(dOut, [0, 0.25, 0])), to: {P: G, d: norm(add(dBack, [0, 0.8, 0]))}, label: '', small: true, col: [0.7, 0.6, 1.0]});
    ent({type: 'star', P: G, d: norm(add(dBack, [0.1, 0.15, 0])), to: {P: GARDEN[0], d: norm(add(dOut, [0, 0.7, 0]))}, label: '', small: true, col: [0.7, 0.6, 1.0]});
  }
  ent({type: 'star', P: GARDEN[1], d: norm(sub(CHAIN[0].c, GARDEN[1].c)), to: {P: CHAIN[0], d: norm(add(norm(sub(GARDEN[1].c, CHAIN[0].c)), [0, 1, 0]))}, label: 'Sternensprung', small: true, col: [0.5, 0.9, 1.0]});
  ent({type: 'star', P: CHAIN[5], d: norm(sub(CHAIN[5].c, CHAIN[4].c)), to: {P: GARDEN[0], d: [0, 1, 0]}, label: '', small: true, col: [0.7, 0.6, 1.0]});
  npc({name: 'Glöckner Gustav', P: GARDEN[0], d: dirLL(70, 40), beanie: [[0.9, 0.85, 0.5], [0.6, 0.4, 0.8], COL.white], face: [0, 0, 1], marker: () => !STATE.pins.gardenBells,
    talk(){ if(STATE.pins.gardenBells) return [{t: 'Diese Harmonie! Die Glocken haben noch nie so schön geklungen.'}];
      return [{t: 'Auf den fünf kleinen Planeten um uns hängt je eine Eisglocke. Läute sie mit der Drehattacke!'},
        {t: 'Aber Achtung: Sobald die erste klingt, hast du nur 75 Sekunden für alle anderen. Die lila Sterne bringen dich hin und her.'}]; }});
  for(let i = 1; i < GARDEN.length; i++) ent({type: 'bell', P: GARDEN[i], d: dirLL(60, i*70), i});
  goldPin('gardenBells', GARDEN[0], dirLL(90, 0), 0, () => STATE.q.bellsDone);
  goldPin('gardenJump', CHAIN[5], norm(sub(CHAIN[5].c, GARDEN_C)), 0);
  for(const G of GARDEN.slice(1)) fishRing(G, dirLL(-30, 100), 5, 1.4);
  for(let i = 0; i < 5; i++) ent({type: 'fish', P: CHAIN[i], d: norm(sub(CHAIN[i].c, GARDEN_C)), id: 'f' + (FISH_ID++), off: 0.3});
  ent({type: 'mug', P: GARDEN[0], d: dirLL(-20, 250)});

  // ---------------- FACTORY ----------------
  ent({type: 'star', P: FACT, d: dirLL(70, 330), to: {P: HUB, d: dirLL(48, 298)}, label: 'Heimatscholle'});
  ent({type: 'star', P: FACT, d: dirLL(25, 210), to: {P: BOWL, d: dirLL(-40, 240)}, label: 'Bowlingmond'});
  npc({name: 'Ingenieurin Schraube', P: FACT, d: dirLL(80, 60), beanie: [[0.95, 0.6, 0.1], [0.2, 0.2, 0.25], [0.2, 0.2, 0.25]], face: [0, 0, 1], marker: () => !STATE.pins.factGears,
    talk(){ const n = ['g1', 'g2', 'g3'].filter(g => STATE.q[g]).length;
      if(STATE.pins.factGears) return [{t: 'Die Kegelpresse läuft wieder rund! Ratter-ratter-PLING!'}];
      if(n >= 3){ STATE.q.gearsDone = true; return [{t: 'Alle drei Zahnräder! Klick, klack … sie passen perfekt!'}, {t: 'Zur Belohnung: Der hier ist bei der Produktion vom Band gefallen.'}]; }
      return [{t: 'König Kegel hat meine Maschine sabotiert! Drei Zahnräder fehlen.'},
        {t: `Eins wird von Banditen bewacht (Osten), eins liegt zwischen rollenden Kugeln (Westen), und eins klemmt oben auf einem Schornstein. Du hast ${n} von 3.`},
        {t: 'Ach ja, und ganz unten am Südpol steht der Stampfturm. Oben liegt etwas Goldenes – wenn du den Pressen ausweichst.'}]; }});
  goldPin('factGears', FACT, dirLL(76, 75), 0, () => STATE.q.gearsDone);
  goldPin('factTower', FACT, [0, -1, 0], 17.5 + 0.1);
  ent({type: 'gear', P: FACT, d: dirLL(15, 90), id: 'g1'});
  for(let i = 0; i < 3; i++) ent({type: 'bandit', P: FACT, d: dirLL(15 + (i - 1)*10, 90 + (i - 1)*15), group: 'fact', home: dirLL(15, 90)});
  ent({type: 'gear', P: FACT, d: dirLL(-20, 200), id: 'g2'});
  for(let i = 0; i < 6; i++) ent({type: 'rollball', P: FACT, i, ang: 0.13 + i*0.07, w: (i % 2 ? -1 : 1)*(0.9 - i*0.06), phase: i*1.9, center: dirLL(-20, 200), rad: 1.0});
  // gear 3 on top of a chimney
  const ch = FACT.cols.find(c => c.look === 'metal' && c.h > 3);
  if(ch){ const d3 = norm(sub(ch.p, FACT.c)); ent({type: 'gear', P: FACT, d: d3, id: 'g3', off: ch.h - 0.2}); }
  // stampers on the tower
  FACT.cols.filter(c => c.press >= 0).forEach((c, i) => ent({type: 'stamper', P: FACT, col: c, phase: i*0.9}));
  fishRing(FACT, dirLL(40, 150), 6, 2); fishRing(FACT, dirLL(-50, 320), 6, 2); fishLine(FACT, dirLL(0, 300), dirLL(0, 350), 6);
  ent({type: 'mug', P: FACT, d: dirLL(45, 20)}); ent({type: 'mug', P: FACT, d: dirLL(-60, 120)});

  // ---------------- CASTLE ----------------
  ent({type: 'star', P: CASTLE, d: dirLL(-80, 180), to: {P: HUB, d: dirLL(80, 300)}, label: 'Heimatscholle'});
  ent({type: 'boss_king', P: CASTLE, d: [0, 1, 0]});
  ent({type: 'barrier', P: CASTLE});
}

// =====================================================================
//  SURFACE MOVERS
// =====================================================================
function moveOn(e, P, dirv, sp, dt, off){
  const up = norm(sub(e.p, P.c));
  const t = proj(dirv, up), tl = len(t);
  if(tl > 1e-4) e.p = madd(e.p, t, sp*dt/tl);
  const nd = norm(sub(e.p, P.c));
  e.p = onSurf(P, nd, off || 0);
  // push out of solid props
  for(const c of P.cols){ if(c.k === 's'){ const dd = sub(e.p, c.p), l = len(dd), m = c.r + (e.rad || 0.6); if(l < m && l > 1e-4) e.p = madd(e.p, dd, (m - l)/l); }
    else if(c.k === 'c'){ const v = sub(e.p, c.p), y = dot(v, c.up); if(y < c.h){ const r = sub(v, mul(c.up, y)), rl = len(r), m = c.r + (e.rad || 0.6); if(rl < m && rl > 1e-4) e.p = madd(e.p, r, (m - rl)/rl); } } }
  e.p = onSurf(P, norm(sub(e.p, P.c)), off || 0);
  if(tl > 1e-4) e.fwd = norm(proj(t, norm(sub(e.p, P.c))));
}
function attackHit(e, radius){
  // returns: 'spin' | 'stomp' | 'slide' | 'pound' | null
  const up = PL.up, rel = sub(PL.pos, e.p), d = len(rel), h = dot(rel, norm(sub(e.p, e.P.c)));
  if(PL.spinT > 0.05 && d < radius + 1.5) return 'spin';
  if(PL.slideT > 0 && PL.ground && d < radius + 0.7) return 'slide';
  if(h > radius*0.6 && dot(PL.vel, up) < 0 && d < radius + 0.65) return PL.pound ? 'pound' : 'stomp';
  if(PL.poundShock > 0 && d < radius + 2.8) return 'pound';
  return null;
}

// =====================================================================
//  MINI-GAMES
// =====================================================================
// ---------- bowling ----------
const LANE = {A: dirLL(-6, 0), B: dirLL(40, 0), half: 1.15};
LANE.T = norm(sub(LANE.B, mul(LANE.A, dot(LANE.A, LANE.B)))); LANE.N = norm(cross(LANE.A, LANE.T));
LANE.len = Math.acos(dot(LANE.A, LANE.B))*BOWL.r;
function laneDir(u, x){ const th = u/BOWL.r; const d = add(mul(LANE.A, Math.cos(th)), mul(LANE.T, Math.sin(th))); return norm(madd(d, LANE.N, x/BOWL.r)); }
const PIN_LAYOUT = [[0, 0], [1, -0.5], [1, 0.5], [2, -1], [2, 0], [2, 1], [3, -1.5], [3, -0.5], [3, 0.5], [3, 1.5]];
const BOWLING = {
  active: false, mode: null, form: null, spareI: 0, wait: 0, next: null,
  SETUPS: [[0, 2, 4, 5, 8], [1, 3, 6, 7], [4, 7, 8]],
  start(){ this.begin('normal'); },
  startSpare(){ this.begin('spare'); },
  laneFwd(u){ return norm(sub(laneDir(u + 0.2, 0), laneDir(u, 0))); },
  begin(mode){
    this.mode = mode; this.active = true; this.wait = 0; this.next = null;
    this.spareI = mode === 'spare' && !STATE.q.spareDone ? Math.min(2, STATE.q.spareI || 0) : 0;
    this.makeForm();
    const d0 = laneDir(-0.3, 0); PL.planet = BOWL; PL.pos = onSurf(BOWL, d0, RAD); PL.up = d0; PL.vel = [0, 0, 0];
    PL.fwd = norm(proj(this.laneFwd(-0.3), d0)); PL.carry = true; PL.carryCol = BALL_COLS[2];
    Music.set('bowl');
    AIM.begin({lane: true, dir: PL.fwd.slice()});
    UI.toast(mode === 'spare' ? `Restkegel-Bild ${this.spareI + 1} / 3 – wirf, bis alle liegen!` : 'Wirf so lange, bis alle zehn Kegel liegen!');
  },
  makeForm(){
    this.removeForm();
    const u = LANE.len - 2.6, d = laneDir(u, 0);
    const lay = this.mode === 'spare' ? this.SETUPS[this.spareI].map(i => PIN_LAYOUT[i]) : PIN_LAYOUT;
    this.form = formation({P: BOWL, d, fwd: this.laneFwd(u), layout: lay, s: 0.85, sp: 0.62, lane: true, strikeWord: this.mode === 'spare' ? 'SPARE!' : 'STRIKE!',
      label: this.mode === 'spare' ? `Restkegel ${this.spareI + 1} / 3` : 'Alle zehn!', onClear: strike => this.cleared(strike)});
  },
  removeForm(){ if(this.form){ const i = FORMS.indexOf(this.form); if(i >= 0) FORMS.splice(i, 1); this.form = null; } },
  cleared(strike){
    if(this.mode === 'normal'){ STATE.q.bowlStrikeDone = true; this.next = 'end'; }
    else { this.spareI++; STATE.q.spareI = this.spareI; if(this.spareI >= 3){ STATE.q.spareDone = true; STATE.q.spareI = 0; this.next = 'end'; } else this.next = 'form'; }
    this.wait = 2.6; save();
  },
  quit(){ if(!this.active) return; this.active = false; this.removeForm(); Music.set(null); PL.carry = false; this.wait = 0;
    UI.toast('Bowling abgebrochen – sprich mich einfach wieder an.'); },
  finish(){
    this.active = false; this.removeForm(); Music.set(null); PL.carry = false; if(AIM.on) AIM.end();
    const spare = this.mode === 'spare';
    UI.say([{who: spare ? 'Spare-Susi' : 'Kegelwart Kurt', t: spare ? 'Alle drei Restkegel-Bilder abgeräumt! Du bist ein echter Spare-Meister. Der Goldkegel liegt neben mir!'
      : 'Alle zehn liegen! Sauber gekegelt – der Goldkegel liegt neben mir.'}]);
  },
  step(dt){
    if(!this.active) return;
    if(this.wait > 0){ this.wait -= dt;
      if(this.wait <= 0){ if(this.next === 'end') this.finish(); else { this.makeForm(); UI.toast(`Restkegel-Bild ${this.spareI + 1} / 3`); } } }
    else if(!AIM.on) this.quit();
  },
  draw(t){
    // the lane itself is always there
    for(let k = 0; k < 24; k++){
      const u = k/23*(LANE.len + 1) - 0.5, d = laneDir(u, 0), dn = laneDir(u + 0.5, 0);
      const B = basisFrom(d, sub(dn, d));
      draw(MESH.box, B, onSurf(BOWL, d, 0.02), [LANE.half, 0.05, LANE.len/46 + 0.05], [0.82, 0.92, 1.0], {spec: 1.5, noOutline: true});
      for(const sd of [-1, 1]) draw(MESH.box, B, onSurf(BOWL, laneDir(u, sd*(LANE.half + 0.1)), 0.06), [0.06, 0.06, LANE.len/46 + 0.05], COL.red, {noOutline: true});
    }
    // arrows on the lane like a real alley
    for(let k = -2; k <= 2; k++){ const d = laneDir(2.2 + Math.abs(k)*0.35, k*0.42), B = basisFrom(d, this.laneFwd(2.2));
      draw(MESH.cone, bxb(B, euler(0, Math.PI/2, 0)), onSurf(BOWL, d, 0.06), [0.12, 0.3, 0.02], [0.35, 0.55, 0.95], {noOutline: true}); }
    if(this.active) return;
    for(const [r, c] of PIN_LAYOUT){
      const u = LANE.len - 2.6 + r*0.56, d = laneDir(u, c*0.62), fwdL = this.laneFwd(u);
      drawIcePin({p: onSurf(BOWL, d, 0.05), B: basisFrom(d, mul(fwdL, -1)), s: 0.85}, {smile: 0.8, blink: ((t + c*3) % 3.5) < 0.12 ? 1 : 0.3, look: [0, 0]});
    }
  }
};
// ---------- runaway pins ----------
const CHASE = {active: false, t: 0, pins: [],
  start(){ this.active = true; this.t = 90; this.pins = [];
    for(let i = 0; i < 6; i++){ const d = dirLL(-30 + (i % 3)*30, i*60 + 20); this.pins.push({P: BOWL, p: onSurf(BOWL, d), fwd: [1, 0, 0], got: false, hop: Math.random()*6, rad: 0.5, wander: randDir()}); }
    UI.timer(this.t); Music.set('chase'); },
  step(dt){
    if(!this.active) return;
    this.t -= dt; UI.timer(this.t, `Kegel: ${this.pins.filter(p => p.got).length}/6`);
    for(const p of this.pins){
      if(p.got) continue;
      const toP = sub(p.p, PL.pos), dd = len(toP);
      p.hop += dt*7;
      let dirv = dd < 10 ? toP : p.wander;
      if(Math.random() < dt*0.5) p.wander = randDir();
      moveOn(p, BOWL, dirv, dd < 10 ? 6.6 : 3, dt, 0);
      if(dd < 1.5 || (PL.spinT > 0 && dd < 2.4)){ p.got = true; SFX.pin(); FX.stars(p.p, norm(sub(p.p, BOWL.c)), 8); }
    }
    if(this.pins.every(p => p.got)){ this.active = false; STATE.q.bowlChaseDone = true; UI.timer(null); Music.set(null);
      UI.say([{who: 'Trainer Tom', t: 'Alle sechs! Du bist ja flinker als ein Seeleopard! Hier, dein Goldkegel.'}]); save(); }
    else if(this.t <= 0){ this.active = false; UI.timer(null); Music.set(null); UI.say([{who: 'Trainer Tom', t: 'Zeit um! Die Kegel sind wieder auf ihren Platz gehüpft. Versuch es nochmal!'}]); }
  },
  draw(t){
    for(const p of this.pins){ if(p.got) continue; const up = norm(sub(p.p, BOWL.c)), hop = Math.abs(Math.sin(p.hop))*0.6;
      drawIcePin({p: madd(p.p, up, hop), B: basisFrom(up, p.fwd || [1, 0, 0]), s: 0.9}, {smile: 1, look: [0, 0.5]}); shadow(p.p, up, 0.4, 0.4); }
  }
};
// ---------- the race on the slide planet ----------
const RACE = {active: false, t: 0, next: 0, rings: [], skuaT: 0, dur: 33,
  init(){ this.rings = [];
    for(let k = 0; k < 14; k++){ const th = (k + 1)/14*4*Math.PI; const d = dirLL(48*Math.sin(th/2), th*180/Math.PI + 20);
      const th2 = th + 0.05, d2 = dirLL(48*Math.sin(th2/2), th2*180/Math.PI + 20); this.rings.push({d, f: norm(sub(d2, d))}); } },
  path(u){ const th = u*4*Math.PI; return dirLL(48*Math.sin(th/2), th*180/Math.PI + 20); },
  start(){ this.active = true; this.t = 0; this.next = 0; this.skuaT = 0; Music.set('race'); UI.toast('Los! Durch alle Ringe!'); PL.checkpoint = {P: SLIDE, d: dirLL(84, 20)}; },
  step(dt){
    if(!this.active) return;
    this.t += dt; this.skuaT = this.t/this.dur;
    UI.timer(this.t, `Ring ${this.next}/14`, true);
    const r = this.rings[this.next];
    if(r){ const c = onSurf(SLIDE, r.d, 2.0); if(dist(PL.pos, c) < 2.6){ this.next++; SFX.ring(this.next); if(this.next >= 14) this.finish(true); } }
    if(this.skuaT >= 1 && this.active) this.finish(false);
  },
  finish(win){ this.active = false; UI.timer(null); Music.set(null);
    if(win){ STATE.q.raceDone = true; save(); UI.say([{who: 'Kreischi', t: 'KRÄÄH?! Das … das war Rückenwind! Na gut. Nimm deinen blöden Goldkegel.'}]); }
    else UI.say([{who: 'Kreischi', t: 'KRÄÄH-HA-HA! Erste! Wie immer! Sprich mich an für eine Revanche.'}]); },
  draw(t){
    for(let i = 0; i < this.rings.length; i++){
      if(this.active && i < this.next) continue;
      const r = this.rings[i], c = onSurf(SLIDE, r.d, 2.0), B = basisFrom(r.f, r.d);
      const nxt = this.active && i === this.next;
      draw(MESH.torus, B, c, [2.1, 2.1, 2.1], nxt ? [1, 0.85, 0.2] : [0.4, 0.8, 1.0], {emis: nxt ? 0.5 : 0.2, spec: 1.2});
    }
    if(this.active){ const d = this.path(Math.min(1, this.skuaT)), dn = this.path(Math.min(1, this.skuaT) + 0.002);
      drawSkua({p: onSurf(SLIDE, d, 2.4), B: basisFrom(d, sub(dn, d)), s: 1}, t, true); }
  }
};
// ---------- crystals ----------
const CRYST = {active: false, t: 0, list: [],
  start(){ this.active = true; this.t = 80; this.list = []; for(let i = 0; i < 10; i++){ const d = dirLL(-60 + (i % 5)*30, i*36 + 10); this.list.push({d, got: false}); } Music.set('race'); },
  step(dt){ if(!this.active) return; this.t -= dt;
    const n = this.list.filter(c => c.got).length; UI.timer(this.t, `Kristalle: ${n}/10`);
    for(const c of this.list){ if(c.got) continue; if(dist(PL.pos, onSurf(SLIDE, c.d, 0.8)) < 1.8){ c.got = true; SFX.coin(1.5); FX.burst(onSurf(SLIDE, c.d, 1), [0.5, 0.9, 1], 10); } }
    if(this.list.every(c => c.got)){ this.active = false; STATE.q.crystDone = true; UI.timer(null); Music.set(null); save();
      UI.say([{who: 'Eisläuferin Elsa', t: 'Alle zehn! Wunderschön. Der Goldkegel wartet neben mir.'}]); }
    else if(this.t <= 0){ this.active = false; UI.timer(null); Music.set(null); UI.say([{who: 'Eisläuferin Elsa', t: 'Oh nein, geschmolzen! Komm, wir versuchen es nochmal.'}]); } },
  draw(t){ if(!this.active) return; for(const c of this.list) if(!c.got){ const p = onSurf(SLIDE, c.d, 0.3);
    drawCrystal(madd(p, c.d, 0.4 + 0.2*Math.sin(t*3 + c.d[0]*9)), c.d, 1.3, [0.4, 0.8, 1.0], t, t + c.d[1]*10); } }
};
// ---------- bells ----------
const BELLS = {t: 0, active: false};
// ---------- skua model ----------
function drawSkua(root, t, flying){
  const fl = flying ? Math.sin(t*14)*0.7 : 0.2;
  part(root, MESH.sphere, [0, 0.55, 0], [0.32, 0.3, 0.5], [0.45, 0.35, 0.28], null, {spec: 0.4});
  part(root, MESH.sphere, [0, 0.82, 0.38], [0.2, 0.2, 0.2], [0.5, 0.4, 0.32], null, {spec: 0.4});
  part(root, MESH.cone, [0, 0.8, 0.55], [0.06, 0.2, 0.05], [0.95, 0.75, 0.2], euler(0, Math.PI/2 + 0.2, 0), {});
  for(const sd of [-1, 1]){
    part(root, MESH.sphere, [sd*0.09, 0.9, 0.52], [0.05, 0.06, 0.03], COL.white, null, {noOutline: true});
    part(root, MESH.sphere, [sd*0.09, 0.9, 0.55], [0.025, 0.03, 0.02], [0.02, 0.02, 0.02], null, {noOutline: true});
    part(root, MESH.box, [sd*0.09, 0.97, 0.53], [0.06, 0.012, 0.012], [0.1, 0.05, 0.02], euler(0, 0, sd*0.4), {noOutline: true});
    part(root, MESH.sphere, [sd*0.5, 0.6, 0], [0.4, 0.04, 0.22], [0.4, 0.3, 0.24], euler(0, 0, sd*fl), {spec: 0.3});
  }
  part(root, MESH.cone, [0, 0.5, -0.45], [0.18, 0.3, 0.05], [0.4, 0.3, 0.24], euler(0, -Math.PI/2, 0), {});
  if(!flying) for(const sd of [-1, 1]) part(root, MESH.cyl, [sd*0.1, 0, 0], [0.03, 0.3, 0.03], [0.2, 0.2, 0.2], null, {});
}

// =====================================================================
//  BOSSES
// =====================================================================
const BOSS = {max: null, king: null};
function setupBosses(){
  const em = ENTS.find(e => e.type === 'boss_max'); BOSS.max = em;
  Object.assign(em, {active: false, hp: 3, state: 'idle', st: 0, p: onSurf(SNOW, em.d), fwd: [1, 0, 0], rad: 1.6, vel: [0, 0, 0], roll: 0});
  const ek = ENTS.find(e => e.type === 'boss_king'); BOSS.king = ek;
  Object.assign(ek, {active: false, hp: 3, state: 'idle', st: 0, balls: [], switches: [], throwT: 0, tilt: 0, defeated: STATE.kingDone, cageOpen: STATE.kingDone, intro: false});
}
function arenaAngle(p){ return Math.acos(clamp(dot(norm(sub(p, SNOW.c)), dirLL(-60, 40)), -1, 1)); }
function stepMax(e, dt){
  if(STATE.q.maxDone) return;
  const inArena = PL.planet === SNOW && arenaAngle(PL.pos) < 0.55;
  if(!e.active){ if(inArena && !PL.dead){ e.active = true; e.state = 'aim'; e.st = 0; e.hp = 3; UI.bossBar('Melonen-Max', 3, 3); Music.set('boss');
      UI.say([{who: 'Melonen-Max', t: 'Soso, ein kleiner Pinguin in MEINEM Krater? Ich roll dich platt wie einen Pfannkuchen!'},
        {who: 'Tipp', t: 'Weich ihm aus und lock ihn gegen eine Säule. Ist er benommen, triff ihn mit der Drehattacke oder spring drauf!'}]); }
    return; }
  if(!inArena && e.state !== 'dizzy'){ if(PL.planet !== SNOW || arenaAngle(PL.pos) > 0.9){ e.active = false; UI.bossBar(null); Music.set(null); e.p = onSurf(SNOW, dirLL(-60, 40)); return; } }
  e.st += dt;
  const up = norm(sub(e.p, SNOW.c));
  const spd = [12, 14, 16.5][3 - e.hp];
  if(e.state === 'aim'){ e.fwd = norm(proj(sub(PL.pos, e.p), up)); if(e.st > 1.1 - (3 - e.hp)*0.2){ e.state = 'charge'; e.st = 0; e.dir = e.fwd; SFX.whoosh(); } }
  else if(e.state === 'charge'){
    moveOn(e, SNOW, e.dir, spd, dt, 0); e.roll += spd*dt/1.6;
    // keep inside the arena
    if(arenaAngle(e.p) > 0.6){ e.state = 'skid'; e.st = 0; }
    for(const c of SNOW.cols) if(c.k === 'c' && c.look === 'rock'){ const v = sub(e.p, c.p), y = dot(v, c.up), r = len(sub(v, mul(c.up, y)));
      if(r < c.r + 1.75){ e.state = 'dizzy'; e.st = 0; CAM.shake = 0.4; SFX.thud(); FX.burst(e.p, [1, 1, 1], 20, 8); break; } }
    if(e.st > 2.4){ e.state = 'skid'; e.st = 0; }
    if(dist(e.p, PL.pos) < 2.1) hurtPlayer(e.p);
  } else if(e.state === 'skid'){ if(e.st > 0.7){ e.state = 'aim'; e.st = 0; } if(arenaAngle(e.p) > 0.6) moveOn(e, SNOW, sub(onSurf(SNOW, dirLL(-60, 40)), e.p), 6, dt, 0); }
  else if(e.state === 'dizzy'){
    if(e.st > 0.3){ const h = attackHit(e, 1.6); if(h){ e.hp--; e.state = 'hurt'; e.st = 0; SFX.bossHit(); HITSTOP = 0.14; CAM.shake = 0.3; UI.bossBar('Melonen-Max', e.hp, 3);
      if(h === 'stomp' || h === 'pound') PL.vel = madd(proj(PL.vel, PL.up), PL.up, 12);
      FX.burst(e.p, [1, 1, 1], 30, 10);
      if(e.hp <= 0){ STATE.q.maxDone = true; e.active = false; UI.bossBar(null); Music.set(null); save();
        UI.say([{who: 'Melonen-Max', t: 'Uff … mein schöner Hut … Ich schmelze lieber in Ruhe vor mich hin.'}, {who: '', t: 'Ein Goldkegel erscheint in der Kratermitte!'}]); } } }
    if(e.st > 3.6){ e.state = 'aim'; e.st = 0; }
  } else if(e.state === 'hurt'){ if(e.st > 0.9){ e.state = 'aim'; e.st = 0; } }
  if(e.state !== 'dizzy' && e.state !== 'hurt' && dist(e.p, PL.pos) < 2.0 && !attackHit(e, 1.6)) hurtPlayer(e.p);
}
function drawMax(e, t){
  if(STATE.q.maxDone) return;
  const up = norm(sub(e.p, SNOW.c)), B = basisFrom(up, e.fwd);
  const shake = e.state === 'aim' ? Math.sin(t*40)*0.05 : 0;
  drawBandit({p: madd(e.p, up, e.state === 'hurt' ? 0.3*Math.sin(e.st*20) : 0), B: bxb(B, euler(shake, 0, 0)), s: 2.6}, {hat: true, band: [0.1, 0.1, 0.12], roll: e.roll, dizzy: e.state === 'dizzy', blink: 0});
  shadow(e.p, up, 1.7, 0.45);
  if(e.state === 'dizzy') for(let i = 0; i < 3; i++){ const a = t*4 + i*TAU/3; point(add(madd(e.p, up, 3.6), add(mul(B[0], Math.cos(a)*0.8), mul(B[2], Math.sin(a)*0.8))), [1, 0.9, 0.3], 1, 0.35); }
}
// ---------- King Kegel ----------
const KING_D = [0, 1, 0];
function kingSwitches(e){ e.switches = []; }
function kingGuards(e){
  const n = [6, 8, 10][3 - e.hp] || 6;
  if(e.guards){ const i = FORMS.indexOf(e.guards); if(i >= 0) FORMS.splice(i, 1); }
  e.guards = formation({P: CASTLE, d: KING_D, fwd: [1, 0, 0], layout: LAY.ring(n, 4.6), s: 1.25, angry: true, label: 'Jetzt den König umkegeln!',
    active: () => e.active || e.state === 'hurt', onClear: () => { e.vuln = true; UI.toast('Die Wachen liegen! Roll eine Kugel gegen König Kegel!'); }});
  e.vuln = false;
}
function kingBallHit(e, b){
  const base = onSurf(CASTLE, KING_D);
  if(dist(b.p, base) > 2.6 || b.t < 0.2 || b.kHit) return;
  b.kHit = true;
  if(!e.vuln || e.state !== 'throw'){ b.dir = mul(b.dir, -1); b.sp *= 0.6; SFX.thud(0.6); UI.toast('BONG! Erst die Wachen umkegeln!'); return; }
  b.life = 0; e.hp--; SFX.bossHit(); HITSTOP = 0.16; CAM.shake = 0.6; R.flash = 0.5; FX.burst(madd(base, KING_D, 4), [1, 0.85, 0.3], 40, 10); UI.bossBar('König Kegel', e.hp, 3);
  UI.bigPop('STRIKE!', e.hp > 0 ? 'König Kegel wackelt!' : 'König Kegel fällt!');
  if(e.hp <= 0){ e.defeated = true; e.active = false; e.state = 'fall'; e.st = 0; UI.bossBar(null); Music.set(null); STATE.kingDone = true; save(); startEnding(e); }
  else { e.state = 'hurt'; e.st = 0; }
}
function stepKing(e, dt){
  if(PL.planet !== CASTLE){ if(e.active){ e.active = false; UI.bossBar(null); Music.set(null); } return; }
  if(e.defeated){ stepEnding(e, dt); return; }
  if(!e.intro){ e.intro = true; UI.say([
    {who: 'König Kegel', t: 'WAS?! Ein Pinguin hat meine Eiskuppel geknackt? Mit MEINEN Goldkegeln?!'},
    {who: 'König Kegel', t: 'Diese Robbe ist rund, schwer und rutschig. Die PERFEKTE Bowlingkugel! Mit ihr werfe ich den Strike des Jahrtausends!'},
    {who: 'Robbi', t: 'Mmmh … schnarch … ist schon Frühstück?'},
    {who: 'König Kegel', t: 'Meine Wachen stehen bereit! Niemand kegelt einen KÖNIG um!'},
    {who: 'Tipp', t: 'Hol dir Kugeln von den Ständern, kegel erst den Wachring um und roll dann eine Kugel gegen König Kegel. Drei Treffer! Weich seinen Kugeln aus.'}],
    () => { e.active = true; e.hp = 3; e.state = 'throw'; e.st = 0; kingGuards(e); UI.bossBar('König Kegel', 3, 3); Music.set('final'); }); return; }
  if(!e.active) return;
  e.st += dt;
  const base = onSurf(CASTLE, KING_D);
  const lvl = 3 - e.hp;
  // rolling balls
  e.throwT -= dt;
  if(e.state === 'throw' && e.throwT <= 0){
    e.throwT = [2.0, 1.5, 1.1][lvl];
    const toP = norm(proj(sub(PL.pos, base), KING_D));
    const dd = norm(rotAxis(toP, KING_D, (Math.random() - 0.5)*0.6));
    e.balls.push({P: CASTLE, p: onSurf(CASTLE, norm(madd(KING_D, dd, 0.25)), 0.9), dir: dd, t: 0, rad: 0.9, fwd: dd});
    SFX.roll(); e.tilt = 0.6;
  }
  e.tilt = Math.max(0, e.tilt - dt*2);
  for(let i = e.balls.length - 1; i >= 0; i--){ const b = e.balls[i]; b.t += dt;
    const up = norm(sub(b.p, CASTLE.c));
    // roll along the great circle away from the king
    const axis = norm(cross(KING_D, b.dir)); const tang = norm(cross(axis, up));
    moveOn(b, CASTLE, tang, [9, 11, 13][lvl], dt, 0.9);
    if(dist(b.p, PL.pos) < 1.4){ if(attackHit(b, 0.9) === 'spin'){ e.balls.splice(i, 1); FX.burst(b.p, [0.6, 0.3, 0.9], 15, 7); SFX.pin(); continue; } hurtPlayer(b.p); }
    if(b.t > 6.5) e.balls.splice(i, 1);
  }
  if(e.state === 'hurt'){ e.tilt = 0.8*Math.sin(e.st*14)*Math.exp(-e.st*1.5); if(e.st > 2.0){ e.state = 'throw'; e.st = 0; e.tilt = 0; kingGuards(e); } }
  // Pino can't walk through the king
  DYN_COLS.push({k: 's', p: madd(base, KING_D, 1.6), r: 1.9});
}
function kingFall(e){ if(e.state === 'fall') return Math.min(1, e.st*2); return 0; }
function kingFrame(e){
  const up = KING_D, base = onSurf(CASTLE, up);
  const toP = norm(proj(sub(PL.pos, base), up));
  const f = kingFall(e);
  e.face = e.face ? norm(vlerp(e.face, toP, 0.03)) : toP;
  if(e.state === 'down' || e.state === 'rise') {} else e.faceLock = e.face;
  const B0 = basisFrom(up, e.state === 'down' || e.state === 'rise' ? (e.faceLock || e.face) : e.face);
  return {base, B: bxb(B0, euler(0, f*1.45 + e.tilt*0.1, 0)), s: 7};
}
function kingCrownPos(e){ const k = kingFrame(e); return add(k.base, bxv(k.B, [0, 1.08*7, 0])); }
function drawKing2(e, t){
  if(e.gone) return;
  const k = kingFrame(e);
  drawKing({p: k.base, B: bxb(k.B, euler(0, 0, (e.tilt || 0)*0.25)), s: 7}, {dizzy: e.state === 'hurt', hurt: e.state === 'hurt' && Math.sin(t*30) > 0, blink: 0});
  if(e.vuln && e.active) for(let i = 0; i < 3; i++){ const a = t*3 + i*TAU/3; point(add(madd(k.base, KING_D, 8.4), [Math.cos(a)*1.4, 0, Math.sin(a)*1.4]), [1, 0.3, 0.3], 1, 0.6); }
  shadow(k.base, KING_D, 3.5, 0.4);
  for(const b of e.balls){ const up = norm(sub(b.p, CASTLE.c)); drawBall(b.p, basisFrom(up, b.fwd || [1, 0, 0]), 0.9, [0.4, 0.12, 0.6]); shadow(onSurf(CASTLE, up), up, 0.9, 0.4); }
  if(false) for(const s of e.switches){
    const p = onSurf(CASTLE, s.d), B = basisFrom(s.d, [1, 0, 0]);
    draw(MESH.cyl, B, madd(p, s.d, -0.2), [1.0, 0.45, 1.0], [0.3, 0.32, 0.45], {});
    draw(MESH.star, bxb(B, euler(t*(s.on ? 0 : 1.5), -Math.PI/2, 0)), madd(p, s.d, s.on ? 0.35 : 0.65), [0.75, 0.75, s.on ? 0.3 : 0.75], s.on ? COL.gold : [0.5, 0.85, 1.0], {emis: 0.4, spec: 1.5});
  }
  if(e.state === 'zap') for(let i = 0; i < 12; i++) point(add(k.base, [(Math.random() - 0.5)*4, Math.random()*8, (Math.random() - 0.5)*4]), [0.7, 0.9, 1], 1, 0.6);
}
// ---------- ending ----------
let END = null;
function startEnding(e){ END = {t: 0, e}; PL.lock = true; Music.set('ending'); }
function stepEnding(e, dt){ if(!END) return; END.t += dt; }
function cageInfo(){ const d = dirLL(62, 180); return {d, p: onSurf(CASTLE, d)}; }

// =====================================================================
//  BOWLING EVERYWHERE — ball racks, thrown balls, pin formations
// =====================================================================
const BALLS = [];         // rolling balls in the world
const FORMS = [];         // pin formations
let BALL_ID = 0;
const BALL_R = 0.38;
const BALL_COLS = [[0.45, 0.15, 0.7], [0.15, 0.4, 0.85], [0.85, 0.2, 0.25], [0.1, 0.6, 0.45]];
function rack(P, d, o){ return ent(Object.assign({type: 'rack', P, d: norm(d)}, o || {})); }
// layouts in [row, col] — col in half-steps like real bowling
const LAY = {
  three: [[0, 0], [1, -0.5], [1, 0.5]],
  six: [[0, 0], [1, -0.5], [1, 0.5], [2, -1], [2, 0], [2, 1]],
  ten: PIN_LAYOUT,
  mega: (() => { const o = []; for(let r = 0; r < 6; r++) for(let c = 0; c <= r; c++) o.push([r, c - r/2]); return o; })(),
  line: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]],
  ring: (n, rad) => Array.from({length: n}, (_, i) => ({ring: true, a: i/n*TAU, rad}))
};
function formation(o){
  const f = Object.assign({sp: 0.62, s: 0.9, cleared: false, strikeOnly: false, balls: 0, t: 0, pins: []}, o);
  f.d = norm(f.d); f.fwd = norm(proj(f.fwd || [0, 0, 1], f.d));
  f.build = () => {
    const B = basisFrom(f.d, f.fwd), R = surfR(f.P, f.d);
    f.pins = (typeof f.layout === 'function' ? f.layout() : f.layout).map(L => {
      let x, z;
      if(L.ring){ x = Math.cos(L.a)*L.rad; z = Math.sin(L.a)*L.rad; } else { x = L[1]*f.sp*1.0; z = L[0]*f.sp*0.9; }
      const dd = norm(add(f.d, add(mul(B[0], x/R), mul(B[2], z/R))));
      return {d: dd, p: onSurf(f.P, dd), down: false, vel: [0, 0, 0], fall: 0, by: -1, t: 0};
    });
    f.cleared = false; f.balls = 0; f.firstBall = -1; f.t = 0; f.done = false;
  };
  f.build();
  FORMS.push(f); return f;
}
// ---------- throwing ----------
function throwBall(){
  const up = PL.up, dir = norm(proj(PL.fwd, up));
  const b = {id: ++BALL_ID, P: PL.planet, p: madd(madd(PL.pos, dir, 0.8), up, BALL_R - RAD + 0.02), dir, sp: 15.5, life: 6, t: 0, col: PL.carryCol || BALL_COLS[0], roll: 0, steer: 2.2};
  BALLS.push(b); PL.carry = false; PL.throwT = 0.35; SFX.roll(); SFX.whoosh(); STATE.thrown = (STATE.thrown || 0) + 1;
  CAM.ballFollow = b;
}
function stepBalls(dt){
  DYN_COLS.length = 0;
  for(let i = BALLS.length - 1; i >= 0; i--){
    const b = BALLS[i]; b.t += dt; b.life -= dt;
    const P = b.P;
    // steer with left/right while it rolls
    if(b.t < b.steer && !PL.carry){ const up = norm(sub(b.p, P.c)); b.dir = norm(rotAxis(b.dir, up, -IN.mx*dt*1.7)); }
    // roll along the surface
    const up0 = norm(sub(b.p, P.c));
    let np = madd(b.p, b.dir, b.sp*dt);
    const up1 = norm(sub(np, P.c));
    np = onSurf(P, up1, BALL_R);
    b.dir = norm(proj(b.dir, up1)); b.p = np; b.roll += b.sp*dt/BALL_R;
    b.sp = Math.max(0, b.sp - dt*(P.friction < 0.5 ? 0.25 : 1.1));
    // bounce off props
    const hitCol = c => { if(c.k === 's'){ const dd = sub(b.p, c.p), l = len(dd), m = c.r + BALL_R; if(l < m && l > 1e-4){ const n = mul(dd, 1/l); b.p = madd(b.p, n, m - l);
          const tn = norm(proj(n, up1)); if(dot(b.dir, tn) < 0){ b.dir = norm(sub(b.dir, mul(tn, 2*dot(b.dir, tn)))); b.sp *= 0.7; SFX.thud(0.3); } } }
      else if(c.k === 'c'){ const v = sub(b.p, c.p), y = dot(v, c.up); if(y < c.h + BALL_R && y > -BALL_R){ const r = sub(v, mul(c.up, y)), rl = len(r), m = c.r + BALL_R;
          if(rl < m && rl > 1e-4){ const n = mul(r, 1/rl); b.p = madd(b.p, n, m - rl); if(dot(b.dir, n) < 0){ b.dir = norm(sub(b.dir, mul(n, 2*dot(b.dir, n)))); b.sp *= 0.7; SFX.thud(0.3); } } } } };
    for(const c of P.cols) hitCol(c);
    // knock pins
    for(const f of FORMS){ if(f.P !== P || f.cleared) continue;
      for(const pn of f.pins){ if(pn.down) continue; const pp = madd(pn.p, norm(sub(pn.p, P.c)), 0.35*f.s);
        if(dist(pp, b.p) < BALL_R + 0.24*f.s){ knockPin(f, pn, add(mul(b.dir, b.sp*0.7), mul(norm(proj(sub(pp, b.p), up1)), 3)), b.id); b.sp *= 0.93; } } }
    // knock bandits, stun Max, hit the King
    for(const e of ENTS){
      if(e.type === 'bandit' && !e.dead && e.p && e.P === P && dist(e.p, b.p) < 1.1){ defeatBandit(e, 'ball'); }
      if(e.type === 'boss_max' && e.active && e.P === P && (e.state === 'aim' || e.state === 'skid' || e.state === 'charge') && dist(e.p, b.p) < 2.0){ e.state = 'dizzy'; e.st = 0; SFX.thud(); CAM.shake = 0.3; FX.burst(e.p, [1, 1, 1], 20, 8); b.life = 0; }
      if(e.type === 'boss_king' && e.active && P === CASTLE) kingBallHit(e, b);
    }
    if(b.life <= 0 || b.sp < 0.6){ FX.burst(b.p, [0.8, 0.7, 1.0], 12, 4); BALLS.splice(i, 1); if(CAM.ballFollow === b) CAM.ballFollow = null; continue; }
    if(Math.random() < 0.3) point(madd(b.p, up1, -BALL_R*0.8), [0.9, 0.95, 1], 0.5, 0.25);
    // the player can stand on / bump into a rolling ball
    if(!AIM.on && dist(PL.pos, b.p) < BALL_R + RAD + 0.05 && b.t > 0.4){ const n = norm(sub(PL.pos, b.p)); PL.pos = add(b.p, mul(n, BALL_R + RAD + 0.05)); }
  }
  // standing pins are solid for Pino
  for(const f of FORMS){ if(f.P !== PL.planet || f.cleared) continue;
    for(const pn of f.pins) if(!pn.down) DYN_COLS.push({k: 's', p: madd(pn.p, norm(sub(pn.p, f.P.c)), 0.35*f.s), r: 0.22*f.s}); }
}
function knockPin(f, pn, vel, by){
  pn.down = true; pn.vel = vel; pn.t = 0; pn.by = by; SFX.pin();
  if(f.firstBall < 0) f.firstBall = by;
}
function stepForms(dt){
  for(const f of FORMS){
    if(f.cleared){ if(f.fade < 1) f.fade = Math.min(1, (f.fade || 0) + dt*0.6); continue; }
    if(f.active && !f.active()) continue;
    const P = f.P;
    for(const pn of f.pins){
      if(!pn.down) continue;
      pn.t += dt; pn.fall = Math.min(1, pn.fall + dt*4.5);
      const up = norm(sub(pn.p, P.c));
      const sp = len(pn.vel);
      if(sp > 0.05){ pn.p = onSurf(P, norm(sub(madd(pn.p, pn.vel, dt), P.c))); pn.vel = mul(proj(pn.vel, norm(sub(pn.p, P.c))), Math.max(0, 1 - dt*2.2)); pn.dirv = norm(pn.vel); }
      // chain reaction
      if(sp > 1.0) for(const q of f.pins){ if(q.down) continue; if(dist(q.p, pn.p) < 0.5*f.s + 0.12){ knockPin(f, q, add(mul(pn.vel, 0.8), mul(norm(proj(sub(q.p, pn.p), up)), 1.6)), pn.by); } }
    }
    const down = f.pins.filter(p => p.down).length;
    if(down === f.pins.length && !f.done){
      f.done = true; f.doneT = 0;
      const strike = f.pins.every(p => p.by === f.firstBall);
      f.strike = strike;
      if(f.strikeOnly && !strike){ f.done = false; }
      else {
        UI.bigPop(strike ? (f.strikeWord || 'STRIKE!') : 'ABGERÄUMT!', f.label || '');
        if(strike) SFX.strike(); else SFX.quest();
        FX.stars(onSurf(P, f.d), f.d, 16); STATE.fish += strike ? 5 : 2;
        if(f.onClear) f.onClear(strike);
      }
    }
    if(f.done){ f.doneT += dt; if(f.doneT > 2.2){ f.cleared = true; f.fade = 0; if(f.key){ STATE.q[f.key] = 1; save(); } } }
    // knocked-over pins stay down: keep throwing until the whole formation is gone
  }
}
function drawForms(t){
  for(const f of FORMS){
    if(dist(CAM.pos, f.P.c) > 90 + f.P.r) continue;
    if(f.active && !f.active()) continue;
    if(f.cleared && f.fade >= 1) continue;
    const P = f.P;
    for(const pn of f.pins){
      const up = norm(sub(pn.p, P.c));
      let B = basisFrom(up, mul(f.fwd, -1));
      if(pn.down){ const dv = pn.dirv || f.fwd; B = bxb(basisFrom(up, dv), euler(0, pn.fall*1.5, 0)); }
      const sink = f.cleared ? f.fade*0.6 : 0;
      drawIcePin({p: madd(pn.p, up, -sink), B, s: f.s}, {smile: pn.down ? -1 : 0.8, blink: pn.down ? 1 : ((t + pn.d[0]*7) % 3.5) < 0.12 ? 1 : 0.3, angry: f.angry});
      if(!pn.down) shadow(pn.p, up, 0.3*f.s, 0.3);
    }
    if(!f.cleared && f.ringMark){ // a soft glow ring under unfinished formations
      draw(MESH.thintorus, basisFrom(f.d, [1, 0, 0]), onSurf(P, f.d, 0.04), [f.ringMark, 0.35, f.ringMark], [1, 0.85, 0.4], {emis: 0.25 + 0.1*Math.sin(t*3), noOutline: true});
    }
  }
  for(const b of BALLS){
    if(dist(CAM.pos, b.P.c) > 90 + b.P.r) continue;
    const up = norm(sub(b.p, b.P.c)), B = basisFrom(up, b.dir);
    drawBall(b.p, bxb(B, euler(0, b.roll, 0)), BALL_R, b.col); shadow(onSurf(b.P, up), up, BALL_R*1.1, 0.4);
  }
}
function drawRack(e, t){
  const up = e.d, p = onSurf(e.P, up), B = basisFrom(up, e.fwd || [1, 0, 0]);
  draw(MESH.box, B, madd(p, up, 0.25), [0.9, 0.25, 0.4], [0.55, 0.35, 0.2], {spec: 0.4});
  for(const sd of [-1, 1]) draw(MESH.box, B, add(madd(p, up, 0.55), mul(B[2], sd*0.28)), [0.95, 0.06, 0.06], [0.75, 0.75, 0.8], {spec: 1.2});
  for(let i = 0; i < 3; i++) drawBall(add(madd(p, up, 0.82), mul(B[0], (i - 1)*0.62)), bxb(B, euler(i*1.3, 0.4, 0)), 0.3, BALL_COLS[(i + (e.ci || 0)) % 4]);
  // a small sign with a bowling-ball icon
  const sp = add(madd(p, up, 0), mul(B[0], -1.2));
  draw(MESH.cyl, B, sp, [0.05, 1.6, 0.05], [0.8, 0.8, 0.85], {});
  draw(MESH.box, B, madd(sp, up, 1.6), [0.32, 0.32, 0.04], [1, 0.85, 0.3], {emis: 0.3});
  draw(MESH.sphere, B, add(madd(sp, up, 1.6), mul(B[2], 0.05)), [0.17, 0.17, 0.03], BALL_COLS[e.ci || 0], {noOutline: true});
}

// =====================================================================
//  AIM — the bowling throw screen: top-down view, pull back & release (slingshot),
//  dotted preview of the roll, keep throwing until every pin is down
// =====================================================================
const AIM = {
  on: false, phase: 'aim', dir: null, base: null, pow: 0.75, drag: null, t: 0, ball: null, lane: false, single: false, focus: null, tgtF: null, preview: null, throws: 0,
  targets(){
    const out = [];
    for(const f of FORMS){
      if(f.P !== PL.planet || f.cleared || f.done || (f.active && !f.active())) continue;
      if(!f.pins.some(p => !p.down)) continue;
      const c = onSurf(f.P, f.d); if(dist(c, PL.pos) < 48) out.push({p: c, f});
    }
    const k = BOSS.king; if(k && k.active && k.vuln && PL.planet === CASTLE) out.push({p: onSurf(CASTLE, KING_D), king: true});
    return out;
  },
  bestTarget(){
    const l = this.targets(); if(!l.length) return null;
    const k = l.find(x => x.king); if(k) return k;
    // aim at the middle of the pins that are still standing
    let best = null, bd = 1e9; for(const x of l){ const d = dist(x.p, PL.pos); if(d < bd){ bd = d; best = x; } }
    const st = best.f.pins.filter(p => !p.down);
    if(st.length){ let c = [0, 0, 0]; for(const p of st) c = add(c, p.p); best.p = mul(c, 1/st.length); }
    return best;
  },
  begin(o){
    o = o || {}; if(this.on) return;
    this.on = true; this.lane = !!o.lane; this.phase = 'aim'; this.t = 0; this.drag = null; this.throws = 0;
    this.single = !!((BOSS.king && BOSS.king.active) || (BOSS.max && BOSS.max.active));
    PL.vel = [0, 0, 0]; PL.slideT = 0; PL.spinT = 0; PL.pound = 0;
    this.reaim(o.dir);
    if(document.pointerLockElement) try { document.exitPointerLock(); } catch(e) {}
    UI.aim(true);
    if(!STATE.q.aimTip){ STATE.q.aimTip = 1; UI.toast(IN.touch ? 'Finger nach hinten ziehen und loslassen!' : 'Maus gedrückt nach hinten ziehen und loslassen!'); }
  },
  reaim(forceDir){
    const up = PL.up, tg = this.bestTarget();
    if(forceDir) this.dir = norm(proj(forceDir, up));
    else if(tg){
      // start on a line that actually hits something: the middle of the standing pins, else single pins
      const cand = [tg.p].concat(tg.f ? tg.f.pins.filter(p => !p.down).map(p => p.p).sort((a, b) => dist(a, PL.pos) - dist(b, PL.pos)) : []);
      this.dir = null;
      for(const c of cand){ const d = norm(proj(sub(c, PL.pos), up)); if(simRoll(PL.planet, madd(madd(PL.pos, d, 0.8), up, BALL_R - RAD + 0.02), d, this.speed()).hit){ this.dir = d; break; } }
      if(!this.dir) this.dir = norm(proj(sub(tg.p, PL.pos), up));
    }
    else if(!this.dir) this.dir = norm(proj(PL.fwd, up));
    this.dir = norm(proj(this.dir, up));
    this.tgtF = tg ? tg.f : null;
    this.base = this.dir.slice();
    const fp = tg ? tg.p : madd(PL.pos, this.dir, 8);
    this.focus = dist(fp, PL.pos) > 22 ? madd(PL.pos, norm(sub(fp, PL.pos)), 22) : fp;
    PL.fwd = this.dir.slice();
  },
  speed(){ return 7 + 11*this.pow; },
  step(dt){
    this.t += dt;
    PL.vel = [0, 0, 0];
    if(this.phase === 'aim'){
      // keyboard / gamepad: rotate and set strength
      if(Math.abs(IN.mx) > 0.05) this.dir = norm(rotAxis(this.dir, PL.up, -IN.mx*dt*1.5));
      if(Math.abs(IN.my) > 0.05) this.pow = clamp(this.pow + IN.my*dt*0.9, 0.15, 1);
      PL.fwd = this.dir.slice();
      if(this.t > 0.25 && (IN.jumpP || IN.spinP) && !this.drag) this.throwIt();
      if(IN.slideP || IN.keys.KeyB || IN.keys.Backspace){ this.cancel(); return; }
      this.preview = simRoll(PL.planet, madd(madd(PL.pos, this.dir, 0.8), PL.up, BALL_R - RAD + 0.02), this.dir, this.speed());
      UI.aimPow(this.pow);
    } else if(this.phase === 'follow'){
      const alive = BALLS.includes(this.ball);
      if(!alive || this.t > 4.2 || (this.t > 0.6 && (IN.jumpP || IN.spinP))){ this.phase = 'settle'; this.t = 0; }
    } else if(this.phase === 'settle'){
      if(this.t > 0.8){
        const tl = this.targets(), more = this.lane && BOWLING.active;
        if(!this.single && tl.length){ PL.carry = true; this.phase = 'aim'; this.t = 0; this.reaim(); UI.aim(true); }
        else if(more){ /* waiting for the next pin picture */ }
        else this.end();
      }
    }
  },
  throwIt(){
    if(this.phase !== 'aim') return;
    const up = PL.up;
    const b = {id: ++BALL_ID, P: PL.planet, p: madd(madd(PL.pos, this.dir, 0.8), up, BALL_R - RAD + 0.02), dir: this.dir.slice(), sp: this.speed(), life: 6, t: 0,
      col: PL.carryCol || BALL_COLS[0], roll: 0, steer: 0};
    BALLS.push(b); PL.carry = false; PL.throwT = 0.35; SFX.roll(); SFX.whoosh(); STATE.thrown = (STATE.thrown || 0) + 1;
    this.ball = b; this.phase = 'follow'; this.t = 0; this.throws++; this.drag = null; this.preview = null; UI.aim(true);
  },
  cancel(){
    if(!this.on) return;
    const lane = this.lane; this.end();
    if(lane && BOWLING.active) BOWLING.quit();
  },
  end(){ this.on = false; this.drag = null; this.preview = null; this.ball = null; this.tgtF = null; this.dir = null; UI.aim(false); },
  cam(){
    const P = PL.planet;
    if(this.phase === 'aim' || !this.ball){
      const D = dist(PL.pos, this.focus || PL.pos), c = vlerp(PL.pos, this.focus || PL.pos, 0.42), up = norm(sub(c, P.c));
      const h = clamp(D*1.15 + 8, 10, 32);
      return {pos: add(madd(c, up, h), mul(this.base, -h*0.36)), tgt: c, up: this.base};
    }
    const b = this.ball, up = norm(sub(b.p, b.P.c)), c = vlerp(b.p, this.focus || b.p, 0.3);
    return {pos: add(madd(c, up, 11), mul(this.base, -4.5)), tgt: c, up: this.base};
  },
  // pointer (mouse / finger): pull back and release
  down(x, y){ if(!this.on || this.phase !== 'aim') return false; this.drag = {x0: x, y0: y, x, y}; return true; },
  move(x, y){ if(!this.drag) return; this.drag.x = x; this.drag.y = y;
    const dx = x - this.drag.x0, dy = y - this.drag.y0, l = Math.hypot(dx, dy);
    if(l < 8) return;
    const up = PL.up, rT = norm(proj(R.camR, up)), uT = norm(proj(R.camU, up));
    const w = add(mul(rT, dx), mul(uT, -dy));
    if(len(w) > 1e-4) this.dir = norm(mul(w, -1));
    this.pow = clamp(l/(0.3*Math.min(innerWidth, innerHeight)), 0.15, 1);
  },
  up(){ if(!this.drag) return; const d = this.drag, l = Math.hypot(d.x - d.x0, d.y - d.y0); this.drag = null; if(l > 24) this.throwIt(); },
  draw(t){
    if(!this.on) return;
    if(this.phase === 'aim' && this.preview){
      const pv = this.preview, up0 = PL.up;
      pv.pts.forEach((p, i) => { const u = norm(sub(p, PL.planet.c)), s = 0.13 + 0.025*Math.sin(t*7 - i*0.7);
        draw(MESH.lowsphere, IDB, madd(p, u, -BALL_R + 0.22), [s, s, s], i % 2 ? [1, 0.55, 0.12] : [1, 0.85, 0.2], {emis: 0.55, ink: 0.004, inkFar: 200}); });
      if(pv.hit){ const u = norm(sub(pv.hit, PL.planet.c)), s = 0.75 + 0.08*Math.sin(t*7);
        draw(MESH.thintorus, basisFrom(u, [1, 0, 0]), madd(pv.hit, u, -BALL_R + 0.08), [s, 0.6, s], [0.45, 1.0, 0.5], {emis: 0.9, noOutline: true}); }
      // power arrow at Pino's feet
      const n = 2 + Math.round(this.pow*4), side = norm(cross(up0, this.dir)), col = vlerp([1, 0.85, 0.2], [1, 0.3, 0.2], this.pow);
      for(let k = 0; k < n; k++){ const base = madd(madd(PL.pos, up0, -RAD + 0.08), this.dir, 1.2 + k*0.42);
        for(const sd of [-1, 1]){ const arm = norm(add(mul(this.dir, -0.7), mul(side, sd*0.7)));
          draw(MESH.box, basisFrom(up0, arm), add(base, mul(arm, 0.2)), [0.07, 0.04, 0.24], col, {emis: 0.7, ink: 0.003}); } }
    }
  }
};
// predict where a ball will roll (same rules as stepBalls, without side effects)
function simRoll(P, p, dir, sp){
  const pts = []; let hit = null; const dt = 1/30; let acc = 0;
  const king = BOSS.king && BOSS.king.active && P === CASTLE ? onSurf(CASTLE, KING_D) : null;
  for(let i = 0; i < 150 && !hit; i++){
    let np = madd(p, dir, sp*dt); const up1 = norm(sub(np, P.c)); np = onSurf(P, up1, BALL_R);
    dir = norm(proj(dir, up1)); p = np; sp = Math.max(0, sp - dt*(P.friction < 0.5 ? 0.25 : 1.1));
    for(const c of P.cols){
      if(c.k === 's'){ const dd = sub(p, c.p), l = len(dd), m = c.r + BALL_R; if(l < m && l > 1e-4){ const n = mul(dd, 1/l); p = madd(p, n, m - l); const tn = norm(proj(n, up1)); if(dot(dir, tn) < 0){ dir = norm(sub(dir, mul(tn, 2*dot(dir, tn)))); sp *= 0.7; } } }
      else if(c.k === 'c'){ const v = sub(p, c.p), y = dot(v, c.up); if(y < c.h + BALL_R && y > -BALL_R){ const r = sub(v, mul(c.up, y)), rl = len(r), m = c.r + BALL_R;
        if(rl < m && rl > 1e-4){ const n = mul(r, 1/rl); p = madd(p, n, m - rl); if(dot(dir, n) < 0){ dir = norm(sub(dir, mul(n, 2*dot(dir, n)))); sp *= 0.7; } } } }
    }
    for(const f of FORMS){ if(f.P !== P || f.cleared || (f.active && !f.active())) continue;
      for(const pn of f.pins){ if(pn.down) continue; const pp = madd(pn.p, norm(sub(pn.p, P.c)), 0.35*f.s); if(dist(pp, p) < BALL_R + 0.24*f.s){ hit = p; break; } } if(hit) break; }
    if(king && BOSS.king.vuln && dist(p, king) < 2.6) hit = p;
    acc += sp*dt; if(acc > 0.75){ acc = 0; pts.push(p); }
    if(sp < 0.6) break;
  }
  return {pts, hit};
}
// pointer input for the aim screen (mouse and touch)
addEventListener('pointerdown', e => { if(!AIM.on || e.target.tagName !== 'CANVAS') return; if(e.button === 2){ AIM.cancel(); return; } if(AIM.down(e.clientX, e.clientY)){ try { e.target.setPointerCapture(e.pointerId); } catch(err) {} e.preventDefault(); } });
addEventListener('pointermove', e => { if(AIM.drag) AIM.move(e.clientX, e.clientY); });
addEventListener('pointerup', e => { if(AIM.drag) AIM.up(); });
addEventListener('pointercancel', () => { AIM.drag = null; });
addEventListener('contextmenu', e => { if(AIM.on) e.preventDefault(); });

// =====================================================================
//  BOWLING MISSIONS, QUEST TRACKER, GUIDE ARROW
// =====================================================================
function clearArea(P, d, ang){
  const keep = e => Math.acos(clamp(dot(norm(e), d), -1, 1)) > ang;
  P.decos = P.decos.filter(e => keep(e.d));
  P.cols = P.cols.filter(c => c.k !== 's' || keep(norm(sub(c.p, P.c))));
}
const tangentTo = (P, from, to) => norm(proj(sub(onSurf(P, to), onSurf(P, from)), from));
function bowlSet(P, rackD, list, key, o){
  // a rack and several formations that face away from it
  rack(P, rackD, {ci: o && o.ci || 0, fwd: tangentTo(P, rackD, list[0].d)});
  clearArea(P, norm(rackD), 0.12);
  return list.map((L, i) => { clearArea(P, norm(L.d), 0.14 + (L.lay.length > 6 ? 0.06 : 0));
    for(let k = 1; k < 10; k++) clearArea(P, norm(vlerp(norm(rackD), norm(L.d), k/10)), 0.09);
    return formation(Object.assign({P, d: L.d, fwd: tangentTo(P, rackD, L.d), layout: L.lay, key: key + i, label: o && o.label, ringMark: 2.0, strikeOnly: !!(o && o.strike)}, L.o || {})); });
}
const formsDone = key => FORMS.filter(f => f.key && f.key.startsWith(key)).every(f => STATE.q[f.key]);
const formsLeft = key => FORMS.filter(f => f.key && f.key.startsWith(key) && !STATE.q[f.key]);
function addBowlingContent(){
  // ---------- hub: the first throw ----------
  npc({name: 'Bowling-Bernd', P: HUB, d: dirLL(47, 108), beanie: [[0.15, 0.15, 0.2], COL.red, COL.red], face: [0, -1, 0], marker: () => !STATE.pins.hubBowl,
    talk(){ if(STATE.pins.hubBowl) return [{t: 'Ein Naturtalent! Auf jedem Planeten stehen Kugelständer. Kegeln kann man ÜBERALL.'}];
      const n = 3 - formsLeft('hubBowl').length;
      if(n >= 3) return [{t: 'Alle drei Formationen abgeräumt! Der Goldkegel gehört dir.'}];
      return [{t: 'Na, kleiner Mann? Lust auf Bowling? Hier auf der Heimatscholle stehen drei Kegel-Formationen.'},
        {t: 'Schnapp dir eine Kugel vom Ständer (E) und drück nochmal E. Dann ziehst du mit Maus oder Finger nach hinten und lässt los – die Punkte zeigen, wohin sie rollt!'},
        {t: `Räum alle drei Formationen ab. Du hast ${n} von 3.`}]; }});
  bowlSet(HUB, dirLL(43, 116), [{d: dirLL(31, 112), lay: LAY.three}, {d: dirLL(27, 132), lay: LAY.six}, {d: dirLL(22, 100), lay: LAY.ten}], 'hubBowl', {label: 'Heimatscholle'});
  goldPin('hubBowl', HUB, dirLL(48, 100), 0, () => formsDone('hubBowl'));
  // ---------- bowling moon: spare master ----------
  npc({name: 'Spare-Susi', P: BOWL, d: dirLL(-8, -10), beanie: [[0.95, 0.4, 0.6], COL.white, COL.white], face: [0, 1, 0], marker: () => !STATE.pins.bowlSpare,
    talk(){ if(STATE.pins.bowlSpare) return [{t: 'Spare-Meister! Ich bin so stolz. Willst du nochmal? Na klar.', then: () => BOWLING.startSpare()}];
      const n = STATE.q.spareI || 0;
      return [{t: 'Strikes sind was für Angeber. Echte Profis räumen die RESTE ab!'},
        {t: n ? `Weiter geht's mit Restkegel-Bild ${n + 1} von 3. Wirf, bis alle liegen – mit „Aufhören“ kommst du jederzeit raus.` : 'Ich stelle dir nacheinander drei Restkegel-Bilder auf. Wirf so oft du willst, bis jedes abgeräumt ist. Mit „Aufhören“ kommst du jederzeit raus.', then: () => BOWLING.startSpare()}]; }});
  goldPin('bowlSpare', BOWL, dirLL(-4, -18), 0, () => STATE.q.spareDone);
  // ---------- snowball world: snowfield bowling ----------
  npc({name: 'Kegel-Karl', P: SNOW, d: dirLL(42, 262), beanie: [[0.3, 0.7, 0.35], COL.white, COL.yellow], face: [0, -1, 0], marker: () => !STATE.pins.snowBowl,
    talk(){ if(STATE.pins.snowBowl) return [{t: 'Saubere Arbeit! Und die Banditen? Die rollen jetzt woanders.'}];
      const left = formsLeft('snowBowl').length;
      return [{t: 'König Kegel hat vier Wachtrupps aus Eiskegeln auf der Schneeballwelt verteilt!'},
        {t: `Kegel sie um! Noch ${left} Trupps. Tipp: Eine gut gezielte Kugel räumt auch Schneeball-Banditen ab – und macht Melonen-Max ganz schwindelig.`}]; }});
  bowlSet(SNOW, dirLL(40, 270), [{d: dirLL(22, 285), lay: LAY.six}, {d: dirLL(32, 300), lay: LAY.six}], 'snowBowl', {label: 'Wachtrupp', ci: 2});
  bowlSet(SNOW, dirLL(-12, 205), [{d: dirLL(-26, 220), lay: LAY.six, o: {key: 'snowBowl2'}}, {d: dirLL(-6, 228), lay: LAY.six, o: {key: 'snowBowl3'}}], 'snowBowlB', {label: 'Wachtrupp', ci: 2});
  goldPin('snowBowl', SNOW, dirLL(46, 258), 0, () => formsDone('snowBowl'));
  // ---------- slide planet: strike only ----------
  npc({name: 'Strike-Stina', P: SLIDE, d: dirLL(28, 300), beanie: [[0.2, 0.85, 0.95], COL.white, COL.white], face: [0, -1, 0], marker: () => !STATE.pins.slideBowl,
    talk(){ if(STATE.pins.slideBowl) return [{t: 'Alle drei Formationen auf Glatteis abgeräumt. Respekt, Pino!'}];
      const left = formsLeft('slideBowl').length;
      return [{t: 'Auf dem Eis rollt die Kugel ewig weit! Drei Formationen stehen hier auf der Eisbahn.'},
        {t: `Noch ${left} von 3. Wirf ruhig mehrmals – umgefallene Kegel bleiben liegen.`}]; }});
  bowlSet(SLIDE, dirLL(24, 300), [{d: dirLL(10, 318), lay: LAY.ten}, {d: dirLL(2, 290), lay: LAY.ten}, {d: dirLL(14, 340), lay: LAY.ten}], 'slideBowl', {label: 'Eisbahn-Bowling', ci: 1});
  goldPin('slideBowl', SLIDE, dirLL(30, 292), 0, () => formsDone('slideBowl'));
  // ---------- crystal garden: round-the-world bowling ----------
  npc({name: 'Kugel-Kuno', P: GARDEN[0], d: dirLL(45, 200), beanie: [[0.55, 0.4, 0.95], COL.white, [0.9, 0.8, 1.0]], face: [0, 0, 1], marker: () => !STATE.pins.gardenBowl,
    talk(){ if(STATE.pins.gardenBowl) return [{t: 'Hast du gesehen? Die Kugeln fliegen einmal um die ganze Welt! Wunderschön.'}];
      return [{t: 'Auf drei kleinen Planeten hier steht je eine Formation. Die Planeten sind so klein, dass deine Kugel einmal RUNDHERUM rollt!'},
        {t: 'Stell dich an den Kugelständer, ziel um den Planeten herum – und lass die Kugel von hinten einschlagen. Die lila Sterne bringen dich hin.'}]; }});
  [[2, 0], [4, 1], [5, 2]].forEach(([gi, k]) => { const G = GARDEN[gi];
    const fd = dirLL(-50, 40 + k*90), rd = norm(rotAxis(fd, norm(cross(fd, [0, 1, 0])), 1.6));
    rack(G, rd, {ci: 3, fwd: tangentTo(G, rd, fd)}); clearArea(G, fd, 0.35); clearArea(G, rd, 0.3);
    formation({P: G, d: fd, fwd: tangentTo(G, rd, fd), layout: LAY.six, key: 'gardenBowl' + k, label: 'Rundum-Bowling', ringMark: 1.7, s: 0.8, sp: 0.55}); });
  goldPin('gardenBowl', GARDEN[0], dirLL(40, 215), 0, () => formsDone('gardenBowl'));
  // ---------- factory: the mega formation ----------
  bowlSet(FACT, dirLL(12, 28), [{d: dirLL(-14, 30), lay: LAY.mega, o: {sp: 0.6}}], 'factBowl', {label: 'Mega-Formation!', ci: 0});
  goldPin('factBowl', FACT, dirLL(14, 18), 0, () => formsDone('factBowl'));
  // ---------- castle: racks for the final battle ----------
  for(let i = 0; i < 4; i++){ const d = dirLL(40, i*90 + 45); rack(CASTLE, d, {ci: i, fwd: norm(proj([0, 1, 0], d))}); clearArea(CASTLE, d, 0.15); }
}

// ---------------- quest list for the tracker ----------------
const npcPos = name => { const e = ENTS.find(x => x.type === 'npc' && x.name === name); return e ? {P: e.P, p: onSurf(e.P, e.d, 1.2)} : null; };
const pinPos = id => { const e = GOLDPINS[id]; return {P: e.P, p: onSurf(e.P, e.d, e.off + 0.8)}; };
const nearestOf = list => { let b = null, bd = 1e9; for(const x of list){ const d = dist(PL.pos, x.p) + (x.P === PL.planet ? 0 : 500); if(d < bd){ bd = d; b = x; } } return b; };
const formTargets = key => formsLeft(key).map(f => ({P: f.P, p: onSurf(f.P, f.d, 0.5)}));
const QUESTS = [
  {id: 'hubBowl', name: 'Erster Wurf', region: 'Heimatscholle', step(){ const ft = formTargets('hubBowl'); if(!ft.length) return {t: 'Hol dir den Goldkegel', g: pinPos('hubBowl')}; if(!STATE.q.berndTalked) return {t: 'Sprich mit Bowling-Bernd', g: npcPos('Bowling-Bernd'), talk: 'Bowling-Bernd'};
    if(ft.length) return {t: PL.carry ? `Kegle die Formationen um (${3 - ft.length}/3)` : 'Hol dir eine Kugel vom Ständer', g: PL.carry ? nearestOf(ft) : rackNear(HUB)}; return {t: 'Hol dir den Goldkegel', g: pinPos('hubBowl')}; }},
  {id: 'hubFish', name: 'Flockes Goldfische', region: 'Heimatscholle', step(){ const n = Object.keys(STATE.gfish).length;
    if(STATE.q.hubFishDone) return {t: 'Hol dir den Goldkegel', g: pinPos('hubFish')};
    if(!STATE.q.flockeTalked) return {t: 'Sprich mit Flocke', g: npcPos('Flocke'), talk: 'Flocke'};
    if(n < 5) return {t: `Finde Flockes Goldfische (${n}/5)`, hide: true, g: nearestOf(ENTS.filter(e => e.type === 'gfish' && !STATE.gfish[e.i]).map(e => ({P: e.P, p: onSurf(e.P, e.d, 0.5)})))};
    return {t: 'Bring die Goldfische zu Flocke', g: npcPos('Flocke')}; }},
  {id: 'hubTower', name: 'Gipfel des Eisturms', region: 'Heimatscholle', step(){ return {t: 'Erklimm den Eisturm am Südpol', g: pinPos('hubTower')}; }},
  {id: 'bowlStrike', name: 'Die große Bahn', region: 'Bowlingmond', step(){ if(STATE.q.bowlStrikeDone) return {t: 'Hol dir den Goldkegel', g: pinPos('bowlStrike')}; return {t: 'Räum bei Kegelwart Kurt die Bahn ab', g: npcPos('Kegelwart Kurt')}; }},
  {id: 'bowlSpare', name: 'Spare-Meister', region: 'Bowlingmond', step(){ if(STATE.q.spareDone) return {t: 'Hol dir den Goldkegel', g: pinPos('bowlSpare')}; return {t: 'Räum bei Spare-Susi die Restkegel ab', g: npcPos('Spare-Susi')}; }},
  {id: 'bowlChase', name: 'Kegeljagd', region: 'Bowlingmond', step(){ if(STATE.q.bowlChaseDone) return {t: 'Hol dir den Goldkegel', g: pinPos('bowlChase')};
    if(CHASE.active) return {t: `Fang die Ausreißer (${CHASE.pins.filter(p => p.got).length}/6)`, hide: true, g: nearestOf(CHASE.pins.filter(p => !p.got).map(p => ({P: BOWL, p: p.p})))};
    return {t: 'Sprich mit Trainer Tom', g: npcPos('Trainer Tom')}; }},
  {id: 'snowBowl', name: 'Schneefeld-Kegeln', region: 'Schneeballwelt', step(){ const ft = formTargets('snowBowl'); if(!ft.length) return {t: 'Hol dir den Goldkegel', g: pinPos('snowBowl')};
    return {t: PL.carry ? `Kegle die Wachtrupps um (${4 - ft.length}/4)` : 'Hol dir eine Kugel vom Ständer', g: PL.carry ? nearestOf(ft) : rackNear(SNOW)}; }},
  {id: 'snowBandits', name: 'Banditenjagd', region: 'Schneeballwelt', step(){ const al = ENTS.filter(e => e.type === 'bandit' && e.group === 'snow' && !e.dead);
    if(!al.length) return {t: 'Hol dir den Goldkegel', g: pinPos('snowBandits')}; return {t: `Erledige die Schneeball-Banditen (${8 - al.length}/8)`, hide: true, g: nearestOf(al.map(e => ({P: SNOW, p: e.p || onSurf(SNOW, e.d)})))}; }},
  {id: 'snowBoss', name: 'Melonen-Max', region: 'Schneeballwelt', step(){ if(STATE.q.maxDone) return {t: 'Hol dir den Goldkegel', g: pinPos('snowBoss')}; return {t: 'Besiege Melonen-Max im Krater', g: {P: SNOW, p: onSurf(SNOW, dirLL(-60, 40), 1)}}; }},
  {id: 'slideBowl', name: 'Eisbahn-Bowling', region: 'Rutschplanet', step(){ const ft = formTargets('slideBowl'); if(!ft.length) return {t: 'Hol dir den Goldkegel', g: pinPos('slideBowl')};
    return {t: PL.carry ? `Kegle die Eis-Formationen um (${3 - ft.length}/3)` : 'Hol dir eine Kugel vom Ständer', g: PL.carry ? nearestOf(ft) : rackNear(SLIDE)}; }},
  {id: 'slideRace', name: 'Rennen gegen Kreischi', region: 'Rutschplanet', step(){ if(STATE.q.raceDone) return {t: 'Hol dir den Goldkegel', g: pinPos('slideRace')};
    if(RACE.active) return {t: `Durch die Ringe! (${RACE.next}/14)`, g: {P: SLIDE, p: onSurf(SLIDE, RACE.rings[RACE.next].d, 2)}}; return {t: 'Fordere Kreischi heraus', g: npcPos('Kreischi')}; }},
  {id: 'slideCrystal', name: 'Kristallsturm', region: 'Rutschplanet', step(){ if(STATE.q.crystDone) return {t: 'Hol dir den Goldkegel', g: pinPos('slideCrystal')};
    if(CRYST.active) return {t: `Sammle die Kristalle (${CRYST.list.filter(c => c.got).length}/10)`, hide: true, g: nearestOf(CRYST.list.filter(c => !c.got).map(c => ({P: SLIDE, p: onSurf(SLIDE, c.d, 1)})))};
    return {t: 'Sprich mit Eisläuferin Elsa', g: npcPos('Eisläuferin Elsa')}; }},
  {id: 'gardenBowl', name: 'Rundum-Bowling', region: 'Kristallgarten', step(){ const ft = formTargets('gardenBowl'); if(!ft.length) return {t: 'Hol dir den Goldkegel', g: pinPos('gardenBowl')};
    if(!STATE.q.kunoTalked) return {t: 'Sprich mit Kugel-Kuno', g: npcPos('Kugel-Kuno'), talk: 'Kugel-Kuno'};
    const g = nearestOf(ft); if(!PL.carry && g && g.P === PL.planet) return {t: 'Nimm die Kugel vom Ständer', g: rackNear(PL.planet)};
    return {t: `Kegle rund um die Mini-Planeten (${3 - ft.length}/3)`, g}; }},
  {id: 'gardenBells', name: 'Glockenspiel', region: 'Kristallgarten', step(){ if(STATE.q.bellsDone) return {t: 'Hol dir den Goldkegel', g: pinPos('gardenBells')};
    return {t: `Läute die Eisglocken (${ENTS.filter(b => b.type === 'bell' && b.rung > 0).length}/5)`, hide: true, g: nearestOf(ENTS.filter(e => e.type === 'bell' && !e.rung).map(e => ({P: e.P, p: onSurf(e.P, e.d, 1.5)})))}; }},
  {id: 'gardenJump', name: 'Sternensprung', region: 'Kristallgarten', step(){ return {t: 'Spring von Planetchen zu Planetchen', g: pinPos('gardenJump')}; }},
  {id: 'factBowl', name: 'Mega-Formation', region: 'Kegelfabrik', step(){ const ft = formTargets('factBowl'); if(!ft.length) return {t: 'Hol dir den Goldkegel', g: pinPos('factBowl')};
    return {t: PL.carry ? 'Kegle die 21er-Formation um' : 'Hol dir eine Kugel vom Ständer', g: PL.carry ? nearestOf(ft) : rackNear(FACT)}; }},
  {id: 'factTower', name: 'Stampfturm', region: 'Kegelfabrik', step(){ return {t: 'Erklimm den Stampfturm am Südpol', g: pinPos('factTower')}; }},
  {id: 'factGears', name: 'Drei Zahnräder', region: 'Kegelfabrik', step(){ const n = ['g1', 'g2', 'g3'].filter(g => STATE.q[g]).length;
    if(STATE.q.gearsDone) return {t: 'Hol dir den Goldkegel', g: pinPos('factGears')};
    if(n >= 3) return {t: 'Bring die Zahnräder zu Schraube', g: npcPos('Ingenieurin Schraube')};
    return {t: `Finde die Zahnräder (${n}/3)`, hide: true, g: nearestOf(ENTS.filter(e => e.type === 'gear' && !STATE.q[e.id]).map(e => ({P: e.P, p: onSurf(e.P, e.d, (e.off || 0) + 0.9)})))}; }},
];
const KING_Q = {id: 'king', name: 'Robbi retten', region: 'Kegelburg', step(){ return {t: 'Besiege König Kegel in der Kegelburg', g: {P: CASTLE, p: onSurf(CASTLE, [0, 1, 0], 1)}}; }};
function rackNear(P){ return nearestOf(ENTS.filter(e => e.type === 'rack' && e.P === P).map(e => ({P, p: onSurf(P, e.d, 1)}))); }
const questDone = q => q === KING_Q ? STATE.kingDone : !!STATE.pins[q.id];
// ---------------- routing between planets ----------------
function route(from, to){
  if(from === to) return null;
  const prev = new Map([[from, null]]), q = [from];
  while(q.length){
    const P = q.shift(); if(P === to) break;
    const edges = [];
    for(const e of ENTS) if(e.type === 'star' && e.P === P && !(e.locked && e.locked())) edges.push({to: e.to.P, star: e});
    if(P.id.startsWith('chain')){ const i = +P.id.slice(5); if(CHAIN[i + 1]) edges.push({to: CHAIN[i + 1], walk: true}); if(CHAIN[i - 1]) edges.push({to: CHAIN[i - 1], walk: true}); }
    for(const ed of edges) if(!prev.has(ed.to)){ prev.set(ed.to, {P, ed}); q.push(ed.to); }
  }
  if(!prev.has(to)) return null;
  let n = to, first = null; while(prev.get(n)){ first = prev.get(n); n = first.P; }
  return first ? first.ed : null;
}
function hops(from, to){ let n = 0, P = from; for(let i = 0; i < 12 && P !== to; i++){ const r = route(P, to); if(!r) return 99; P = r.to; n++; } return n; }
// ---------------- the tracker ----------------
const QT = {cur: null, manual: null, t: 0, info: null, region: null, key: '', showT: 0};
function availableQuests(){ const l = QUESTS.filter(q => !questDone(q)); if(STATE.castleOpen && !STATE.kingDone) l.unshift(KING_Q); return l; }
function pickQuest(){
  const l = availableQuests(); if(!l.length) return null;
  if(QT.manual && l.includes(QT.manual)) return QT.manual;
  let best = null, bs = 1e9;
  for(const q of l){ const s = q.step(); if(!s || !s.g) continue; const h = hops(PL.planet, s.g.P);
    const score = (q === KING_Q ? -5000 : 0) + h*1000 + (s.g.P === PL.planet ? dist(PL.pos, s.g.p) : 0); if(score < bs){ bs = score; best = q; } }
  return best;
}
function QUESTS_step(dt){
  if(INTRO || END){ UI.objective(null); return; }
  QT.t -= dt;
  const reg = REGION(PL.planet);
  if(!QT.cur || questDone(QT.cur) || (QT.region !== reg && !QT.manual) || QT.t < -8){ QT.cur = pickQuest(); QT.region = reg; QT.t = 0; }
  if(IN.keys.KeyT && !QT.tHeld){ guideKey(); } QT.tHeld = !!IN.keys.KeyT;
  QT.showT = Math.max(0, QT.showT - dt);
  // remember who we've talked to
  if(UI.dialog){ const w = UI.dialogWho; if(w === 'Bowling-Bernd') STATE.q.berndTalked = 1; if(w === 'Flocke') STATE.q.flockeTalked = 1; if(w === 'Kugel-Kuno') STATE.q.kunoTalked = 1; }
  if(!QT.cur){ QT.info = null; UI.objective(null); return; }
  const s = QT.cur.step(); if(!s || !s.g){ QT.info = null; UI.objective(QT.cur.name, s ? s.t : '', null); return; }
  // the arrow only appears for a while after something changed (a task done, a new planet) — or on request (T)
  const key = QT.cur.id + '|' + s.t + '|' + s.g.P.id;
  if(key !== QT.key){ QT.key = key; QT.showT = 9; }
  // searching is the player's job: no arrow to hidden things on this planet
  if(s.hide && s.g.P === PL.planet){ QT.info = null; UI.objective(QT.cur.name, s.t, null); return; }
  let tgt = s.g.p, hint = '', via = null;
  if(s.g.P !== PL.planet && !(PL.flight)){
    const r = route(PL.planet, s.g.P);
    if(r && r.star){ via = r.star; tgt = onSurf(r.star.P, r.star.d, 1.6); hint = `→ Startstern ${r.star.label ? '„' + r.star.label + '“' : ''}`; }
    else if(r && r.walk){ tgt = onSurf(PL.planet, norm(sub(r.to.c, PL.planet.c)), 0.5); hint = '→ Spring zum nächsten Planetchen'; }
    else hint = '';
  }
  QT.info = {tgt, final: s.g, via};
  UI.objective(QT.cur.name, s.t + (hint ? '  ' + hint : ''), PL.flight ? null : dist(PL.pos, tgt));
}
function guideKey(){ if(QT.showT <= 0.5){ QT.showT = 8; SFX.menu(); if(!QT.info) UI.toast('Hier musst du selbst suchen!'); } else { cycleQuest(); QT.showT = 8; } }
function cycleQuest(){
  const l = availableQuests(); if(!l.length) return;
  const i = l.indexOf(QT.cur); QT.manual = l[(i + 1) % l.length]; QT.cur = QT.manual; SFX.blip(1); UI.toast('Ziel: ' + QT.cur.name);
}
function trackQuest(id){ const q = QUESTS.concat([KING_Q]).find(q => q.id === id); if(q && !questDone(q)){ QT.manual = q; QT.cur = q; } }
// ---------------- the golden guide arrow & the light beacon ----------------
function drawGuide(t){
  if(!QT.info || PL.flight || INTRO || END || PINGET || UI.dialog || AIM.on || QT.showT <= 0) return;
  const fade = Math.min(1, QT.showT/0.8);
  const up = PL.up, tgt = QT.info.tgt, rel = sub(tgt, PL.pos), dd = len(rel);
  // beacon: a column of sparkles at the target
  const tu = QT.info.via ? norm(sub(tgt, QT.info.via.P.c)) : norm(sub(tgt, (QT.info.final.P).c));
  for(let i = 0; i < 10; i++){ const h = ((t*2.2 + i*0.7) % 7); point(madd(tgt, tu, h - 0.5), [1, 0.85, 0.35], 0.9*(1 - h/7)*fade, 0.35 + 0.15*Math.sin(t*5 + i)); }
  if(dd < 3.5) return;
  let dir = proj(rel, up); if(len(dir) < 0.01) return; dir = norm(dir);
  const side = norm(cross(up, dir));
  const bob = 0.08*Math.sin(t*5), pulse = (1 + 0.08*Math.sin(t*8))*(0.3 + 0.7*fade);
  const base = madd(madd(PL.pos, up, -RAD + 0.25 + bob), dir, 1.55);
  // two bars forming a chevron
  for(const sd of [-1, 1]){
    const armDir = norm(add(mul(dir, -0.7), mul(side, sd*0.7)));
    const c = add(base, mul(armDir, 0.32*pulse));
    const B = basisFrom(up, armDir);
    draw(MESH.box, B, c, [0.09*pulse, 0.05, 0.36*pulse], [1, 0.82, 0.2], {emis: 0.65, spec: 1.2, ink: 0.003});
  }
  draw(MESH.sphere, IDB, base, [0.11, 0.06, 0.11], [1, 0.9, 0.4], {emis: 0.8, noOutline: true});
}

// =====================================================================
//  UI — HUD, dialogs, map, pause, shop, overlays
// =====================================================================
const $ = id => document.getElementById(id);
const UI = {
  dialog: null, dialogWho: '', talkTarget: null, mapOpen: false, shopOpen: false, consumed: false,
  init(){
    $('toTitleBtn').onclick = () => toTitle();
    $('resumeBtn').onclick = () => UI.togglePause();
    $('qualSel').onchange = e => setQuality(e.target.value);
    $('musVol').oninput = e => Audio0.setMusic(+e.target.value);
    $('sfxVol').oninput = e => Audio0.setSfx(+e.target.value);
    $('shopClose').onclick = () => UI.closeShop();
    $('mapClose').onclick = () => UI.toggleMap();
    $('credBtn').onclick = () => { $('credits').style.display = 'none'; finishEnding(); };
    $('pauseBtn').onclick = () => UI.togglePause();
    $('aimX').onclick = () => AIM.cancel();
    $('obj').onclick = () => guideKey();
    $('mapBtn').onclick = () => UI.toggleMap();
    $('dialog').onclick = () => { UI.advance = true; };
    if('ontouchstart' in window) document.body.classList.add('touchmode');
  },
  hud(){
    const cine = !!(INTRO || END || PINGET); if(cine !== UI._cine){ UI._cine = cine; document.body.classList.toggle('cine', cine); }
    if(!!UI.dialog !== UI._dlgC){ UI._dlgC = !!UI.dialog; document.body.classList.toggle('dlg', UI._dlgC); }
    const h = $('hearts'); let s = '';
    for(let i = 0; i < PL.maxHearts; i++) s += `<span class="heart ${i < PL.hearts ? '' : 'empty'}">❤</span>`;
    if(h._s !== s){ h.innerHTML = s; h._s = s; }
    const f = STATE.fish + '', n = pinCount(), p = n + ' / ' + PIN_TOTAL + (STATE.castleOpen ? '' : `  (Burg: ${Math.min(n, PIN_NEED)}/${PIN_NEED})`);
    if($('fishN').textContent !== f){ $('fishN').textContent = f; $('fishN').parentNode.classList.remove('bump'); void $('fishN').offsetWidth; $('fishN').parentNode.classList.add('bump'); }
    if($('pinN').textContent !== p) $('pinN').textContent = p;
  },
  objective(name, text, d){
    const o = $('obj');
    if(!name || UI.dialog || AIM.on || NM.active){ o.style.display = 'none'; return; }
    o.style.display = 'block';
    const html = `<div class="on">🎯 ${name}</div><div class="ot">${text}</div>` + (d !== null && d !== undefined ? `<div class="od">${Math.round(d)} m</div>` : '');
    if(o._h !== html){ o.innerHTML = html; o._h = html; }
  },
  region(name){ const r = $('region'), sub = {'Heimatscholle': 'Pinos Zuhause', 'Bowlingmond': 'Hier rollt die Kugel', 'Schneeballwelt': 'Vorsicht, Banditen!', 'Rutschplanet': 'Spiegelglatt und schnell',
      'Kegelfabrik': 'König Kegels Werkstatt', 'Kegelburg': 'Das Versteck des Königs', 'Kristallgarten': 'Funkelnde Minimonde', 'Neonkugel': 'Hier tobt die Disco'}[name] || '';
    r.innerHTML = `<div class="r0">Galaxie</div><div class="r1">${name}</div><div class="r2">${sub}</div>`; r.classList.remove('show'); void r.offsetWidth; r.classList.add('show');
    document.body.classList.add('regshow'); clearTimeout(UI._regT); UI._regT = setTimeout(() => document.body.classList.remove('regshow'), 3300); },
  toast(msg){ const t = $('toast'); t.textContent = msg; t.classList.remove('show'); void t.offsetWidth; t.classList.add('show'); },
  bigPop(a, b){ const t = $('big'); t.innerHTML = `<div class="b1">${a}</div><div class="b2">${b || ''}</div>`; t.classList.remove('show'); void t.offsetWidth; t.classList.add('show'); },
  strike(){ const t = $('strike'); t.classList.remove('show'); void t.offsetWidth; t.classList.add('show'); },
  prompt(txt){ const p = $('prompt'), tb = $('tB'), lb = txt ? txt.replace(/:.*/, '').replace('Kugel nehmen', 'Nehmen').replace('Kugel reiten', 'Reiten').replace('Zielen & werfen', 'Werfen').toUpperCase() : 'DREH'; if(tb && tb._l !== lb){ tb._l = lb; tb.textContent = lb; tb.classList.toggle('act', !!txt); } if(!txt || UI.dialog){ p.style.display = 'none'; return; } p.style.display = 'block'; p.innerHTML = `<b>${IN.touch ? 'B' : 'E'}</b> ${txt}`; },
  timer(t, label, up){ const e = $('timer'); if(t === null){ e.style.display = 'none'; return; } e.style.display = 'block';
    const s = Math.max(0, t); e.innerHTML = `<span class="tt ${!up && s < 10 ? 'hot' : ''}">${Math.floor(s/60)}:${String(Math.floor(s % 60)).padStart(2, '0')}.${Math.floor(s*10) % 10}</span><span class="tl">${label || ''}</span>`; },
  bossBar(name, hp, max){ const e = $('boss'); if(!name){ e.style.display = 'none'; return; } e.style.display = 'block';
    e.innerHTML = `<div class="bn">${name}</div><div class="bb">${Array.from({length: max}, (_, i) => `<span class="${i < hp ? 'on' : ''}"></span>`).join('')}</div>`; },
  // ---- dialogs ----
  say(lines, onDone){
    if(!lines || !lines.length) return;
    UI.dialog = {lines, i: 0, onDone, t: 0}; UI.showLine(); UI.prompt(null);
  },
  showLine(){
    const d = UI.dialog, l = d.lines[d.i];
    UI.dialogWho = l.who || '';
    $('dname').textContent = l.who || ''; $('dname').style.display = l.who ? 'block' : 'none';
    $('dtext').textContent = ''; d.full = l.t; d.shown = 0; d.t = 0;
    $('dialog').style.display = 'block';
  },
  stepDialog(){
    const d = UI.dialog; if(!d) return;
    d.t += 1/60;
    if(d.shown < d.full.length){ d.shown = Math.min(d.full.length, d.shown + 1.6); $('dtext').textContent = d.full.slice(0, Math.floor(d.shown)); const fi = Math.floor(d.shown); if(fi !== d.lb && fi % 5 === 0 && d.full[fi - 1] !== ' '){ d.lb = fi; SFX.talk(d.lines[d.i].who); } }
    const adv = IN.jumpP || IN.spinP || UI.advance; UI.advance = false;
    if(adv && d.t > 0.15){
      IN.jumpP = false; IN.spinP = false; UI.consumed = true;
      if(d.shown < d.full.length){ d.shown = d.full.length; $('dtext').textContent = d.full; return; }
      const l = d.lines[d.i];
      d.i++;
      if(d.i >= d.lines.length){ $('dialog').style.display = 'none'; UI.dialog = null; if(l.then) l.then(); if(d.onDone) d.onDone(); return; }
      if(l.then) l.then();
      UI.showLine();
    }
  },
  // ---- pause / map / shop ----
  aim(on){ const el = $('aimUI'); document.body.classList.toggle('aiming', !!on); if(!on){ el.style.display = 'none'; return; }
    el.style.display = 'block'; el.classList.toggle('rolling', AIM.phase !== 'aim'); },
  aimPow(p){ const b = $('aimBar'); if(b) b.style.width = Math.round(p*100) + '%'; },
  togglePause(){ PAUSED = !PAUSED; $('pause').style.display = PAUSED ? 'flex' : 'none'; if(PAUSED && document.pointerLockElement) document.exitPointerLock(); Music.pause(PAUSED); },
  toggleMap(){ UI.mapOpen = !UI.mapOpen; $('map').style.display = UI.mapOpen ? 'flex' : 'none'; if(UI.mapOpen){ UI.drawMap(); if(document.pointerLockElement) document.exitPointerLock(); } },
  drawMap(){
    const cv = $('mapc'), g = cv.getContext('2d'), W = cv.width = cv.clientWidth*2, H = cv.height = cv.clientHeight*2;
    g.clearRect(0, 0, W, H);
    const sc = Math.min(W, H)/330, cx = W/2, cy = H/2 + 22*sc;
    const P2 = p => [cx + p[0]*sc, cy + p[2]*sc - p[1]*sc*0.35];
    // star dust
    g.fillStyle = 'rgba(255,255,255,0.5)'; for(let i = 0; i < 120; i++){ g.fillRect(hash1(i)*W, hash1(i + 99)*H, 2, 2); }
    // routes from the hub
    g.strokeStyle = 'rgba(255,220,120,0.35)'; g.lineWidth = 3; g.setLineDash([8, 10]);
    for(const e of ENTS) if(e.type === 'star' && e.P === HUB){ const a = P2(HUB.c), b = P2(e.to.P.c); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
    g.setLineDash([]);
    const regions = {};
    for(const id in GOLDPINS){ const e = GOLDPINS[id], r = REGION(e.P); regions[r] = regions[r] || {have: 0, all: 0}; regions[r].all++; if(STATE.pins[id]) regions[r].have++; }
    const drawn = {};
    for(const P of PLANETS){
      if(P.id.startsWith('chain')) { const [x, y] = P2(P.c); g.fillStyle = '#cfe4ff'; g.beginPath(); g.arc(x, y, 5, 0, TAU); g.fill(); continue; }
      const [x, y] = P2(P.c), r = Math.max(6, P.r*sc*0.9);
      const th = P.th, c = vlerp(th.atm, [1, 1, 1], 0.55).map(v => Math.round(v*255));
      const grd = g.createRadialGradient(x - r*0.3, y - r*0.3, r*0.1, x, y, r);
      grd.addColorStop(0, `rgb(${c})`); grd.addColorStop(1, `rgb(${th.atm.map(v => Math.round(v*170))})`);
      g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
      g.lineWidth = 4; g.strokeStyle = '#0a1030'; g.stroke();
      const reg = REGION(P);
      if(!drawn[reg] && (!P.group || P === GARDEN[0])){ drawn[reg] = 1;
        g.font = `bold ${Math.round(clamp(Math.min(W, H)/30, 15, 28))}px Trebuchet MS, Verdana, sans-serif`; g.textAlign = 'center'; g.fillStyle = '#fff'; g.strokeStyle = '#0a1030'; g.lineWidth = 6;
        const label = reg + (regions[reg] ? `  ${regions[reg].have}/${regions[reg].all} 🎳` : (P === CASTLE ? (STATE.castleOpen ? '  🔓' : '  🔒') : ''));
        const ly = P === CASTLE ? y - r - 10 : y + r + Math.min(W, H)/24; g.strokeText(label, x, ly); g.fillText(label, x, ly); }
    }
    // Pino
    const [px, py] = P2(PL.pos); g.fillStyle = '#ffd23a'; g.strokeStyle = '#000'; g.lineWidth = 4;
    g.beginPath(); g.arc(px, py, 11 + 3*Math.sin(TIME*6), 0, TAU); g.fill(); g.stroke();
    // objectives list
    const list = $('maplist'); let s = '';
    const all = (STATE.castleOpen ? [KING_Q] : []).concat(QUESTS);
    for(const q of all){ const done = questDone(q), tr = QT.cur === q;
      s += `<div class="q ${done ? 'done' : ''} ${tr ? 'tr' : ''}" data-q="${q.id}"><span>${done ? (q === KING_Q ? '🦭' : '🎳') : tr ? '🎯' : '○'}</span> ${q.name} <i>${q.region}</i></div>`; }
    if(!STATE.castleOpen) s += `<div><span>🔒</span> Robbi retten <i>Kegelburg – ${PIN_NEED} Goldkegel nötig</i></div>`;
    list.innerHTML = s;
    list.querySelectorAll('.q:not(.done)').forEach(el => el.onclick = () => { trackQuest(el.dataset.q); SFX.coin(); UI.drawMap(); });
    $('mapstats').textContent = `🐟 ${STATE.fish}   ·   Spielzeit ${Math.floor(STATE.time/60)} min`;
  },
  openShop(){ UI.shopOpen = true; $('shop').style.display = 'flex'; UI.renderShop(); if(document.pointerLockElement) document.exitPointerLock(); },
  closeShop(){ UI.shopOpen = false; $('shop').style.display = 'none'; save(); },
  renderShop(){
    const box = $('shopList'); box.innerHTML = '';
    $('shopFish').textContent = STATE.fish;
    BEANIES.forEach((b, i) => {
      const own = STATE.owned[i] || !b.cost, on = STATE.beanie === i;
      const d = document.createElement('div'); d.className = 'item' + (on ? ' on' : '');
      const sw = b.c.map(c => `<i style="background:rgb(${c.map(v => Math.round(v*255))})"></i>`).join('');
      d.innerHTML = `<div class="sw">${sw}</div><div class="nm">${b.name}</div><button>${on ? 'Getragen' : own ? 'Aufsetzen' : '🐟 ' + b.cost}</button>`;
      d.querySelector('button').onclick = () => {
        if(own){ STATE.beanie = i; SFX.coin(); }
        else if(STATE.fish >= b.cost){ STATE.fish -= b.cost; STATE.owned[i] = true; STATE.beanie = i; SFX.fanfare(); }
        else { SFX.hurt(); UI.toast('Nicht genug Fische!'); }
        UI.renderShop(); save(); };
      box.appendChild(d);
    });
    const d = document.createElement('div'); d.className = 'item';
    d.innerHTML = `<div class="sw"><i style="background:#e33"></i></div><div class="nm">Extra-Herz (4 Herzen)</div><button>${STATE.heartUp ? 'Gekauft' : '🐟 60'}</button>`;
    d.querySelector('button').onclick = () => { if(STATE.heartUp) return; if(STATE.fish >= 60){ STATE.fish -= 60; STATE.heartUp = true; PL.maxHearts = 4; PL.hearts = 4; SFX.fanfare(); } else { SFX.hurt(); UI.toast('Nicht genug Fische!'); } UI.renderShop(); save(); };
    box.appendChild(d);
  },
  credits(){
    const c = $('credits'); c.style.display = 'flex';
    $('credStats').innerHTML = `Spielzeit: <b>${Math.floor(STATE.time/60)} min ${Math.floor(STATE.time % 60)} s</b><br>Fische: <b>${STATE.fish}</b><br>Goldkegel: <b>${pinCount()} / ${PIN_TOTAL}</b>`;
  },
  // objective marker
  markers(){
    let tgt = null;
    if(RACE.active && RACE.rings[RACE.next]) tgt = onSurf(SLIDE, RACE.rings[RACE.next].d, 2);
    else if(CRYST.active){ let b = 1e9; for(const c of CRYST.list) if(!c.got){ const p = onSurf(SLIDE, c.d, 1), d = dist(p, PL.pos); if(d < b){ b = d; tgt = p; } } }
    else if(CHASE.active){ let b = 1e9; for(const c of CHASE.pins) if(!c.got){ const d = dist(c.p, PL.pos); if(d < b){ b = d; tgt = c.p; } } }
    else if(BELLS.active){ let b = 1e9; for(const e of ENTS) if(e.type === 'bell' && !e.rung){ const p = onSurf(e.P, e.d, 2), d = dist(p, PL.pos); if(d < b){ b = d; tgt = p; } } }
    UI.tags();
    const m = $('mark');
    if(!tgt || INTRO || END){ m.style.display = 'none'; return; }
    const s = toScreen(tgt); m.style.display = 'block';
    let x, y;
    if(!s){ const r = sub(tgt, CAM.pos); const right = norm(cross(R.camF, CAM.up)); x = dot(r, right) > 0 ? 0.95 : 0.05; y = 0.5; }
    else { x = clamp(s[0], 0.04, 0.96); y = clamp(s[1], 0.08, 0.92); }
    m.style.left = (x*100) + '%'; m.style.top = (y*100) + '%';
  },
  tags(){
    // floating name tags over nearby characters
    const box = $('tags'); if(!box) return;
    const list = [];
    if(!INTRO && !END && !UI.dialog) for(const e of ENTS){ if(e.type !== 'npc' || e.P !== PL.planet) continue; const p = onSurf(e.P, e.d, e.chick ? 1.2 : 1.85); const d = dist(p, PL.pos); if(d > 14) continue;
      const s = toScreen(p); if(s) list.push([e.name, s, d]); }
    while(box.children.length < list.length){ const el = document.createElement('div'); el.className = 'tag'; box.appendChild(el); }
    [...box.children].forEach((el, i) => { const it = list[i]; if(!it){ el.style.display = 'none'; return; }
      el.style.display = 'block'; if(el.textContent !== it[0]) el.textContent = it[0];
      el.style.left = (it[1][0]*100) + '%'; el.style.top = (it[1][1]*100) + '%'; el.style.opacity = clamp01((14 - it[2])/5); });
  }
};

// =====================================================================
//  TITLE — a proper 3D start screen with menus and save slots
// =====================================================================
const SLOTS = 3;
const slotKey = i => 'pinoGalaxy_s' + i;
function readSlot(i){ try { const s = localStorage.getItem(slotKey(i)); return s ? JSON.parse(s) : null; } catch(e) { return null; } }
function deleteSlot(i){ try { localStorage.removeItem(slotKey(i)); } catch(e) {} }
const TITLE = {
  screen: 'press', sel: 0, t: 0, cam: null, mesh: null, slotSel: 0, pendingSlot: 0, leaving: 0,
  init(){
    // the little title planet
    const {v, f} = icoData(4), pos = [], col = [];
    for(const d of v){ const h = 4 + (fbm3(d[0]*2.5, d[1]*2.5 + 7, d[2]*2.5) - 0.5)*0.35*(d[1] > 0.85 ? 0.2 : 1);
      pos.push(d[0]*h, d[1]*h, d[2]*h); const k = ss(0.5, 0.56, fbm3(d[0]*4, d[1]*4, d[2]*4 + 3)); col.push(...vlerp([0.95, 0.97, 1.0], [0.62, 0.84, 0.97], k)); }
    const idx = f.flat(); this.mesh = makeMesh(pos, smoothNormals(pos, idx), col, idx);
    this.cam = {pos: [0, 6, 14], tgt: [0, 3.6, 0]};
    this.bindUI();
    if('ontouchstart' in window) document.querySelector('#t_press .press').textContent = 'Tippe zum Starten';
    this.show('press');
  },
  surf(d, off){ return mul(norm(d), 4 + (off || 0)); },
  // camera framings per screen
  frame(){
    const t = this.t, a = t*0.12;
    switch(this.screen){
      case 'press': return {pos: [Math.sin(a)*13, 7.0 + Math.sin(t*0.3), Math.cos(a)*13], tgt: [0, 6.2, 0]};
      case 'main': return {pos: [6.0, 6.2, 10.0], tgt: [-2.6, 4.6, 0]};
      case 'slots': case 'new': return {pos: [-3.4, 5.4, 7.2], tgt: [2.2, 4.6, 0]};
      case 'settings': case 'controls': case 'credits': return {pos: [9.5, 8.5, -5], tgt: [-2.5, 3.6, 0]};
      case 'go': return {pos: [0.4, 5.1, 2.0], tgt: [0, 4.9, 0]};
    }
    return {pos: [0, 6, 14], tgt: [0, 3.6, 0]};
  },
  step(dt){
    this.t += dt;
    const f = this.frame(), k = Math.min(1, dt*(this.screen === 'go' ? 2.2 : 2.6));
    this.cam.pos = vlerp(this.cam.pos, f.pos, k); this.cam.tgt = vlerp(this.cam.tgt, f.tgt, k);
    this.input();
    if(this.screen === 'go'){ this.leaving += dt; if(this.leaving > 1.25 && !this.started){ this.started = true; this.launchGame(); } }
  },
  draw(){
    const t = this.t;
    R.time = t;
    setPal(PALS.hub, 0.05); R.atmos = null;
    beginFrame(this.cam.pos, this.cam.tgt, [0, 1, 0], 0.95, {up: [0, 1, 0], center: [0, 4, 0], ext: 8}); R.occ = null;
    // far-away planets of the galaxy
    const bg = [[HUB, [-34, -6, -46], 0.55], [BOWL, [44, 16, -66], 0.7], [SNOW, [-58, 22, -30], 0.45], [CASTLE, [16, 34, -95], 0.8], [SLIDE, [60, -22, -10], 0.4], [FACT, [-20, -30, 40], 0.5]];
    for(const [P, p, s] of bg){ const B = basisFrom(norm([Math.sin(t*0.03 + p[0]), 1, 0.2]), [1, 0, 0]); draw(P.mesh, B, p, [s, s, s], [1, 1, 1], {spec: 0.3, ink: 0.0035, inkFar: 400, pat: P.th.pat}); }
    R.atmos = bg.map(([P, p, s]) => ({c: p, r: P.r*s, col: P.th.atm})).concat([{c: [0, 0, 0], r: 4, col: [0.25, 0.62, 1.0], k: 1.35}]);
    // the title planet slowly turns underneath its residents
    draw(this.mesh, IDB, [0, 0, 0], [1, 1, 1], [1, 1, 1], {spec: 0.4, ink: 0.0028, pat: 10});
    const up = [0, 1, 0];
    // Pino on top, waving
    const slot = this.screen === 'slots' || this.screen === 'new' ? readSlot(this.slotSel) : null;
    const bn = slot ? (BEANIES[slot.beanie || 0] || BEANIES[0]).c : BEANIES[0].c;
    const hop = this.screen === 'go' ? Math.abs(Math.sin(this.leaving*9))*0.4 : 0;
    const look = norm(proj(sub(this.cam.pos, [0, 4, 0]), up));
    const wave = this.screen === 'go' ? 2.6 : 1.9 + 0.55*Math.sin(t*5);
    drawPenguin({p: [0, 4.0 + hop, 0], B: basisFrom(up, look), s: 1.2}, {beanie: bn, santa: slot ? !!(BEANIES[slot.beanie || 0] || {}).santa : XMAS, flip: [0.25, this.screen === 'press' ? 0.25 : wave], blink: (t % 3.1) < 0.1 ? 1 : 0,
      roll: Math.sin(t*1.8)*0.04, beak: this.screen === 'go' ? 0.5 : 0, look: [0, 0.2], squash: 1 + 0.02*Math.sin(t*3)});
    shadow([0, 4.02, 0], up, 0.55, 0.4);
    // Robbi naps on the slope with a snot bubble
    const rd = norm([0.75, 0.62, 0.25]), rp = this.surf(rd, -0.05), rB = basisFrom(rd, [0.2, 0.3, 1]);
    drawSeal({p: rp, B: rB, s: 0.75}, {blink: 1});
    const per = (t % 2.6)/2.6, br = per < 0.85 ? 0.06 + 0.2*per : 0;
    draw(MESH.sphere, IDB, add(add(rp, mul(rd, 0.7)), mul(rB[2], 1.45)), [br, br, br], [0.8, 0.95, 0.9], {emis: 0.3, spec: 2, noOutline: true});
    // ten ice pins on the other side, smug as ever
    const pd = norm([-0.7, 0.55, -0.3]), pB = basisFrom(pd, sub([0, 4, 0], this.surf(pd)));
    PIN_LAYOUT.forEach(([r, c], i) => { const lp = add(add(this.surf(pd, -0.05), mul(pB[2], -r*0.42)), mul(pB[0], c*0.45));
      const ld = norm(lp); drawIcePin({p: this.surf(ld, -0.05), B: basisFrom(ld, pB[2]), s: 0.55}, {smile: 0.9, blink: ((t + i*0.7) % 4) < 0.12 ? 1 : 0.3}); });
    // a launch star and some crystals
    const sd = norm([-0.3, 0.7, 0.75]); drawLaunchStar(this.surf(sd), sd, t, true);
    for(const [d, h, s] of [[[0.2, 0.5, -0.9], 1.2, 1], [[0.9, 0.2, -0.4], 0.9, 2], [[-0.9, 0.1, 0.4], 1.1, 3], [[0.5, -0.2, 0.85], 0.8, 4]]){ const dn = norm(d); drawCrystal(this.surf(dn), dn, h, null, t, s); }
    drawSnowman(this.surf(norm([-0.85, 0.5, 0.3]), -0.1), norm([-0.85, 0.5, 0.3]), [0, 1, 0]);
    // a golden pin circling the little world
    const ga = t*0.6, gp = [Math.cos(ga)*6.2, 4.2 + Math.sin(t*1.3)*0.8, Math.sin(ga)*6.2];
    drawGoldPin(gp, norm([Math.cos(ga)*0.3, 1, Math.sin(ga)*0.3]), t, 0.9);
    for(let i = 0; i < 2; i++) point(add(gp, [Math.sin(t*7 + i)*0.3, -0.6 - i*0.3, Math.cos(t*5 + i)*0.3]), [1, 0.85, 0.3], 0.7, 0.2);
    // drifting sparkles
    for(let i = 0; i < 40; i++){ const a2 = i*2.399 + t*0.05*(1 + (i % 3)), r = 7 + (i % 7)*1.6, y = ((i*0.37 + t*0.15) % 1)*12 - 3;
      point([Math.cos(a2)*r, y, Math.sin(a2)*r], [0.8, 0.9, 1.0], 0.5 + 0.5*Math.sin(t*3 + i), 0.12); }
    endFrame();
    if(this.screen === 'go'){ const w = $('whiteout'); w.style.opacity = clamp01((this.leaving - 0.6)/0.6); }
  },
  // ---------- menus ----------
  menus: {
    main: [['Spielen', () => TITLE.show('slots')], ['Einstellungen', () => TITLE.show('settings')], ['Steuerung', () => TITLE.show('controls')], ['Credits', () => TITLE.show('credits')]],
  },
  show(s){
    this.screen = s; this.sel = 0;
    document.querySelectorAll('.tscreen').forEach(e => e.classList.toggle('on', e.id === 't_' + s));
    $('logo').classList.toggle('small', s !== 'press' && s !== 'main'); $('logo').classList.toggle('mid', s === 'main');
    if(s === 'main') this.renderMain();
    if(s === 'slots') this.renderSlots();
    if(s === 'new'){ const i = $('worldName'); i.value = ['Meine Galaxie', 'Eiskalte Welt', 'Kegel-Abenteuer'][this.pendingSlot] || 'Meine Galaxie'; setTimeout(() => { try { i.focus(); i.select(); } catch(e) {} }, 300); }
    if(s === 'settings') this.syncSettings();
  },
  renderMain(){
    const box = $('mainMenu'); box.innerHTML = '';
    this.menus.main.forEach(([label, fn], i) => { const b = document.createElement('button'); b.className = 'mbtn'; b.textContent = label;
      b.onmouseenter = () => { this.sel = i; this.hl(); }; b.onclick = () => { SFX.select(); fn(); }; box.appendChild(b); });
    this.hl();
  },
  hl(){
    const list = this.items(); list.forEach((b, i) => b.classList.toggle('sel', i === this.sel));
  },
  items(){
    if(this.screen === 'main') return [...$('mainMenu').children];
    if(this.screen === 'slots') return [...document.querySelectorAll('#slotList .slot')];
    return [];
  },
  renderSlots(){
    const box = $('slotList'); box.innerHTML = '';
    for(let i = 0; i < SLOTS; i++){
      const s = readSlot(i), d = document.createElement('div'); d.className = 'slot' + (s ? '' : ' empty');
      if(s){
        const n = Object.keys(s.pins || {}).length, bn = (BEANIES[s.beanie || 0] || BEANIES[0]).c;
        const sw = bn.map(c => `<i style="background:rgb(${c.map(v => Math.round(v*255))})"></i>`).join('');
        d.innerHTML = `<div class="snum">${i + 1}</div><div class="sinfo"><div class="sname">${(s.name || 'Galaxie').replace(/[<>&]/g, '')}</div>
          <div class="sstats">🎳 ${n}/${PIN_TOTAL} &nbsp; 🐟 ${s.fish || 0} &nbsp; ⏱ ${Math.floor((s.time || 0)/60)} min ${s.kingDone ? '&nbsp; 🦭 gerettet!' : ''}</div>
          <div class="sbar"><span style="width:${Math.round(n/PIN_TOTAL*100)}%"></span></div></div><div class="ssw">${sw}</div>
          <div class="sbtns"><button class="mbtn small go">▶ Weiter</button><button class="mbtn small del">🗑</button></div>`;
        d.querySelector('.go').onclick = e => { e.stopPropagation(); this.start(i, false); };
        const del = d.querySelector('.del');
        del.onclick = e => { e.stopPropagation();
          if(del.dataset.arm){ deleteSlot(i); SFX.back(); this.renderSlots(); return; }
          del.dataset.arm = 1; del.textContent = 'Löschen?'; del.classList.add('arm'); SFX.menu();
          setTimeout(() => { if(del.isConnected){ delete del.dataset.arm; del.textContent = '🗑'; del.classList.remove('arm'); } }, 2500); };
        d.onclick = () => this.start(i, false);
      } else {
        d.innerHTML = `<div class="snum">${i + 1}</div><div class="sinfo"><div class="sname">＋ Neues Spiel</div><div class="sstats">Erstelle eine neue Galaxie</div></div>`;
        d.onclick = () => { SFX.select(); this.pendingSlot = i; this.slotSel = i; this.show('new'); };
      }
      d.onmouseenter = () => { this.sel = i; this.slotSel = i; this.hl(); };
      box.appendChild(d);
    }
    this.slotSel = this.sel; this.hl();
  },
  syncSettings(){ $('tsMus').value = Audio0.musV; $('tsSfx').value = Audio0.sfxV; $('tsQual').value = QUALITY.name || 'hoch'; $('tsSens').value = CAM.sens || 1; $('tsInv').checked = !!CAM.invert; },
  bindUI(){
    const start = () => { if(this.screen !== 'press') return; Audio0.init(); Music.set('title'); SFX.select(); this.show('main'); };
    $('t_press').onclick = start;
    this.pressStart = start;
    $('newGo').onclick = () => this.start(this.pendingSlot, true);
    $('worldName').onkeydown = e => { if(e.key === 'Enter') this.start(this.pendingSlot, true); e.stopPropagation(); };
    document.querySelectorAll('.tback').forEach(b => b.onclick = () => this.back());
    $('tsMus').oninput = e => { Audio0.setMusic(+e.target.value); $('musVol').value = e.target.value; };
    $('tsSfx').oninput = e => { Audio0.setSfx(+e.target.value); $('sfxVol').value = e.target.value; };
    $('tsQual').onchange = e => setQuality(e.target.value);
    $('tsSens').oninput = e => { CAM.sens = +e.target.value; };
    $('tsInv').onchange = e => { CAM.invert = e.target.checked; };
  },
  back(){ SFX.back(); const s = this.screen; if(s === 'new') this.show('slots'); else if(s === 'main') this.show('press'); else if(s !== 'press') this.show('main'); },
  input(){
    if(this.screen === 'go') return;
    const any = IN.jumpP || IN.spinP || IN.keys.Enter;
    if(this.screen === 'press'){ if(IN.jumpP || IN.spinP || IN.pauseP || IN.anyKeyP) this.pressStart(); return; }
    if(this.screen === 'new') return;     // typing a name
    const list = this.items();
    const up = IN.navUp, down = IN.navDown;
    if(list.length){
      if(down){ this.sel = (this.sel + 1) % list.length; this.hl(); SFX.blip(1); if(this.screen === 'slots') this.slotSel = this.sel; }
      if(up){ this.sel = (this.sel - 1 + list.length) % list.length; this.hl(); SFX.blip(1); if(this.screen === 'slots') this.slotSel = this.sel; }
      if(IN.jumpP || IN.enterP){ list[this.sel].click(); }
    }
    if(IN.pauseP || IN.backP) this.back();
  },
  start(i, fresh){
    const nm = $('worldName').value.trim().slice(0, 24) || 'Meine Galaxie';
    this.pendingSlot = i; this.fresh = fresh; this.newName = nm;
    this.show('go'); this.leaving = 0; this.started = false; SFX.launch(); Music.duck(1.5);
  },
  launchGame(){
    document.querySelectorAll('.tscreen').forEach(e => e.classList.remove('on')); $('logo').style.display = 'none'; $('titleUI').style.display = 'none';
    startGame(this.pendingSlot, this.fresh, this.newName);
    const w = $('whiteout'); w.style.transition = 'opacity 1.2s'; setTimeout(() => { w.style.opacity = 0; }, 50); setTimeout(() => { w.style.transition = ''; }, 1400);
  },
  open(){ // back to the title from the game
    $('logo').style.display = ''; $('titleUI').style.display = ''; $('whiteout').style.opacity = 0;
    this.show('main');
  }
};
function setQuality(v){ QUALITY.name = v; POST.on = v !== 'niedrig'; R.shOn = v !== 'niedrig'; QUALITY.auto = 1; AUTOQ.lvl = 0; AUTOQ.warm = 0; if(R.shN) initShadow(v === 'hoch' ? 2048 : 1024); QUALITY.dpr = v === 'hoch' ? 2 : v === 'mittel' ? 1.25 : 1; QUALITY.scale = v === 'niedrig' ? 0.75 : 1; R.outlineScale = v === 'niedrig' ? 0.8 : 1;
  try { localStorage.setItem('pinoGalaxy_q', v); } catch(e) {} }

// =====================================================================
//  MAIN — entity logic, interactions, intro & ending, the loop
// =====================================================================
let TIME = 0, RUNNING = false, PAUSED = false;
let INTRO = null;
function regionMusic(P){ return {hub: 'hub', bowl: 'bowl', snow: 'snow', slide: 'slide', fact: 'fact', castle: 'castle', neon: 'neon'}[P.id] || (P.group === 'garden' ? 'garden' : 'hub'); }
function onEnterPlanet(P, old){
  if(!old || REGION(P) !== REGION(old)){ UI.region(REGION(P)); Music.region(regionMusic(P)); }
  if(!PL.flight) PL.checkpoint = {P, d: norm(sub(PL.pos, P.c))};
  // leaving a timed challenge's planet cancels it
  if(CHASE.active && P !== BOWL){ CHASE.active = false; UI.timer(null); UI.toast('Kegeljagd abgebrochen.'); Music.set(null); }
  if(CRYST.active && P !== SLIDE){ CRYST.active = false; UI.timer(null); UI.toast('Kristallsuche abgebrochen.'); Music.set(null); }
  if(RACE.active && P !== SLIDE){ RACE.active = false; UI.timer(null); UI.toast('Rennen abgebrochen.'); Music.set(null); }
}
function onSpin(){
  // ring bells
  for(const e of ENTS) if(e.type === 'bell' && PL.planet === e.P && dist(PL.pos, onSurf(e.P, e.d, 1.5)) < 3.2) ringBell(e);
}
function onPound(){
  PL.poundShock = 0.2; CAM.shake = 0.25; SFX.pound(); FX.puff(PL.pos, PL.up, [1, 1, 1], 14);
}
function ringBell(e){
  if(STATE.q.bellsDone) { e.rung = 1; SFX.bell(e.i); return; }
  if(e.rung > 0 && BELLS.active) return;
  e.rung = 1; SFX.bell(e.i);
  if(!BELLS.active){ BELLS.active = true; BELLS.t = 75; UI.toast('Die erste Glocke! Schnell zu den anderen!'); Music.set('race'); }
  const n = ENTS.filter(b => b.type === 'bell' && b.rung > 0).length;
  if(n >= 5){ BELLS.active = false; STATE.q.bellsDone = true; UI.timer(null); Music.set(null); SFX.fanfare(); save();
    UI.say([{who: 'Glöckner Gustav', t: 'Hörst du das? Fünf Glocken im Einklang! Auf dem großen Planeten ganz oben wartet dein Goldkegel.'}]); }
}
// ---------------- per-entity update ----------------
function updateEnts(dt){
  const P = PL.planet;
  let prompt = null; UI.talkTarget = null;
  for(const e of ENTS){
    const here = e.P === P || (e.P.group && e.P.group === P.group);
    switch(e.type){
      case 'fish': if(!e.got && here){ const q = e.mp || onSurf(e.P, e.d, e.off + 0.5), dq = dist(PL.pos, q), rr = RIDE.on ? 5 : 3.1; if(e.mp || dq < rr){ e.mt = (e.mt || 0) + dt; e.mp = madd(q, sub(PL.pos, q), Math.min(1, dt*(5 + e.mt*22))); } }
        if(!e.got && here && near(e.mp || onSurf(e.P, e.d, e.off + 0.5), 1.1)){ e.mp = null; e.mt = 0; e.got = true; STATE.fish++; SFX.coin(); STATE.got = STATE.got || {}; STATE.got[e.id] = 1; FX.burst(onSurf(e.P, e.d, e.off + 0.7), [1, 0.7, 0.3], 8, 3); } break;
      case 'gfish': if(!STATE.gfish[e.i] && here && near(onSurf(e.P, e.d, 0.5), 1.4)){ STATE.gfish[e.i] = 1; SFX.coin(1.6); const n = Object.keys(STATE.gfish).length;
        UI.toast(`Goldfisch ${n}/5!` + (n === 5 ? ' Bring sie zu Flocke!' : '')); save(); } break;
      case 'mug': if(!e.used && here && near(onSurf(e.P, e.d, 0.4), 1.3) && PL.hearts < PL.maxHearts){ e.used = true; e.respawn = 40; PL.hearts++; SFX.heart(); UI.toast('Heißer Kakao! +1 Herz'); }
        if(e.used){ e.respawn -= dt; if(e.respawn <= 0) e.used = false; } break;
      case 'gpin': if(!STATE.pins[e.id] && here && e.show() && near(onSurf(e.P, e.d, e.off + 0.8), 1.7)) collectPin(e); break;
      case 'npc': if(here){ const p = onSurf(e.P, e.d); if(near(p, 2.6) && !UI.dialog){ prompt = (e.shop ? 'Laden' : 'Sprechen'); UI.talkTarget = e; } } break;
      case 'bigball': if(here && !RIDE.on && !PL.carry && near(e.p, BIG_R + 1.6) && !UI.dialog){ prompt = 'Kugel reiten'; UI.talkTarget = e; } break;
      case 'rack': if(here && !PL.carry && near(onSurf(e.P, e.d), 2.4) && !UI.dialog){ prompt = 'Kugel nehmen'; UI.talkTarget = e; } break;
      case 'star': if(here && !(e.locked && e.locked())){ const c = onSurf(e.P, e.d, 1.6); if(near(c, 2.4) && !UI.dialog){ prompt = prompt || ('Abflug' + (e.label ? ': ' + e.label : '')); if(IN.jumpP || IN.spinP){ launch(e); } } } break;
      case 'bandit': stepBandit(e, dt, here); break;
      case 'gear': if(!STATE.q[e.id] && here && near(onSurf(e.P, e.d, (e.off || 0) + 0.9), 1.7)){ STATE.q[e.id] = 1; SFX.coin(1.3); FX.stars(PL.pos, PL.up, 8);
        UI.toast(`Zahnrad ${['g1', 'g2', 'g3'].filter(g => STATE.q[g]).length}/3!`); save(); } break;
      case 'rollball': {
        const B = basisFrom(e.center, [1, 0, 0]), a = e.phase + TIME*e.w;
        const d = norm(add(mul(e.center, Math.cos(e.ang)), mul(add(mul(B[0], Math.cos(a)), mul(B[2], Math.sin(a))), Math.sin(e.ang))));
        e.p = onSurf(e.P, d, 1.0); e.fwd = add(mul(B[0], -Math.sin(a)), mul(B[2], Math.cos(a)));
        if(here && dist(PL.pos, e.p) < 1.4) hurtPlayer(e.p); break; }
      case 'stamper': {
        const c = e.col, cyc = (TIME*0.5 + e.phase) % 1;     // 2 s cycle
        const h = cyc < 0.45 ? 5 : cyc < 0.55 ? lerp(5, 0, (cyc - 0.45)/0.1) : cyc < 0.75 ? 0 : lerp(0, 5, (cyc - 0.75)/0.25);
        e.h = h; e.warn = cyc > 0.3 && cyc < 0.45;
        if(cyc > 0.5 && cyc < 0.53 && here && dist(PL.pos, c.p) < 25) { if(!e.slam){ e.slam = true; SFX.thud(0.4); } } else e.slam = false;
        if(here && h < 1.4){ const v = sub(PL.pos, c.p), y = dot(v, c.up), r = len(sub(v, mul(c.up, y)));
          if(r < c.r + 0.3 && y > c.h - 0.2 && y < c.h + h + 1.5) hurtPlayer(madd(c.p, c.up, c.h + 3)); }
        break; }
      case 'boss_max': if(here) stepMax(e, dt); break;
      case 'boss_king': stepKing(e, dt); break;
    }
  }
  if(PL.poundShock > 0) PL.poundShock -= dt;
  if(BELLS.active){ BELLS.t -= dt; UI.timer(BELLS.t, `Glocken: ${ENTS.filter(b => b.type === 'bell' && b.rung > 0).length}/5`);
    if(BELLS.t <= 0){ BELLS.active = false; UI.timer(null); Music.set(null); for(const b of ENTS) if(b.type === 'bell') b.rung = 0; UI.toast('Zu langsam – die Glocken sind verstummt.'); } }
  if(RIDE.on){ RIDE.pt = (RIDE.pt || 0) + dt; prompt = RIDE.pt < 4 && !NM.active ? 'Absteigen' : null; UI.talkTarget = null; } else RIDE.pt = 0;
  if(!prompt && PL.carry && PL.ground && !AIM.on) prompt = 'Zielen & werfen';
  UI.prompt(PL.flight || AIM.on || PINGET ? null : prompt);
  if(UI.talkTarget && IN.spinP && !UI.dialog && !UI.consumed && !AIM.on){ const e = UI.talkTarget; PL.spinT = 0; PL.spinCD = 0.3;
    if(e.type === 'bigball'){ IN.spinP = false; RIDE.mount(e); return; }
    if(e.type === 'rack'){ PL.carry = true; PL.carryCol = BALL_COLS[e.ci || 0]; SFX.coin(0.8); IN.spinP = false; if(!STATE.q.rackTip){ STATE.q.rackTip = 1; UI.toast('Kugel geschnappt! Drück E oder klick, um zu zielen.'); } UI.prompt(null); return; }
    const lines = e.talk();
    if(lines) UI.say(lines.map(l => Object.assign({who: e.name}, l))); SFX.blip(); }
}
function defeatBandit(e, h){
  e.dead = true; SFX.pop(); HITSTOP = 0.07; FX.burst(madd(e.p, norm(sub(e.p, e.P.c)), 0.6), [1, 1, 1], 18, 6); STATE.fish++;
  if(h === 'stomp') PL.vel = madd(proj(PL.vel, PL.up), PL.up, 10);
  const left = ENTS.filter(b => b.type === 'bandit' && b.group === e.group && !b.dead).length;
  if(e.group === 'snow') UI.toast(left ? `Bandit ${h === 'ball' ? 'umgekegelt' : 'erledigt'}! Noch ${left}.` : 'Alle Banditen erledigt! Ein Goldkegel erscheint beim Späher!');
}
function stepBandit(e, dt, here){
  if(e.dead) return;
  if(!e.p){ e.p = onSurf(e.P, e.d); e.fwd = basisFrom(e.d, [1, 0, 0])[2]; e.rad = 0.6; e.wt = 0; e.roll = 0; e.bl = Math.random()*3; }
  if(!here) return;
  const toP = sub(PL.pos, e.p), dd = len(toP);
  e.wt -= dt; if(e.wt <= 0){ e.wt = 1.5 + Math.random()*2; e.wdir = randDir(); }
  const home = onSurf(e.P, e.home);
  let dirv = dd < 9 && PL.dead <= 0 ? toP : (dist(e.p, home) > 7 ? sub(home, e.p) : e.wdir);
  const sp = dd < 9 ? (e.group === 'fact' ? 4.3 : 5.0) : 2;
  moveOn(e, e.P, dirv, sp, dt, 0); e.roll += sp*dt/0.6;
  const h = attackHit(e, 0.6);
  if(h){ defeatBandit(e, h); return; }
  if(dd < 1.15) hurtPlayer(e.p);
}
// ---------------- drawing ----------------
function drawWorld(t){
  // planets
  for(const P of PLANETS){
    if(P === CASTLE && !STATE.castleOpen && dist(CAM.pos, P.c) > 400) continue;
    draw(P.mesh, IDB, P.c, [1, 1, 1], [1, 1, 1], {spec: P.theme === 'slide' ? 0.35 : 0, rad: 1.0, ink: 0.0032, inkFar: 400, pat: P.th.pat});
  }
  for(const P of PLANETS) if(dist(CAM.pos, P.c) < 95 + P.r){ drawDecor(P, t, CAM.pos); if(P.lawn && dist(CAM.pos, P.c) < 45 + P.r) draw(P.lawn, IDB, P.c, WHITE3, WHITE3, {spec: 1, rad: P.r*1.1, ink: 0.0035, inkFar: 60, noShadow: P !== PL.planet}); }
  drawNeon(t); drawFeet(); drawAir(t);
  BOWLING.draw(t); AIM.draw(t); CHASE.draw(t); RACE.draw(t); CRYST.draw(t); drawForms(t);
  const camNear = P => dist(CAM.pos, P.c) < 90 + P.r;
  for(const e of ENTS){
    if(!camNear(e.P)) continue;
    switch(e.type){
      case 'fish': if(!e.got) drawFish(e.mp ? madd(e.mp, e.d, -0.6) : onSurf(e.P, e.d, e.off), e.d, t + e.d[0]*3, false); break;
      case 'gfish': if(!STATE.gfish[e.i]) drawFish(onSurf(e.P, e.d), e.d, t, true); break;
      case 'mug': if(!e.used) drawMug(onSurf(e.P, e.d), e.d); break;
      case 'gpin': if(!STATE.pins[e.id] && e.show()){ const p = onSurf(e.P, e.d, e.off); drawGoldPin(p, e.d, t); } break;
      case 'npc': drawNPC(e, t); break;
      case 'star': if(INTRO && e.big) break; drawLaunchStar(onSurf(e.P, e.d), e.d, t, !(e.locked && e.locked()), e.col); if(e.big) drawLaunchStar(onSurf(e.P, e.d), e.d, -t*0.7, !(e.locked && e.locked()), e.col); break;
      case 'bandit': if(!e.dead && e.p){ const up = norm(sub(e.p, e.P.c)); drawBandit({p: e.p, B: basisFrom(up, e.fwd), s: 1}, {roll: e.roll, blink: (t + e.bl) % 3 < 0.12 ? 1 : 0}); shadow(e.p, up, 0.6, 0.35); } break;
      case 'gear': if(!STATE.q[e.id]) drawGear(onSurf(e.P, e.d, e.off || 0), e.d, t); break;
      case 'rollball': if(e.p){ const up = norm(sub(e.p, e.P.c)); drawBall(e.p, bxb(basisFrom(up, e.fwd), euler(0, t*4*Math.sign(e.w), 0)), 1.0, [0.3, 0.15, 0.55]); shadow(onSurf(e.P, up), up, 1.0, 0.4); } break;
      case 'stamper': { const c = e.col, B = basisFrom(c.up, [1, 0, 0]); const p = madd(c.p, c.up, c.h + (e.h || 5) + 0.05);
        drawIcePin({p, B, s: 2.4}, {angry: true, smile: -1, col: e.warn && Math.sin(t*30) > 0 ? [1, 0.5, 0.5] : [0.7, 0.85, 1.0]}); break; }
      case 'bell': drawBell(onSurf(e.P, e.d), e.d, t, e.rung || 0); break;
      case 'rack': drawRack(e, t); break;
      case 'bigball': drawBig(e, t); break;
      case 'boss_max': drawMax(e, t); break;
      case 'boss_king': drawKing2(e, t); drawCage(e, t); break;
      case 'robbiSpot': if(STATE.kingDone && !END){ const up = e.d, p = onSurf(e.P, up); drawSeal({p, B: basisFrom(up, [1, 0, 0]), s: 0.8}, {blink: 1});
        const per = (t % 2.4)/2.4, r = per < 0.8 ? 0.05 + 0.18*per : 0; draw(MESH.sphere, IDB, add(madd(p, up, 0.75), mul(basisFrom(up, [1, 0, 0])[2], 1.55)), [r, r, r], [0.8, 0.95, 0.9], {emis: 0.3, spec: 2, noOutline: true}); } break;
      case 'barrier': if(!STATE.castleOpen){ for(let i = 0; i < 4; i++){ const B = bxb(basisFrom(norm([Math.sin(i*1.3), 1, Math.cos(i*1.7)]), [1, 0, 0]), euler(t*0.3*(i % 2 ? 1 : -1), 0, 0));
          draw(MESH.thintorus, B, CASTLE.c, [CASTLE.r + 6, CASTLE.r + 6, CASTLE.r + 6], [0.5, 0.85, 1.0], {emis: 0.6, inkFar: 900}); } } break;
    }
  }
  // quest markers (a floating "!" over NPCs with something to say)
  for(const e of ENTS) if(e.type === 'npc' && e.marker && e.marker() && camNear(e.P)){
    const up = e.d, p = onSurf(e.P, up, (e.chick ? 1.3 : 2.1) + 0.12*Math.sin(t*4)); const B = basisFrom(up, sub(CAM.pos, p));
    draw(MESH.box, B, madd(p, up, 0.35), [0.07, 0.22, 0.07], COL.yellow, {emis: 0.5}); draw(MESH.sphere, B, p, [0.08, 0.08, 0.08], COL.yellow, {emis: 0.5});
  }
  // Pino
  if(!INTRO || INTRO.showPino) drawPino(t);
  stepParts(1/60);
}
function drawNPC(e, t){
  const up = e.d, p = onSurf(e.P, up);
  const look = sub(PL.pos, p), talking = UI.dialog && UI.dialogWho === e.name;
  const f = len(proj(look, up)) < 6 ? proj(look, up) : (e.face || [1, 0, 0]);
  const B = basisFrom(up, f);
  if(e.skua){ drawSkua({p, B, s: 1.2}, t, false); shadow(p, up, 0.5, 0.35); return; }
  if(e.disco){ const bt = beatNow()*Math.PI; drawPenguin({p, B, s: 1.15}, {beanie: e.beanie, noHat: true, scarf: [1, 0.85, 0.3], flip: talking ? [0.6, 0.6] : [0.3 + 1.1*(0.5 + 0.5*Math.sin(bt/2)), 0.3 + 1.1*(0.5 - 0.5*Math.sin(bt/2))], roll: 0.12*Math.sin(bt), squash: 1 + 0.05*Math.cos(bt*2), beak: talking ? (0.5 - 0.5*Math.cos(t*14))*0.5 : 0, bodyCol: [0.36, 0.12, 0.42]}); drawDisco({p, B: bxb(B, euler(0, 0, 0.12*Math.sin(bt))), s: 1.15}, t); shadow(p, up, 0.5, 0.3); return; }
  drawPenguin({p, B, s: e.chick ? 0.6 : 1}, {santa: XMAS && e.name === 'Opa Pingu', beanie: e.beanie, walk: 0, flip: [0.2 + (talking ? 0.35*(0.5 - 0.5*Math.cos(t*5)) : 0), 0.2], blink: (t*0.7 + e.d[0]*5) % 3 < 0.1 ? 1 : 0,
    beak: talking ? (0.5 - 0.5*Math.cos(t*14))*0.5 : 0, roll: Math.sin(t*1.5 + e.d[1]*5)*0.04, bodyCol: e.chick ? [0.55, 0.58, 0.62] : undefined, bellyCol: e.chick ? [0.85, 0.87, 0.9] : undefined});
  shadow(p, up, e.chick ? 0.3 : 0.45, 0.35);
}
function drawCage(e, t){
  const c = cageInfo(); if(!c) return;
  const B = basisFrom(c.d, [1, 0, 0]);
  const open = END ? ss(2.0, 3.5, END.t) : (e.defeated ? 1 : 0);
  // Robbi inside (until the ending takes over)
  if(!END){ drawSeal({p: c.p, B: basisFrom(c.d, [0, 0, 1]), s: 0.7}, {blink: (t % 4) < 3.6 ? 1 : 0}); }
  for(let i = 0; i < 10; i++){ const a = i/10*TAU, bp = add(c.p, add(mul(B[0], Math.cos(a)*2.3), mul(B[2], Math.sin(a)*2.3)));
    draw(MESH.cyl, B, madd(bp, c.d, open*4), [0.09, 3.2, 0.09], [0.75, 0.6, 0.2], {spec: 1.5}); }
  draw(MESH.torus, B, madd(c.p, c.d, 3.2 + open*4), [2.35, 0.8, 2.35], [0.75, 0.6, 0.2], {spec: 1.5});
}
function pinoAnim(t){
  const a = {beanie: BEANIES[STATE.beanie].c, walk: PL.walk, blink: (t % 3.3) < 0.1 ? 1 : 0, flip: [0.15, 0.15], swing: 0, look: [0, 0]};
  const sp = PL.speed;
  if(PL.ground && sp > 0.5 && PL.slideT <= 0){ a.roll = Math.sin(PL.walk*TAU)*0.13*Math.min(1, sp/5); a.swing = Math.sin(PL.walk*TAU)*0.5; a.flip = [0.35, 0.35]; a.walkAmp = Math.min(1, sp/4); }
  else if(PL.ground){ a.roll = Math.sin(t*1.7)*0.02; a.flip = [0.12 + 0.03*Math.sin(t*2), 0.12 + 0.03*Math.sin(t*2)]; a.walk = 0; a.squash = 1 + 0.015*Math.sin(t*3); }
  if(!PL.ground && (PL.airT > 0.1 || dot(PL.vel, PL.up) > 1)){ const vv = dot(PL.vel, PL.up); a.flip = [1.5 + 0.18*Math.sin(t*13), 1.5 + 0.18*Math.sin(t*13)]; a.walk = 0.25; a.walkAmp = 0.5; a.squash = 1 + clamp(vv*0.01, -0.08, 0.1); a.pitch = PL.longJump ? 0.9 : 0; }
  if(PL.flipT > 0 && PL.flipT < 0.6) a.pitch = -PL.flipT/0.6*TAU;
  if(PL.slideT > 0){ a.pitch = 1.45; a.flip = [2.4, 2.4]; a.walk = t*3; a.walkAmp = 0.4; }
  if(PL.pound){ a.pitch = PL.poundT < 0.22 ? -PL.poundT/0.22*TAU : 0; a.squash = 0.92; a.flip = [2.3, 2.3]; }
  if(PL.spinT > 0) a.spin = (0.4 - PL.spinT)/0.4*TAU*2;
  if(PL.squashT > 0) a.squash = 1 - PL.squashT*1.2;
  if(PL.dead > 0){ a.pitch = -1.45; a.blink = 1; a.flip = [1.4, 1.4]; }
  if(PL.flight) { a.pitch = 1.5; a.spin = t*12; a.flip = [2.6, 2.6]; }
  if(RIDE.on){ const v = len(RIDE.e.v); a.walk = PL.walk*2.2; a.walkAmp = clamp(v/6, 0, 1.3); a.flip = [1.35 + 0.22*Math.sin(t*7), 1.35 - 0.22*Math.sin(t*7)]; a.roll = 0.09*Math.sin(t*5.2) - IN.mx*0.16; a.pitch = clamp(v*0.014, 0, 0.24); a.swing = 0; a.beak = v > 14 ? 0.4 : 0; if(PL.squashT <= 0) a.squash = 1; }
  else if(PL.ground && PL.slideT <= 0 && !PL.pound) a.roll += clamp(PL.turn || 0, -1, 1)*0.22;
  if(PL.carry){ a.flip = [0.85, 0.85]; a.swing = 0.6; }
  if(PL.throwT > 0){ a.pitch = 0.5*Math.sin(PL.throwT/0.35*Math.PI); a.flip = [1.6, 1.6]; }
  return a;
}
// blend toward the wanted pose instead of snapping (rotations like flips/spins stay direct)
function smoothPose(o, a){
  const S = o.pose || (o.pose = {flip: (a.flip || [0.15, 0.15]).slice(), swing: a.swing || 0, roll: a.roll || 0, squash: a.squash || 1, beak: a.beak || 0, walkAmp: a.walkAmp || 0, lift: 0});
  const k = 1 - Math.exp(-(1/60)*14), k2 = 1 - Math.exp(-(1/60)*24);
  const f = a.flip || [0.15, 0.15];
  S.flip[0] += (f[0] - S.flip[0])*k; S.flip[1] += (f[1] - S.flip[1])*k;
  S.swing += ((a.swing || 0) - S.swing)*k; S.roll += ((a.roll || 0) - S.roll)*k;
  S.squash += ((a.squash || 1) - S.squash)*k2; S.beak += ((a.beak || 0) - S.beak)*k2;
  S.walkAmp += ((a.walkAmp === undefined ? 1 : a.walkAmp) - S.walkAmp)*k;
  return Object.assign({}, a, {flip: S.flip.slice(), swing: S.swing, roll: S.roll, squash: S.squash, beak: S.beak, walkAmp: S.walkAmp});
}
function drawPino(t){
  if(PL.hurtT > 0 && Math.sin(t*40) > 0.3 && PL.dead <= 0) return;
  const up = PL.up, B = basisFrom(up, PL.fwd);
  let a = pinoAnim(t);
  if(END && END.squash) { a.squash = END.squash; a.flip = [1.5 + 0.6*Math.sin(t*20), 1.5]; }
  let hop = 0;
  if(PINGET){ const g = PINGET.t; a.walk = 0; a.walkAmp = 0; a.pitch = 0; a.roll = 0; a.blink = g > 1.3 && g < 1.5 ? 1 : 0;
    a.spin = g < 0.55 ? g/0.55*TAU : 0; hop = Math.sin(clamp(g/0.55, 0, 1)*Math.PI)*0.8;
    a.flip = g < 0.6 ? [1.4, 1.4] : [2.75 + 0.08*Math.sin(t*8), 2.75 + 0.08*Math.sin(t*8)]; a.beak = g > 0.6 ? 0.55 : 0.2; a.squash = 1 + (g > 0.55 && g < 0.75 ? -0.1 : 0) + 0.02*Math.sin(t*6); a.look = [0, 0.35]; }
  a = smoothPose(PL, a); PL.lastPose = a; a.tail = PL.tail; a.santa = BEANIES[STATE.beanie].santa;
  const lift = a.pitch ? Math.abs(Math.sin(a.pitch))*0.3 : 0;
  drawPenguin({p: madd(PL.pos, up, -RAD + lift + hop), B, s: 1}, a);
  if(PINGET && PINGET.t > 0.45){ const g = PINGET.t, s = ss(0.45, 0.8, g);
    drawGoldPin(madd(PL.pos, up, 1.55 + hop + 0.4*s), up, t*1.6, 0.75*s + 0.01);
    for(let i = 0; i < 8; i++){ const a2 = t*1.2 + i*TAU/8, B2 = basisFrom(up, [1, 0, 0]);
      point(add(madd(PL.pos, up, 2.1), add(mul(B2[0], Math.cos(a2)*(0.9 + 0.3*Math.sin(t*3 + i))), mul(B2[2], Math.sin(a2)*(0.9 + 0.3*Math.sin(t*3 + i))))), [1, 0.9, 0.5], 0.8, 0.12); } }
  // carried bowling ball
  if(PL.carry) drawBall(madd(add(PL.pos, mul(B[2], 0.5)), up, 0.12 + 0.03*Math.sin(t*6)), B, 0.33, PL.carryCol);
  if(PL.throwT > 0) PL.throwT -= 1/60;
  // shadow on whatever is below
  const P = PL.planet, sp = onSurf(P, norm(sub(PL.pos, P.c)));
  let gp = sp;
  if(PL.onPlat && PL.onPlat.k === 'c') gp = madd(PL.pos, up, -RAD);
  const h = dist(PL.pos, gp);
  if(!PL.flight) shadow(gp, up, 0.5*clamp(1 - h*0.06, 0.4, 1), 0.45*clamp(1 - h*0.05, 0.2, 1));
}

// ---------------- intro ----------------
function startIntro(){
  INTRO = {t: 0, showPino: true, stage: 0};
  PL.lock = true; Music.set('intro');
  const spot = dirLL(88, 90);
  PL.pos = onSurf(HUB, dirLL(82, 200), RAD); PL.up = norm(sub(PL.pos, HUB.c)); PL.fwd = basisFrom(PL.up, sub(onSurf(HUB, spot), PL.pos))[2];
}
function stepIntro(dt){
  const I = INTRO; I.t += dt;
  const spot = dirLL(88, 90), sp = onSurf(HUB, spot);
  const up = spot;
  // UFO path: down from the sky, hover, then up toward the castle
  const ufoHover = madd(sp, up, 6.5);
  let ufo;
  if(I.t < 4) ufo = vlerp(madd(sp, up, 60), ufoHover, ss(1.0, 4, I.t));
  else if(I.t < 9.5) ufo = madd(ufoHover, up, 0.3*Math.sin(I.t*2));
  else ufo = vlerp(ufoHover, add(CASTLE.c, [0, 25, 0]), ss(9.5, 13, I.t));
  I.ufo = ufo;
  // Robbi lifted into the beam
  const lift = ss(5.2, 8.6, I.t);
  I.robbi = madd(sp, up, lift*6.0); I.robbiSpin = lift*3;
  // camera
  const B = basisFrom(up, [1, 0, 0]);
  if(I.t < 4) I.cam = {pos: add(madd(sp, up, 3.6), add(mul(B[2], 5.0), mul(B[0], 2.0))), tgt: madd(sp, up, 0.6 + 3*ss(2.5, 4, I.t))};
  else if(I.t < 9.5) I.cam = {pos: add(madd(sp, up, 4.5), add(mul(B[2], 8), mul(B[0], 2.5))), tgt: madd(sp, up, 3.2)};
  else I.cam = {pos: add(madd(sp, up, 5.5), add(mul(B[2], 9), mul(B[0], 2))), tgt: vlerp(madd(sp, up, 4), ufo, 0.6)};
  if(I.t > 0.5 && I.stage === 0){ I.stage = 1; UI.say([{who: '', t: 'Ein friedlicher Morgen auf der Heimatscholle. Pino und sein bester Freund Robbi faulenzen in der Sonne.'},
    {who: 'Robbi', t: 'Schnaaarch … pfffft … schnaaarch …'}], () => { I.stage = 2; I.t = Math.max(I.t, 1.5); }); }
  if(I.stage === 1) I.t = Math.min(I.t, 1.5);
  if(I.stage === 2 && I.t > 4.2){ I.stage = 3; SFX.zap(); UI.say([{who: '???', t: 'HOHOHO! Was für eine prächtige, runde, glatte Robbe!'},
    {who: 'König Kegel', t: 'Ich bin KÖNIG KEGEL, Herrscher der Kegelburg! Und diese Robbe wird meine neue Bowlingkugel!'},
    {who: 'Pino', t: '!!!'}], () => { I.stage = 4; }); }
  if(I.stage === 3) I.t = Math.min(I.t, 4.6);
  if(I.stage === 4 && I.t > 10.5 && !I.done2){ I.done2 = true; UI.say([
    {who: 'König Kegel', t: 'Mit ihr werfe ich den perfekten Strike! Und meine Eiskuppel hält jeden lästigen Pinguin draußen! HOHOHO!'},
    {who: 'Opa Pingu', t: 'Pino! Die Kegelburg hängt hoch über unserem Dorf – geschützt von einer Eiskuppel.'},
    {who: 'Opa Pingu', t: 'Nur zehn Goldkegel haben die Kraft, sie zu brechen. Sie sind über die ganze Galaxie verstreut.'},
    {who: 'Opa Pingu', t: 'Die Startsterne rund ums Dorf bringen dich überall hin. Bring Robbi nach Hause!'},
    {who: 'Steuerung', t: 'WASD/Pfeile: laufen · Leertaste: springen (2× und 3× hintereinander = höher) · E/Klick: Drehattacke & sprechen · Shift: Bauchrutschen, in der Luft: Stampfer · Maus/Ziehen: Kamera · M: Karte'}],
    () => { INTRO = null; PL.lock = false; STATE.introDone = true; save(); Music.set(null); Music.region('hub'); UI.region('Heimatscholle'); }); }
  if(I.stage === 4 && I.t > 13) I.t = 13;
}
function drawIntro(t){
  if(!INTRO) return;
  const I = INTRO, spot = dirLL(88, 90), up = spot;
  if(I.robbi) drawSeal({p: I.robbi, B: bxb(basisFrom(up, [1, 0, 0]), euler(I.robbiSpin || 0, 0, 0)), s: 0.8}, {blink: I.t < 4.5 ? 1 : 0});
  if(I.ufo){ const B = basisFrom(up, [1, 0, 0]);
    draw(MESH.sphere, B, I.ufo, [3.2, 1.3, 3.2], [0.4, 0.12, 0.6], {spec: 2});
    draw(MESH.torus, bxb(B, euler(t, 0, 0)), I.ufo, [4.2, 1.6, 4.2], COL.gold, {spec: 1.5, emis: 0.2});
    draw(MESH.hemi, B, madd(I.ufo, up, 0.8), [1.6, 1.4, 1.6], [0.6, 0.9, 1.0], {spec: 2, emis: 0.2});
    drawKing({p: madd(I.ufo, up, 0.6), B: basisFrom(up, sub(PL.pos, I.ufo)), s: 1.5}, {});
    if(I.t > 4.5 && I.t < 9.2) for(let k = 0; k < 20; k++) point(add(madd(I.ufo, up, -Math.random()*6.5), mul(B[0], (Math.random() - 0.5)*1.8)), [0.7, 0.9, 1.0], 0.5, 0.8);
  }
}

// ---------------- ending ----------------
function stepEndingMain(dt){
  if(!END) return;
  const e = END.e; END.t += dt;
  const c = cageInfo(), up = c.d, B = basisFrom(up, [1, 0, 0]);
  if(END.t < 0.1 && !END.burst){ END.burst = true; const k = kingFrame(e); for(let i = 0; i < 6; i++) FX.burst(add(k.base, bxv(k.B, [0, i*1.2, 0])), [0.7, 0.9, 1], 25, 12); SFX.shatter(); e.gone = true; }
  // Pino walks toward the cage
  const meet = add(madd(c.p, up, 0), mul(B[2], 4.5));
  if(END.t < 2){ PL.pos = vlerp(PL.pos, onSurf(CASTLE, norm(sub(meet, CASTLE.c)), RAD), Math.min(1, dt*1.5)); }
  PL.fwd = norm(proj(sub(c.p, PL.pos), PL.up));
  const rp = END.t < 4 ? c.p : vlerp(c.p, add(c.p, mul(B[2], 3.6)), ss(4, 6, END.t));
  END.robbi = onSurf(CASTLE, norm(sub(rp, CASTLE.c)));
  END.roll = ss(6.0, 6.6, END.t);
  if(END.t > 6.4 && !END.pop){ END.pop = true; SFX.squash(); UI.strike(); CAM.shake = 0.4; }
  END.squash = END.t > 6.4 ? 0.35 : null;
  if(END.t > 9.5 && !END.credits){ END.credits = true; UI.credits(); }
  const mid = vlerp(PL.pos, END.robbi, 0.5);
  END.cam = {pos: add(madd(mid, up, 3.2), mul(B[0], 7)), tgt: madd(mid, up, 0.8)};
}
function drawEnding(t){
  if(!END || !END.robbi) return;
  const c = cageInfo(), up = c.d, B = basisFrom(up, [1, 0, 0]);
  const rB = bxb(basisFrom(up, mul(B[2], 1)), euler(0, 0, END.roll*Math.PI));
  drawSeal({p: madd(END.robbi, up, END.roll*0.6), B: rB, s: 0.8}, {blink: END.t > 7.5 ? 1 : 0, wave: END.t > 4 && END.t < 6 ? t*8 : 0});
}
function finishEnding(){
  END = null; PL.lock = false; PL.planet = HUB; PL.pos = onSurf(HUB, dirLL(80, 200), RAD); PL.up = norm(sub(PL.pos, HUB.c)); PL.vel = [0, 0, 0];
  Music.set(null); Music.region('hub'); UI.region('Heimatscholle'); PL.checkpoint = {P: HUB, d: dirLL(80, 200)};
}

// ---------------- the loop ----------------
let last = 0, acc = 0, HITSTOP = 0;
const DT = 1/60;
function frame(now){
  requestAnimationFrame(frame);
  let el = Math.min(0.1, (now - last)/1000 || DT); last = now; AUTOQ.step(el*1000); if(Math.abs(el - DT) < 0.0045) el = DT;
  resize();
  if(!RUNNING){ pollInput(); TITLE.step(el); TITLE.draw(); return; }
  acc += el;
  while(acc >= DT){ acc -= DT; tick(DT); }
  render();
}
function tick(dt){
  pollInput(); UI.consumed = false;
  if(IN.pauseP && AIM.on && !PAUSED){ AIM.cancel(); IN.pauseP = false; }
  if(IN.pauseP && !UI.shopOpen){ UI.togglePause(); }
  if(IN.mapP && !UI.dialog) UI.toggleMap();
  if(PAUSED || UI.mapOpen || UI.shopOpen){ return; }
  if(HITSTOP > 0){ HITSTOP -= dt; return; }
  if(UI.dialog){ UI.stepDialog(); if(!INTRO && !END){ PL.vel = mul(PL.vel, 0.8); } }
  TIME += dt; STATE.time += dt; R.time = TIME; if(R.flash > 0) R.flash = Math.max(0, R.flash - dt*1.3);
  if(INTRO){ stepIntro(dt); }
  else if(PINGET){ stepPinGet(dt); }
  else if(AIM.on){ AIM.step(dt); }
  else if(!UI.dialog || PL.flight){ if(!END) stepPlayer(dt); }
  if(END) stepEndingMain(dt);
  if(!INTRO && !PINGET){ BOWLING.step(dt); CHASE.step(dt); RACE.step(dt); CRYST.step(dt); stepBalls(dt); stepBig(dt); stepNeon(dt); stepForms(dt); updateEnts(dt); QUESTS_step(dt); }
  stepCamera(dt); stepTail(dt);
  R.beat = PL.planet === NEON ? beatNow() : TIME*2;
  { const f = PL.flight, v = RIDE.on ? len(RIDE.e.v) : PL.slideT > 0 ? PL.speed : 0, w = f ? Math.sin(clamp01(f.t)*Math.PI)*0.95 : clamp01((v - 14)/8)*0.55; R.warp = lerp(R.warp, w, 0.08); CAM.fovNow = lerp(CAM.fovNow || 1, (f ? 1.28 : 1 + 0.2*clamp01((v - 7)/11)), 0.07); }
  UI.hud();
}
function render(){
  let cam = CAM.pos, tgt = CAM.tgt, up = CAM.up;
  const ov = INTRO ? INTRO.cam : END ? END.cam : PINGET ? PINGET.cam : AIM.on ? AIM.cam() : null;
  if(ov){ if(CAM.ovPos && dist(CAM.ovPos, ov.pos) > 30) CAM.ovPos = null; CAM.ovPos = CAM.ovPos ? vlerp(CAM.ovPos, ov.pos, 0.06) : CAM.pos.slice(); CAM.ovTgt = CAM.ovTgt ? vlerp(CAM.ovTgt, ov.tgt, 0.08) : CAM.tgt.slice(); cam = CAM.ovPos; tgt = CAM.ovTgt;
    if(ov.up){ CAM.ovUp = norm(vlerp(CAM.ovUp || CAM.up, ov.up, 0.08)); up = CAM.ovUp; } else { up = norm(sub(cam, PL.planet.c)); CAM.ovUp = null; } }
  else { CAM.ovPos = null; CAM.ovTgt = null; CAM.ovUp = null; }
  setPal(palOf(PL.flight && PL.flight.t > 0.5 ? PL.flight.P : PL.planet), 0.03);
  R.atmos = PLANETS.filter(P => P !== CASTLE || STATE.castleOpen || 1).map(P => P.atmO || (P.atmO = {c: P.c, r: P.r, col: P.th.atm, k: P.r < 7 ? 1.4 : 1.2}));
  beginFrame(cam, tgt, up, (ov ? 1 : CAM.fovNow || 1.0)*(CANVAS.width < CANVAS.height ? 1.22 : 1), {up: INTRO || END ? norm(sub(tgt, PL.planet.c)) : PL.up, center: AIM.on || INTRO || END ? tgt : PL.pos, ext: AIM.on ? 26 : 20});
  R.occ = {c: PL.planet.c, r: PL.planet.r - PL.planet.amp};
  drawWorld(TIME);
  drawGuide(TIME);
  drawIntro(TIME); drawEnding(TIME);
  endFrame();
  UI.markers();
}
function resize(){
  const dpr = Math.min(window.devicePixelRatio || 1, QUALITY.dpr);
  const q = QUALITY.scale*(QUALITY.auto || 1), w = Math.floor(innerWidth*dpr*q), h = Math.floor(innerHeight*dpr*q);
  if(CANVAS.width !== w || CANVAS.height !== h){ CANVAS.width = w; CANVAS.height = h; }
}
const QUALITY = {dpr: 2, scale: 1};
function boot(){
  initGL(document.getElementById('c'));
  initRenderer();
  buildDecor();
  for(const P of PLANETS) buildPlanetMesh(P);
  RACE.init();
  buildContent();
  addBowlingContent();
  buildNeon();
  setupBosses();
  declutter();
  buildLawns();
  setupTouch(document.body);
  UI.init();
  try { const q = localStorage.getItem('pinoGalaxy_q'); if(q) setQuality(q); } catch(e) {}
  TITLE.init();
  requestAnimationFrame(frame);
}
// put every entity and challenge back into the state the save file describes
function applyState(){
  for(const e of ENTS){
    if(e.type === 'fish') e.mp = null, e.got = !!(STATE.got && STATE.got[e.id]);
    if(e.type === 'bandit'){ e.dead = false; e.p = null; }
    if(e.type === 'mug') e.used = false;
    if(e.type === 'bigball') e.reset();
    if(e.type === 'bell') e.rung = 0;
  }
  BALLS.length = 0; for(const f of FORMS){ f.build(); if(f.key && STATE.q[f.key]){ f.cleared = true; f.fade = 1; } } PL.carry = false; CAM.ballFollow = null;
  if(AIM.on) AIM.end(); BOWLING.active = false; BOWLING.removeForm(); BOWLING.wait = 0; CHASE.active = false; RACE.active = false; CRYST.active = false; BELLS.active = false;
  const m = BOSS.max; Object.assign(m, {active: false, hp: 3, state: 'idle', st: 0, p: onSurf(SNOW, m.d)});
  const k = BOSS.king; if(k.guards){ const gi = FORMS.indexOf(k.guards); if(gi >= 0) FORMS.splice(gi, 1); k.guards = null; } Object.assign(k, {active: false, hp: 3, state: 'idle', st: 0, balls: [], switches: [], intro: false, vuln: false, tilt: 0, defeated: STATE.kingDone, gone: STATE.kingDone, cageOpen: STATE.kingDone});
  INTRO = null; END = null; PINGET = null; PARTS.length = 0; RIDE.on = false; RIDE.e = null; NM.active = false; FEET.length = 0; for(const f of NM.forms) f.cleared = false;
  PL.maxHearts = STATE.heartUp ? 4 : 3; PL.hearts = PL.maxHearts; PL.dead = 0; PL.hurtT = 0; PL.flight = null; PL.lock = false; PL.vel = [0, 0, 0];
  PL.slideT = 0; PL.pound = 0; PL.spinT = 0;
  PL.planet = HUB; PL.pos = onSurf(HUB, dirLL(80, 90), RAD); PL.up = norm(sub(PL.pos, HUB.c)); PL.fwd = basisFrom(PL.up, [0, 0, 1])[2];
  PL.checkpoint = {P: HUB, d: dirLL(80, 90)};
  CAM.dir = PL.fwd.slice(); CAM.pos = add(PL.pos, mul(PL.fwd, -8)); CAM.tgt = PL.pos.slice(); CAM.up = PL.up.slice(); CAM.pitch = 0.26;
  UI.timer(null); UI.bossBar(null); UI.prompt(null);
  if(UI.dialog){ UI.dialog = null; $('dialog').style.display = 'none'; }
}
function startGame(slot, fresh, name){
  CUR_SLOT = slot;
  const fresh0 = DEFAULT_STATE();
  for(const k in STATE) delete STATE[k];
  Object.assign(STATE, fresh0);
  if(!fresh){ const s = readSlot(slot); if(s) Object.assign(STATE, s); } else { STATE.name = name || 'Meine Galaxie'; if(XMAS){ STATE.beanie = 5; STATE.owned[5] = true; } } if(!BEANIES[STATE.beanie]) STATE.beanie = 0;
  applyState(); save();
  RUNNING = true; PAUSED = false; TIME = 0; document.body.classList.add('ingame');
  Audio0.init(); Music.set(null); Music.region('hub');
  if(!STATE.introDone) startIntro(); else { UI.region('Heimatscholle'); UI.toast(`Willkommen zurück in „${STATE.name}“!`); }
  if(!IN.touch && !window.__hintMouse){ window.__hintMouse = true; setTimeout(() => { if(RUNNING && !document.pointerLockElement) UI.toast('Tipp: Klick ins Bild – dann steuerst du die Kamera mit der Maus.'); }, STATE.introDone ? 4000 : 26000); }
}
function toTitle(){
  save(); RUNNING = false; PAUSED = false; $('pause').style.display = 'none'; $('map').style.display = 'none'; $('shop').style.display = 'none';
  UI.mapOpen = false; UI.shopOpen = false; UI.timer(null); UI.bossBar(null); UI.prompt(null); $('mark').style.display = 'none';
  if(UI.dialog){ UI.dialog = null; $('dialog').style.display = 'none'; }
  document.body.classList.remove('ingame'); Music.set('title'); TITLE.open();
}

window.__dbg = { cam(){ for(let i = 0; i < 120; i++) stepCamera(1/60); },
  skipIntro(){ if(INTRO){ INTRO = null; PL.lock = false; STATE.introDone = true; UI.dialog = null; $('dialog').style.display = 'none'; Music.set(null); } },
  tp(id, lat, lon){ const P = PLANET_BY_ID[id]; PL.planet = P; PL.pos = onSurf(P, dirLL(lat, lon), 1); PL.up = norm(sub(PL.pos, P.c)); PL.vel = [0, 0, 0]; CAM.pos = add(PL.pos, mul(PL.up, 6)); onEnterPlanet(P, null); },
  state(){ return {pos: PL.pos.map(v => +v.toFixed(2)), planet: PL.planet.id, ground: PL.ground, hearts: PL.hearts, fish: STATE.fish, pins: pinCount(), dlg: UI.dialog && UI.dialog.lines[UI.dialog.i].t, prompt: $('prompt').style.display !== 'none' ? $('prompt').textContent : null}; }
};



// =====================================================================
//  KUGELRITT — hop on a giant bowling ball and roll over everything
// =====================================================================
const BIG_R = 1.5;
const RIDE = {
  on: false, e: null, combo: 0, comboT: 0,
  mount(e){
    if(this.on || PL.flight) return; if(PL.carry) PL.carry = false;
    this.on = true; this.e = e; e.h = 0; e.vy = 0; PL.slideT = 0; PL.pound = 0; PL.spinT = 0; PL.flipT = 0; this.sync(); SFX.select(); SFX.whoosh(); FX.puff(e.p, PL.up, [1, 1, 1], 8);
    if(!STATE.q.rideTip){ STATE.q.rideTip = 1; UI.toast(IN.touch ? 'Lenken und alles umrollen! RUTSCH = Turbo, DREH = absteigen' : 'Lenken und alles umrollen! Shift = Turbo, E = absteigen'); }
  },
  off(hop){ if(!this.on) return; const e = this.e; this.on = false; this.e = null; const up = norm(sub(e.p, e.P.c)); PL.pos = madd(e.p, up, BIG_R + RAD + 0.1);
    if(hop){ PL.vel = add(mul(up, 9.5), mul(e.v, 0.5)); PL.ground = false; PL.airT = 0.15; SFX.jump(1.1); } },
  sync(){ const e = this.e, up = norm(sub(e.p, e.P.c)); PL.planet = e.P; PL.up = up; PL.pos = madd(e.p, up, BIG_R + RAD - 0.05); PL.vel = e.v.slice(); PL.ground = true; PL.airT = 0; PL.onPlat = null; PL.speed = 0; PL.squashT = Math.max(0, PL.squashT); },
  step(dt){
    const e = this.e, P = e.P, up = norm(sub(e.p, P.c));
    PL.hurtT = Math.max(0, PL.hurtT - dt); if(PL.squashT > 0) PL.squashT -= dt;
    const cf = norm(proj(CAM.dir, up)), cr = norm(cross(cf, up)), wish = PL.lock || UI.dialog ? [0, 0, 0] : add(mul(cf, IN.my), mul(cr, IN.mx)), wl = len(wish);
    const turbo = IN.slide && wl > 0.1, max = turbo ? 18 : 12.5;
    if(wl > 0.08){ const dv = sub(mul(wish, max), e.v), l = len(dv); if(l > 1e-4) e.v = madd(e.v, dv, Math.min(1, (turbo ? 40 : 30)*dt/l)); PL.fwd = norm(vlerp(PL.fwd, norm(wish), Math.min(1, dt*8))); }
    if(IN.jumpP && e.h <= 0.01){ e.vy = 10; SFX.jump(1); PL.squashT = 0.12; }
    if(turbo && Math.random() < 0.7) FX.puff(madd(e.p, up, -BIG_R*0.8), up, [1, 0.85, 0.6], 1);
    if(IN.spinP && !UI.dialog){ IN.spinP = false; this.off(true); return; }
    rollBig(e, dt, true); this.sync(); PL.fwd = norm(proj(PL.fwd, PL.up)); PL.walk -= len(e.v)*dt*0.16;
    if(this.comboT > 0){ this.comboT -= dt; if(this.comboT <= 0){ if(this.combo >= 8){ UI.toast(`${this.combo}er-Kombo! +${Math.floor(this.combo/4)} Fische`); STATE.fish += Math.floor(this.combo/4); } this.combo = 0; } }
    PL.checkpoint = {P, d: PL.up.slice()};
  },
  hitPin(){ this.combo++; this.comboT = 1.6; if(this.combo > 2) SFX.ring(Math.min(15, this.combo - 2)); }
};
function rollBig(e, dt, ridden){
  const P = e.P, up0 = norm(sub(e.p, P.c)); let sp = len(e.v);
  if(sp < 0.02 && e.h <= 0) return;
  e.v = mul(e.v, Math.max(0, 1 - dt*(ridden ? 0.45 : 1.1)*(P.friction < 0.5 ? 0.4 : 1)));
  let q = madd(e.p, e.v, dt), up = norm(sub(q, P.c)); const l0 = len(e.v); if(l0 > 1e-4) e.v = mul(norm(proj(e.v, up)), l0);
  e.vy -= GRAV*dt; e.h += e.vy*dt; if(e.h <= 0){ if(e.vy < -5){ SFX.thud(0.5); FX.puff(onSurf(P, up), up, [1, 1, 1], 8); CAM.shake = Math.max(CAM.shake, 0.12); } e.h = 0; e.vy = 0; }
  const bounce = (n, pen, soft) => { const tn = proj(n, up); if(len(tn) < 0.05) return; const t = norm(tn); q = madd(q, t, pen); const vn = dot(e.v, t); if(vn < 0){ e.v = madd(e.v, t, -vn*(soft ? 1.2 : 1.7)); if(vn < -4){ SFX.thud(Math.min(1, -vn/12)); CAM.shake = Math.max(CAM.shake, Math.min(0.25, -vn*0.015)); FX.puff(madd(q, t, -BIG_R), up, [1, 1, 1], 5); if(ridden) PL.squashT = 0.12; } } };
  for(const c of P.cols){ if(c.off) continue;
    if(c.k === 's'){ const dd = sub(madd(q, up, e.h), c.p), l = len(dd), m = c.r + BIG_R; if(l < m && l > 1e-4) bounce(dd, m - l); }
    else { const v = sub(q, c.p), y = dot(v, c.up); if(y > -BIG_R && y < c.h + BIG_R*0.6 && e.h < c.h){ const r = sub(v, mul(c.up, y)), rl = len(r), m = c.r + BIG_R; if(rl < m && rl > 1e-4) bounce(r, m - rl); } } }
  for(const o of ENTS){ if(o.P !== P) continue;
    if(o.type === 'npc' || o.type === 'rack'){ const dd = sub(q, onSurf(P, o.d, 0.6)), l = len(dd), m = BIG_R + 0.6; if(l < m) bounce(dd, m - l, true); }
    else if(o.type === 'bandit' && !o.dead && o.p && sp > 2.5 && dist(o.p, q) < BIG_R + 0.9) defeatBandit(o, 'ball');
    else if(o.type === 'bigball' && o !== e){ const dd = sub(q, o.p), l = len(dd); if(l < BIG_R*2 && l > 1e-3){ const n = norm(proj(dd, up)), vn = dot(e.v, n); if(vn < 0){ o.v = madd(o.v, n, vn); bounce(dd, BIG_R*2 - l, true); } } } }
  if(e.h < 1.2) for(const f of FORMS){ if(f.P !== P || f.cleared || (f.active && !f.active())) continue;
    for(const pn of f.pins){ if(pn.down) continue; const u = norm(sub(pn.p, P.c)), pp = madd(pn.p, u, 0.5*f.s);
      if(dist(pp, q) < BIG_R + 0.45*f.s && sp > 1.5){ knockPin(f, pn, add(mul(e.v, 0.85 + Math.random()*0.4), mul(norm(proj(sub(pp, q), u)), 4.5)), 9e6); FX.burst(pp, [0.85, 0.95, 1], 4, 5); e.v = mul(e.v, 0.992); if(ridden) RIDE.hitPin(); } } }
  up = norm(sub(q, P.c)); e.p = onSurf(P, up, BIG_R + e.h); const s2 = len(e.v); if(s2 > 1e-4) e.v = mul(norm(proj(e.v, up)), s2);
  if(s2 > 0.05){ const ax = norm(cross(up, e.v)), an = s2*dt/BIG_R; e.O = e.O.map(v => rotAxis(v, ax, an)); const a = norm(e.O[1]), b = norm(proj(e.O[2], a)); e.O = [cross(a, b), a, b]; }
}
function bigBall(P, d, col){ const e = ent({type: 'bigball', P, d: norm(d), col}); e.reset = () => { e.p = onSurf(P, e.d, BIG_R); e.v = [0, 0, 0]; e.h = 0; e.vy = 0; const u = norm(e.d); e.O = basisFrom(u, [0.3, 0.2, 1]); }; e.reset(); clearArea(P, d, 3.2/P.r); return e; }
function stepBig(dt){
  for(const e of ENTS){ if(e.type !== 'bigball' || (RIDE.on && RIDE.e === e)) continue;
    if(dist(CAM.pos, e.P.c) > e.P.r + 60) continue; rollBig(e, dt, false);
    if(e.P === PL.planet && !PL.flight){ const up = norm(sub(e.p, e.P.c)); DYN_COLS.push({k: 's', p: e.p, r: BIG_R - 0.08, big: e});
      if(PL.onPlat && PL.onPlat.big === e && PL.ground) RIDE.mount(e);
      else if(len(e.v) < 3 && dist(PL.pos, e.p) < BIG_R + RAD + 0.1){ e.v = madd(e.v, norm(proj(sub(e.p, PL.pos), up)), dt*8); } } }
}
function drawBig(e, t){
  const m = baked('big' + e.col, () => { const O = [0, 0, 0]; draw(MESH.sphere, IDB, O, [BIG_R, BIG_R, BIG_R], e.col, {spec: 0.8});
    draw(MESH.thintorus, IDB, O, [BIG_R*0.94, 2.4, BIG_R*0.94], [1, 0.95, 0.85], {spec: 1}); draw(MESH.thintorus, euler(0, Math.PI/2, 0), O, [BIG_R*0.94, 2.4, BIG_R*0.94], [1, 0.95, 0.85], {spec: 1});
    for(const sd of [-1, 1]) draw(MESH.star, euler(0, sd*Math.PI/2, 0), [0, -sd*BIG_R*0.93, 0], [0.62, 0.62, 0.4], [1, 0.82, 0.25], {emis: 0.15, spec: 1});
    for(const [x, y] of [[-0.24, 0.62], [0.24, 0.62], [0, 0.3]]){ const n = norm([x + 0.6, y, 0.7]); draw(MESH.sphere, IDB, mul(n, BIG_R*0.93), [0.17, 0.17, 0.17], [0.04, 0.03, 0.07], {noOutline: true, spec: 0}); } });
  drawBaked(m, e.O, e.p, 1); const up = norm(sub(e.p, e.P.c)); shadow(onSurf(e.P, up), up, BIG_R*1.05, 0.4);
}

// =====================================================================
//  NEONKUGEL — the disco planet: ball-riding rampage + platforms on the beat
// =====================================================================
const NEON = addPlanet({id: 'neon', name: 'Neonkugel', c: [-30, 64, -118], r: 17, theme: 'neon', field: 40}); PLANET_BY_ID.neon = NEON;
const NEON_D = dirLL(78, 60);
function beatNow(){ if(Music.src && Music.cur === 'neon' && Audio0.ctx) return Math.max(0, Audio0.ctx.currentTime - Music.t0)/0.5; return TIME/0.5; }
const NM = { active: false, t: 0, n: 0, need: 60, forms: [], ball: null,
  start(){ this.active = true; this.t = 50; this.n = 0; for(const f of this.forms){ f.build(); f.fade = 0; } this.ball.reset(); if(RIDE.on) RIDE.off(); PL.planet = NEON; RIDE.mount(this.ball); UI.bigPop('LOS!', `Kegle ${this.need} Stück um!`); SFX.fanfare(); },
  stop(win){ this.active = false; UI.timer(null);
    if(win){ STATE.q.neonDone = true; STATE.q.neonBest = Math.max(STATE.q.neonBest || 0, this.n); save(); SFX.strike(); CAM.shake = 0.3; UI.bigPop('DISCO-STRIKE!', `${this.n} Kegel plattgewalzt`); if(!STATE.pins.neonRide) UI.toast('Bei Disco-Dieter ist ein Goldkegel erschienen!'); }
    else UI.toast(`Zeit um – ${this.n} von ${this.need}. Dieter lässt dich gern nochmal ran!`); },
  step(dt){ if(!this.active) return; if(PL.planet !== NEON || PL.flight){ this.active = false; UI.timer(null); return; } if(UI.dialog) return;
    this.n = this.forms.reduce((a, f) => a + f.pins.filter(p => p.down).length, 0); this.t -= dt; UI.timer(this.t, `Kegel: ${this.n}/${this.need}`); if(this.n >= this.need) this.stop(true); else if(this.t <= 0) this.stop(false); }
};
function buildNeon(){
  const up = [0, 1, 0], s = [0, -1, 0];
  ent({type: 'star', P: HUB, d: dirLL(55, 324), to: {P: NEON, d: dirLL(60, 60)}, label: 'Neonkugel', col: [1.0, 0.35, 0.85]});
  ent({type: 'star', P: NEON, d: dirLL(62, 130), to: {P: HUB, d: dirLL(48, 334)}, label: 'Heimatscholle'});
  npc({name: 'Disco-Dieter', P: NEON, d: NEON_D, disco: true, beanie: [[0.2, 0.1, 0.3], [1, 0.3, 0.8], [0.3, 0.9, 1]], face: [0, -1, 0.4], marker: () => !STATE.pins.neonRide,
    talk(){ const go = {then: () => NM.start()};
      if(NM.active) return [{t: 'Weiterrollen, Baby! Die Zeit läuft!'}];
      if(STATE.pins.neonRide) return [Object.assign({t: `Yeah, der Groove-Pinguin! Dein Rekord: ${STATE.q.neonBest || NM.need} Kegel. Noch eine Runde? Na logo!`}, go)];
      return [{t: 'Yeah, Baby! Willkommen auf der Neonkugel! Hier wirft man keine Kugel – hier REITET man sie!'},
        {t: 'Spring auf die Riesenkugel und walz in 50 Sekunden 60 Kegel platt. Mit Shift (RUTSCH) zündest du den Turbo!'}, Object.assign({t: 'Und wenn du tanzen kannst: Am Südpol steht der Beat-Turm. Die Platten wechseln im Takt. Bereit? Let’s ROLL!'}, go)]; }});
  goldPin('neonRide', NEON, dirLL(66, 40), 0, () => STATE.q.neonDone);
  NM.ball = bigBall(NEON, dirLL(58, 90), [1.0, 0.22, 0.62]);
  for(const [la, lo] of [[30, 95], [8, 150], [22, 215], [-14, 262], [12, 318], [-20, 30], [-34, 110]]) NM.forms.push(formation({P: NEON, d: dirLL(la, lo), fwd: rotAxis([0, 0, 1], up, lo), layout: PIN_LAYOUT, s: 1.35, sp: 1.0, label: 'Kugelritt', active: () => NM.active}));
  // the beat tower
  for(let i = 0; i < 10; i++){ const a = i*0.95, side = norm([Math.cos(a), 0, Math.sin(a)]), rest = i === 4; const c = plat(NEON, add(add(NEON.c, mul(s, NEON.r + 1.1 + i*1.6)), mul(side, 2.9)), s, rest ? 1.7 : 1.5, 0.4, {look: 'beat'}); if(!rest && i > 0) c.beat = i % 2; }
  plat(NEON, add(NEON.c, mul(s, NEON.r + 17.0)), s, 2.0, 0.4, {look: 'beat'});
  goldPin('neonBeat', NEON, s, 17.6);
  for(let i = 0; i < 10; i++){ const la = -45 + (i*37) % 80, d = dirLL(la, i*36 + 12), h = 2.2 + (i % 3); deco(NEON, 'neon', d, {h, soft: true, ci: i % 3}); const c = {k: 'c', p: onSurf(NEON, d, -0.3), up: norm(d), r: 0.5, h: h + 0.3, look: 'rock'}; NEON.cols.push(c); NEON.decos[NEON.decos.length - 1].colRef = c; }
  fishRing(NEON, dirLL(40, 250), 8, 2.6); fishLine(NEON, dirLL(0, 60), dirLL(0, 120), 7); fishLine(NEON, dirLL(-20, 180), dirLL(-20, 240), 7); ent({type: 'mug', P: NEON, d: dirLL(-50, 200)});
  // free-roaming giant balls elsewhere
  bigBall(HUB, dirLL(44, 180), [0.92, 0.2, 0.24]); bigBall(SNOW, dirLL(48, 60), [0.2, 0.55, 0.95]); bigBall(SLIDE, dirLL(55, 200), [0.55, 0.25, 0.9]);
  QUESTS.push({id: 'neonRide', name: 'Kugelritt', region: 'Neonkugel', step(){ if(STATE.q.neonDone) return {t: 'Hol dir den Goldkegel', g: pinPos('neonRide')};
      if(NM.active) return {t: `Walz die Kegel platt (${NM.n}/${NM.need})`, hide: true, g: nearestOf(NM.forms.filter(f => f.pins.some(p => !p.down)).map(f => ({P: NEON, p: onSurf(NEON, f.d, 0.5)}))) || npcPos('Disco-Dieter')}; return {t: 'Sprich mit Disco-Dieter', g: npcPos('Disco-Dieter')}; }},
    {id: 'neonBeat', name: 'Der Beat-Turm', region: 'Neonkugel', step(){ return {t: 'Kletter im Takt auf den Beat-Turm am Südpol', g: pinPos('neonBeat')}; }});
}
function stepNeon(dt){
  NM.step(dt); if(PL.planet !== NEON) return;
  const b = beatNow(), ph = Math.floor(b/4) % 2, into = (b % 4)*0.5; NEON.ph = ph; NEON.into = into;
  for(const c of NEON.cols) if(c.beat !== undefined) c.off = !(c.beat === ph || into < 0.35);
  const q = Math.floor(b); if(q !== NEON._q){ NEON._q = q; const near2 = dot(PL.up, [0, -1, 0]) > 0.75; if(near2){ if(q % 4 === 3) SFX.menu(); else if(q % 4 === 0) SFX.switch(); } }
}
const NEONC = [[1, 0.2, 0.75], [0.15, 0.85, 1], [1, 0.75, 0.15]];
function drawNeon(t){
  if(dist(CAM.pos, NEON.c) > 130) return;
  const b = beatNow(), kick = Math.exp(-(b % 1)*4);
  for(const c of NEON.cols){ if(c.look !== 'beat') continue; const B = basisFrom(c.up, [1, 0, 0]), col = c.beat === undefined ? [0.95, 0.95, 1] : NEONC[c.beat];
    const left = 2 - (NEON.into || 0), on = !c.off, warn = on && c.beat === NEON.ph && left < 0.5 && Math.sin(t*40) > 0;
    if(on) draw(MESH.cyl, B, c.p, [c.r, c.h, c.r], warn ? [1, 1, 1] : mul(col, 0.8), {emis: 0.35 + 0.3*kick, spec: 0.5});
    draw(MESH.thintorus, B, madd(c.p, c.up, c.h*0.7), [c.r, on ? 1.4 : 0.35, c.r], col, {emis: on ? 0.9 : 0.35, noOutline: true}); }
  // the mirror ball over the north pole
  const top = add(NEON.c, [0, NEON.r + 8, 0]); draw(MESH.sphere, bxb(IDB, euler(t*0.6, 0, 0)), top, [2.1, 2.1, 2.1], [0.85, 0.88, 1], {pat: 6, spec: 0.8}); draw(MESH.cyl, IDB, add(top, [0, 2, 0]), [0.06, 26, 0.06], [0.5, 0.5, 0.6], {noOutline: true});
  for(let i = 0; i < 10; i++){ const a = t*0.6 + i*TAU/10, d = norm([Math.cos(a), -0.6 - 0.35*Math.sin(i*2.1 + t), Math.sin(a)]); for(let k = 3; k < 16; k++) point(madd(top, d, k*0.8), hueC(i/10 + t*0.05), 0.10*(1 - k/16)*(0.6 + kick), 1.1); }
}
const hueC = h => [0, 1, 2].map(i => clamp01(Math.abs(((h + [0, 2/3, 1/3][i]) % 1 + 1) % 1*6 - 3) - 1));
function drawNeonDeco(p, up, h, ci, t){ const c = NEONC[ci]; drawBaked(baked('npole' + h + ci, () => { draw(MESH.cyl, IDB, [0, -0.3, 0], [0.5, 0.7, 0.5], [0.16, 0.1, 0.3], {spec: 1}); draw(MESH.cyl, IDB, [0, 0.3, 0], [0.16, h - 0.4, 0.16], c, {emis: 0.95, noOutline: true}); for(let k = 0; k < 3; k++) draw(MESH.thintorus, IDB, [0, 0.8 + k*(h - 1.2)/2.4, 0], [0.42, 0.8, 0.42], WHITE3, {emis: 0.8, noOutline: true}); draw(MESH.sphere, IDB, [0, h + 0.1, 0], [0.38, 0.38, 0.38], c, {emis: 0.7}); }), basisFrom(up, [1, 0, 0]), p, 1); }
function drawDisco(root, t){ // afro + star shades
  const H = {p: root.p, B: root.B, s: root.s}; part(H, MESH.sphere, [0, 1.24, -0.05], [0.40, 0.36, 0.38], [0.22, 0.10, 0.30], null, {spec: 0.1}); 
  for(const sd of [-1, 1]) part(H, MESH.star, [sd*0.115, 1.03, 0.265], [0.115, 0.115, 0.05], [1, 0.3, 0.75], null, {emis: 0.35, spec: 1.5, ink: 0.003}); part(H, MESH.box, [0, 1.04, 0.27], [0.03, 0.012, 0.01], [1, 0.3, 0.75], null, {noOutline: true}); }

// =====================================================================
//  POLISH — ground cover, scarf, footprints, speed feeling, auto quality
// =====================================================================
function buildLawn(P, n, mk){ // hundreds of tiny details per planet, baked into ONE mesh
  const avoid = []; for(const f of FORMS) if(f.P === P && f.d) avoid.push([norm(f.d), 0]); for(const e of ENTS) if(e.P === P && e.d && (e.type === 'npc' || e.type === 'star')) avoid.push([norm(e.d), 1.6]);
  P.lawn = baked('lawn' + P.id, () => { for(let i = 0; i < n; i++){ const d = randDir(); if(P === HUB && d[1] > 0.935) continue; if(avoid.some(([a, r]) => dist(a, d)*P.r < r + (r ? 0 : 0.01))) continue; if(P === BOWL && Math.abs(d[2]) < 0.14 && d[0] > 0) continue;
    const B = basisFrom(d, norm([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5])), p = mul(d, surfR(P, d)); mk((mesh, x, y, z, s, c, o, r) => draw(mesh, r ? bxb(B, r) : B, add(p, bxv(B, [x, y, z])), s, c, o), i, d); } });
}
const BL = {spec: 0.05, noOutline: true};
function grass(put, c1, c2, h){ const k = 3 + Math.floor(rnd()*3); for(let i = 0; i < k; i++){ const a = rnd()*TAU; put(MESH.blade, Math.cos(a)*0.13, -0.04, Math.sin(a)*0.13, [0.05, h*(0.6 + rnd()*0.7), 0.05], i % 2 ? c1 : c2, BL, euler(a, 0.25 + rnd()*0.35, 0)); } }
function buildLawns(){
  MESH.blade = coneMesh(4); MESH.peb = sphereMesh(1);
  const mound = (put, c) => { const s = 0.25 + rnd()*0.5; put(MESH.lowsphere, 0, -s*0.22, 0, [s, s*0.42, s*0.8], c, BL); };
  const peb = (put, c, m) => { for(let i = 0; i < 2 + rnd()*2; i++){ const s = (0.05 + rnd()*0.10)*(m || 1); put(MESH.peb, rnd()*0.6 - 0.3, s*0.2, rnd()*0.6 - 0.3, [s, s*0.7, s], c, {spec: 0.2, noOutline: false}); } };
  buildLawn(HUB, 420, (put, i) => i % 5 < 3 ? grass(put, [0.32, 0.74, 0.72], [0.55, 0.88, 0.90], 0.34) : i % 5 === 3 ? mound(put, [0.88, 0.93, 1.0]) : peb(put, [0.52, 0.60, 0.80]));
  buildLawn(SNOW, 380, (put, i) => i % 4 < 2 ? mound(put, i % 3 ? [0.86, 0.87, 1.0] : [0.93, 0.80, 0.93]) : i % 4 === 2 ? grass(put, [0.52, 0.56, 0.86], [0.75, 0.70, 0.96], 0.3) : peb(put, [0.50, 0.50, 0.74], 1.2));
  buildLawn(SLIDE, 200, (put, i) => { const n = 1 + Math.floor(rnd()*3); for(let k = 0; k < n; k++) put(MESH.blade, rnd()*0.5 - 0.25, -0.05, rnd()*0.5 - 0.25, [0.08, 0.2 + rnd()*0.35, 0.08], [0.80, 0.98, 1.0], {spec: 1, noOutline: true, emis: 0.1}, euler(rnd()*6, rnd()*0.6, 0)); });
  buildLawn(CASTLE, 260, (put, i) => i % 3 ? grass(put, [0.28, 0.14, 0.46], [0.46, 0.18, 0.52], 0.32) : peb(put, [0.36, 0.30, 0.56], 1.3));
  buildLawn(FACT, 120, (put, i) => { const c = i % 2 ? [0.95, 0.7, 0.2] : [0.55, 0.6, 0.7]; put(MESH.cyl, 0, 0, 0, [0.12, 0.08, 0.12], c, {spec: 1}); put(MESH.cyl, 0, 0.06, 0, [0.06, 0.09, 0.06], mul(c, 0.8), {spec: 1}); });
  buildLawn(BOWL, 70, (put, i) => put(MESH.star, 0, 0.0, 0, [0.28, 0.28, 0.07], NEONC[i % 3].map(v => 0.3 + v*0.65), {spec: 0.6, emis: 0.1}, euler(rnd()*6, Math.PI/2, 0)));
  for(const P of GARDEN) buildLawn(P, Math.round(P.r*P.r*2.0), (put, i) => i % 4 ? grass(put, [0.93, 0.42, 0.72], [0.68, 0.46, 0.96], 0.3) : peb(put, [0.70, 0.62, 0.95]));
}
// ---------- scarf ----------
function stepTail(dt){
  const up = PL.up, B = basisFrom(up, PL.fwd), pose = PL.lastPose || {}, L = bxb(B, euler(pose.spin || 0, pose.pitch || 0, pose.roll || 0));
  const root = madd(PL.pos, up, -RAD), a = add(root, bxv(L, [0.05, 0.76, -0.22])); const T = PL.tail || (PL.tail = []), N = 6, sl = 0.135;
  if(T.length !== N || dist(T[0], a) > 3){ T.length = 0; for(let i = 0; i < N; i++) T.push(madd(a, B[2], -i*sl)); PL.tailO = T.map(p => p.slice()); }
  const O = PL.tailO; T[0] = a; O[0] = a;
  for(let i = 1; i < N; i++){ const p = T[i], v = mul(sub(p, O[i]), 0.90); O[i] = p; const w = Math.sin(TIME*9 - i*1.1)*0.0045*(1 + len(PL.vel)*0.12); T[i] = add(add(p, v), add(mul(up, -9*dt*dt*1.3), add(mul(L[0], w), mul(L[2], -0.0022)))); }
  for(let k = 0; k < 3; k++) for(let i = 1; i < N; i++){ const d = sub(T[i], T[i - 1]), l = len(d) || 1; T[i] = madd(T[i - 1], d, sl/l); 
    const q = sub(T[i], madd(root, up, 0.4)), h = dot(q, up), r = sub(q, mul(up, h)), rl = len(r); if(rl < 0.36 && Math.abs(h) < 0.45 && rl > 1e-3) T[i] = madd(T[i], r, (0.36 - rl)/rl); }
}
// ---------- footprints ----------
const FEET = [];
function footprint(slide){ const P = PL.planet; if(P !== HUB && P !== SNOW && P !== CASTLE) return; if(PL.onPlat || (P === HUB && PL.up[1] > 0.935)) return; const sd = PL.footS = -(PL.footS || 1), r = cross(PL.up, PL.fwd), c = onSurf(P, norm(sub(slide ? PL.pos : madd(PL.pos, r, sd*0.15), P.c))); FEET.push({P, p: c, up: PL.up.slice(), r: slide ? 0.3 : 0.15, t: TIME}); if(FEET.length > 70) FEET.shift(); }
function drawFeet(){ for(const f of FEET){ if(f.P !== PL.planet) continue; const a = 0.30*clamp01(1 - (TIME - f.t - 5)/4); if(a > 0) shadow(f.p, f.up, f.r, a); } }
// ---------- snowfall & floating motes ----------
function drawAir(t){
  const P = PL.planet, id = P.pal || P.id, up = CAM.up, B = basisFrom(up, [0.2, 0.1, 1]); if(INTRO === null && END) return;
  const c = id === 'castle' ? [1, 0.45, 0.3] : id === 'fact' ? [1, 0.75, 0.35] : P.group ? [1, 0.7, 1] : id === 'neon' ? [0.8, 0.4, 1] : [0.85, 0.93, 1], rise = id === 'castle' || id === 'fact' || P.group || id === 'neon' ? -1 : 1, n = id === 'snow' ? 110 : 45, S = 26;
  for(let i = 0; i < n; i++){ const h = k => hash1(i*7.3 + k), w = (v, o) => { const q = (v - o)/S; return (q - Math.floor(q) - 0.5)*S; };
    const wx = h(1)*S + Math.sin(t*0.6 + i)*0.8, wy = h(2)*S - rise*t*(0.9 + h(4)*0.8), wz = h(3)*S + Math.cos(t*0.5 + i*2)*0.8;
    const p = add(CAM.tgt, add(add(mul(B[0], w(wx, dot(CAM.tgt, B[0]))), mul(B[1], w(wy, dot(CAM.tgt, B[1])))), mul(B[2], w(wz, dot(CAM.tgt, B[2]))))); point(p, c, 0.55, rise > 0 ? 0.09 : 0.075); }
}
// ---------- keep it smooth on every device ----------
const AUTOQ = {n: 0, sum: 0, lvl: 0, step(ms){ if(ms > 90) return; this.sum += ms; if(++this.n < 45) return; const a = this.sum/this.n; this.n = 0; this.sum = 0; this.warm = (this.warm || 0) + 1; if(this.warm < 3) return;
  if(a > 23 && this.lvl < 4){ this.lvl++; this.warm = 1; if(this.lvl === 2) initShadow(1024); if(this.lvl === 4) R.shOn = false; QUALITY.auto = [1, 0.85, 0.72, 0.62, 0.55][this.lvl]; } } };
const buzz = n => { try { if(IN.touch && navigator.vibrate) navigator.vibrate(n); } catch(e) {} };
for(const [k, n] of [['pound', 25], ['hurt', 60], ['strike', [20, 30, 50]], ['bossHit', 50], ['pinget', [15, 60, 15, 60, 40]], ['launch', 30]]){ const f = SFX[k]; SFX[k] = (...a) => { buzz(n); return f.apply(SFX, a); }; }

window.addEventListener('load', () => { try { boot(); } catch(e) { document.body.innerHTML = '<div style="color:#fff;padding:2em;font-family:sans-serif">Fehler beim Start: ' + e.message + '</div>'; console.error(e); } });
