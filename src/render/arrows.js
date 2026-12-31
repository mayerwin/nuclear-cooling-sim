// Small arrows that ride along every circuit at the pace of its flow. They answer "which way does it go"
// at any distance; the circuit the story talks about gets bright ones, the others stay faint.
import * as THREE from 'three';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const MAX = 420,
  GAP = 3.6;
// al: how bright, how deep behind the cut, and what flows: 0 water, 1 air, 2 steam, 3 drops
const VERT = `in vec4 at; in vec3 al; uniform float uPx; uniform vec3 uCam; out vec2 vQ; out float vA, vK, vFar;
void main() { vQ = position.xy * 2.; vA = al.x; vK = mod(al.z, 8.); vFar = step(7.5, al.z); float d = length(uCam - vec3(at.xy, al.y)), s = clamp(d * uPx * mix(7., 10., al.x), .34, 1.9) * (vK > 2.5 ? .8 : 1.); vec2 t = at.zw, q = vQ * s; vec3 w = vec3(at.xy + t * q.x + vec2(-t.y, t.x) * q.y, al.y); gl_Position = al.x < .02 ? vec4(9.) : projectionMatrix * viewMatrix * vec4(w, 1.); }`;
// those marked 8 run in pipes behind the cut: what stands before them hides them
const FRAG = `precision highp float; uniform highp sampler2D tDepth; uniform vec2 uRes; in vec2 vQ; in float vA, vK, vFar; out vec4 o; float chev(vec2 q, float at, float th, float wide) { return max(abs(q.x + abs(q.y) * .85 - at) - th, abs(q.y) - wide); }
void main() { if (vFar > .5 && texture(tDepth, gl_FragCoord.xy / uRes).r < gl_FragCoord.z - 1e-6) discard; float e; vec3 c = vec3(1.); if (vK < .5) e = chev(vQ, .38, .15, .72); else if (vK < 1.5) { e = min(chev(vQ, .62, .055, .6), min(chev(vQ, .28, .055, .6), chev(vQ, -.06, .055, .6))); c = vec3(1., .90, .72); } else if (vK < 2.5) { e = chev(vQ, .38, .09, .72); c = vec3(.86, .90, .94); } else { vec2 q = vQ - vec2(.22, 0.); float a = clamp(-q.x / 1.0, 0., 1.); e = length(vec2(q.x + a * .9, q.y)) - .36 * (1. - a); c = vec3(.62, .87, 1.); }
  float w = fwidth(e) + .02, k = 1. - smoothstep(-w, w, e), s = 1. - smoothstep(.0, .24, e); o = vec4(c * k * vA, max(k, s * .5) * vA); }`;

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
      [86.1, 29.6],
      [86.7, 29.35],
      [86.95, 28.7],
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
        [c + s * 5.9, 53.6],
        [c + s * 5.9, 50.1],
        [c + s * 5.2, 49.35],
        [c + s * 2.3, 49.35],
        [c + s * 1.6, 48.7],
        ...dome(18.75, 11.0, Math.acos(0.11), 0.3, s),
      ];
    // outside air: in under the eaves, down behind the air guide, round its lower end, up along the hot steel
    // and out at the top
    for (const s of [1, -1])
      C['air' + (s > 0 ? 1 : 2)] = [
        [c + s * 26, 40.1],
        [c + s * 21.4, 40.0],
        [c + s * 20.1, 38.8],
        [c + s * 19.95, 36],
        [c + s * 19.95, 0.6],
        [c + s * 19.8, -1.2],
        [c + s * 19.1, -1.2],
        [c + s * 18.92, 0.6],
        [c + s * 18.92, 36],
        ...dome(19.3, 12.2, 0.05, 1.05, s),
        [c + s * 7.4, 48.9],
        [c + s * 4.4, 50.9],
        [c + s * 1.9, 53.4],
        [c + s * 1.6, 61],
      ];
    // the indoor weather: steam up from the pool, water down the inside of the shell into the gutter, and through
    // its spout back into the pool
    C.rain = [
      [84.6, 32.4],
      [83.6, 36],
      [80.6, 41],
      [79.6, 44.2],
      ...dome(17.95, 10.25, 1.0, 0.12, 1), // on the steel, not in the air before it
      [88.5, 37.4],
      [88.3, 32],
    ];
    C.rain2 = [[83.4, 33.6], [77, 39.6], [70, 43.2], [64, 44.6], ...dome(17.95, 10.25, 1.1, 0.12, -1), [53.2, 38.2]];
  } else {
    const into = [
      [77.6, 8.2],
      [77.4, 5.6],
      [76.2, 3],
      [74.5, 3.6],
    ];
    C.inject = [...P.inject, ...into];
    // out of the sump in the floor, once the tank is empty
    C.floor = [[84.9, -5.3], [84.9, -2.9], [84.4, -2.3], ...P.inject.slice(1), ...into];
    // the pump on the boiler's own steam: steam down to its turbine, water from the spare tank to the boiler's pipe
    C.pumpsteam = [
      [47.0, 21.6],
      [47.0, 15.7],
    ];
    C.pumpwater = [
      [86, -3.1],
      [51.8, -3.1],
    ];
    // (and beside the electric pump below, which stands still, no mark says that something flows)
    C.pumpwater2 = [
      [46.6, 7.4],
      [46.6, 10.6],
    ];
    C.pumpfeed = [[45.4, 12.4], [45.4, 18.4], [46, 18.9], ...P.feed.slice(-1), [57.0, 18.4], [57.0, 17.6]];
    C.fill = [...P.fill];
  }
  C.vent = [...P.vent];
  C.press = [...P.pressline, [77.6, P.pressline[P.pressline.length - 1][1] - 1], [76.2, 2.6], [74.5, 3.6]];
  return C;
}
/** How strongly each circuit flows (0: still) and how fast its arrows ride, metres a second. */
const own = (s) => (s.nAux > 0.05 && !s.ac ? 1 : 0),
  aux = (s) => (s.nAux > 0.05 && s.qSea < 0.1 ? 1 : 0);
