// Every solid in the world: tiled detail textures under light baked in Cycles.
import * as THREE from 'three';
import { RIP } from './breaks.js';

// name: [texture, metres per tile, tint, metalness, roughness, normal strength]
const S = {
  concrete: ['concrete', 7, [1.22, 1.2, 1.15], 0, 0.88, 0.7, 0.7],
  concrete_in: ['concrete_in', 6, [1.18, 1.2, 1.2], 0, 0.7, 0.25, 0.24],
  concrete_cut: ['concrete_cut', 2.6, [0.8, 0.78, 0.75], 0, 0.92, 0.9],
  floor: ['floor', 6, [1.5, 1.52, 1.5], 0, 0.42, 0.6],
  steel: ['steel', 3, [0.6, 0.62, 0.65], 0.62, 0.42, 0.5],
  steel_in: ['steel', 3, [0.5, 0.53, 0.57], 0.5, 0.46, 0.5],
  steel_cut: ['steel', 1.4, [1.02, 1.03, 1.06], 0.35, 0.34, 0.3],
  lagging: ['steel', 2.2, [0.86, 0.87, 0.88], 0.75, 0.3, 0.8],
  green: ['steel', 2, [0.1, 0.34, 0.26], 0.0, 0.42, 0.4],
  blue: ['steel', 2, [0.05, 0.22, 0.42], 0.0, 0.42, 0.4],
  yellow: ['steel', 2, [0.92, 0.56, 0.03], 0.0, 0.44, 0.4],
  red: ['steel', 2, [0.62, 0.07, 0.04], 0.0, 0.4, 0.4],
  machine: ['steel', 2.4, [0.24, 0.36, 0.42], 0.1, 0.44, 0.5],
  copper: ['steel', 1.2, [0.95, 0.44, 0.2], 0.85, 0.32, 0.5],
  dark: ['steel', 2, [0.07, 0.075, 0.085], 0.2, 0.5, 0.5],
  white: ['steel', 2, [0.88, 0.88, 0.86], 0, 0.5, 0.3],
  liner: ['steel', 5, [0.8, 0.83, 0.84], 0.25, 0.42, 0.6],
  cabinet: ['steel', 2, [0.62, 0.67, 0.66], 0, 0.5, 0.4],
  cladding: ['cladding', 2.2, [1.7, 1.8, 1.9], 0.2, 0.52, 1],
  grating: ['grating', 1.1, [0.9, 0.9, 0.92], 0.5, 0.5, 1],
  asphalt: ['asphalt', 5, [0.8, 0.8, 0.82], 0, 0.9, 1],
  seabed: ['sand', 5, [0.95, 0.92, 0.8], 0, 0.95, 1],
  rock: ['cliff', 4, [1.0, 0.98, 0.95], 0, 0.9, 1],
  terrain: ['grass', 11, [1, 1, 1], 0, 0.95, 1],
  earth_cut: ['rock', 15, [1, 1, 1], 0, 0.95, 1.2],
  glass: ['steel', 2, [0.1, 0.15, 0.18], 0.2, 0.08, 0],
  lamp: ['steel', 2, [1, 1, 1], 0, 0.6, 0],
  beacon: ['steel', 2, [0.6, 0.1, 0.05], 0, 0.5, 0],
  weed: ['grass', 1.6, [0.62, 0.78, 0.4], 0, 0.7, 1],
  wool: ['sand', 1.1, [1.3, 1.15, 0.72], 0, 0.95, 1],
};
export const TEXTURES = [...new Set(Object.values(S).map((s) => s[0])), 'soil', 'cliff'];

