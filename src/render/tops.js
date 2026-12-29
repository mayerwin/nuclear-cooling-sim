// The upper face of every body of water. The section shows water from the front; from above one must
// look down onto a surface that reaches back to the far wall of its tank.
import * as THREE from 'three';
import { LIGHT } from './surface.js';
import { PAL, R } from './fluid.js';

const VERT =
  'uniform float uY, uR; out vec3 vP; void main() { vec4 w = modelMatrix * vec4(position.x * uR, uY, position.z * uR, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
const FRAG =
  'precision highp float; precision highp sampler2D;\n' +
  LIGHT +
  PAL +
  /* glsl */ `
uniform sampler2D tScene, tDepth; uniform mat4 uInvVP; uniform vec4 uVp; uniform vec2 uRes, uRound; uniform vec3 uAmb; uniform float uT, uBoil, uMud, uSky2; uniform vec3 uGapA, uGapB; in vec3 vP; out vec4 o;
float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float no(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float hgt(vec2 q) { return no(q * .9 + uTime * vec2(.20, .13)) * .6 + no(q * 2.3 - uTime * vec2(.31, .24)) * .4 + uBoil * no(q * 3.6 + uTime * vec2(1.1, -1.7)) * 1.6; }
vec3 world(vec2 uv, float z) { vec4 q = uInvVP * vec4((uv - uVp.xy) / uVp.zw * 2. - 1., z * 2. - 1., 1.); return q.xyz / q.w; }
// no water where a vessel stands in it: a box (centre, half its width, depth) or, without a depth, a circle
bool in_(vec3 g) { float x = abs(vP.x) - g.x; return g.y > 0. && (g.z > 0. ? abs(x) < g.y && vP.z > -g.z : length(vec2(x, vP.z)) < g.y); }
void main() {
  if (in_(uGapA) || in_(uGapB)) discard;
  if (vP.z > .0 || (uRound.y > 0. && length(vec2(abs(vP.x) - uRound.x, vP.z)) > uRound.y)) discard;
  vec2 uv = gl_FragCoord.xy / uRes; float zs = texture(tDepth, uv).r; if (zs < gl_FragCoord.z - 1e-6) discard;
  float e = .08, a = .05 + .16 * uBoil, h0 = hgt(vP.xz); vec3 N = normalize(vec3((h0 - hgt(vP.xz + vec2(e, 0))) / e * a, 1., (h0 - hgt(vP.xz + vec2(0, e))) / e * a));
  vec3 V = normalize(cameraPosition - vP); if (V.y < 0.) discard; float nv = max(dot(N, V), 0.), d = length(cameraPosition - vP);
  vec2 off = vec2(N.x, N.z) * .35 / d; float z2 = texture(tDepth, uv + off).r; if (z2 < gl_FragCoord.z) { off = vec2(0); z2 = zs; }
  float L = clamp(distance(world(uv + off, z2), vP), 0., 9.); vec3 bg = texture(tScene, uv + off).rgb, c = pal(uT); c = mix(c, vec3(.10, .115, .10), .75 * uMud);
  const float k = .26; vec3 tr = exp(-k * (1.35 - normalize(c + .02)) * 1.25 * L), col = bg * tr + c * uAmb * (1. - exp(-(k * 1.5 + .12) * (L + .25))) * 1.5 * (.86 + .28 * h0);
  vec3 r = reflect(-V, N), rf = mix(uAmb * .55, env(vec3(r.x, abs(r.y), r.z), .25) * uSky, uSky2); col = mix(col, rf, .03 + .62 * pow(1. - nv, 5.)); col += uAmb * .5 * pow(max(dot(N, normalize(V + uSunDir)), 0.), 160.);
  col = mix(col, uAmb * vec3(.80, .87, .90), uBoil * .55 * smoothstep(.62, .80, no(vP.xz * 2.7 + uTime * vec2(.8, -.6)))); o = vec4(col, 1.); }`;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const rect = (u0, u1, d) => {
  const g = new THREE.PlaneGeometry(u1 - u0, d);
  g.rotateX(-Math.PI / 2);
  g.translate((u0 + u1) / 2, 0, -d / 2);
  return g;
};
const disc = (r0, r1) => {
  const g = new THREE.RingGeometry(r0, r1, 48, 1, 0, Math.PI);
  g.rotateX(-Math.PI / 2);
  return g;
};
const arch = (r, h, x) => r * Math.sqrt(Math.max(0, 1 - (x / h) * (x / h)));

