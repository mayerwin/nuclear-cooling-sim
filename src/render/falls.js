// Water that falls through the air, and the steam that stands in the chimney's mouth: the two things that the
// section, which only knows pipes and vessels, leaves out.
import * as THREE from 'three';
import { LIGHT } from './surface.js';
import { PAL } from './fluid.js';

/** How much steam hangs over the shell: none over a dry one, and none while it is still as cool as the hall. */
export const mist = (s) => {
  const warm = Math.min(1, Math.max(0, (s.tShell - 41) / 15));
  return s.qFilm < 0.005 ? 0 : Math.min(1, Math.max(0, s.qFilm * 1.3 + (s.qAir - 0.25) * 0.35)) * warm * warm * (3 - 2 * warm);
};
const NOISE = `float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float no(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
`;
const FALL_V = `uniform vec4 uFrom; uniform float uZ; out vec2 vQ; out float vH; void main() { float h = uFrom.y - uFrom.z, t = .5 - position.y; vQ = vec2(position.x * 2., t * h); vH = h; gl_Position = projectionMatrix * viewMatrix * vec4(uFrom.x + position.x * uFrom.w * (1. + .25 * t), uFrom.y - t * h, uZ, 1.); }`;
const FALL_F =
  'precision highp float;\n' +
  LIGHT +
  PAL +
  NOISE +
  `uniform vec3 uAmb; uniform float uAmt, uZ, uMud; uniform highp sampler2D tDepth; uniform vec2 uRes; in vec2 vQ; in float vH; out vec4 o;
void main() { if (uZ < -.5 && texture(tDepth, gl_FragCoord.xy / uRes).r < gl_FragCoord.z) discard; float s = no(vec2(vQ.x * 3.1, vQ.y * .9 - uTime * 6.)) * .6 + no(vec2(vQ.x * 7., vQ.y * 2.2 - uTime * 9.)) * .4, e = 1. - smoothstep(.45 + .4 * s, 1., abs(vQ.x)); vec3 L = max(uAmb, vec3(.30, .34, .38)), c = pal(.13) * L * (1.5 + .7 * s) + vec3(.62, .80, .92) * L * pow(s, 3.) * .55; c = mix(c, vec3(.30, .30, .25) * L * (.6 + 1.1 * s * s), uMud); o = vec4(c, e * uAmt * (.62 + .38 * s)); }`;
// the steam that stands in the chimney: a real volume, walked through from where the eye enters it
const STEAM_V =
  'out vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
const STEAM_F =
  'precision highp float; precision highp sampler2D;\n' +
  LIGHT +
  `uniform sampler2D tDepth; uniform vec2 uRes; uniform float uAmt; uniform vec4 uBox; in vec3 vP; out vec4 o;
float h3(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
void main() { if (texture(tDepth, gl_FragCoord.xy / uRes).r < gl_FragCoord.z - 1e-6) discard; vec3 d = normalize(vP - cameraPosition), p = vP - vec3(uBox.x, 0., 0.); float R = uBox.y, A = max(1e-4, dot(d.xz, d.xz)), B = dot(p.xz, d.xz), C = dot(p.xz, p.xz) - R * R, far = (-B + sqrt(max(0., B * B - A * C))) / A;
  if (d.y < -1e-4) far = min(far, (uBox.z - p.y) / d.y); if (d.y > 1e-4) far = min(far, (uBox.w - p.y) / d.y); if (d.z > 1e-4) far = min(far, -p.z / d.z); if (far <= 0.) discard;
  float st = far / 12., t = st * h3(vec3(gl_FragCoord.xy, 3.)), T = 1.; vec3 L = vec3(0.);
  for (int i = 0; i < 12; i++, t += st) { vec3 q = p + d * t; float h = (q.y - uBox.z) / (uBox.w - uBox.z), n = n3(q * .62 - vec3(0., uTime * .9, 0.)) * .65 + n3(q * 1.5 + vec3(3., -uTime * 1.5, 1.)) * .35, k = uAmt * smoothstep(0., .8, h) * smoothstep(.22, .72, n + .25 * h) * smoothstep(1., .86, length(q.xz) / R) * .62, a = 1. - exp(-k * st); L += T * a * (uDay * (.30 + .14 * h + .46 * n) + .02); T *= 1. - a; }
  o = vec4(L / max(1e-3, 1. - T), 1. - T); }`;

