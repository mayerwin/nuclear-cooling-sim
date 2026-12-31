// The melted fuel as it is seen: the drops of flip.js, laid over each other until they are one liquid. The section
// shader (fluid.js) reads the picture made here and gives it colour, crust and glow.
import * as THREE from 'three';
import { Flip, G } from './flip.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
  ss = (a, b, x) => ((x = clamp((x - a) / (b - a))), x * x * (3 - 2 * x)),
  W = G.nx * G.dx,
  H = G.ny * G.dx;

const V = `precision highp float; in vec3 position; in vec4 at; uniform vec4 uMw; out vec2 vQ; out vec4 vK;
float hh(float p) { return fract(sin(p * 12.9898) * 43758.5453); }
void main() { vQ = position.xy; float lone = step(at.w, 0.); vK = vec4(at.z, hh(float(gl_InstanceID)), abs(at.w), lone); vec2 q = (at.xy + position.xy * (.125 + .015 * lone) - uMw.xy) / uMw.zw; gl_Position = vec4(q * 2. - 1., 0., 1.); }`,
  F = `precision highp float; in vec2 vQ; in vec4 vK; out vec4 o;
void main() { float r = 1. - dot(vQ, vQ); if (r <= 0.) discard; float w = r * r * .125 * (1. + 2.2 * vK.w); o = w * vec4(1., vK.x, vK.y, vK.z); }`;

/** What the section shader needs to draw it. */
export const MELT = /* glsl */ `
uniform sampler2D tMelt; uniform vec4 uMw, uVes; uniform float uMeltOn; // the window; how far the steel is eaten, how far it sags, the hole, the pit in the concrete
float bow(float x) { return exp(-pow(abs(x) / 2.8, 4.)); }
float inY(float x, float e) { float q = min(1., abs(x) / 4.2); return 4.9 - 3.4 * sqrt(1. - q * q) - e * (uVes.x * .506 * exp(-x * x / 1.32) + uVes.y * bow(x)); }
float outY(float x, float e) { float q = min(1., abs(x) / 4.75); return 4.9 - 3.95 * sqrt(1. - q * q) - e * uVes.y * bow(x); }
vec3 fire(float t) { t = clamp(t, 0., 1.); vec3 a = vec3(.035, .012, .008), b = vec3(.55, .040, .005), c = vec3(2.0, .36, .028), d = vec3(2.7, .86, .075), e = vec3(3.3, 1.75, .42);
  return t < .28 ? mix(a, b, smoothstep(.05, .28, t)) : t < .52 ? mix(b, c, (t - .28) / .24) : t < .78 ? mix(c, d, (t - .52) / .26) : mix(d, e, (t - .78) / .22); }
vec3 halo(vec2 q) { vec3 s = vec3(0.); for (int i = 0; i < 4; i++) { float l = 3. + float(i); vec2 e = exp2(l) * .5 / vec2(textureSize(tMelt, 0)); for (int k = 0; k < 4; k++) { vec4 m = textureLod(tMelt, q + e * vec2(k & 1, k >> 1) * 2. - e, l); s += fire(m.g / max(m.r, .02)) * min(m.r, 1.) * (.060 - .008 * float(i)); } } return s * .55; }
/** The melt itself at the place x from the axis, y high: colour and cover. */
vec4 molten(vec2 a, float px, float wet, vec3 amb) {
  vec2 q = (a - uMw.xy) / uMw.zw; vec4 m = textureLod(tMelt, q, 0.); const float edge = .30;
  if (m.r < edge * .7) return vec4(0.);
  float gx = textureLod(tMelt, q + vec2(.03 / uMw.z, 0.), 0.).r - textureLod(tMelt, q - vec2(.03 / uMw.z, 0.), 0.).r, gy = textureLod(tMelt, q + vec2(0., .03 / uMw.w), 0.).r - textureLod(tMelt, q - vec2(0., .03 / uMw.w), 0.).r;
  float cover = smoothstep(edge - max(px * length(vec2(gx, gy)) / .06, .02), edge, m.r); if (cover <= 0.) return vec4(0.);
  float t = m.g / m.r, tone = m.b / m.r, sp = m.a / m.r, body = smoothstep(edge, .95, m.r), still = smoothstep(1.4, .25, sp);
  vec2 w = a + .22 * vec2(no(a * 1.7 + uTime * .13), no(a * 1.7 + 9. - uTime * .11));
  float n = no(w * 2.6 + vec2(0., uTime * .16)) * .6 + no(w * 6.1 - uTime * .21) * .4, fine = no(w * 14. + uTime * .3), roll = smoothstep(.28, .72, n);
  float h = t * (.50 + .36 * roll + .20 * (tone - .5) + .07 * fine) + .16 * (1. - still) - .22 * (1. - body) * still;
  vec3 c = fire(h);
  // where it lies still and cools it wears a dark skin, torn into plates, with the heat in the cracks
  float skin = smoothstep(.76, .48, t + .30 * (n - .5)) * still, r1 = abs(no(w * 2.1 + 3.) * .64 + no(w * 4.9 + 5.) * .36 - .5), crack = smoothstep(.050, .006, r1);
  vec3 slag = (vec3(.115, .098, .088) + .09 * fine + .05 * n) * (amb + .10) + fire(t * .55) * .5; c = mix(c, mix(slag, fire(t + .24), crack), skin * .92);
  // a bulging liquid: light from the lamps on its upper side
  c += amb * .16 * max(0., -gy) * (1. - body) * (.4 + .6 * skin);
  c = mix(c, slag * .8 + fire(t + .10) * crack * .8, wet * .55); return vec4(c, cover); }
`;

