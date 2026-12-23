// Electricity one can follow: out of the generator and over the hills when the turbine turns, and in to
// every pump that needs it. A dead cable is dark. Sparks run the way the power goes.
import * as THREE from 'three';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const NAME = ['out', 'over', 'supply', 'diesel', 'bus', 'rcp', 'inject', 'sea', 'feed', 'bay', 'mast'];
const N = NAME.length;
const VERT = `in vec3 tang; in vec3 info; uniform float uPx, uLive[${N}]; uniform vec3 uCam; out vec3 vI; out float vL, vD;
void main() { vec4 w = modelMatrix * vec4(position, 1.); vec3 T = normalize(mat3(modelMatrix) * tang), V = normalize(uCam - w.xyz), n = normalize(cross(T, V)); float far = length(uCam - w.xyz) * uPx, r = max(info.z, far * .8) * 3.4; w.xyz += n * info.y * r; vD = length(uCam - w.xyz); vL = uLive[int(info.x + .5)]; vI = vec3(uv.x, info.y, info.z); gl_Position = projectionMatrix * viewMatrix * w; }`;
const FRAG = `precision highp float; precision highp sampler2D; uniform sampler2D tDepth; uniform vec2 uRes; uniform float uTime, uShow; uniform vec3 uAmb; in vec3 vI; in float vL, vD; out vec4 o;
void main() { if (texture(tDepth, gl_FragCoord.xy / uRes).r < gl_FragCoord.z - 1e-6) discard; float q = abs(vI.y), k = 1. - smoothstep(.24, .34, q), live = min(abs(vL), 1.), f = fract(sign(vL) * (vI.x * .115) - uTime * .8), p = pow(f, 7.) + .75 * smoothstep(.10, .0, f); vec3 e = vec3(1., .74, .16); float hz = 1. - exp(-max(vD - 260., 0.) * .0012); vec3 c = mix(mix(vec3(.05, .055, .065), vec3(.34, .39, .44), hz) * (uAmb + .2), e * (.42 + 2.6 * p), live) * k; float halo = live * (.10 + p) * exp(-q * q * 7.) * (1. - k); o = vec4((c + e * halo * 1.1) * uShow, k * uShow); }`;

// u outward, y up, z towards the viewer: along the rooms behind the pipes, and on the cut where it runs through ground
const LINES = {
  out: [
    [21.6, 19.3, -0.9],
    [21.6, 25.4, -0.9],
    [21.6, 25.8, -1.6],
    [21.6, 25.8, -21],
  ],
  supply: [
    [47.2, 25.8, -21],
    [47.2, 25.8, -1.7],
    [47.2, 0.35, -1.7],
  ],
  diesel: [
    [42.6, -5.3, -3.5],
    [42.6, -2.6, -2.6],
    [42.6, -1.3, -0.4],
    [42.6, -1.0, 0.04],
    [42.6, 0.0, 0.04],
    [42.6, 0.35, -1.7],
    [47.2, 0.35, -1.7],
  ],
  bus: [
    [47.2, 0.35, -1.7],
    [47.2, -0.1, 0.04],
    [47.2, -5.4, 0.04],
    [67.8, -5.4, 0.04],
  ],
  rcp: [
    [67.8, -5.4, 0.04],
    [67.8, -4.05, 0.04],
    [67.8, -3.6, -1.0],
    [67.8, 3.1, -1.0],
  ],
  inject: [
    [67.8, -5.4, 0.04],
    [80, -5.4, 0.04],
    [80, -4.05, 0.04],
    [80, -3.0, -0.8],
  ],
  sea: [
    [47.2, 0.35, -1.7],
    [25.4, 0.35, -1.7],
    [25.4, -0.1, 0.04],
    [25.4, -10.3, 0.04],
    [25.4, -11.7, -1.0],
  ],
  feed: [
    [47.2, 3.4, -1.7],
    [47.2, 2.3, -0.6],
  ],
};
// the overhead line as it was built in Blender (coast.py): three pylons, six wires, each hanging in its own curve
const PYLON = [
  [33, 44, 0],
  [92, 52, 0],
  [178, 58, 11.55],
];
const overhead = () => {
  const L = [];
  for (let k = 1; k < 3; k++)
    for (const [h, w] of [
      [0.7, 6.4],
      [0.82, 7.6],
      [0.94, 5.4],
    ])
      for (const s of [-1, 1]) {
        const [a, b] = [PYLON[k - 1], PYLON[k]].map(([u, d, y]) => [u + s * w, y + 30 * h - 1.2, -d]),
          p = [];
        for (let i = 0; i <= 28; i++) {
          const t = i / 28;
          p.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 16.8 * t * (1 - t), a[2] + (b[2] - a[2]) * t]);
        }
        L.push(p);
      }
  return L;
};