export const LIGHT = /* glsl */ `
uniform sampler2D tEnv; uniform vec3 uDay, uSunDir; uniform vec3 uSky; uniform float uTime, uDusk;
vec2 eq(vec3 d) { return vec2(atan(d.x, -d.z) / 6.2831853 + .5, asin(clamp(d.y, -1., 1.)) / 3.1415927 + .5); }
vec3 env(vec3 d, float rough) { return textureLod(tEnv, eq(d), rough * 6.5 + .4).rgb; }
`;
const VERT = /* glsl */ `
invariant gl_Position;
#ifdef LM
in vec2 lm; out vec2 vL;
#endif
#ifdef VC
in vec4 day; in vec4 aux; out vec3 vDay, vAux;
#endif
uniform mat3 uRot; uniform vec4 uUv; out vec3 vP, vN; out vec2 vT;
void main() { vec4 w = modelMatrix * vec4(position.xyz, 1.); vP = w.xyz; vN = uRot * normal.xyz; vT = uUv.xy + uv * uUv.zw;
#ifdef LM
  vL = lm;
#endif
#ifdef VC
  vDay = day.rgb; vAux = aux.rgb;
#endif
  gl_Position = projectionMatrix * viewMatrix * w; }`;
// what is not there: in front of the cut while the stations rise, the dome that has blown off, a torn hole
const GONE = /* glsl */ `
float h1(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
float fb(vec2 p) { return vn(p) * .5 + vn(p * 2.03) * .25 + vn(p * 4.1) * .125 + vn(p * 8.3) * .0625; }
// uBlown 1: the dome is gone; 2: the lid of the reactor as well
bool off() { if (vP.z > uClip.x) return true; if (uBlown > 1.5 && vP.y > 17.12 && vP.y < 29.4 && vP.z > -5.5 && abs(abs(vP.x) - 74.5) < 5.35) return true; if (uBlown < .5 || vP.y < 36.95) return false; vec3 q = vec3(abs(vP.x) - 71., vP.y - 37., vP.z); return dot(q.xz, q.xz) / 380. + q.y * q.y / 166. > .995 && abs(q.x) < 23.; }
float tear() { float t = 9.; if (uHole.z > 0.) { vec3 q = vP - vec3(uHole.xy, 0.); float r = length(q * vec3(1., 1., .8)); if (r < uHole.z + 1.5) t = r - uHole.z * (.62 + .60 * fb(vP.xy * 1.1 + 3.) + .28 * vn(vP.xy * 4.3)); } return t; }
${RIP}
// a crack that runs through the wall of the pool: 1 inside it
uniform vec4 uCrack;
float ck(float more) { if (uCrack.z <= 0.) return 0.; vec2 q = vec2(abs(vP.x), vP.y) - uCrack.xy; if (q.x < -.1 || q.x > 6.6 || abs(q.y) > 6. || (vP.z > -8. && q.x > .72)) return 0.; float w = uCrack.z * (.20 - .024 * q.x) * (.55 + .9 * vn(vec2(q.x * 9., 4.))) + more, zig = (vn(vec2(q.x * 1.7, 3.)) - .5) * 1.7 * smoothstep(.2, 1.6, q.x) + (vn(vec2(q.x * 5.5, 9.)) - .5) * .5 + (vn(vec2(q.x * 17., 5.)) - .5) * .2; float a = abs(q.y - q.x * .55 - zig) - w, b = q.x < 1.9 ? 9. : abs(q.y - 1.05 + (q.x - 1.9) * 1.1 - (vn(vec2(q.x * 4., 21.)) - .5) * .8) - w * .55; return 1. - smoothstep(-.02, .05 + more, min(a, b)); }
`;
// Depth alone, before any light is worked out. Then every pixel is lit once, for the surface that is seen.
const DEPTH_V =
  'invariant gl_Position; out vec3 vP; void main() { vec4 w = modelMatrix * vec4(position.xyz, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
const DEPTH_F = 'out vec4 o; void main() { o = vec4(0.); }';
const DEPTH_CUT =
  'uniform vec4 uClip, uHole; uniform float uBlown; in vec3 vP; out vec4 o;\n' +
  GONE +
  'void main() { if (off() || tear() < 0. || rip() < 0.) discard; o = vec4(0.); }';
