// The sea: a shallow-water solver on the GPU over the site's own height map, so
// a wave that comes in from the horizon climbs the quay, goes round the
// buildings, pours over the wall and drains away again.
import * as THREE from 'three';
import { Pass } from './fluid.js';
import { LIGHT } from './surface.js';

export const SEA = { x0: -150, z0: -80, w: 300, d: 80, nx: 400, nz: 108, level: -5 };
const DEF = `const vec4 W = vec4(${SEA.x0}., ${SEA.z0}., ${SEA.w}., ${SEA.d}.); const vec2 NN = vec2(${SEA.nx}., ${SEA.nz}.); const vec2 DX = vec2(${(SEA.w / SEA.nx).toFixed(4)}, ${(SEA.d / SEA.nz).toFixed(4)}); const float W_L = ${SEA.level}.;`;
const COMMON =
  DEF +
  'uniform sampler2D tS, tBed; uniform float uDt, uWave; in vec2 vU; out vec4 o; vec4 S(ivec2 c) { return texelFetch(tS, clamp(c, ivec2(0), ivec2(NN) - 1), 0); } float B(ivec2 c) { return texelFetch(tBed, clamp(c, ivec2(0), ivec2(NN) - 1), 0).r; }';
// state: surface height, velocity towards +x at the right face, velocity towards +z at the near face, foam
const VEL =
  COMMON +
  `void main() { ivec2 c = ivec2(gl_FragCoord.xy); vec4 s = S(c); float b = B(c), h = max(s.r - b, 0.); vec2 v = vec2((s.g + S(c - ivec2(1, 0)).g) * .5, (s.b + S(c - ivec2(0, 1)).b) * .5); vec2 back = vU - v * uDt / W.zw; vec4 a = texture(tS, back); vec2 n = mix(s.gb, a.gb, .92);
  ivec2 r = c + ivec2(1, 0), t = c + ivec2(0, 1); vec4 sr = S(r), st = S(t); float br = B(r), bt = B(t); float hr = max(sr.r - br, 0.), ht = max(st.r - bt, 0.);
  n.x -= 9.81 * uDt / DX.x * (sr.r - s.r); n.y -= 9.81 * uDt / DX.y * (st.r - s.r);
  if ((h < .02 && s.r < sr.r + .0 && hr < .02) || (hr < .02 && br > s.r) || (h < .02 && b > sr.r)) n.x = 0.; if ((h < .02 && ht < .02) || (ht < .02 && bt > s.r) || (h < .02 && b > st.r)) n.y = 0.; if (c.x == int(NN.x) - 1) n.x = 0.; if (c.y == int(NN.y) - 1) n.y = b < 2. && abs(vU.x * W.z + W.x) < 15. ? (s.r - max(b, W_L)) * sqrt(9.81 / max(h, 1.)) : 0.; // the channel goes on beyond the cut: what arrives leaves
  float hm = max(max(h, hr), .1); n *= 1. - uDt * (.012 + .10 / hm); n = clamp(n, -.30 * DX / uDt, .30 * DX / uDt); o = vec4(s.r, n, s.a); }`;
