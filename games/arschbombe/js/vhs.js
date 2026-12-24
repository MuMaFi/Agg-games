// Leichter VHS-Look, nur Farbe: Farben laufen seitlich etwas aus, Helles glüht weich, Schatten werden violett, Lichter warm.
// Keine Streifen, kein Rauschen, kein Wackeln. Das fertige Bild wird kopiert und einmal eingefärbt darübergelegt.
const VHS = {
  u: { b: { value: null }, p: { value: new THREE.Vector2() } }, g: new THREE.Vector2(), n: new THREE.Vector2(), s: new THREE.Scene(), c: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
  bauen() {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.u, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: 'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `varying vec2 q;uniform sampler2D b;uniform vec2 p;
        const vec3 L=vec3(.299,.587,.114);
        void main(){
          vec3 m=texture2D(b,q).rgb;
          vec3 f=(texture2D(b,q+vec2(-3.6,0.)*p).rgb+texture2D(b,q+vec2(-1.6,0.)*p).rgb+m+texture2D(b,q+vec2(1.2,0.)*p).rgb)*.25;
          vec3 w=(texture2D(b,q+vec2(3.,3.)*p).rgb+texture2D(b,q+vec2(-3.,3.)*p).rgb+texture2D(b,q+vec2(3.,-3.)*p).rgb+texture2D(b,q+vec2(-3.,-3.)*p).rgb)*.25;
          float y=mix(dot(m,L),dot(w,L),.16);
          vec3 c=y+(mix(m,f,.75)-dot(mix(m,f,.75),L))*1.24;
          c+=max(w-.6,0.)*.3*(1.-c);
          c=mix(vec3(.06,.035,.095),vec3(1.,.98,.94),clamp(c,0.,1.));
          vec2 v=q-.5;c*=1.-dot(v,v)*.2;
          gl_FragColor=vec4(c,1.);
        }` })); m.frustumCulled = false; this.s.add(m);
  },
  zeig() {
    if (this.aus || (SAVE.opt.vhs ?? 1) === 0) return; if (!this.s.children.length) this.bauen(); renderer.getDrawingBufferSize(this.g);
    if (!this.u.b.value || !this.n.equals(this.g)) { this.u.b.value?.dispose(); const t = this.u.b.value = new THREE.FramebufferTexture(this.g.x, this.g.y); t.minFilter = t.magFilter = THREE.LinearFilter; this.n.copy(this.g); }
    const k = Math.max(1, this.g.y / 480); this.u.p.value.set(k / this.g.x, k / this.g.y); renderer.copyFramebufferToTexture(this.o || (this.o = new THREE.Vector2()), this.u.b.value); const a = renderer.autoClear; renderer.autoClear = false; renderer.render(this.s, this.c); renderer.autoClear = a;
  }
};
