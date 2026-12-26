// The camera's eye: opaque world with MSAA, then everything you can see through,
// then bloom, exposure, filmic response, grade and edge smoothing.
import * as THREE from 'three';
import { Pass } from './fluid.js';
import { LIGHT } from './surface.js';

const COPY = 'uniform sampler2D t; in vec2 vU; out vec4 o; void main() { o = texture(t, vU); }';
const DOWN = `uniform sampler2D t; uniform vec2 px; uniform float first; in vec2 vU; out vec4 o;
void main() { vec3 a = texture(t, vU + px * vec2(-1, -1)).rgb, b = texture(t, vU + px * vec2(1, -1)).rgb, c = texture(t, vU + px * vec2(-1, 1)).rgb, d = texture(t, vU + px).rgb, e = texture(t, vU).rgb;
  if (first > .5) { a /= 1. + max(a.r, max(a.g, a.b)) * .5; b /= 1. + max(b.r, max(b.g, b.b)) * .5; c /= 1. + max(c.r, max(c.g, c.b)) * .5; d /= 1. + max(d.r, max(d.g, d.b)) * .5; e /= 1. + max(e.r, max(e.g, e.b)) * .5; }
  vec3 s = (a + b + c + d) * .19 + e * .24; if (first > .5) { float l = max(s.r, max(s.g, s.b)); s *= smoothstep(.55, 1.35, l); } o = vec4(s, 1.); }`;
const UP = `uniform sampler2D t, u; uniform vec2 px; in vec2 vU; out vec4 o;
void main() { vec3 s = vec3(0.); s += texture(t, vU + px * vec2(-1, 0)).rgb * 2. + texture(t, vU + px * vec2(1, 0)).rgb * 2. + texture(t, vU + px * vec2(0, 1)).rgb * 2. + texture(t, vU + px * vec2(0, -1)).rgb * 2.; s += texture(t, vU + px).rgb + texture(t, vU - px).rgb + texture(t, vU + px * vec2(1, -1)).rgb + texture(t, vU + px * vec2(-1, 1)).rgb + texture(t, vU).rgb * 4.; o = vec4(s / 16. * .86 + texture(u, vU).rgb, 1.); }`;
const FINAL = `uniform sampler2D t, tB; uniform vec2 px; uniform float uExp, uTime, uFlash, uBloom, uGloom, uSharp, uDim, uLift; uniform vec2 uRes; uniform vec4 uSpot[6]; uniform vec4 uHalf[2]; in vec2 vU; out vec4 o;
vec3 aces(vec3 v) { v = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777) * v; vec3 a = v * (v + .0245786) - .000090537, b = v * (.983729 * v + .4329510) + .238081; return clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * (a / b), 0., 1.); }
vec3 tone(vec3 c) { c *= uExp; c = aces(c * 1.28); float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, 1.10 - .35 * uGloom); return pow(max(c, 0.), vec3(1. / 2.2)); }
float L(vec3 c) { return dot(c, vec3(.299, .587, .114)); }
vec3 S(vec2 u) { return tone(texture(t, u).rgb); }
void main() { vec3 m = S(vU), n = S(vU + vec2(0, px.y)), s = S(vU - vec2(0, px.y)), e = S(vU + vec2(px.x, 0)), w = S(vU - vec2(px.x, 0)); float lm = L(m), ln = L(n), ls = L(s), le = L(e), lw = L(w), hi = max(lm, max(max(ln, ls), max(le, lw))), lo = min(lm, min(min(ln, ls), min(le, lw))); vec3 c = m;
  if (hi - lo > max(.045, hi * .11)) { vec2 d = vec2(ls - ln, le - lw); float k = 1. / max(length(d), 1e-4); d *= k; vec3 a = (S(vU + d.yx * px * .35 * vec2(1, 1)) + S(vU - d.yx * px * .35)) * .5; vec3 g = (n + s + e + w) * .25; c = mix(m, mix(a, g, .55), .62); }
  else c = clamp(m + (m * 4. - n - s - e - w) * uSharp, 0., 1.);
  vec3 b = texture(tB, vU).rgb * uBloom; c = 1. - (1. - c) * (1. - clamp(pow(b * uExp, vec3(1. / 2.2)) * .55, 0., 1.) * smoothstep(0., .02, L(b)));
  if (uDim > .002) { vec2 p = vU * uRes; float m = 0.; for (int i = 0; i < 6; i++) { vec4 s = uSpot[i]; if (s.z <= 0.) continue; vec4 h = uHalf[i / 3]; if (p.x < h.x || p.x > h.z || p.y < h.y || p.y > h.w) continue; vec2 k = abs(p - s.xy) - s.zw; float r = .055 * uRes.y, d = length(max(k + r, 0.)) + min(max(k.x + r, k.y + r), 0.) - r; m = max(m, 1. - smoothstep(-.2 * r, 1.5 * r, d)); } float g = uDim * (1. - m); c = mix(c, vec3(L(c)) * vec3(.86, .95, 1.06), g * .45) * (1. - mix(.54, .24, uLift) * g) * (1. + .45 * uLift * uDim * m); }
  vec2 q = vU - .5; c *= 1. - dot(q, q) * .42; c = mix(c, vec3(1., .97, .9), uFlash); c += (fract(sin(dot(gl_FragCoord.xy + uTime * 61., vec2(12.9898, 78.233))) * 43758.5453) - .5) * .012; o = vec4(c, 1.); }`;