export class Falls {
  constructor(unit, shared, D) {
    const C = D.CTMT.passive,
      cx = D.CX,
      crown = (x) => D.SPRING + (C.hi + C.shell) * Math.sqrt(1 - (x / (C.ri + C.shell)) ** 2),
      quad = new THREE.PlaneGeometry(1, 1),
      o = { transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, glslVersion: THREE.GLSL3 };
    this.root = new THREE.Group();
    unit.wet.add(this.root);
    const put = (g, vertexShader, fragmentShader, uniforms, order) => {
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...o, vertexShader, fragmentShader, uniforms }));
      m.frustumCulled = false;
      m.renderOrder = order;
      this.root.add(m);
      return m;
    };
    const s = unit.sign,
      fall = (x, y0, y1, w, z = -0.05, mud = 0) => {
        const u = {
          ...shared,
          uAmb: unit.light.uAmb,
          uZ: { value: z },
          uMud: { value: mud },
          uFrom: { value: new THREE.Vector4(s * (cx + x), y0, y1, w) },
          uAmt: { value: 0 },
        };
        return { u, m: put(quad, FALL_V, FALL_F, u, 10.4) };
      };
    // the wave runs in over the floor of the hall and down the two ways to the rooms below
    this.down = [D.SHAFT, D.HATCH].map((q) => fall((q.u0 + q.u1) / 2 - cx, 0.1, -5, (q.u1 - q.u0) * 0.86, -0.12, 0.8));
    // out of the red pipe into the spare tank
    if (unit.kind === 'active') this.hose = fall(88.4 - cx, 6.3, 4, 0.5, -0.08);
    if (unit.kind !== 'passive') return;
    // out of the two roof pipes onto the crown, and out of the gutter's spout into the pool
    this.film = [1.6, -1.6].map((x) => fall(x, 48.6, crown(1.6), 0.72));
    this.rain = fall(C.spout[0], C.spout[1] + 0.05, 31, 0.46);
    // through the crack in the wall of the pool, down behind the machines to the floor
    this.leak = fall(10.15, 23.7, D.FLOOR, 1.5, -1.05);
    const h = [52, 60.75],
      u = { ...shared, uBox: { value: new THREE.Vector4(cx, C.chimney - 0.02, ...h) }, uAmt: { value: 0 } },
      face = new THREE.PlaneGeometry(2 * C.chimney, h[1] - h[0]).translate(cx, (h[0] + h[1]) / 2, 0),
      top = new THREE.CircleGeometry(C.chimney, 48, 0, Math.PI).rotateX(-Math.PI / 2).translate(cx, h[1], 0);
    this.steam = { u, m: [face, top].map((g) => put(g, STEAM_V, STEAM_F, u, 8.9)) };
  }
  /** hall: how high the water stands on the floor of the hall; deep: in the rooms below. */
  flood(hall, deep, hose, tank) {
    for (const f of this.down) {
      f.m.visible = hall > 0.03 && deep < -0.9;
      f.u.uFrom.value.y = 0.05 + hall * 0.55;
      f.u.uFrom.value.z = Math.min(deep, -0.3);
      f.u.uAmt.value = Math.min(1, 0.45 + hall);
    }
    if (this.hose) {
      this.hose.m.visible = hose > 0.02;
      this.hose.u.uFrom.value.z = tank;
      this.hose.u.uAmt.value = Math.min(1, 0.4 + hose);
    }
  }
  set(s, pool) {
    for (const f of this.film) {
      f.m.visible = s.qFilm > 0.01;
      f.u.uAmt.value = Math.min(1, 0.55 + s.qFilm);
    }
    this.rain.m.visible = s.qRain > 0.005;
    this.rain.u.uAmt.value = Math.min(1, 0.5 + s.qRain);
    this.rain.u.uFrom.value.z = Math.max(22, Math.min(32.6, pool));
    this.leak.m.visible = s.poolCrack > 0 && s.qCrack > 0.02;
    this.leak.u.uAmt.value = Math.min(1, 0.35 + s.qCrack);
    this.leak.u.uFrom.value.z = -4 + s.sump;
    const a = mist(s);
    for (const m of this.steam.m) m.visible = a > 0.02;
    this.steam.u.uAmt.value = a;
  }
}