const FLOW = {
  floor: (s) => [s.tank < 0.09 ? s.qInject * 3 : 0, 3],
  pumpsteam: (s) => [own(s), 5],
  pumpwater: (s) => [aux(s), 4],
  pumpwater2: (s) => [aux(s), 4],
  pumpfeed: (s) => [aux(s), 3],
  fill: (s) => [s.hose || 0, 3],
  vent: (s) => [s.sgLevel > 0.032 ? s.qSky * 30 : 0, 5], // a dry boiler has nothing left to blow off
  loop: (s) => [s.qPrimary, 2.2 + 5 * s.qPrimary],
  steam: (s) => [s.qSteam * 1.5, 3 + 7 * s.qSteam, Math.max(0, s.qSteam - s.qSky) * 1.5],
  feed: (s) => [own(s) ? 0 : s.qFeed * 2, 1.5 + 5 * s.qFeed],
  sea: (s) => [s.qSea, 1.5 + 5 * s.qSea],
  // no marks before the plate has left the pipe
  pool: (s, past) => [s.qPool * 5 * past('pooldown'), 2.6 + 2 * s.qPool],
  drain: (s, past) => [s.qDrain * 3 * past('drain'), 2.4],
  // a pump that turns against a higher pressure moves nothing
  inject: (s) => [s.tank < 0.09 ? 0 : Math.max(s.qInject * 3, s.nInject * 0.5 * Math.min(1, s.qInject * 40)), 3],
  film1: (s) => [s.valveRoof > 0.97 ? s.qFilm * 4 : 0, 3.4],
  film2: (s) => [s.valveRoof > 0.97 ? s.qFilm * 4 : 0, 3.4],
  air1: (s) => [(s.qAir - 0.52) * 5, 3.6],
  air2: (s) => [(s.qAir - 0.52) * 5, 3.6],
  rain: (s) => [s.qRain * 3, 2.6],
  rain2: (s) => [s.qRain * 3, 2.6],
  press: (s) => [s.qPress * 6, 3],
};