const SKY =
  LIGHT +
  `uniform sampler2D tSky; uniform mat4 uInvVP; uniform vec3 uTintTop, uTintLow; uniform vec3 uVoid; uniform float uNight, uHaze; in vec2 vU; out vec4 o;
float h(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
void main() { vec4 a = uInvVP * vec4(vU * 2. - 1., 1., 1.), b = uInvVP * vec4(vU * 2. - 1., -1., 1.); vec3 d = normalize(a.xyz / a.w - b.xyz / b.w); vec2 e = eq(vec3(d.x, max(d.y, -.02), d.z)); vec3 c = texture(tSky, vec2((e.x - .28) / .44, 1. - (1. - e.y - .215) / .291)).rgb; c = c * c * 2.3; float k = smoothstep(.0, .5, d.y); c *= mix(uTintLow, uTintTop, k) * uSky; vec3 hz = env(normalize(vec3(d.x, .05, d.z)), .5) * uSky * uTintLow; c = mix(c, hz, exp(-max(d.y, 0.) * 14.) * uHaze);
  vec3 q = floor(d * 260.); float s = h(q); vec3 f = fract(d * 260.) - .5; c += uNight * step(.9965, s) * smoothstep(.25, .0, length(f)) * vec3(.8, .9, 1.) * smoothstep(.02, .3, d.y) * .9 * (.6 + .4 * sin(uTime * 2. + s * 900.)); c += uNight * vec3(.006, .011, .024); o = vec4(mix(c, uVoid, smoothstep(-.006, -.05, d.y)), 1.); }`;

