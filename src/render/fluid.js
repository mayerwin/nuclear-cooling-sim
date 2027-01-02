// One plane, one field. All the water, steam and air of a station lives in a
// single 2-D field on the cut: velocities are sums of solved basis flows scaled
// by the model's mass flows, a detail dye is carried by them on the GPU, and one
// shader turns depth, temperature and dye into water you look INTO.
import * as THREE from 'three';
import { LIGHT } from './surface.js';
import { RIP } from './breaks.js';
import { MELT } from './melt.js';

export const R = {
  primary: 1,
  sgwater: 2,
  steam: 3,
  condenser: 4,
  sea: 5,
  store: 6,
  ctmt: 7,
  air: 8,
  roof: 9,
  cellar: 10,
  feed: 11,
  poolup: 12,
  pooldown: 13,
  drain: 14,
  inject: 15,
  gutter: 16,
  spout: 17,
  spray: 18,
  press: 19,
  pressline: 20,
  vent: 21,
  hall: 22,
  fill: 23,
  rod: 24,
  ctvent: 25,
  auxsteam: 26,
  auxwater: 27,
};
const NR = 28;
const FS = 'in vec3 position; out vec2 vU; void main() { vU = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
const tri = new THREE.BufferGeometry();
tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));

export class Pass {
  constructor(frag, uniforms, defines = {}) {
    this.m = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: FS,
      fragmentShader: 'precision highp float; precision highp int; precision highp sampler2D;\n' + frag,
      uniforms,
      defines,
      depthTest: false,
      depthWrite: false,
    });
    this.q = new THREE.Mesh(tri, this.m);
    this.q.frustumCulled = false;
    this.cam = new THREE.Camera();
    this.u = uniforms;
  }
  run(r, target) {
    r.setRenderTarget(target);
    r.render(this.q, this.cam);
  }
}

const FIELD = /* glsl */ `
uniform sampler2D tA, tB, tM, tR; uniform vec4 uR0[${NR}]; uniform vec4 uR1[${NR}]; uniform vec4 uQ; uniform vec4 uScale; uniform vec4 uWin; uniform float uFork, uQuench; // u0,y0,w,h
int region(vec2 f) { return int(texture(tR, f).r * 255. + .5); }
// how far along its way the water is: read between the cells of its own region only, or a line stands where two meet
float warm(vec2 f, int r) { ivec2 n = textureSize(tM, 0); vec2 q = f * vec2(n) - .5, w = fract(q); float a = 0., b = 0.;
  for (int i = 0; i < 4; i++) { ivec2 e = ivec2(i & 1, i >> 1), c = clamp(ivec2(floor(q)) + e, ivec2(0), n - 1); float k = (e.x > 0 ? w.x : 1. - w.x) * (e.y > 0 ? w.y : 1. - w.y); if (int(texelFetch(tR, c, 0).r * 255. + .5) == r) { a += k * texelFetch(tM, c, 0).b; b += k; } }
  return b > 0. ? a / b : texture(tM, f).b; }
// how high the water stands in region r at x: sea water inside a pipe is not at the level of the sea
// (the pipes start in the quay wall, well below it)
bool inlet(int r, vec2 p) { return r == 5 && p.x < (p.y > -5.8 ? 14. : 12.65); }
float level(int r, vec2 p) { return r == 5 && !inlet(r, p) ? uR1[5].z : uR0[r].x; }
bool gasOf(int r) { return r == 3 || r == 8 || r == 21 || r == 25 || r == 26; } // no water ever stands in these
vec2 dec(vec2 a) { return a * abs(a); }
// metres a second on the cut at field coordinate f
vec2 velocity(vec2 f, int r) { vec4 a = texture(tA, f), b = texture(tB, f); vec2 v = dec(a.xy) * uScale.x * uR1[r].y; if (r == 3) v *= mix(uR1[3].z, 1., smoothstep(uFork - .6, uFork + .6, uWin.x + f.x * uWin.z)); // past the pipe over the roof only what does not leave by it
  if (r == 11) v *= mix(uR1[11].z, 1., smoothstep(12.9, 13.5, uWin.y + f.y * uWin.w)); // below the steam pump's pipe only what the other pump sends
  v += dec(a.zw) * uScale.y * uQ.x + dec(b.xy) * uScale.z * uQ.y + dec(b.zw) * uScale.w * (r == 6 ? uQ.w : uQ.z); return v; }
float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float no(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
`;