const HGT =
  COMMON +
  `void main() { ivec2 c = ivec2(gl_FragCoord.xy); vec4 s = S(c); float b = B(c), h = max(s.r - b, 0.); vec4 l = S(c - ivec2(1, 0)), d = S(c - ivec2(0, 1)); float hl = max(l.r - B(c - ivec2(1, 0)), 0.), hd = max(d.r - B(c - ivec2(0, 1)), 0.), hr = max(S(c + ivec2(1, 0)).r - B(c + ivec2(1, 0)), 0.), ht = max(S(c + ivec2(0, 1)).r - B(c + ivec2(0, 1)), 0.);
  float ul = c.x == 0 ? 0. : l.g, ud = d.b; float fr = s.g * (s.g > 0. ? h : hr), fl = ul * (ul > 0. ? hl : h), ft = s.b * (s.b > 0. ? h : ht), fd = ud * (ud > 0. ? hd : h); float nh = max(h - uDt * ((fr - fl) / DX.x + (ft - fd) / DX.y), 0.); if (!(nh < 60.)) nh = 0.;
  if (c.y == 0) nh = max(${SEA.level}. + uWave - b, 0.); float eta = b + nh; float sp = length(vec2(s.g + ul, s.b + ud)) * .5, slope = abs((hl > .05 ? l.r : s.r) - (hr > .05 ? S(c + ivec2(1, 0)).r : s.r)) + abs((hd > .05 ? d.r : s.r) - (ht > .05 ? S(c + ivec2(0, 1)).r : s.r)); float f = s.a * (1. - uDt * .28); vec4 adv = texture(tS, vU - vec2(s.g, s.b) * uDt / W.zw); f = max(f, adv.a * (1. - uDt * .25)); f += uDt * (smoothstep(3.2, 9., sp) * 1.6 + smoothstep(.7, 2.4, slope) * step(.05, nh) * 1.4); if (nh < .01) { eta = b; f *= .9; } o = vec4(eta, s.g, s.b, min(f, 1.)); }`;

const NOISE = `float hh(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 nd(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6. - 15.) + 10.), du = 30. * f * f * (f * (f - 2.) + 1.); float a = hh(i), b = hh(i + vec2(1, 0)), c = hh(i + vec2(0, 1)), d = hh(i + vec2(1, 1)); return vec3(a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y, du * (vec2(b - a, c - a) + (a - b - c + d) * u.yx)); }`;
const SV =
  DEF +
  `uniform sampler2D tS, tBed; uniform float uFar, uTime, uFarA, uFarT; out vec3 vP; out vec4 vS; out float vW; void main() { vec3 p = position; vW = 1.; vec2 uv = (p.xz - W.xy) / W.zw; vS = vec4(0.); if (uFar < .5) { float b = textureLod(tBed, uv, 0.).r; vec2 e = 1. / NN; vec4 s = vec4(0.); float wn = 0., wd = 0., b0 = 1e5; ivec2 c0 = ivec2(floor(uv * NN - .5 + .01)); for (int i = 0; i < 4; i++) { ivec2 c = clamp(c0 + ivec2(i & 1, i >> 1), ivec2(0), ivec2(NN) - 1); b0 = min(b0, texelFetch(tBed, c, 0).r); } for (int i = 0; i < 4; i++) { ivec2 c = clamp(c0 + ivec2(i & 1, i >> 1), ivec2(0), ivec2(NN) - 1); vec4 t = texelFetch(tS, c, 0); float g = texelFetch(tBed, c, 0).r, h = t.r - g; if (h > .03 && g < b0 + 6.) { s += t; wn += 1.; wd += h; } } if (wn > 0.) { s /= wn; { float lo = 1e5, hi = -1e5, sum = s.r * 2., m = 2.; for (int i = -3; i <= 3; i++) for (int j = -3; j <= 3; j++) { ivec2 q = clamp(c0 + ivec2(i, j), ivec2(0), ivec2(NN) - 1); vec4 t = texelFetch(tS, q, 0); float g = texelFetch(tBed, q, 0).r; if (t.r - g < .03 || g > b0 + 6.) continue; float w = exp(-float(i * i + j * j) * .11); lo = min(lo, t.r); hi = max(hi, t.r); sum += t.r * w; m += w; } s.r = mix(s.r, sum / m, smoothstep(1.2, 4., hi - lo)); } vS = vec4(wd * .25, s.gb, s.a); } else { vW = 0.; float n = 0., y = 0., dd = 0.; for (int i = -2; i <= 3; i++) for (int j = -2; j <= 3; j++) { ivec2 q = clamp(c0 + ivec2(i, j), ivec2(0), ivec2(NN) - 1); vec4 t = texelFetch(tS, q, 0); float h = t.r - texelFetch(tBed, q, 0).r; if (h > .03) { vec2 k = vec2(i, j) - .5; float w = 1. / dot(k, k); n += w; y += t.r * w; dd = max(dd, h); } } if (n > 0.) { vW = 1.; s.r = y / n; vS = vec4(dd, 0., 0., 0.); if (b - s.r < .4) s.r = min(s.r, b - .02); } } p.y = s.r - .01; } else { p.y = ${SEA.level}.; float q = p.z + ${-SEA.z0}. - 24. * uFarT; float a = uFarA * exp(-pow(q / (q > 0. ? 16. : 60.), 2.)); p.y += a; vS = vec4(20., 0., 0., smoothstep(-6., 10., q) * smoothstep(26., 12., q) * smoothstep(1., 8., uFarA)); }
  vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`;