const FRAG = /* glsl */ `
precision highp float; ${LIGHT}
uniform sampler2D tC, tN, tC2, tN2, tC3; uniform float uTile, uMetal, uRough, uNor, uCalm; uniform vec3 uTint; uniform vec3 uLamp, uGlow, uFire, uDyn; uniform vec4 uClip; uniform float uWet; uniform vec3 uVoid; uniform float uBlown, uSoot, uCells; uniform vec4 uHole;
#ifdef LM
uniform sampler2D tDay, tAux; in vec2 vL;
#endif
#ifdef VC
in vec3 vDay, vAux;
#endif
in vec3 vP, vN; in vec2 vT; out vec4 o;
${GONE}
void main() {
  float torn = tear();
#ifdef MOVES
  if (off() || torn < 0.) discard; // the others have been through DEPTH_CUT
#endif
  vec3 N = normalize(vN), V = normalize(cameraPosition - vP), Ng = N; vec2 t = vT / uTile; if (!gl_FrontFacing) N = -N;
  vec4 c = texture(tC, t); vec3 n = texture(tN, t).xyz; float rough = uRough;
#ifdef TERRAIN
  float sl = smoothstep(.80, .93, N.y + (fb(vP.xz * .11) - .45) * .22); vec4 c2 = texture(tC2, t * 1.7); c.rgb = mix(c.rgb, texture(tC, t * .23).rgb, .45);
  c.rgb = mix(c.rgb * vec3(1.0, .98, .84), c.rgb * vec3(1.18, 1.08, .74), fb(vP.xz * .045)) * 1.05; c.rgb = mix(c2.rgb * vec3(.95, .92, .88), c.rgb, sl * smoothstep(-3.6, -1.2, vP.y)); n = mix(texture(tN2, t * 1.7).xyz, n, sl);
#endif
#ifdef EARTH
  // the cut ground: turf, soil, then bedded rock, with a waving contact between them
  float y = vT.y, w1 = (fb(vP.xx * vec2(.09, .3)) - .45) * 2.2, w2 = (fb(vP.xx * vec2(.05, .2) + 7.) - .45) * 6.; vec3 soil = texture(tC2, t * 2.6).rgb * vec3(.92, .84, .74); vec3 rk = c.rgb; float lay = fb(vec2(vP.x * .012, y * .55 + w2 * .25)); vec3 rk2 = texture(tC, t.yx * .37 + .31).rgb; rk = mix(rk, rk2, .25 + .6 * smoothstep(.35, .6, fb(vT * .06 + 3.))); rk = mix(vec3(dot(rk, vec3(.35, .5, .15))), rk, .48); rk *= mix(vec3(.50, .50, .53), vec3(1.0, .93, .84), smoothstep(.3, .62, lay)) * .92;
  float a = smoothstep(-6.4, -5.4, y + w2 * .55); c.rgb = mix(rk, soil, a); n = mix(n, texture(tN2, t * 2.6).xyz, a); c.rgb = mix(c.rgb, soil * vec3(.42, .38, .33), smoothstep(-1.5, -.7, y + w1 * .4)); c.rgb = mix(c.rgb, vec3(.12, .17, .05), smoothstep(-.30, -.16, y + w1 * .06)); c.rgb *= 1.05;
#endif
  if (uCalm < 1.) { vec3 av = textureLod(tC, t, 9.).rgb; c.rgb = mix(mix(vec3(dot(av, vec3(.3, .6, .1))), av, .35), c.rgb, uCalm); }
  vec3 alb = c.rgb * uTint; rough = clamp(uRough * (.55 + n.z * .9), .06, 1.); 
  vec3 dp1 = dFdx(vP), dp2 = dFdy(vP); vec2 d1 = dFdx(t), d2 = dFdy(t); vec3 q2 = cross(dp2, N), q1 = cross(N, dp1), T = q2 * d1.x + q1 * d2.x, B = q2 * d1.y + q1 * d2.y; float im = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12)); vec2 nn = (n.xy * 2. - 1.) * uNor; N = normalize(N + (T * nn.x + B * nn.y) * im);
  vec3 D, A;
#ifdef LM
  D = texture(tDay, vL).rgb; A = texture(tAux, vL).rgb; D *= D * 3.; A *= A * 3.;
#elif defined(VC)
  D = vDay * vDay * 3.; A = vAux * vAux * 3.;
#else
  D = vec3(uDyn.x * (.45 + .55 * max(dot(N, uSunDir), 0.) + .2 * N.y)); A = vec3(uDyn.y * (.7 + .3 * N.y), uDyn.z, 0.);
#endif
  D *= mix(1., 2.5 / (1. + dot(D, vec3(.33)) * 4.), uDusk); // the sun is in this layer: when it is gone, its shaft on a wall goes with it
  float relief = clamp(1. + dot(N - normalize(vN) * (gl_FrontFacing ? 1. : -1.), uSunDir) * .9, .55, 1.5); vec3 E = D * uDay * relief + A.r * uLamp + A.g * uGlow + A.b * uFire;
#ifndef EARTH
  if (uWet > -90.) { float w = smoothstep(uWet + .5, uWet - .3, vP.y + fb(vP.xy) * .8); alb *= mix(1., .55, w); rough = mix(rough, .25, w * .8); }
#endif
  vec3 R = reflect(-V, N); float nv = max(dot(N, V), .02), fr = pow(1. - nv, 5.); vec3 F0 = mix(vec3(.04), alb, uMetal); vec4 r4 = rough * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); float a004 = min(r4.x * r4.x, exp2(-9.28 * nv)) * r4.x + r4.y; vec2 ab = vec2(-1.04, 1.04) * a004 + r4.zw; vec3 Fe = F0 * ab.x + ab.y;
  if (torn < .5) { alb *= mix(.35, 1., smoothstep(0., .5, torn)); }
  if (uSoot > 0.) { vec3 q = vec3(abs(vP.x), vP.yz); if (q.x > 28.5 && q.x < 45.5 && q.y < -1.1 && q.y > -8.3) { float s = smoothstep(-7.2, -2.4, q.y + 1.6 * (fb(q.xy * .8) - .5)), k = q.y > -3.4 && q.z > -1.7 && q.x < 43.2 ? 1. : .85 * s; float so = min(uSoot, 1.); alb *= 1. - .94 * k * so; rough = mix(rough, 1., k * so); Fe *= 1. - .85 * k * so; } }
  // batteries that have burnt out
  if (uCells > 0.) { vec3 q = vec3(abs(vP.x), vP.yz); if (q.x > 29. && q.x < 32.6 && q.y < -4.4 && q.y > -8.3 && q.z > -4.) { float b = uCells * (.80 + .20 * smoothstep(.3, .6, fb(q.xy * 2.1))); alb = mix(alb, vec3(.020, .018, .017), b); Fe *= 1. - b; } }
#ifndef MOVES
  float edge = rip(); if (edge < .2) { alb = mix(vec3(.62, .60, .57), alb, smoothstep(.02, .2, edge)); }
  float crack = ck(0.); if (uCrack.z > 0.) alb *= (1. - .45 * ck(.22)) * (1. - .93 * crack); // wet round it, dark inside
#endif
  float lum = dot(E, vec3(.3, .5, .2)), open_;
#ifdef EXT
  open_ = smoothstep(-.25, .15, R.y);
#else
  // a room open on the viewer's side: what a surface mirrors is the sky out there or the room behind
  open_ = smoothstep(-.1, .75, R.z) * smoothstep(.0, .35, dot(D, vec3(.4)));
#endif
  vec3 Lr = mix(E * .62, env(R, rough) * uSky, open_); 
  float ndl = max(dot(N, uSunDir), 0.), sh = smoothstep(.45, .95, dot(D, vec3(.33)) / max(.22 + ndl * 1.25, .2)); vec3 H = normalize(V + uSunDir); float a2 = pow(max(rough, .12), 4.), nh = max(dot(N, H), 0.), dd = nh * nh * (a2 - 1.) + 1.; float spec = a2 / (3.1416 * dd * dd) * .25 / max(mix(nv, 1., .3) * mix(ndl, 1., .3), .1) * ndl;
  vec3 col = alb * (1. - uMetal) * E + Fe * Lr + F0 * min(spec, 12.) * sh * uDay * 1.6;
#ifdef LAMP
  col = uLamp * 7. + vec3(.10, .10, .095) * E * 4.;
#endif
#ifdef GLASS
  col += env(vec3(R.x, abs(R.y), -abs(R.z)), .1) * uSky * .18 + uLamp * .12;
#endif
#if defined(EXT) && !defined(EARTH)
  float far = length(vP - cameraPosition), hz = 1. - exp(-max(far - 230., 0.) * .00085); col = mix(col, env(normalize(vec3(-V.x, .06, -V.z)), .55) * uSky, hz * .85);
#endif
#ifdef EARTH
  col = mix(col, uVoid, smoothstep(-15., -46., vP.y));
#endif
  if (uClip.y > 0.) { float e = uClip.x - vP.z; col += vec3(1., .62, .25) * exp(-e * 3.) * uClip.y * 6.; }
#ifndef MOVES
  if (crack > 0. && vP.z > -.06) { float s = vn(vec2(vP.x * 5. + uTime * 7., vP.y * 6. - vP.x * 3.)) * .6 + vn(vec2(vP.x * 13. + uTime * 11., vP.y * 15.)) * .4; col = mix(col, (vec3(.06, .30, .46) + vec3(.55, .66, .72) * s * s * s * 1.6) * E, crack); } // where the wall is cut the water shows in it
#endif
  o = vec4(max(col, 0.), 1.);
}`;