const T_ = 'uniform float uTime;\n';
const SIM =
  T_ +
  FIELD +
  /* glsl */ `
uniform sampler2D tD; uniform float uDt; in vec2 vU; out vec4 o;
void main() { vec2 p = uWin.xy + vU * uWin.zw; int r = region(vU); if (r == 0) { o = vec4(.5, .5, 0., 0.); return; }
  float d = (texture(tM, vU).g * 255. - 128.) / 63.5; vec2 v = velocity(vU, r); float sp = length(v), boil = uR0[r].w, lev = level(r, p);
  // eddies: curl noise that grows with the speed and with boiling, and dies at the walls
  vec2 q = p * .55; float t = uTime * .22, e = .35; float amp = (.10 + sp * .16 + boil * .9) * smoothstep(0., .7, d);
  float a = no(q + vec2(0, e) + t) - no(q - vec2(0, e) + t), b = no(q + vec2(e, 0) + t) - no(q - vec2(e, 0) + t); v += vec2(a, -b) * amp * 2.6;
  if (boil > 0. && p.y < lev) v.y += boil * 1.1 * (no(vec2(p.x * .9, uTime * .5)) - .35);
  vec2 f = vU - v * uDt / uWin.zw; vec4 s = texture(tD, f);
  // fresh detail is let in all the time, finer where the flow is quick
  float k = 2.6; float n1 = no(p * k + uTime * .9) * .62 + no(p * k * 2.3 - uTime * 1.3) * .38, n2 = no(p * 1.15 + 31. + uTime * .3) * .6 + no(p * 3.4 + 7. - uTime * .5) * .4;
  float rate = 1. - exp(-uDt * (.55 + min(sp, 12.) * .10)); s.rg = mix(s.rg, vec2(n1, n2) * 1.5 - .25, rate);
  s.b = mix(s.b, sp, .3); s.a = 1.; o = s; }`;

export const PAL = /* glsl */ `
// the only place a colour is made, and it is made from a temperature
vec3 pal(float t) { t = clamp(t, 0., 1.); vec3 c0 = vec3(.004, .080, .215), c1 = vec3(.010, .195, .37), c2 = vec3(.165, .315, .42), c3 = vec3(.80, .32, .075), c4 = vec3(.88, .088, .014);
  return t < .3 ? mix(c0, c1, t / .3) : t < .52 ? mix(c1, c2, (t - .3) / .22) : t < .74 ? mix(c2, c3, (t - .52) / .22) : mix(c3, c4, (t - .74) / .26); }`;