// the line across the bay, from the roof of the turbine hall to the city: masts that stand in the sea
const BAY = [
  [15, 100],
  [11.5, 235],
  [8, 400],
  [5, 575],
];
const ARMS = [
  [0.72, 6.2],
  [0.86, 5],
];
const bay = () => {
  const L = [],
    at = (k, h, w) =>
      k < 0 ? [21.6, 25.8, -21] : k === BAY.length ? [3 + w * 0.6, 4 + 16 * h, -712] : [BAY[k][0] + w, 33 * h - 5, -BAY[k][1]];
  for (let k = 0; k <= BAY.length; k++)
    for (const [h, w] of ARMS)
      for (const s of [-1, 1]) {
        const a = at(k - 1, h, s * w),
          b = at(k, h, s * w),
          p = [];
        for (let i = 0; i <= 14; i++) {
          const t = i / 14;
          p.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - (k ? 15 : 5) * t * (1 - t), a[2] + (b[2] - a[2]) * t]);
        }
        L.push(p);
      }
  return L;
};
const masts = () =>
  BAY.flatMap(([u, d]) => {
    const y = (h) => 33 * h - 5,
      w = (h) => 3.1 - 2.5 * Math.min(1, h / 0.72),
      L = [
        [
          [u - 3.1, y(0), -d],
          [u - 0.6, y(0.72), -d],
          [u, y(1), -d],
        ],
        [
          [u + 3.1, y(0), -d],
          [u + 0.6, y(0.72), -d],
          [u, y(1), -d],
        ],
      ];
    const H = [0, 0.24, 0.43, 0.58, 0.7];
    for (let i = 1; i < H.length; i++)
      for (const s of [-1, 1])
        L.push([
          [u + s * w(H[i - 1]), y(H[i - 1]), -d],
          [u - s * w(H[i]), y(H[i]), -d],
        ]);
    for (const [h, a] of ARMS)
      L.push([
        [u - a, y(h), -d],
        [u, y(h + 0.045), -d],
        [u + a, y(h), -d],
        [u - a, y(h), -d],
      ]);
    return L;
  });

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
    for (const id in LINES) strip(id, LINES[id], 0.11);
    for (const p of overhead()) strip('over', p, 0.05);
    for (const p of bay()) strip('bay', p, 0.05, 12);
    for (const p of masts()) strip('mast', p, 0.1, 99);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('tang', new THREE.Float32BufferAttribute(T, 3));
    g.setAttribute('info', new THREE.Float32BufferAttribute(I, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    g.setIndex(X);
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
  set(s, dt) {
    const gen = clamp(s.mwe / 400),
      ac = s.ac ? 1 : 0,
      run = (n) => ac * clamp(n * 4),
      to = {
        out: gen,
        over: s.mwe > 1 ? gen : s.grid ? -0.45 : 0,
        bay: gen,
        mast: 0,
        supply: s.grid ? 1 : 0,
        diesel: s.diesel ? 1 : 0,
        bus: ac * clamp((s.nPrimary + s.nInject) * 4),
        rcp: run(s.nPrimary),
        inject: run(s.nInject),
        sea: run(s.nSea),
        feed: run(s.nFeed),
      };
    NAME.forEach((n, i) => {
      const v = this.live[i],
        t = to[n];
      this.live[i] = v * t < 0 ? 0 : v + (t - v) * (1 - Math.exp(-dt * (Math.abs(t) > Math.abs(v) ? 3 : 6)));
    });
  }
}