export class Stage {
  constructor(canvas, shared, quality) {
    this.q = quality;
    const r = (this.r = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
      stencil: false,
    }));
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.autoClear = false;
    r.info.autoReset = false;
    this.shared = shared;
    this.anis = r.capabilities.getMaxAnisotropy();
    this.opaque = new THREE.Scene();
    this.glass = new THREE.Scene();
    this.opaque.matrixWorldAutoUpdate = this.glass.matrixWorldAutoUpdate = true;
    this.inv = { value: new THREE.Matrix4() };
    this.res = { value: new THREE.Vector2() };
    this.uScene = { value: null };
    this.uDepth = { value: null };
    const H = THREE.HalfFloatType,
      o = { type: H, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    // the solid world, smooth at its edges. Its depth stays on the card: turning four samples a pixel into
    // something a shader can read costs more than drawing the depth once more without them, into Z
    this.A = new THREE.WebGLRenderTarget(4, 4, { ...o, samples: quality.msaa, resolveDepthBuffer: false });
    this.Z = new THREE.WebGLRenderTarget(4, 4, {
      format: THREE.RedFormat,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthTexture: new THREE.DepthTexture(4, 4, THREE.FloatType),
    });
    this.B = new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: false });
    this.mips = Array.from({ length: 6 }, () =>
      [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: false })),
    );
    this.copy = new Pass(COPY, { t: { value: null } });
    this.down = new Pass(DOWN, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.up = new Pass(UP, { t: { value: null }, u: { value: null }, px: { value: new THREE.Vector2() } });
    this.fin = new Pass(FINAL, {
      t: { value: null },
      tB: { value: null },
      px: { value: new THREE.Vector2() },
      uExp: { value: 1 },
      uTime: shared.uTime,
      uFlash: { value: 0 },
      uBloom: { value: 0.9 },
      uGloom: { value: 0 },
      uSharp: { value: 0.1 },
      uDim: { value: 0 },
      uLift: { value: 0 },
      uRes: this.res,
      uSpot: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) },
      uHalf: { value: [new THREE.Vector4(), new THREE.Vector4()] },
    });
    this.sky = new Pass(SKY, {
      ...shared,
      tSky: { value: null },
      uInvVP: this.inv,
      uTintTop: { value: new THREE.Vector3(1, 1, 1) },
      uTintLow: { value: new THREE.Vector3(1, 1, 1) },
      uNight: { value: 0 },
      uHaze: { value: 0.35 },
    });
    // after everything solid, on the far end of the depth: only where there is nothing in front of it
    this.sky.q.renderOrder = 1000;
    this.sky.m.depthTest = true;
    this.sky.m.vertexShader = this.sky.m.vertexShader.replace('position.xy, 0., 1.', 'position.xy, 1., 1.');
    this.opaque.add(this.sky.q);
  }
  size(w, h, dpr) {
    this.r.setPixelRatio(1);
    const W = Math.max(2, Math.round(w * dpr)),
      H = Math.max(2, Math.round(h * dpr));
    this.dpr = dpr;
    if (W === this.W && H === this.H) return;
    this.W = W;
    this.H = H;
    this.r.setSize(W, H, false);
    this.A.setSize(W, H);
    this.Z.setSize(W, H);
    this.B.setSize(W, H);
    let a = W,
      b = H;
    for (const m of this.mips) {
      a = Math.max(2, a >> 1);
      b = Math.max(2, b >> 1);
      m.forEach((t) => t.setSize(a, b));
    }
    this.res.value.set(W, H);
    this.uScene.value = this.A.texture;
    this.uDepth.value = this.Z.depthTexture;
  }
  /** Compile every shader side by side and send every texture to the card before the first picture,
   *  so the page does not stand still for seconds while the browser does them one at a time. */
  async warm(passes, textures) {
    const cam = new THREE.PerspectiveCamera(),
      s = new THREE.Scene();
    for (const p of [this.copy, this.down, this.up, this.fin, ...passes]) s.add(p.q);
    const jobs = [];
    for (const x of [this.opaque, this.glass, s]) {
      this.r.setRenderTarget(this.A);
      jobs.push(this.r.compileAsync(x, cam));
      this.r.setRenderTarget(null);
    }
    for (const t of textures) {
      this.r.initTexture(t);
      await new Promise((r) => setTimeout(r));
    }
    await Promise.all(jobs);
    s.clear();
  }
  /** views: [{cam, x, y, w, h}], fractions of the picture from its lower left corner. */
  render(views, cull) {
    const r = this.r,
      { W, H, A, B, shared } = this;
    r.info.reset();
    const rect = (t, v) => {
      t.viewport.set(Math.round(v.x * W), Math.round(v.y * H), Math.round(v.w * W), Math.round(v.h * H));
      t.scissor.copy(t.viewport);
      t.scissorTest = views.length > 1;
    };
    const full = { x: 0, y: 0, w: 1, h: 1 };
    const use = (v) => {
      const c = v.cam;
      c.updateMatrixWorld();
      this.inv.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).invert();
      shared.uVp.value.set(v.x, v.y, v.w, v.h);
      shared.uCam.value.setFromMatrixPosition(c.matrixWorld);
      shared.uPx.value = 2 / (c.projectionMatrix.elements[5] * H * v.h);
    };
    const Z = this.Z;
    rect(Z, full);
    r.setRenderTarget(Z);
    r.clear(true, true, false);
    this.sky.q.visible = false;
    for (const v of views) {
      use(v);
      cull(v.cam, false);
      rect(Z, v);
      r.setRenderTarget(Z);
      r.render(this.opaque, v.cam);
    }
    this.sky.q.visible = true;
    rect(A, full);
    r.setRenderTarget(A);
    r.clear(true, true, false);
    for (const v of views) {
      use(v);
      cull(v.cam, true);
      rect(A, v);
      r.setRenderTarget(A);
      r.render(this.opaque, v.cam);
    }
    rect(A, full);
    rect(B, full);
    this.copy.u.t.value = A.texture;
    this.copy.run(r, B);
    for (const v of views) {
      use(v);
      cull(v.cam, true);
      rect(B, v);
      r.setRenderTarget(B);
      r.render(this.glass, v.cam);
    }
    rect(B, full);
    let src = B;
    const n = this.q.bloom;
    for (let i = 0; i < n; i++) {
      this.down.u.t.value = src.texture;
      this.down.u.px.value.set(1 / src.width, 1 / src.height);
      this.down.u.first.value = i ? 0 : 1;
      this.down.run(r, this.mips[i][0]);
      src = this.mips[i][0];
    }
    for (let i = n - 2; i >= 0; i--) {
      this.up.u.t.value = src.texture;
      this.up.u.u.value = this.mips[i][0].texture;
      this.up.u.px.value.set(1 / src.width, 1 / src.height);
      this.up.run(r, this.mips[i][1]);
      src = this.mips[i][1];
    }
    this.fin.u.t.value = B.texture;
    this.fin.u.tB.value = src.texture;
    this.fin.u.px.value.set(1 / W, 1 / H);
    this.fin.run(r, null);
  }
}