const SF =
  'precision highp float; precision highp sampler2D;\n' +
  LIGHT +
  NOISE +
  DEF +
  `uniform sampler2D tS, tBed, tScene, tDepth; uniform mat4 uInvVP; uniform vec4 uVp; uniform vec2 uRes; uniform float uFar, uMuddy; uniform vec4 uClip; uniform vec3 uLampA; in vec3 vP; in vec4 vS; in float vW; out vec4 o;
void main() { if (uFar < .5 && (vW < .98 || vS.x < .035)) discard; if (vP.z > min(uClip.x, 0.)) discard; vec3 nn = normalize(cross(dFdx(vP), dFdy(vP))); float steep = length(nn.xz) / max(abs(nn.y), 1e-4); if (uFar < .5 && (steep > 9. || texture(tBed, (vP.xz - W.xy) / W.zw).r > 20.)) discard; steep = smoothstep(.45, 1.6, steep); vec2 uv = gl_FragCoord.xy / uRes; float zs = texture(tDepth, uv).r; if (zs < gl_FragCoord.z - 2e-7) discard; vec3 V = cameraPosition - vP; float dist = length(V); V /= dist;
  vec2 g = vec2(0.); if (uFar < .5) { vec2 u = (vP.xz - W.xy) / W.zw, e = 1. / NN; g = vec2(texture(tS, u + vec2(e.x, 0)).r - texture(tS, u - vec2(e.x, 0)).r, texture(tS, u + vec2(0, e.y)).r - texture(tS, u - vec2(0, e.y)).r) / (2. * DX); vec4 bb = vec4(texture(tBed, u + vec2(e.x, 0)).r, texture(tBed, u - vec2(e.x, 0)).r, texture(tBed, u + vec2(0, e.y)).r, texture(tBed, u - vec2(0, e.y)).r); g = clamp(g, -1.2, 1.2) * (1. - smoothstep(1.2, 3.5, max(max(bb.x, bb.y), max(bb.z, bb.w)) - min(min(bb.x, bb.y), min(bb.z, bb.w)))); if (vS.x < .6) g *= smoothstep(.03, .6, vS.x); }
  vec2 p = vP.xz + vec2(.6, 1.) * vP.y * steep; float t = uTime; float fade = 1. / (1. + dist * .0045); vec2 w = vec2(0.); float a = .115; vec2 q = p * .11; mat2 m = mat2(.8, -.6, .6, .8); for (int i = 0; i < 5; i++) { vec3 n = nd(q + vec2(t * .22, -t * .31) * (1. + float(i) * .28)); w += (n.yz) * a * m; q = m * q * 2.03; a *= .80; } w *= .62 * fade; vec2 fl = vS.yz; w *= 1. + min(length(fl) * .12, .8);
  vec3 N = normalize(vec3(-g.x - w.x, 1., -g.y - w.y)); float nv = max(dot(N, V), .02), F = .02 + .98 * pow(1. - nv, 5.); F = mix(F, .02 + .55 * pow(1. - nv, 3.), smoothstep(200., 2500., dist) * .5); vec3 R = reflect(-V, N); R.y = abs(R.y) + .02; vec3 sky = env(R, .10 + .25 * (1. - fade)) * uSky * vec3(.80, .90, 1.);
  vec2 off = N.xz * vec2(1., -1.) * .035 * clamp(vS.x, 0., 2.) * 60. / dist; float z2 = texture(tDepth, uv + off).r; if (z2 < gl_FragCoord.z) { off = vec2(0.); z2 = zs; } vec4 b = uInvVP * vec4((uv + off - uVp.xy) / uVp.zw * 2. - 1., z2 * 2. - 1., 1.); float L = min(length(b.xyz / b.w - vP), 80.); vec3 bg = texture(tScene, uv + off).rgb;
  vec3 sig = mix(vec3(.30, .085, .062), vec3(.55, .60, .75), uMuddy); vec3 deep = mix(vec3(.012, .105, .135), vec3(.16, .145, .105), uMuddy) * dot(uDay, vec3(.36)) * 1.15; vec3 c = bg * exp(-sig * L) + deep * (1. - exp(-sig * L * 1.1));
  c += vec3(.02, .16, .15) * dot(uDay, vec3(.33)) * pow(max(g.x * -.3 + length(g) * .7, 0.), 1.4) * .9; vec3 H = normalize(V + uSunDir); float gl = pow(max(dot(N, H), 0.), 420.) * 9. + pow(max(dot(N, H), 0.), 60.) * .10; c = mix(c, sky, F) + uDay * gl * .55;
  vec3 fn = nd(p * 1.7 + fl * -.2 * t * .0 + t * .35); vec3 fn2 = nd(p * 5.3 - t * .5); vec3 fn3 = nd(p * 14. + vec2(t * .7, -t)); float tx = fn.x * .46 + fn2.x * .32 + fn3.x * .22, cov = min(vS.w * 1.15, .94) * (1. - .5 * steep), fo = smoothstep(1. - cov, 1.25 - cov, tx * 1.12 + .04); if (uFar < .5) { float sh = smoothstep(.55, .05, vS.x) * step(.05, vS.x) * .55; fo = max(fo, sh * smoothstep(.45, .75, fn.x * .6 + fn2.x * .5)); } vec3 Nf = normalize(vec3(-g.x - fn.y * .16 - fn2.y * .12, 1., -g.y - fn.z * .16 - fn2.z * .12)); c = mix(c, vec3(.80, .87, .89) * (uDay * (.20 + .40 * max(dot(Nf, uSunDir), 0.) / max(uSunDir.y, .2)) * (.72 + .5 * tx) + .02), min(fo, 1.) * .9);
  float hz = 1. - exp(-max(dist - 260., 0.) * .00042); c = mix(c, env(normalize(vec3(-V.x, .045, -V.z)), .5) * uSky, clamp(hz, 0., .93)); o = vec4(c, smoothstep(.03, .10, vS.x)); }`;