export class Surfaces {
  constructor(tex, shared) {
    this.tex = tex;
    this.shared = shared;
    this.list = [];
  }
  /** The two depth passes of a station: whole, and with what has been cut or blown away. */
  depth(unit) {
    const o = { glslVersion: THREE.GLSL3, vertexShader: DEPTH_V, side: THREE.DoubleSide, colorWrite: false };
    return [
      new THREE.ShaderMaterial({ ...o, fragmentShader: DEPTH_F }),
      new THREE.ShaderMaterial({ ...o, fragmentShader: DEPTH_CUT, uniforms: { ...this.shared, ...unit.light } }),
    ];
  }
  /** light: 'I' | 'L' (light map), 'V' (per vertex), 'D' (moving part). */
  make(name, light, unit, uvw, maps) {
    const s = S[name] || S.steel,
      T = this.tex,
      ext = light === 'L' || (light === 'V' && ['terrain', 'rock', 'seabed'].includes(name)),
      defines = {};
    if (light === 'I' || light === 'L') defines.LM = 1;
    else if (light === 'V') defines.VC = 1;
    else defines.MOVES = 1;
    if (ext) defines.EXT = 1;
    if (name === 'terrain') defines.TERRAIN = 1;
    if (name === 'earth_cut') defines.EARTH = 1;
    if (name === 'lamp') defines.LAMP = 1;
    if (name === 'glass') defines.GLASS = 1;
    const m = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: VERT,
      fragmentShader: FRAG,
      defines,
      side: THREE.DoubleSide,
      uniforms: {
        ...this.shared,
        ...unit.light,
        tC: { value: T[s[0] + '_c'] },
        tN: { value: T[s[0] + '_n'] },
        tC2: { value: T[(name === 'terrain' ? 'cliff' : 'soil') + '_c'] },
        tN2: { value: T[(name === 'terrain' ? 'cliff' : 'soil') + '_n'] },
        uUv: { value: new THREE.Vector4(...uvw) },
        uCalm: { value: s[6] ?? 1 },
        uTile: { value: s[1] },
        uTint: { value: new THREE.Vector3(...s[2]) },
        uMetal: { value: s[3] },
        uRough: { value: s[4] },
        uNor: { value: s[5] },
        tDay: { value: maps && maps.day },
        tAux: { value: maps && maps.aux },
        uRot: { value: new THREE.Matrix3() },
        uDyn: { value: new THREE.Vector3(1, 0.8, 0) },
        uWet: { value: -99 },
      },
    });
    m.name = name;
    if (light !== 'D') {
      m.depthFunc = THREE.EqualDepth;
      m.depthWrite = false;
    }
    this.list.push(m);
    return m;
  }
}