// what flows, how deep behind the cut it does, and how far apart its marks ride
const KIND = { air: 1, steam: 2, vent: 2, pumpsteam: 2, rain: 3, film: 3 },
  DEEP = { pumpsteam: -1.0, pumpwater: -5.65, pumpwater2: -5.65 },
  HIDES = new Set(['pumpsteam', 'pumpwater', 'pumpwater2']), // they run in whole pipes behind the cut, and other things stand before them
  WIDE = { air: 2.4, rain: 1.1, film: 1.5 };
// a circuit with a branch: how far along it part of what flows turns off (the third number of its flow is what goes on)
const branch = (id, D, pts, L) => {
  if (id !== 'steam') return 0;
  const i = pts.findIndex((q, k) => k && q[0] < D.VENT);
  return L[i - 1] + ((pts[i - 1][0] - D.VENT) / (pts[i - 1][0] - pts[i][0])) * (L[i] - L[i - 1]);
};

export class Arrows {
  constructor(unit, shared, scene, D) {
    this.sign = unit.sign;
    this.on = true;
    this.hi = new Set();
    this.list = Object.entries(circuits(D, unit.kind)).map(([name, pts]) => {
      const L = [0];
      for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      const id = name.replace(/\d$/, '');
      return {
        name,
        id,
        pts,
        L,
        len: L[L.length - 1],
        x: 0,
        a: 0,
        fork: branch(id, D, pts, L),
        b: 0, // like a, past the fork
        flow: FLOW[name],
        kind: KIND[id] || 0,
        z: DEEP[name] || 0.14,
        far: HIDES.has(name) ? 8 : 0,
        rise: id === 'rain' ? L[4] : -99, // up to here it is steam that rises: it turns into drops where it meets the steel
        gap: GAP * (WIDE[id] || 1),
      };
    });
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.al = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3).setUsage(THREE.DynamicDrawUsage);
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
        uniforms: { uPx: shared.uPx, uCam: shared.uCam, tDepth: shared.tDepth, uRes: shared.uRes },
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
  set(s, dt, mpp = 0.05, past = () => 1) {
    let n = 0;
    const at = this.at.array,
      al = this.al.array,
      some = this.hi.size > 0,
      odd = clamp((0.115 - mpp) / 0.03);
    for (const c of this.list) {
      const [q, v, on = q] = c.flow(s, past),
        hi = this.hi.has(c.id) || (/^pump/.test(c.id) && this.hi.has('pump')) || (c.id === 'floor' && this.hi.has('inject')),
        G = c.gap,
        full = this.on ? (hi ? 1 : some ? 0.2 : 0.42) : 0,
        ease = this.now ? 1 : 1 - Math.exp(-dt * 3);
      c.a += (clamp(q * 3) * full - c.a) * ease;
      c.b += (clamp(on * 3) * full - c.b) * ease;
      if (c.a < 0.02) continue;
      c.x = (c.x + v * dt) % (2 * G);
      let i = 0;
      for (let d = c.x - G, j = 0; d < c.len && n < MAX; d += G, j++) {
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
        al[n * 3] = (c.fork && d > c.fork ? c.b : c.a) * w * clamp(d / 1.5) * clamp((c.len - d) / 1.5);
        al[n * 3 + 1] = c.z;
        al[n * 3 + 2] = c.far + (d < c.rise ? 2 : c.kind);
        n++;
      }
    }
    this.now = false;
    this.g.instanceCount = n;
    this.mesh.visible = n > 0;
    this.at.needsUpdate = this.al.needsUpdate = true;
  }
}
