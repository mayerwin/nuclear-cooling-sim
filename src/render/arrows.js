// Small arrows that ride along every circuit at the pace of its flow. They answer "which way does it go"
// at any distance; the circuit the story talks about gets bright ones, the others stay faint.
import * as THREE from 'three';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const MAX = 420,
  GAP = 3.6;
const VERT = `in vec4 at; in float al; uniform float uPx; uniform vec3 uCam; out vec2 vQ; out float vA;
void main() { vQ = position.xy * 2.; vA = al; float d = length(uCam - vec3(at.xy, 0.)), s = clamp(d * uPx * mix(7., 10., al), .34, 1.9); vec2 t = at.zw, q = vQ * s; vec3 w = vec3(at.xy + t * q.x + vec2(-t.y, t.x) * q.y, .14); gl_Position = al < .02 ? vec4(9.) : projectionMatrix * viewMatrix * vec4(w, 1.); }`;
const FRAG = `precision highp float; in vec2 vQ; in float vA; out vec4 o; void main() { float d = abs(vQ.x + abs(vQ.y) * .85 - .38), e = max(d - .15, abs(vQ.y) - .72), w = fwidth(e) + .02, k = 1. - smoothstep(-w, w, e), s = 1. - smoothstep(.0, .24, e); o = vec4(vec3(k) * vA, max(k, s * .5) * vA); }`;

const arc = (cx, cy, r, a0, a1, n = 10) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });

/** Every circuit as one line on the cut, in the direction it flows. */
export function circuits(D, kind) {
  const P = Object.fromEntries(D[kind].pipes.map((p) => [p.name, p.line])),
    back = (n) => [...P[n]].reverse(),
    PI = Math.PI,
    C = {
      loop: [
        ...P.coldleg,
        [71.1, 9.2],
        [70.9, 6],
        [71.6, 3.2],
        [73.2, 2.3],
        [74.5, 3.4],
        [74.5, 13.2],
        [73, 14.2],
        ...back('hotleg'),
        [61.4, 15],
        ...arc(60, 22.6, 1.4, 0, PI, 8),
        [58.6, 15],
        P.coldleg[0],
      ],
      steam: [[60, 28.4], ...P.steam, [39.0, 16.8], [32.2, 16.6], ...P.exhaust, [31.4, 4.4]],
      feed: [...P.feed, [57.0, 18.4], [57.0, 17.6]],
      sea: [
        ...P.intake,
        ...[
          [28.2, 3.7],
          [38.6, 3.8],
          [39.0, 4.7],
          [38.6, 5.9],
          [28.2, 6.1],
        ],
        ...P.outfall,
      ],
    };
  if (kind === 'passive') {
    C.pool = [
      [74.5, 13.2],
      [76, 14.2],
      ...P.poolup,
      [85.2, 29.8],
      [86.9, 28.6],
      ...P.pooldown,
      [77.6, 6.2],
      [76.4, 3],
      [74.5, 3.4],
    ];
    C.drain = [...P.drain, [77.6, 9.8], [77.6, 5.6], [76.4, 3.0], [74.5, 3.6]];
    const c = D.CX,
      dome = (r, h, a0, a1, s) => arc(0, 0, 1, a0, a1, 14).map(([x, y]) => [c + s * x * r, 37 + y * h]);
    // tank water, out of its two pipes and down the outside of the shell
    for (const s of [1, -1])
      C['film' + (s > 0 ? 1 : 2)] = [
        [c + s * 6.4, 52.4],
        [c + s * 6.4, 50.6],
        [c + s * 5.2, 48.4],
        ...dome(18.75, 11.0, Math.acos(0.3), 0, s),
        [c + s * 18.75, 33],
      ];
    // outside air: in under the eaves; then up along the shell, over its crown and out at the top
    for (const s of [1, -1]) {
      C['air' + (s > 0 ? 1 : 2)] = [
        [c + s * 26, 40.2],
        [c + s * 21.4, 40.0],
        [c + s * 20, 37.4],
        [c + s * 19.95, 33],
      ];
      C['air' + (s > 0 ? 3 : 4)] = [
        [c + s * 19.2, 0.5],
        [c + s * 19.2, 36],
        ...dome(19.4, 13.2, 0.12, PI / 2 - 0.22, s),
        [c + s * 1.6, 53.4],
        [c + s * 1.4, 61],
      ];
    }
    // the indoor weather: steam up from the pool, rain down the inside of the shell, back into the pool
    C.rain = [[84.6, 32.4], [83.6, 36], [80.6, 41], [79.6, 44.2], ...dome(17.5, 9.8, 1.0, 0, 1), [88.2, 34.8], [87.2, 31.6]];
  } else C.inject = [...P.inject, [77.6, 8.2], [77.4, 5.6], [76.2, 3], [74.5, 3.6]];
  return C;
}
/** How strongly each circuit flows (0: still) and how fast its arrows ride, metres a second. */
const FLOW = {
  loop: (s) => [s.qPrimary, 2.2 + 5 * s.qPrimary],
  steam: (s) => [s.qSteam * 1.5, 3 + 7 * s.qSteam],
  feed: (s) => [s.qFeed * 2, 1.5 + 5 * s.qFeed],
  sea: (s) => [s.qSea, 1.5 + 5 * s.qSea],
  pool: (s) => [s.qPool * 5, 2.6 + 2 * s.qPool],
  drain: (s) => [s.qDrain * 3, 2.4],
  inject: (s) => [Math.max(s.qInject * 3, s.nInject * 0.5), 3],
  film1: (s) => [s.qFilm * 4, 3.4],
  film2: (s) => [s.qFilm * 4, 3.4],
  air1: (s) => [(s.qAir - 0.52) * 5, 3.6],
  air2: (s) => [(s.qAir - 0.52) * 5, 3.6],
  air3: (s) => [(s.qAir - 0.52) * 5, 3.6],
  air4: (s) => [(s.qAir - 0.52) * 5, 3.6],
  rain: (s) => [s.qRain * 3, 2.6],
};

