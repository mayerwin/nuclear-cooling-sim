// Electricity one can follow: out of the generator, over the bay and over the hills when the turbine turns, and
// in to every pump that needs it. A dead cable is dark. Sparks run the way the power goes.
import * as THREE from 'three';
import { PYLON } from './shore.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const NAME = ['out', 'supply', 'diesel', 'bus', 'rcp', 'inject', 'sea', 'feed', 'bay', 'mast'];
const N = NAME.length;
const VERT = `in vec3 tang; in vec3 info; uniform float uPx, uLive[${N}]; uniform vec3 uCam; out vec3 vI, vP; out float vL, vD;
void main() { vec4 w = modelMatrix * vec4(position, 1.); vec3 T = normalize(mat3(modelMatrix) * tang), V = normalize(uCam - w.xyz), n = normalize(cross(T, V)); float far = length(uCam - w.xyz) * uPx, r = max(info.z, far * .8) * 3.4; w.xyz += n * info.y * r; vD = length(uCam - w.xyz); vL = uLive[int(info.x + .5)]; vI = vec3(uv.x, info.y, info.z); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FRAG = `precision highp float; precision highp sampler2D; uniform sampler2D tDepth, tWave; uniform vec4 uWaveWin; uniform vec2 uRes; uniform float uTime, uShow; uniform vec3 uAmb, uCam; in vec3 vI, vP; in float vL, vD; out vec4 o;
// the water at the cut stands before everything in the bay
bool drowned() { if (vP.z > -30.) return false; vec3 q = uCam + (vP - uCam) * (uCam.z + .1) / (uCam.z - vP.z); vec2 a = vec2(abs(q.x), q.y); return (a.x < 12.6 || a.x > 92.6) && q.y < texture(tWave, (vec2(clamp(q.x, a.x < 12.6 ? -11.6 : -149., a.x < 12.6 ? 11.6 : 149.), -.6) - uWaveWin.xy) / uWaveWin.zw).r; }
void main() { if (drowned() || texture(tDepth, gl_FragCoord.xy / uRes).r < gl_FragCoord.z - 1e-6) discard; float q = abs(vI.y), k = 1. - smoothstep(.24, .34, q), live = min(abs(vL), 1.), f = fract(sign(vL) * (vI.x * .115) - uTime * .8), p = pow(f, 7.) + .75 * smoothstep(.10, .0, f); vec3 e = vec3(1., .74, .16); float hz = 1. - exp(-max(vD - 260., 0.) * .0012); vec3 c = mix(mix(vec3(.05, .055, .065), vec3(.34, .39, .44), hz) * (uAmb * 1.2 + .015), e * (.42 + 2.6 * p), live) * k; float halo = live * (.10 + p) * exp(-q * q * 7.) * (1. - k); o = vec4((c + e * halo * 1.1) * uShow, k * uShow); }`;

// u outward, y up, z towards the viewer: along the rooms behind the pipes, and on the cut where it runs through ground
const LINES = {
  out: [
    [21.6, 19.3, -0.9],
    [21.6, 25.4, -0.9],
    [21.6, 25.8, -1.6],
    [21.6, 25.8, -21],
    [21.6, 29.25, -21],
  ],
  supply: [
    [21.6, 29.25, -21],
    [21.6, 25.8, -21],
    [43.25, 25.8, -21],
    [43.25, 25.8, -1.7],
    [43.25, 0.35, -1.7],
  ],
  diesel: [
    [42.6, -5.3, -3.5],
    [42.6, -2.6, -2.6],
    [42.6, -1.3, -0.4],
    [42.6, -1.0, 0.04],
    [42.6, 0.0, 0.04],
    [42.6, 0.35, -1.7],
    [43.25, 0.35, -1.7],
  ],
  bus: [
    [43.25, 0.35, -1.7],
    [47.2, 0.35, -1.7],
    [47.2, -0.1, 0.04],
    [47.2, -5.4, 0.04],
    [67.8, -5.4, 0.04],
  ],
  rcp: [
    [67.8, -5.4, 0.04],
    [67.8, -3.55, 0.04], // out of the floor first, and only then back to the motor: below it the concrete hides it
    [67.8, -3.2, -1.0],
    [67.8, 3.1, -1.0],
  ],
  inject: [
    [67.8, -5.4, 0.04],
    [80, -5.4, 0.04],
    [80, -4.05, 0.04],
    [80, -3.0, -0.8],
  ],
  sea: [
    [43.25, 0.35, -1.7],
    [24.6, 0.35, -1.7],
    [24.6, 0.1, -1.5],
    [24.6, -10.9, -1.5],
    [25.4, -11.7, -1.0],
  ],
  feed: [
    [47.2, 0.35, -1.7],
    [47.2, 1.0, -1.4],
    [47.2, 1.9, -0.6],
  ],
};
// One line of pylons for both stations: out over the bay, up the far shore and away behind the ridge, to homes one
// never sees. Each station hangs its three wires on its own side of it.
const TALL = 36,
  ARMS = [
    [0.68, 6],
    [0.8, 7.2],
    [0.92, 5.2],
  ];
const line = () => {
  const L = [],
    at = (k, h, w, i) => (k < 0 ? [20.3 + 1.3 * i, 29.25, -21] : [w, PYLON[k][1] + TALL * h - 1.6, PYLON[k][0]]);
  for (let k = 0; k < PYLON.length; k++)
    for (const [i, [h, w]] of ARMS.entries()) {
      const a = at(k - 1, h, w, i),
        b = at(k, h, w, i),
        p = [];
      for (let i = 0; i <= 14; i++) {
        const t = i / 14;
        p.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - (k ? 14 : 6) * t * (1 - t), a[2] + (b[2] - a[2]) * t]);
      }
      L.push(p);
    }
  return L;
};
/** The three wires of a station as far as the second tower, for whoever wants to point at them. */
export const wires = () => line().slice(0, 6);
const pylons = () =>
  PYLON.flatMap(([z, y0]) => {
    const y = (h) => y0 + TALL * h,
      w = (h) => 3.2 - 2.55 * Math.min(1, h / 0.66),
      L = [];
    for (const s of [-1, 1])
      L.push([
        [s * 3.2, y(0), z],
        [s * 0.65, y(0.66), z],
        [s * 0.5, y(0.93), z],
        [0, y(1), z],
      ]);
    const H = [0, 0.22, 0.39, 0.53, 0.66, 0.79, 0.92];
    for (let i = 1; i < H.length; i++)
      for (const s of [-1, 1])
        L.push([
          [s * w(H[i - 1]), y(H[i - 1]), z],
          [-s * w(H[i]), y(H[i]), z],
        ]);
    for (const [h, a] of ARMS)
      for (const s of [-1, 1]) {
        L.push([
          [0, y(h), z],
          [s * a, y(h), z],
          [0, y(h + 0.055), z],
        ]);
        L.push([
          [s * a, y(h), z],
          [s * a, y(h) - 1.6, z],
        ]);
      }
    return L;
  });

/** Where a torn wire lies x seconds after it broke. It swings down round the end that still holds, over the edge of
    the roof on this side, and what is longer than the tower is high floats on the bay. P: the wire as it hung. */
const SEA = -2.7,
  EDGE = [25.95, -31.5]; // the edge of the roof behind the hall
function torn(P, x) {
  const n = P.length,
    mid = n / 2,
    far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])),
    turn = (Math.PI / 2) * Math.min(1, (x / 2.1) ** 2),
    out = [];
  for (const near of [true, false]) {
    const Q = near ? P.slice(0, mid) : P.slice(mid).reverse(),
      a = Q[0],
      b = Q[Q.length - 1],
      l = Math.hypot(b[0] - a[0], b[2] - a[2]),
      h = [(b[0] - a[0]) / l, (b[2] - a[2]) / l], // along the ground, away from the end that holds
      lean = Math.atan2(a[1] - b[1], l),
      w = Math.max(lean, lean + (Math.PI / 2 - lean) * (turn / (Math.PI / 2))),
      k = near ? (EDGE[1] - a[2]) / h[1] : 0,
      top = near ? [a[0] + h[0] * k, EDGE[0], a[2] + h[1] * k] : a,
      s0 = near ? far(a, top) : 0;
    let s = 0;
    const R = Q.map((p, i) => {
      if (i) s += far(p, Q[i - 1]);
      if (x <= 0) return p;
      if (s < s0) return a.map((v, j) => v + ((top[j] - v) * s) / s0);
      const d = s - s0,
        deep = (top[1] - SEA) / Math.sin(w), // so much of it hangs before it meets the water
        u = Math.min(d, deep),
        r = u * Math.cos(w) + Math.max(0, d - deep);
      return [top[0] + h[0] * r, top[1] - u * Math.sin(w), top[2] + h[1] * r];
    });
    out.push(near ? R : R.reverse());
  }
  return out;
}

/** A line with round corners. */
const soft = (P, r) => {
  const out = [P[0]],
    mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t),
    far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
  for (let i = 1; i < P.length - 1; i++) {
    const [a, b, c] = [P[i - 1], P[i], P[i + 1]],
      la = far(a, b),
      lc = far(b, c),
      k = Math.min(r, la * 0.45, lc * 0.45),
      p = mix(b, a, k / la),
      q = mix(b, c, k / lc);
    for (let j = 0; j <= 6; j++) out.push(mix(mix(p, b, j / 6), mix(b, q, j / 6), j / 6));
  }
  out.push(P[P.length - 1]);
  return out;
};

export class Power {
  constructor(unit, shared, stage, sign) {
    const P = [],
      T = [],
      I = [],
      U = [],
      X = [];
    const strip = (id, pts, r, piece = 2) => {
      // cut long runs so that a spark has corners to turn
      const q = [pts[0]];
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1],
          b = pts[i],
          n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / piece));
        for (let k = 1; k <= n; k++) q.push(a.map((v, j) => v + ((b[j] - v) * k) / n));
      }
      let s = 0;
      for (let i = 1; i < q.length; i++) {
        const a = q[i - 1],
          b = q[i],
          t = b.map((v, j) => v - a[j]),
          l = Math.hypot(...t) || 1,
          o = P.length / 3;
        for (const [p, d] of [
          [a, s],
          [b, s + l],
        ])
          for (const e of [-1, 1]) {
            P.push(...p);
            T.push(t[0] / l, t[1] / l, t[2] / l);
            I.push(NAME.indexOf(id), e, r);
            U.push(d, 0);
          }
        X.push(o, o + 1, o + 2, o + 2, o + 1, o + 3);
        s += l;
      }
      return s;
    };
    const fine = (pts, piece) => {
      const q = [pts[0]];
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1],
          b = pts[i],
          n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / piece));
        for (let k = 1; k <= n; k++) q.push(a.map((v, j) => v + ((b[j] - v) * k) / n));
      }
      return q;
    };
    // a cable is one band that turns with its way, so no corner of it can gape
    const cable = (id, q, r) => {
      let s = 0;
      const o = P.length / 3;
      q.forEach((c, i) => {
        const a = q[Math.max(0, i - 1)],
          b = q[Math.min(q.length - 1, i + 1)],
          t = b.map((v, j) => v - a[j]),
          l = Math.hypot(...t) || 1;
        if (i) s += Math.hypot(...c.map((v, j) => v - a[j]));
        for (const e of [-1, 1]) {
          P.push(...c);
          T.push(t[0] / l, t[1] / l, t[2] / l);
          I.push(NAME.indexOf(id), e, r);
          U.push(s, 0);
        }
        if (i) X.push(o + 2 * i - 2, o + 2 * i - 1, o + 2 * i, o + 2 * i, o + 2 * i - 1, o + 2 * i + 1);
      });
    };
    // only the active station has an emergency pump to feed
    for (const id in LINES) if (id !== 'inject' || sign < 0) cable(id, fine(soft(LINES[id], 0.5), 2), 0.11);
    // the three wires over the bay are the ones that can tear: each is two halves that meet in the middle
    this.wires = [];
    line().forEach((p, i) => {
      if (i > 2) return cable('bay', fine(p, 12), 0.05);
      const q = fine(p, 2.5),
        m = q.length >> 1;
      this.wires.push({ at: P.length / 3, q: [...q.slice(0, m + 1), ...q.slice(m)] });
      cable('bay', q.slice(0, m + 1), 0.05);
      cable('bay', q.slice(m), 0.05);
    });
    if (sign < 0) for (const p of pylons()) strip('mast', p, 0.11, 99);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('tang', new THREE.Float32BufferAttribute(T, 3));
    g.setAttribute('info', new THREE.Float32BufferAttribute(I, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    g.setIndex(X);
    this.g = g;
    this.x = 0;
    this.live = new Array(N).fill(0);
    this.u = {
      uPx: shared.uPx,
      uCam: shared.uCam,
      uTime: shared.uTime,
      tDepth: stage.uDepth,
      uRes: stage.res,
      uAmb: unit.light.uAmb,
      uLive: { value: this.live },
      uShow: { value: 1 },
      tWave: shared.tWave,
      uWaveWin: shared.uWaveWin,
    };
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: this.u,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
      }),
    );
    this.mesh.scale.x = sign;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10.5;
    stage.glass.add(this.mesh);
  }
  /** Lay the three wires over the bay where they are x seconds after they tore. */
  tear(x) {
    x = Math.max(0, Math.min(3, x));
    if (x === this.x) return;
    this.x = x;
    const { position: p, tang: t } = this.g.attributes;
    for (const { at, q } of this.wires) {
      let o = at;
      for (const R of torn(q, x))
        R.forEach((c, i) => {
          const a = R[Math.max(0, i - 1)],
            b = R[Math.min(R.length - 1, i + 1)],
            d = b.map((v, j) => v - a[j]),
            l = Math.hypot(...d) || 1;
          for (let e = 0; e < 2; e++, o++) {
            p.setXYZ(o, ...c);
            t.setXYZ(o, d[0] / l, d[1] / l, d[2] / l);
          }
        });
    }
    p.needsUpdate = t.needsUpdate = true;
  }
  /** since: seconds since the line was torn, below nothing if it holds. */
  set(s, dt, since = -1) {
    this.tear(since);
    const gen = clamp(s.mwe / 400),
      ac = s.ac ? 1 : 0,
      run = (n) => ac * clamp(n * 4),
      main = s.rcp ? s.nPrimary : 0, // a pump that is only running down takes no current
      to = {
        out: gen,
        bay: since >= 0 ? 0 : s.mwe > 1 ? gen : s.grid ? -0.45 : 0,
        mast: 0,
        supply: s.grid ? 1 : 0,
        diesel: s.diesel ? 1 : 0,
        bus: ac * clamp((main + s.nInject) * 4),
        rcp: run(main),
        inject: run(s.nInject),
        sea: run(s.nSea),
        feed: run(s.nFeed),
      };
    NAME.forEach((n, i) => {
      const v = this.live[i],
        t = to[n];
      this.live[i] = this.now ? t : v * t < 0 ? 0 : v + (t - v) * (1 - Math.exp(-dt * (Math.abs(t) > Math.abs(v) ? 3 : 6)));
    });
    this.now = false;
  }
}
