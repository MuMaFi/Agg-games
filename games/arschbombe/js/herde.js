// Feder von 0 nach 1: schnell hin, ein Stück darüber hinaus, zurück und Ruhe
const federn = u => 1 - Math.exp(-6.5 * u) * Math.cos(12 * u);
// Viele gleiche Figuren in einem Zug zeichnen, mit oder ohne Vertex-Animation
class Schar {
  /* d: gepacktes Modell oder { geo, mat }, o: { max, tint, vat } */
  constructor(scene, d, max = 345, o = {}) {
    this.max = max; this.n = 0; let g, mat;
    if (d.geo) { g = d.geo; mat = d.mat; }
    else {
      g = unpackMesh(d); const map = o.map || pixTex(d.tex); let vat = null;
      if (d.f) { const F = new Int16Array(raw64(d.f)), nv = g.attributes.position.count; let bw = -1; for (let i = 0; i < 4; i++) { let s = 0; for (let j = 0; j < nv * 3; j += 7) s += Math.abs(F[i * nv * 3 + j] - F[(i + 4) * nv * 3 + j]); if (s > bw) { bw = s; this.ke = i; } } /* größter Ausschlag = Schlüsselbild */ const A = new Float32Array(nv * d.n * 4); for (let i = 0, j = 0; i < F.length; i += 3, j += 4) { A[j] = F[i] / 2000; A[j + 1] = F[i + 1] / 2000; A[j + 2] = F[i + 2] / 2000; A[j + 3] = 1; } vat = new THREE.DataTexture(A, nv, d.n, THREE.RGBAFormat, THREE.FloatType); vat.needsUpdate = true; }
      mat = lambert({ map, alphaTest: .5, ...(o.mat || {}) }, { vat, ...(o.ps || {}) }); this.top = d.top;
    }
    if (o.own) g = g.clone();
    this.m = new THREE.InstancedMesh(g, mat, max); this.m.frustumCulled = false; this.a = this.m.instanceMatrix.array; this.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (d.f) { this.fa = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.fa.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aA', this.fa); this.f = this.fa.array; }
    if (o.tint !== false) { this.m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3); this.m.instanceColor.setUsage(THREE.DynamicDrawUsage); this.c = this.m.instanceColor.array; }
    if (o.shadow) this.m.castShadow = true; scene.add(this.m);
  }
  begin() { this.n = 0; }
  put(x, y, z, yaw = 0, pit = 0, rol = 0, sx = 1, sy = sx, sz = sx) {
    if (this.n >= this.max) return -1; const a = this.a, i = this.n * 16, s = Math.sin(yaw), c = Math.cos(yaw), sp = Math.sin(pit), cp = Math.cos(pit), sr = Math.sin(rol), cr = Math.cos(rol);
    a[i] = (c * cr + s * sp * sr) * sx; a[i + 1] = cp * sr * sx; a[i + 2] = (c * sp * sr - s * cr) * sx; a[i + 3] = 0;
    a[i + 4] = (s * sp * cr - c * sr) * sy; a[i + 5] = cp * cr * sy; a[i + 6] = (s * sr + c * sp * cr) * sy; a[i + 7] = 0;
    a[i + 8] = s * cp * sz; a[i + 9] = -sp * sz; a[i + 10] = c * cp * sz; a[i + 11] = 0; a[i + 12] = x; a[i + 13] = y; a[i + 14] = z; a[i + 15] = 1;
    if (this.c) { const k = this.n * 3; this.c[k] = this.c[k + 1] = this.c[k + 2] = 1; } if (this.f) { const k = this.n * 4; this.f[k] = this.f[k + 1] = this.f[k + 2] = this.f[k + 3] = 0; }
    return this.n++;
  }
  tint(i, r, g, b) { if (i < 0) return; const k = i * 3; this.c[k] = r; this.c[k + 1] = g; this.c[k + 2] = b; }
  /* Laufzyklus: ph in Zyklen, pose > 0 blendet mit k zur Pose. Je Schritt geht es schnell durch zwei Bilder, schießt etwas über und wird dann gehalten */
  frame(i, ph, pose = 0, k = 0, flash = 0) {
    if (i < 0) return; const f = this.f, q = i * 4; ph = (ph - Math.floor(ph)) * 2; const h = ph | 0, w = federn(ph - h) * 2, a = (this.ke + h * 4 + (w > 1 ? 2 : 0)) & 7;
    if (pose) { f[q] = a; f[q + 1] = 7 + pose; f[q + 2] = k; } else { f[q] = a; f[q + 1] = (a + 2) & 7; f[q + 2] = w > 1 ? w - 1 : w; } f[q + 3] = flash;
  }
  end() {
    const n = this.n; this.m.count = n; this.m.visible = n > 0; if (!n) return; const u = (b, k) => { b.updateRange.offset = 0; b.updateRange.count = n * k; b.needsUpdate = true; };
    u(this.m.instanceMatrix, 16); if (this.c) u(this.m.instanceColor, 3); if (this.fa) u(this.fa, 4);
  }
}