export class Tops {
  constructor(unit, shared, scene, D) {
    this.root = new THREE.Group();
    scene.add(this.root);
    const P = unit.kind === 'passive',
      C = D.CTMT[unit.kind],
      B = D.BASEMENT,
      Q = D.PUMPROOM,
      K = D.COND,
      L = (this.list = []);
    // region, geometry, centre, what decides its radius (null: nothing to see), how open to the sky it is
    const add = (r, g, at, size, o = {}) => {
      const u = {
        ...shared,
        uAmb: unit.light.uAmb,
        uY: { value: 0 },
        uR: { value: 1 },
        uT: { value: 0.12 },
        uBoil: { value: 0 },
        uMud: { value: o.mud || 0 },
        uSky2: { value: o.sky || 0 },
        uRound: { value: new THREE.Vector2(...(o.round || [0, 0])) },
        uGapA: { value: new THREE.Vector3(...(o.gaps ? o.gaps[0] : [0, 0, 0])) },
        uGapB: { value: new THREE.Vector3(...(o.gaps ? o.gaps[1] : [0, 0, 0])) },
      };
      const m = new THREE.Mesh(
        g,
        new THREE.ShaderMaterial({
          glslVersion: THREE.GLSL3,
          vertexShader: VERT,
          fragmentShader: FRAG,
          uniforms: u,
          transparent: true,
          depthTest: false,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      m.frustumCulled = false;
      m.renderOrder = 9.5;
      m.position.x = unit.sign * at;
      m.scale.x = unit.sign;
      this.root.add(m);
      L.push({ r, u, m, size });
    };
    const wall = P ? C.ri : C.ri,
      one = (a, b) => (y) => (y > a && y < b ? 1 : 0);
    if (P) {
      const p = D.POOL;
      add(R.store, rect(p.u0 - 0.05, p.u1 + 0.4, 9.4), 0, one(p.y0 + 0.05, p.y1), { round: [D.CX, 18.13] });
      const [a, b, y0, y1] = C.tank;
      add(R.roof, disc(a - 0.05, b + 0.05), D.CX, one(y0 + 0.05, y1), { sky: 0.5 });
    } else {
      const k = D.TANK;
      add(R.store, rect(k.u0 - 0.05, k.u1 + 0.05, k.z || 5.5), 0, one(k.y0 + 0.05, k.y1));
    }
    const T = D.PRESS[unit.kind],
      k = T.r * 0.62;
    add(R.press, disc(0, 1), T.u, (y) => (y < T.y0 + 0.02 || y > T.y1 ? 0 : y < T.y0 + k ? arch(T.r, k, T.y0 + k - y) : T.r));
    if (P) add(R.gutter, disc(C.gutter[0] + 0.16, C.ri), D.CX, one(C.gutter[2], C.gutter[3]));
    add(R.sgwater, disc(0, 1), D.SGU, (y) =>
      y < 16.3
        ? 0
        : y < 24
          ? 3.12
          : y < 26.6
            ? 3.12 + 1.05 * ((y - 24) / 2.6) ** 2 * (3 - (2 * (y - 24)) / 2.6)
            : y < 32.4
              ? 4.17
              : 0,
    );
    add(R.primary, disc(0, 1), D.CORE.u, (y) =>
      y > 20.6 ? 0 : y > 17.1 ? arch(4.2, 3.9, y - 17.1) : y > 4.9 ? 4.22 : y > 1.7 ? arch(4.2, 3.4, 4.9 - y) : 0,
    );
    add(R.condenser, rect(K.u0 + K.box + 0.2, K.u1 - K.box - 0.2, 4.6), 0, one(K.y0 + 0.05, K.y1));
    const q = D.TANK,
      t = D.PRESS.passive;
    add(R.ctmt, disc(0, 1), D.CX, (y) => (y > D.FLOOR + 0.03 ? wall : 0), {
      gaps: [P ? [t.u, t.r + 0.2, 0] : [(q.u0 + q.u1) / 2, (q.u1 - q.u0) / 2 + 0.28, q.z + 0.28], [D.CORE.u, 4.4, 0]],
    });
    add(R.cellar, rect(B.u0, B.u1, 15), 0, one(B.y0 + 0.05, B.y1 - 0.05), { mud: 1 });
    add(R.cellar, rect(Q.u0, Q.u1, 7), 0, one(Q.y0 + 0.05, Q.y1 - 0.05), { mud: 1 });
    add(R.hall, rect(D.HALL.u0 + D.HALL.wall, D.HALL.u1 - D.HALL.wall, 22), 0, one(0.03, 2), { mud: 1 });
    add(R.hall, rect(13.95, D.HALL.u0 + D.HALL.wall, 60), 0, one(0.03, 2), { mud: 1, sky: 0.4 });
  }
  /** R0: the section's own levels and temperatures, so the two can never disagree. */
  set(s, R0, level) {
    for (const q of this.list) {
      const v = R0[q.r],
        size = v.x > 90 ? 0 : q.size(v.x);
      q.m.visible = size > 0 && !(q.r === R.primary && level > 21);
      if (!q.m.visible) continue;
      q.u.uY.value = v.x - 0.02;
      q.u.uR.value = size;
      q.u.uT.value = q.r === R.sgwater || q.r === R.primary ? v.z : (v.y + v.z) / 2;
      q.u.uBoil.value = clamp(v.w, 0, 1);
    }
  }
}