export class Melt {
  constructor(renderer, section, fine = 1) {
    this.r = renderer;
    this.u = section;
    this.liquid = new Flip();
    const s = 50 * fine;
    this.rt = new THREE.WebGLRenderTarget(Math.round(W * s), Math.round(H * s), {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      generateMipmaps: true,
      depthBuffer: false,
    });
    const g = (this.g = new THREE.InstancedBufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(this.liquid.max * 4), 4);
    this.at.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('at', this.at);
    const win = { value: new THREE.Vector4(G.x0, G.y0, W, H) };
    this.mesh = new THREE.Mesh(
      g,
      new THREE.RawShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader: V,
        fragmentShader: F,
        uniforms: { uMw: win },
        depthTest: false,
        depthWrite: false,
        transparent: true,
        side: THREE.DoubleSide,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
      }),
    );
    this.mesh.frustumCulled = false;
    this.cam = new THREE.Camera();
    section.tMelt = { value: this.rt.texture };
    section.uMw = win;
    section.uVes = { value: new THREE.Vector4() };
    section.uMeltOn = { value: 0 };
    this.now = true;
  }
  /** s: the model's state; lev: how high the water stands in the vessel; dt 0 while the clock stands still. */
  frame(s, lev, dt, seen, apart) {
    const on = s.melt > 0.002 && !apart;
    this.u.uMeltOn.value = on ? 1 : 0;
    if (!on) {
      this.liquid.n = 0;
      this.liquid.owed = 0;
      this.now = true;
      return;
    }
    if (!seen && !this.now) return;
    const L = this.liquid,
      out = s.corium * s.melt,
      eaten = s.breach ? 1 : ss(650, 1040, s.tWall),
      hot = clamp(0.25 + s.glow * 0.85) * (1 - 0.36 * ss(0, 0.08, s.pit)), // hours later a crust has grown on it
      // under water the skin goes dark, inside it stays hot for long
      heat = (x, y) => hot * (lev > y && y > 1 ? 0.5 : 1);
    if (dt > 0 || this.now)
      L.run(
        dt || 1 / 60,
        {
          m: s.melt,
          low: s.slump,
          out,
          breach: s.breach > 0,
          eaten,
          sag: 0.1 * (s.breach ? 1 : ss(780, 1060, s.tWall)),
          pit: Math.min(2.4, s.pit),
        },
        heat,
        this.now,
      );
    else return;
    this.now = false;
    this.u.uVes.value.set(L.eaten, L.sag, L.edge || 0, L.pit);
    const a = this.at.array;
    for (let i = 0; i < L.n; i++) {
      const x = L.p[2 * i],
        y = L.p[2 * i + 1],
        c = (((y - G.y0) / G.dx) | 0) * G.nx + (((x - G.x0) / G.dx) | 0),
        sp = Math.min(9, Math.hypot(L.v[2 * i], L.v[2 * i + 1])) + 0.001;
      a[4 * i] = x;
      a[4 * i + 1] = y;
      a[4 * i + 2] = L.t[i];
      a[4 * i + 3] = L.dens[c] < 1.5 ? -sp : sp; // alone, a drop is drawn larger, or it is not seen
    }
    this.at.needsUpdate = true;
    this.g.instanceCount = L.n;
    const r = this.r,
      was = r.getRenderTarget(),
      auto = r.autoClear;
    r.autoClear = false;
    r.setRenderTarget(this.rt);
    r.getClearColor(COL);
    const al = r.getClearAlpha();
    r.setClearColor(0, 0);
    r.clear(true, false, false);
    r.setClearColor(COL, al);
    r.render(this.mesh, this.cam);
    r.setRenderTarget(was);
    r.autoClear = auto;
  }
}
const COL = new THREE.Color();