export class Arrows {
  constructor(unit, shared, scene, D) {
    this.sign = unit.sign;
    this.on = true;
    this.hi = new Set();
    this.list = Object.entries(circuits(D, unit.kind)).map(([name, pts]) => {
      const L = [0];
      for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      return { name, pts, L, len: L[L.length - 1], x: 0, a: 0, flow: FLOW[name] };
    });
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.al = new THREE.InstancedBufferAttribute(new Float32Array(MAX), 1).setUsage(THREE.DynamicDrawUsage);
    const g = new THREE.InstancedBufferGeometry(),
      q = new THREE.PlaneGeometry(1, 1);
    g.index = q.index;
    g.setAttribute('position', q.attributes.position);
    g.setAttribute('at', this.at);
    g.setAttribute('al', this.al);
    this.g = g;
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: { uPx: shared.uPx, uCam: shared.uCam },
        transparent: true,
        depthTest: false,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 16;
    scene.add(this.mesh);
  }
  /** Which circuits the story is about. */
  focus(names) {
    this.hi = new Set(names);
  }
  /** mpp: metres a pixel. From far away every second arrow steps out, so they never touch. */
  set(s, dt, mpp = 0.05) {
    let n = 0;
    const at = this.at.array,
      al = this.al.array,
      some = this.hi.size > 0,
      odd = clamp((0.115 - mpp) / 0.03);
    for (const c of this.list) {
      const [q, v] = c.flow(s),
        hi = this.hi.has(c.name.replace(/\d$/, '')),
        want = this.on ? clamp(q * 3) * (hi ? 1 : some ? 0.2 : 0.42) : 0;
      c.a += (want - c.a) * (this.now ? 1 : 1 - Math.exp(-dt * 3));
      if (c.a < 0.02) continue;
      c.x = (c.x + v * dt) % (2 * GAP);
      let i = 0;
      for (let d = c.x - GAP, j = 0; d < c.len && n < MAX; d += GAP, j++) {
        const w = j % 2 ? 1 : odd;
        if (d < 0 || w < 0.02) continue;
        while (i < c.L.length - 2 && c.L[i + 1] < d) i++;
        const a = c.pts[i],
          b = c.pts[i + 1],
          l = c.L[i + 1] - c.L[i] || 1,
          t = (d - c.L[i]) / l,
          k = n * 4;
        at[k] = (a[0] + (b[0] - a[0]) * t) * this.sign;
        at[k + 1] = a[1] + (b[1] - a[1]) * t;
        at[k + 2] = ((b[0] - a[0]) / l) * this.sign;
        at[k + 3] = (b[1] - a[1]) / l;
        al[n++] = c.a * w * clamp(d / 2) * clamp((c.len - d) / 2);
      }
    }
    this.now = false;
    this.g.instanceCount = n;
    this.mesh.visible = n > 0;
    this.at.needsUpdate = this.al.needsUpdate = true;
  }
}