const SECTION =
  LIGHT +
  FIELD +
  PAL +
  /* glsl */ `
uniform sampler2D tD, tScene, tDepth; uniform mat4 uInvVP; uniform vec2 uRes; uniform float uMirror, uPlane, uBlown; uniform vec3 uLamp, uGlow, uAmb, uFilm; uniform vec4 uCore; uniform float uFission, uPour, uLay; uniform sampler2D tWave; uniform vec4 uWaveWin; uniform vec4 uHeat; uniform vec4 uSlump;
${MELT}
in vec3 vP; out vec4 o;
// billows without the squares of the noise: each layer is turned and pushed by the one before
float billow(vec2 q, float up) { const mat2 T = mat2(.8, .6, -.6, .8); float v = 0., a = .5, w = 0.; for (int i = 0; i < 5; i++) { float n = no(q - vec2(0., up)); v += a * n; w += a; q = T * q * 1.93 + vec2(3.1, 7.7) + (n - .5) * .7; up *= 1.5; a *= .55; } return v / w; }
uniform vec4 uVp;
float vn(vec2 p) { return no(p); }
${RIP}
vec3 world(vec2 uv, float z) { vec4 q = uInvVP * vec4((uv - uVp.xy) / uVp.zw * 2. - 1., z * 2. - 1., 1.); return q.xyz / q.w; }
void main() {
  vec2 p = vec2(vP.x * uMirror, vP.y), f = (p - uWin.xy) / uWin.zw; if (f.x < 0. || f.x > 1. || f.y < 0. || f.y > 1.) discard;
  int r = region(f);
  vec4 veil = vec4(0.);
  vec3 near = vec3(0.); float pxm = length(fwidth(p));
  if (uMeltOn > .5) { // the melted fuel, and what it does to the steel and the concrete
    vec2 a = vec2(p.x - uCore.x, p.y); vec2 q = (a - uMw.xy) / uMw.zw;
    if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) {
      float in0 = inY(a.x, 0.), in1 = inY(a.x, 1.), out0 = outY(a.x, 0.), out1 = outY(a.x, 1.), wet = smoothstep(-.1, .5, uR0[1].x - p.y) * step(1., p.y); near = halo(q);
      bool vessel = p.y < 4.16 && p.y > in1 && abs(a.x) < 4.2, steel = p.y <= in1 && p.y > out1 && abs(a.x) < 4.6 && p.y < 4.9, gap = steel && abs(a.x) < uVes.z * (1. + .22 * (no(vec2(p.y * 3., a.x > 0. ? 2. : 9.)) - .5) + .25 * smoothstep(.2, .0, p.y - out1)), pit = p.y <= out1 && abs(a.x) < 3.03 && p.y > -4. - uVes.w * (1. - .75 * pow(a.x / 3., 4.)) - .02, basket = p.y > 4.46 && abs(a.x) < 2.95;
      float hole = abs(mod(a.x + .35, .7) - .35); bool plate = p.y <= 4.48 && p.y >= 4.16 && abs(a.x) < 2.98, thru = plate && hole < .225 && abs(a.x) < 2.4;
      float lay = pit && uLay > .004 ? -4. + 1.5 * uHeat.z + uLay + .05 * (no(vec2(a.x * 2.2, uTime * 1.9)) + no(vec2(a.x * 5.3 + 4., uTime * 3.1)) - 1.) * smoothstep(0., .2, uLay) : -99.; // the water that has run out of the vessel lies on the melt in the pit, and boils
      if (vessel || gap || pit || basket || thru) { vec4 m = molten(a, pxm, pit ? .8 * smoothstep(0., .3, uLay) * smoothstep(.0, .25, lay - p.y) : wet, uAmb); if (m.a > .01) { o = m; return; } }
      if (p.y < lay && p.y > uR0[7].x) { float deep = lay - p.y, up = billow(vec2(a.x * 2.6, p.y * 2.2), uTime * 2.4), b = smoothstep(.50, .70, up), hot = exp(-max(uLay - deep, 0.) * 5.);
        vec3 c = pal(.26) * uAmb * (1.25 + .4 * no(p * 1.7 + uTime * .3)) + fire(.55) * .16 * hot; c = mix(c, vec3(.88, .95, 1.) * (uAmb * 1.15 + vec3(.30, .11, .03) * hot), b * .7); c = mix(c, vec3(.80, .92, 1.) * uAmb * 1.5, .6 * smoothstep(.07 + pxm, .0, deep)); o = vec4(c, smoothstep(0., pxm * 1.5, deep) * .94); return; }
      // the plate, between its holes: red hot under what lies on it, as long as no water stands there
      if (plate && !thru) { float g = uSlump.w * (1. - wet) * (.85 + .3 * no(p * 2.3 + uTime * .05)); if (g > .1) { o = vec4(mix(vec3(.20, .012, .002), vec3(1.10, .13, .014), smoothstep(.45, 1.05, g * (.8 + .2 * smoothstep(4.16, 4.48, p.y)))) + near * .10, smoothstep(.1, .5, g)); return; } }
      // where steel or concrete is gone and nothing runs, one sees into the dark behind
      if (gap || (vessel && p.y < in0 && uVes.x > .02) || (p.y < -4. && pit)) { o = vec4(vec3(.030, .026, .026) + uAmb * (.10 + .10 * no(p * 1.3 + uTime * .1)) + near * .45, 1.); if (p.y > -1.) o.rgb = mix(o.rgb, vec3(.60, .76, .92) * uAmb * (1.1 + .8 * no(vec2(a.x * 6., p.y * 1.3 + uTime * 6.))), .8 * uQuench * wet); return; }
      if (steel && (uSlump.z > .01 || uVes.y > .005)) { // the bottom of the vessel: dark red first, then orange and soft
        float th = clamp((in1 - p.y) / max(in1 - out1, .1), 0., 1.), top = 1.5 + 2.6 * sqrt(uSlump.x), g = uSlump.z * smoothstep(top + 1.4, top - .5, p.y) * mix(1., .52, th) * (.9 + .2 * no(p * 2.1)), rim = uVes.z > .02 ? smoothstep(.55, .0, abs(a.x) - uVes.z) * uHeat.x * .6 : 0.; g = max(g, rim);
        vec3 c = vec3(.17, .175, .185) * uAmb * (.8 + .3 * no(p * vec2(9., 2.))) + fire(.16 + .62 * g) * smoothstep(.02, .25, g) + near * .12; o = vec4(c, max(clamp(g * 2.4, 0., 1.), p.y < out0 + .02 ? 1. : 0.)); if (o.a > .02) return; } } }
  if (uHeat.y > 0. && uHeat.z > .001 && uQuench > .02) { // water that lies on the hole runs out round the melt, and is steam before it has landed
    float x = p.x - uCore.x, top = -4. + 1.5 * uHeat.z; if (p.y < .6 - uVes.y && p.y > top - .02 && abs(x) < 3.) {
      float fall = no(vec2(x * 5., p.y * 1.1 + uTime * 7.)) * .6 + no(vec2(x * 11. + 3., p.y * 2.7 + uTime * 11.)) * .4, w = .46 + .10 * (1. - p.y), body = smoothstep(w, w * .3, abs(x)) * smoothstep(.22, .66, fall);
      float puff = no(vec2(x * 1.2, p.y * .9 - uTime * 1.5)) * .6 + no(vec2(x * 2.9 + 7., p.y * 2.3 - uTime * 2.6)) * .4, low = exp(-(p.y - top) * .55) * smoothstep(3., 1., abs(x)) * smoothstep(.22, .95, puff), q = uQuench * clamp(body * .8 + low * .75, 0., .88);
      veil = vec4(mix(vec3(.74, .87, 1.), vec3(1.), max(fall, low)) * (uAmb * 1.75 + vec3(.9, .42, .14) * exp(-abs(x) * 1.1) * .35), q); } }
  if (uLay > .004) { // and its steam rises out of the pit
    float x = p.x - uCore.x, top = -4. + 1.5 * uHeat.z + uLay; if (abs(x) < 3. && p.y > top - .05 && p.y < 1.2) {
      float s = billow(vec2(x * .62 + .3 * sin(p.y * 1.1 + uTime * .7), p.y * .48), uTime * .8), q = smoothstep(0., .25, uLay) * smoothstep(.34, .72, s) * exp(-(p.y - top) * .34) * smoothstep(3., 2.2, abs(x)) * .78; if (q > veil.a) veil = vec4(vec3(.95, .98, 1.) * uAmb * 1.7 + vec3(.5, .2, .06) * exp(-(p.y - top) * 1.3) * .4, q); } }
  if (r == 0 && near.r > .02) { float k = clamp(near.r * .30, 0., .55); o = vec4(near * .30 / k, k); return; } // its light on steel and concrete
  if (r == 0 || (r != 7 && r != 8 && rip() < 0.)) discard; if (uBlown > 1.5 && (r == 1 || r == 24) && p.y > 17.1) discard; vec4 M = texture(tM, f); float d = (M.g * 255. - 128.) / 63.5; if (d < -.055) discard;
  vec2 uv = gl_FragCoord.xy / uRes; float zs = texture(tDepth, uv).r; if (zs < gl_FragCoord.z - 1e-6) discard;
  vec3 V = normalize(vP - cameraPosition), W = refract(V, vec3(0, 0, 1), .752); float lev = level(r, p), boil = uR0[r].w, px = length(fwidth(p));
  vec4 D = texture(tD, f); vec2 t2 = vec2(uWin.z, uWin.w) ; vec2 e = vec2(.16) / uWin.zw;
  // look into the depth: the same dye read further along the ray, as if it filled the bore
  vec2 par = vec2(W.x * uMirror, W.y) / max(-W.z, .3); vec4 D1 = texture(tD, f + (par * .35) / uWin.zw), D2 = texture(tD, f + (par * 1.0 + vec2(.21, .33)) / uWin.zw);
  // each station draws its half of the bay: the streaks fade towards the middle, or a seam stands in the water there
  float mid = 1.; bool open_ = inlet(r, p); if (open_) { mid = smoothstep(0., 6., p.x); D = mix(vec4(.5), D, mid); D1 = mix(vec4(.5), D1, mid); D2 = mix(vec4(.5), D2, mid); vec2 w = texture(tWave, (vec2(clamp(vP.x, -11.6, 11.6), -.6) - uWaveWin.xy) / uWaveWin.zw).rg; lev = w.r; }
  float wob = (no(vec2(p.x * 1.3, uTime * 1.1)) - .5) * (.06 + boil * .5) + (no(vec2(p.x * 3.7, uTime * 2.3)) - .5) * (.03 + boil * .22); if (!open_) lev += wob * smoothstep(0., .4, d);
  bool full = gasOf(r) || lev > 90.; float under = lev - p.y; bool wet = !gasOf(r) && (lev > 90. || under > 0.);
  vec2 g = vec2(texture(tD, f + vec2(e.x, 0)).r - texture(tD, f - vec2(e.x, 0)).r, texture(tD, f + vec2(0, e.y)).r - texture(tD, f - vec2(0, e.y)).r);
  float sp = length(velocity(f, r)); vec3 amb = open_ ? uDay * .74 + vec3(.05, .055, .065) : uAmb; // no lamp of either station lights the bay
  float edge = smoothstep(-.055, .02 + px, d);
  if (wet) {
    vec2 off = g * vec2(uMirror, 1.) * (.10 + .12 * min(sp / 5., 1.)) / (px * .7071 * uRes); float z2 = texture(tDepth, uv + off).r; if (z2 < gl_FragCoord.z) { off = vec2(0); z2 = zs; }
    vec3 bg = texture(tScene, uv + off).rgb; float zb = -world(uv, z2).z; bool coil = r == 6 && uFilm.z > .5 && zb < 4.2 && p.x > 84. && p.x < 87.75 && p.y > 23.4 && p.y < 31.2; // the tubes in the pool are seen, however deep it looks
    float Lz = clamp(zb, (r == 9 || r == 6) && !coil ? 5. : 0., open_ ? 60. : 9.) / max(-W.z, .35);
    float gT = texture(tM, f + vec2(g.y, g.x) * .9 / uWin.zw).b, g0 = warm(f, r); gT = mix(gT, g0, smoothstep(.05, .16, abs(gT - g0))); /* not what is behind the wall */ float T = mix(uR0[r].y, uR0[r].z, gT) + (D2.g - .5) * .05 * (.3 + abs(uR0[r].z - uR0[r].y));
    T = mix(uR0[r].y, T, mid); vec3 c = pal(T); if (r == 10 || r == 22) c = mix(c, vec3(.10, .115, .10), .75); if (open_) c = mix(c, vec3(.006, .15, .215), .7); float k = open_ ? .11 : r == 4 ? .20 : .26; vec3 sig = k * (1.35 - normalize(c + .02)) * 1.25; vec3 tr = exp(-sig * Lz);
    float dep = lev > 90. ? 1. : clamp(under, 0., 30.); vec3 li = amb * (open_ ? exp(-dep * vec3(.16, .075, .05)) * 1.25 : vec3(1.)); 
    float str = (D.r - .5) * .9 + (D1.r - .5) * .7 + (D2.g - .5) * .5; float br = 1. + str * (.62 + .75 * min(sp / 6., 1.));
    // light through moving water draws a web on what stands behind it
    float ca = pow(1. - abs(sin((D2.r + D2.g * .7) * 9. + p.x * .7)), 5.) * .35 * exp(-Lz * .12); bg *= 1. + ca * (open_ || r == 6 ? 1.6 : .6);
    // a shadow on the far wall of a pipe must not look like the end of its water. The molten heap in its basket is no shadow
    vec2 hq = abs(p - uCore.xy); float heap = r == 1 ? smoothstep(0., .05, uHeat.w) * smoothstep(3.1, 2.8, hq.x) * smoothstep(uCore.w + .9, uCore.w - .6, hq.y) : 0.;
    if (!open_ && r != 6 && r != 7 && r != 10 && r != 22) bg = mix(amb * vec3(.40, .42, .44), bg, mix(.4, 1., heap));
    vec3 col = bg * tr + c * li * br * (1. - exp(-(k * 1.5 + .12) * (Lz + .25))) * 1.35;
    col += (c * .5 + .06) * li * pow(clamp(D.r * 1.15 - .1, 0., 1.), 6.) * min(sp / 3., 1.) * 1.1;               // quick water catches the light
    if (r == 1) { vec2 q = p - uCore.xy; float a = smoothstep(uCore.z + 1.1, uCore.z - .7, abs(q.x)) * smoothstep(uCore.w + 1.2, uCore.w - .8, abs(q.y)); float gl = uFission * a * (.80 + .45 * (D1.g - .5)); col = mix(col, col * vec3(.16, .34, .80), min(gl, 1.) * .80) + vec3(.004, .105, .78) * gl; float ht = mix(uCore.y + uCore.w, uCore.y - uCore.w + 1.5, clamp(uHeat.w * 1.55 - .25, 0., 1.)); col += vec3(1.0, .23, .03) * uHeat.x * a * .22 * exp(-max(p.y - ht, 0.) * 1.5);
      // and where water meets the melt it is white with steam
      if (uQuench > 0.) { float near_ = max(exp(-length(p - vec2(uCore.x, 1.1)) * .75), exp(-abs(p.y - ht) * 1.1) * a), m1 = p.x * .8 + p.y * .6, m2 = p.y * .8 - p.x * .6; vec2 fq = vec2(m1, m2) * 1.7 + (D.rg + D1.gr - 1.) * 2.2 - vec2(.6, .8) * uTime * 2.6; float fr = no(fq) * .5 + no(fq * 2.3 + D2.rg * 2.) * .3 + no(fq.yx * 5.1 - uTime) * .2; col = mix(col, li * vec3(.93, .97, 1.) * 1.1, uQuench * clamp(near_ * 1.5, 0., 1.) * smoothstep(.30, .74, fr)); } }
    if (open_) { float ray = no(vec2(p.x * uMirror * .5 + p.y * .28 + uTime * .06, uTime * .1)) * no(vec2(p.x * uMirror * 1.3 + p.y * .7 - uTime * .1, 3.)); col += amb * vec3(.10, .32, .36) * ray * exp(-dep * .13) * .8; }
    float line = lev > 90. ? 0. : smoothstep(.10 + px, .0, under) ; col = mix(col, (c * .6 + .32) * li * 1.3, line * .75); col += li * .10 * exp(-under * 2.2) * step(lev, 90.);
    // a fold of shade where water meets its wall
    col *= mix(.72, 1., smoothstep(-.02, .30, d)); o = vec4(col + near * .22, edge); return;
  }
  // the steel shell of the passive station: tank water runs down its outside, steam turns to rain on its inside
  if (uFilm.x + uFilm.y > .01 && (r == 8 || (r == 7 && p.y > 38.3))) { vec2 q = vec2(abs(p.x - 71.), p.y - 37.), R = r == 8 ? vec2(18.55, 10.85) : vec2(18.2, 10.5); float k = length(q / R), sd = q.y < 0. ? q.x - R.x : k * (k - 1.) / length(q / (R * R)); sd = r == 8 ? sd : -sd; float am = r == 8 ? uFilm.x : uFilm.y;
    if (am > .01 && sd > -.12 && sd < .6) { float s = q.y < 0. ? 24. - q.y : q.x * 1.25, front = r == 8 ? (uFilm.z - 1.) * 74. : 99.; am = min(am * 1.6, 1.) * smoothstep(front, front - 3., s); // a sheet that runs down: its skin rolls in long waves, and it never tears into drops
      float w1 = no(vec2(s * .55 - uTime * 2.6, 3.)), w2 = no(vec2(s * 1.7 - uTime * 4.2, 9.)), th = (r == 8 ? .40 : .20) * am * (.72 + .36 * w1 + .20 * w2), in_ = smoothstep(th + px * .5, th - px * .5 - .01, sd) * smoothstep(.02, .10, th);
      if (in_ > .01) { float br = .86 + .34 * no(vec2(s * 1.1 - uTime * 3.4, sd * 5.)), skin = smoothstep(.05 + px * 1.2, .0, th - sd); vec3 c = pal(uR0[9].y), c2 = c * amb * br * 1.75; c2 = mix(c2, (c * .6 + .32) * amb * 1.3, skin * .7); o = vec4(c2, in_ * edge); return; } } }
  // gas: steam, fog in the containment, the air that carries the heat away
  float den = uR1[r].x; if (den < .003 && r != 8 && near.r < .02) { if (veil.a > .01) { o = veil; return; } discard; } float Lz = clamp(-world(uv, zs).z, .2, r == 7 ? 22. : 4.);
  float n = clamp(.5 + (D.r - .5) * 1.15 + (D1.g - .5) * 1.1 + (D2.r - .5) * .7, 0., 1.6); float a, sh = .72 + .5 * (D.g - D1.r) + .25;
  if (r == 7) { float up = smoothstep(-6., 46., p.y), m = no(p * .16 + vec2(D.r, D.g) * .8 + uTime * .05) * .6 + no(p * .37 - uTime * .07 + D1.rg * .6) * .4; n = mix(m, n, .28); a = 1. - exp(-den * (.30 + 1.0 * up) * (.25 + 1.5 * n) * (.35 + Lz * .075)); sh = .80 + .35 * m + .1 * D.g; if (uBlown > .5) a *= smoothstep(38., 31., p.y); } else if (r == 8) { a = mix(.46, .60, den) + den * smoothstep(.45, 1.05, n) * .34; } else a = 1. - exp(-den * n * n * (.55 + Lz * .32));
  vec3 sc = vec3(.93, .95, .97); vec3 col = sc * (amb * 1.05 + uGlow * .25 * float(r == 7)) * sh; if (r == 4 || (r != 8 && gasOf(r))) col = mix(col, col * vec3(1.04, .99, .95), M.b);
  // the air in the gap: cool and blue where it comes in, warm where it leaves
  if (r == 8) { float T = uR0[r].z * smoothstep(20., 58., p.y) * step(abs(p.x - 71.), 19.4); vec3 A = max(amb, vec3(.22, .25, .29)); col = mix(vec3(.36, .50, .62), vec3(.80, .62, .48), T * .8) * A * (.80 + .5 * den * (n - .4)); } o = vec4(col, edge * clamp(a, 0., .97));
  if (near.r > .02) { float k = min(near.r * .35, .75); o = vec4(mix(o.rgb, near * .8, k * (1. - o.a * .4)), max(o.a, k)); }
  if (veil.a > .01) { float a2 = 1. - (1. - o.a) * (1. - veil.a); o = vec4((veil.rgb * veil.a + o.rgb * o.a * (1. - veil.a)) / a2, a2); }
}`;