export class Sea {
  constructor(renderer, scene, shared, stage) {
    this.r = renderer;
    const T = THREE.FloatType,
      o = { type: T, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    this.s = [0, 1].map(() => new THREE.WebGLRenderTarget(SEA.nx, SEA.nz, o));
    this.bed = new THREE.WebGLRenderTarget(SEA.nx, SEA.nz, { ...o, depthBuffer: true, minFilter: THREE.LinearFilter });
    this.k = 0;
    this.dt = { value: 0.02 };
    this.wave = { value: 0 };
    const u = { tS: { value: null }, tBed: { value: this.bed.texture }, uDt: this.dt, uWave: this.wave };
    this.vel = new Pass(VEL, { ...u, tS: { value: null } });
    this.hgt = new Pass(HGT, { ...u, tS: { value: null } });
    this.tex = { value: this.s[0].texture };
    this.init = new Pass(
      DEF +
        `uniform sampler2D tBed; in vec2 vU; out vec4 o; void main() { o = vec4(max(texture(tBed, vU).r, ${SEA.level}.), 0., 0., 0.); }`,
      { tBed: { value: this.bed.texture } },
    );
    this.farA = { value: 0 };
    this.farT = { value: 0 };
    this.muddy = { value: 0 };
    const mk = (far) =>
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader: SV,
        fragmentShader: SF,
        uniforms: {
          ...shared,
          tS: this.tex,
          tBed: { value: this.bed.texture },
          tScene: stage.uScene,
          tDepth: stage.uDepth,
          uInvVP: stage.inv,
          uRes: stage.res,
          uFar: { value: far },
          uFarA: this.farA,
          uFarT: this.farT,
          uMuddy: this.muddy,
          uLampA: { value: new THREE.Vector3() },
        },
        transparent: true,
        depthTest: false,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
    const near = new THREE.PlaneGeometry(SEA.w, SEA.d, SEA.nx * 1, SEA.nz * 1);
    near.rotateX(-Math.PI / 2);
    near.translate(0, 0, SEA.z0 + SEA.d / 2);
    this.near = new THREE.Mesh(near, mk(0));
    this.near.frustumCulled = false;
    this.near.renderOrder = 2;
    // the far sea: strips that thicken towards the horizon, and the two sides of the near one
    const P = [],
      I = [];
    const zs = [SEA.z0];
    for (let i = 1; i <= 90; i++) zs.push(SEA.z0 - 4 * i - Math.pow(i / 90, 6) * 8600);
    const xs = [-9000, -4000, -1800, -800, -400, -150, 0, 150, 400, 800, 1800, 4000, 9000];
    for (const z of zs) for (const x of xs) P.push(x, 0, z);
    const n = xs.length;
    for (let j = 0; j < zs.length - 1; j++)
      for (let i = 0; i < n - 1; i++) {
        const a = j * n + i;
        I.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setIndex(I);
    this.far = new THREE.Mesh(g, mk(1));
    this.far.frustumCulled = false;
    this.far.renderOrder = 1;
    scene.add(this.far, this.near);
    this.t = -1;
    // flood water where the world is cut: the face of it, from the ground to the surface
    const fc = new THREE.PlaneGeometry(SEA.w, 1, 800, 1);
    this.face = new THREE.Mesh(
      fc,
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          ...shared,
          tS: this.tex,
          tBed: { value: this.bed.texture },
          tScene: stage.uScene,
          tDepth: stage.uDepth,
          uRes: stage.res,
          uMuddy: this.muddy,
        },
        vertexShader:
          DEF +
          'uniform sampler2D tS, tBed; out vec3 vP; out float vH, vT, vF; void main() { vec2 u = (vec2(position.x, -.4) - W.xy) / W.zw; vec4 s = textureLod(tS, u, 0.); float b = textureLod(tBed, u, 0.).r; bool ch = abs(position.x) < 12.9; if (ch) b = 4.; else if (b < 20. && abs(position.x) < 15.5) s.r = min(s.r, textureLod(tS, (vec2(sign(position.x) * 11.5, -.4) - W.xy) / W.zw, 0.).r + .5); vH = b > 20. ? 0. : s.r - b; vT = s.r; vF = ch ? 1. : 0.; vP = vec3(position.x, position.y > 0. ? max(s.r, b) : b - .1, -.03); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }',
        fragmentShader:
          'precision highp float; precision highp sampler2D;' +
          LIGHT +
          NOISE +
          'uniform sampler2D tScene, tDepth; uniform vec2 uRes; uniform float uMuddy; in vec3 vP; in float vH, vT, vF; out vec4 o; void main() { if (vH < .06) discard; vec2 uv = gl_FragCoord.xy / uRes; if (texture(tDepth, uv).r < gl_FragCoord.z - 1e-6) discard; float d = vT - vP.y; vec2 w = nd(vP.xy * .9 + vec2(uTime * .9, uTime * .3)).yz; vec3 bg = texture(tScene, uv + w * .004).rgb, c = mix(mix(vec3(.012, .105, .135), vec3(.016, .175, .27), vF), vec3(.13, .125, .095), uMuddy * (1. - .8 * vF)) * dot(uDay, vec3(.36)) * (1.5 - .06 * min(d, 14.)) * (1. + .25 * w.x); float f = smoothstep(.55, .0, d) * smoothstep(.2, .7, nd(vP.xy * vec2(1.7, 3.) + uTime * .8).x); c = mix(mix(c, bg * vec3(.5, .62, .64), .18), vec3(.8, .86, .88) * uDay * .6, f * .8); o = vec4(c, smoothstep(.06, .25, vH) * mix(1., smoothstep(4., 9., vP.y), vF)); }',
      }),
    );
    this.face.frustumCulled = false;
    this.face.renderOrder = 9;
    scene.add(this.face);
  }
  /** Take the ground's height straight from the loaded world, looking down. */
  survey(meshes) {
    const s = new THREE.Scene(),
      m = new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader:
          'out float y; void main() { vec4 w = modelMatrix * vec4(position.xyz, 1.); y = w.y; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: 'in float y; out vec4 o; void main() { o = vec4(y, 0., 0., 1.); }',
        side: THREE.DoubleSide,
      });
    const back = [];
    for (const q of meshes) {
      back.push([q, q.parent]);
      s.add(q);
    }
    s.overrideMaterial = m;
    const c = new THREE.OrthographicCamera(SEA.x0, SEA.x0 + SEA.w, 0, -SEA.d, 1, 200); // rows run from far (z0) to the cut (0)
    c.position.set(0, 120, SEA.z0);
    c.up.set(0, 0, 1);
    c.left = SEA.x0;
    c.right = SEA.x0 + SEA.w;
    c.top = SEA.d;
    c.bottom = 0;
    c.lookAt(0, 0, SEA.z0);
    c.scale.x = -1;
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    const cc = new THREE.Color();
    this.r.getClearColor(cc);
    this.r.setRenderTarget(this.bed);
    this.r.setClearColor(new THREE.Color(-16, 0, 0), 1);
    this.r.clear(true, true, false);
    this.r.render(s, c);
    this.r.setClearColor(cc);
    for (const [q, p] of back) p.add(q);
    m.dispose();
    this.reset();
  }
  reset() {
    for (const t of this.s) this.init.run(this.r, t);
    this.t = -1;
    this.r.setRenderTarget(null);
  }
  /** waveT: seconds since the wave was launched far out (-1: calm); height in metres. */
  step(dt, waveT, height) {
    if (!(dt > 0)) return;
    const calm = 0.05 * Math.sin(performance.now() * 0.0009);
    let w = calm;
    const arrive = 8;
    this.farA.value = 0;
    if (waveT >= 0 && waveT < 90) {
      const q = waveT - arrive;
      this.farT.value = q * 1.7;
      this.farA.value = height * 0.75 * Math.min(1, waveT / 3) * (q > 12 ? Math.max(0, 1 - (q - 12) / 8) : 1);
      w +=
        height * (q < 0 ? Math.exp(-Math.pow(q / 1.3, 2)) : q < 12 ? 1 : Math.exp(-Math.pow((q - 12) / 6, 2))) -
        2.6 * Math.exp(-Math.pow((q + 4.5) / 2, 2)) -
        (q > 20 ? 1.5 * Math.exp(-Math.pow((q - 32) / 9, 2)) : 0);
      this.muddy.value = Math.min(1, Math.max(this.muddy.value, (q - 1) / 10)) * 0.8;
    } else this.muddy.value *= 0.995;
    this.wave.value = w;
    // 25 m of water carry a wave across a cell in 0.05 s: longer steps than a third of that blow up
    const n = Math.max(1, Math.min(8, Math.ceil(dt / 0.0168)));
    this.dt.value = Math.min(dt / n, 0.0168);
    for (let i = 0; i < n; i++) {
      const a = this.s[this.k],
        b = this.s[1 - this.k];
      this.vel.u.tS.value = a.texture;
      this.vel.run(this.r, b);
      this.hgt.u.tS.value = b.texture;
      this.hgt.run(this.r, a);
    }
    this.tex.value = this.s[this.k].texture;
    this.r.setRenderTarget(null);
  }
}