const PSIM =
  T_ +
  FIELD +
  /* glsl */ `
uniform sampler2D tP; uniform float uDt, uSeed; in vec2 vU; out vec4 o; // x, y, age, life
void main() { vec4 s = texture(tP, vU); vec2 f = (s.xy - uWin.xy) / uWin.zw; int r = region(f); float d = (texture(tM, f).g * 255. - 128.) / 63.5; s.z += uDt; bool dead = s.z > s.w || r == 0 || d < .05;
  if (dead) { vec2 k = vU * 517.3 + uSeed; f = vec2(h2(k), h2(k + 17.7)); s.xy = uWin.xy + f * uWin.zw; s.z = 0.; s.w = .8 + 2.6 * h2(k + 5.1); r = region(f); d = (texture(tM, f).g * 255. - 128.) / 63.5; if (r == 0 || r == 7 || r == 10 || r == 22 || d < .1) s.w = 0.; o = s; return; }
  vec2 v = velocity(f, r); float boil = uR0[r].w, lev = level(r, s.xy); bool bub = h2(vU * 91.7) < .55 * smoothstep(.0, .45, boil) && boil > .02 && s.y < lev && (r != 2 || s.y > 23. || abs(s.x - 60.) < 2.95) && (r != 1 || uQuench > .3 || texture(tM, f).b > .42 || (abs(s.x - 74.5) < 2.9 && s.y > 4.4 && s.y < 12.6)); if (bub) v.y += (1.1 + 1.6 * h2(vU * 33.1)) * step(.0, boil); v += (vec2(no(s.xy * .8 + uTime * .4), no(s.xy * .8 + 40. - uTime * .4)) - .5) * (.4 + length(v) * .22 + boil);
  s.xy += v * uDt; if (s.y > lev - .05 && !gasOf(r)) s.w = 0.; o = s; }`;
const PV =
  T_ +
  FIELD +
  /* glsl */ `
in vec3 position; in float gl_id; uniform sampler2D tP; uniform float uN, uMirror, uSize, uPx; uniform vec3 uCam; uniform mat4 viewMatrix, projectionMatrix; out vec2 vQ, vF; out float vA, vK; flat out int vR; out float vG;
void main() { int i = gl_InstanceID, n = int(uN); ivec2 c = ivec2(i % n, i / n); vec4 s = texelFetch(tP, c, 0); vec2 f = (s.xy - uWin.xy) / uWin.zw; int r = region(f); vec2 v = velocity(f, r); float sp = length(v), boil = uR0[r].w; vR = r; vG = texture(tM, f).b; vec2 id = (vec2(c) + .5) / uN; bool bub = h2(id * 91.7) < .55 * smoothstep(.0, .45, boil) && boil > .02 && s.y < level(r, s.xy) && (r != 2 || s.y > 23. || abs(s.x - 60.) < 2.95) && (r != 1 || uQuench > .3 || texture(tM, f).b > .42 || (abs(s.x - 74.5) < 2.9 && s.y > 4.4 && s.y < 12.6)); vK = bub ? 1. : 0.;
  float a = s.w > 0. ? smoothstep(0., .25, s.z) * smoothstep(s.w, s.w - .4, s.z) : 0.; bool gas = gasOf(r) || s.y > level(r, s.xy); float dist = length(vec3(s.x * uMirror, s.y, 0.) - uCam), pxm = dist * uPx; float dn = gas ? uR1[r].x : 1.; vA = a * (bub ? min(boil * 1.6, 1.) * .8 : gas ? min(dn, 1.) * (r == 26 ? .5 : .16) : smoothstep(r == 5 && s.x < 12.8 ? .9 : .12, r == 5 && s.x < 12.8 ? 4. : 1.6, sp) * .5);
  vec2 dir = sp > .02 ? v / sp : vec2(1, 0); float w = (bub ? .05 + .09 * h2(id * 7.3) : gas ? .16 : .016 + .014 * h2(id * 3.1)) * uSize; float w0 = w; w = max(w, pxm * (bub ? 1.1 : .62)); if (!bub) vA *= clamp(w0 / w, .30, 1.); if (r == 8) vA = 0.; float len = bub ? w : w + min(sp * (gas ? .06 : .055), 1.5); vec2 q = position.xy; vQ = q; vec2 e = dir * q.x * len + vec2(-dir.y, dir.x) * q.y * w; vF = (s.xy + e - uWin.xy) / uWin.zw; vec3 P = vec3((s.x + e.x) * uMirror, s.y + e.y, -.03); if (vA < .01) P.y = -999.; gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); }`;
const PF = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2D; uniform sampler2D tR; in vec2 vF; in vec2 vQ; in float vA, vK, vG; flat in int vR; uniform vec3 uAmb; out vec4 o;
void main() { float q = dot(vQ, vQ); if (q > 1. || int(texture(tR, vF).r * 255. + .5) != vR) discard; float a = vK > .5 ? (smoothstep(.35, .85, q) * smoothstep(1., .85, q) * .8 + .16 + .7 * smoothstep(.10, .0, dot(vQ - vec2(-.35, .4), vQ - vec2(-.35, .4)))) : pow(1. - q, 1.5); vec3 tint = vec3(.82, .92, 1.); o = vec4((tint * uAmb + tint * .06) * vA * a, 0.); }`;

export class Fluid {
  constructor(renderer, f, unit, shared, quality = 1) {
    this.r = renderer;
    this.f = f;
    this.unit = unit;
    const w = Math.round(f.w * quality),
      h = Math.round(f.h * quality),
      opt = {
        type: THREE.HalfFloatType,
        format: THREE.RGBAFormat,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        depthBuffer: false,
      };
    this.d = [0, 1].map(() => new THREE.WebGLRenderTarget(w, h, opt));
    const n = (this.n = quality >= 1 ? 110 : 64);
    this.p = [0, 1].map(
      () =>
        new THREE.WebGLRenderTarget(n, n, {
          ...opt,
          type: THREE.FloatType,
          minFilter: THREE.NearestFilter,
          magFilter: THREE.NearestFilter,
        }),
    );
    this.R0 = Array.from({ length: NR }, () => new THREE.Vector4(99, 0, 0, 0));
    this.R1 = Array.from({ length: NR }, () => new THREE.Vector4(0, 0, 0, 0));
    this.Q = new THREE.Vector4();
    const base = (this.base = {
      tA: { value: f.A },
      tB: { value: f.B },
      tM: { value: f.M },
      tR: { value: f.R },
      uR0: { value: this.R0 },
      uR1: { value: this.R1 },
      uQ: { value: this.Q },
      uScale: { value: new THREE.Vector4(f.scale.A0, f.scale.A2, f.scale.B0, f.scale.B2) },
      uWin: { value: new THREE.Vector4(f.u0, f.y0, f.w * f.cell, f.h * f.cell) },
      uFork: { value: f.fork },
      uQuench: (this.quench = { value: 0 }), // water on a molten core
      uTime: shared.uTime,
    });
    this.dt = { value: 0 };
    this.sim = new Pass(SIM, { ...base, tD: { value: null }, uDt: this.dt });
    this.psim = new Pass(PSIM, { ...base, tP: { value: null }, uDt: this.dt, uSeed: { value: 0 } });
    this.section = {
      ...shared,
      ...unit.light,
      ...base,
      tD: { value: null },
      uMirror: { value: unit.sign },
      uCore: { value: new THREE.Vector4(74.5, 8.1, 2.75, 3.5) },
      uFission: { value: 1 },
      uHeat: { value: new THREE.Vector4() },
      uLay: { value: 0 }, // m of water on the melt in the pit
      uPour: { value: 0 }, // how much of the melt still falls
      uSlump: { value: new THREE.Vector4() }, // the melt in the bottom of the vessel, how fast more comes, how hot the steel is, and the plate above
      uPlane: { value: 0 },
    };
    const g = new THREE.PlaneGeometry(f.w * f.cell, f.h * f.cell);
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader:
          'out vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: 'precision highp sampler2D;\n' + SECTION,
        uniforms: this.section,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    this.mesh.position.set(unit.sign * (f.u0 + (f.w * f.cell) / 2), f.y0 + (f.h * f.cell) / 2, -0.015);
    this.mesh.renderOrder = 10;
    // culled by the plane's own bounds: in a close split view the other station costs nothing
    const ig = new THREE.InstancedBufferGeometry();
    ig.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    ig.setIndex([0, 1, 2, 0, 2, 3]);
    ig.instanceCount = n * n;
    this.size = { value: 1 };
    this.points = new THREE.Mesh(
      ig,
      new THREE.RawShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader:
          'precision highp float; precision highp int; precision highp sampler2D;\n' + PV.replace('in float gl_id;', ''),
        fragmentShader: PF,
        uniforms: {
          ...base,
          tP: { value: null },
          uN: { value: n },
          uMirror: { value: unit.sign },
          uAmb: unit.light.uAmb,
          uSize: this.size,
          uCam: shared.uCam,
          uPx: shared.uPx,
        },
        transparent: true,
        depthTest: false,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
      }),
    );
    this.points.frustumCulled = false;
    this.points.renderOrder = 11;
    this.k = 0;
  }
  step(dt) {
    dt = Math.min(dt, 0.05);
    this.dt.value = dt;
    const a = this.k,
      b = (this.k = 1 - a);
    this.sim.u.tD.value = this.d[a].texture;
    this.sim.run(this.r, this.d[b]);
    this.psim.u.tP.value = this.p[a].texture;
    this.psim.u.uSeed.value = Math.random() * 100;
    this.psim.run(this.r, this.p[b]);
    this.section.tD.value = this.d[b].texture;
    this.points.material.uniforms.tP.value = this.p[b].texture;
    this.r.setRenderTarget(null);
  }
}
