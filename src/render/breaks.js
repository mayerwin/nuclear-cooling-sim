// Where each pipe gives way, and what it looks like: a piece of the pipe is gone, steel and water both, and the
// two ends that are left are torn open.
import * as THREE from 'three';

// on the cut: x, y, half the length that is missing, what comes out, the pipe's name in the drawing
export const BREAKS = {
  hotleg: [66.6, 14.2, 0.62, 'hot', 'hotleg'],
  coldleg: [65.0, 7.0, 0.7, 'hot', 'coldleg'],
  steam: [42.4, 23.4, 0.62, 'hot', 'steam'],
  feed: [46.95, 11.5, 0.5, 'wet', 'feed'],
  sea: [22.2, 0.9, 0.7, 'wet', 'intake'],
  pool: [80.6, 22.2, 0.6, 'wet', 'poolup'],
  drain: [83.7, 19.2, 0.5, 'wet', 'drain'], // between the pool and the shut valve: below it nothing would run out
  inject: [82.4, 3.4, 0.5, 'wet', 'inject'],
  containment: [86.6, 43.4, 2.6, 'air'],
  crack: [81.8, 23.75, 0.42, 'crack'],
};
/** Where each thing gives way when it is hit: along the cut, up, and in depth if it stands behind. */
export const SPOTS = {
  ...Object.fromEntries(Object.entries(BREAKS).map(([k, [u, y]]) => [k, [u, y]])),
  diesel: [38.6, -5],
  battery: [30.8, -5.6],
  grid: [14.4, 25.1, -58],
};
/** Where to look for it afterwards: a torn wire no longer hangs where it was hit. The last pair is the place of the words. */
export const LEFT = { ...SPOTS, grid: [7.2, 9, -95, [15, 45]] };
export const GAPS = 7; // how many pipes of one station can be drawn torn at the same time: all that the hammer can break

// the piece of pipe that is missing: how far this point is from the torn edge, less than nothing inside the gap
export const RIP = /* glsl */ `
uniform vec4 uGapA[${GAPS}], uGapB[${GAPS}];
float rip() { float t = 9.; if (uGapB[0].x > 0.) for (int i = 0; i < ${GAPS}; i++) { vec4 b = uGapB[i]; if (b.x <= 0.) continue; vec2 a = uGapA[i].zw, q = vP.xy - uGapA[i].xy; float n = dot(q, vec2(-a.y, a.x)), s = dot(q, a); if (abs(n) > b.y || vP.z < -b.y || vP.z > .3) continue; t = min(t, abs(s) - b.x * (.55 + .85 * vn(vec2(n * 2.9 + b.z, vP.z * 2.9 + step(0., s) * 9.)))); } return t; }`;

/** The walls of a reactor building as loops on the cut: what is inside an odd number of them is wall. */
export function walls(D, unit) {
  const c = D.CTMT[unit],
    f = D.FLOOR,
    dome = (r, h) =>
      Array.from({ length: 33 }, (_, i) => [-r * Math.cos((i / 32) * Math.PI), D.SPRING + h * Math.sin((i / 32) * Math.PI)]),
    both = (half) => [half, half.map(([x, y]) => [-x, y])],
    at = (loops) => loops.map((L) => L.map(([x, y]) => [D.CX + x, y]));
  if (unit === 'active')
    return at([
      [[-c.ro, f - 3.6], ...dome(c.ro, c.ho), [c.ro, f - 3.6]],
      [[-c.ri, f], ...dome(c.ri, c.hi), [c.ri, f]],
    ]);
  const [t0, t1, t2, t3] = c.tank,
    s = c.shell,
    top = c.top + 1.2;
  return at([
    [[-c.ri - s, f], ...dome(c.ri + s, c.hi + s), [c.ri + s, f]],
    [[-c.ri, f], ...dome(c.ri, c.hi), [c.ri, f]],
    ...both([
      [c.go, f - 3.6],
      [c.go, c.roof_y + 0.5],
      [t1 + 0.8, t2 - 1.7],
      [t1 + 0.8, t3 + 0.8],
      [c.chimney + 1, t3 + 0.8],
      [c.chimney + 0.8, top],
      [c.chimney, top],
      [c.chimney, c.roof_t],
      [c.gi, c.roof_y],
      [c.gi, f - 3.6],
    ]),
    ...both([
      [t0, t2],
      [t1, t2],
      [t1, t3],
      [t0, t3],
    ]),
  ]);
}

/** The straight piece of pipe round a break: the way it runs and how thick it is. */
export function pipeAt(D, unit, name) {
  const [u, y, , , pipe] = BREAKS[name],
    p = D[unit].pipes.find((q) => q.name === pipe);
  let best = null,
    bd = 1e9;
  for (let i = 1; i < p.line.length; i++) {
    const [ax, ay] = p.line[i - 1],
      [bx, by] = p.line[i],
      l = Math.hypot(bx - ax, by - ay) || 1e-9,
      dx = (bx - ax) / l,
      dy = (by - ay) / l,
      t = Math.max(0, Math.min(l, (u - ax) * dx + (y - ay) * dy)),
      d = Math.hypot(u - ax - dx * t, y - ay - dy * t);
    if (d < bd) {
      bd = d;
      best = [dx, dy];
    }
  }
  return { dir: best, r: p.r, t: p.t };
}

/** The torn metal at both ends, bent outwards. In metres of the world; only the half behind the cut. */
export function petals(sign, name, { dir, r, t }) {
  const [u, y, half] = BREAKS[name],
    N = 7,
    M = 6,
    P = [],
    U = [],
    I = [],
    e1 = [-dir[1], dir[0]];
  let seed = Math.round(u * 131 + y * 17);
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const end of [-1, 1])
    for (let k = 0; k < N; k++) {
      const a0 = Math.PI * (1 + (k + 0.04) / N),
        a1 = Math.PI * (1 + (k + 0.96) / N),
        L = r * (0.55 + 0.75 * rnd()),
        curl = 0.55 + 0.95 * rnd(),
        slim = 0.25 + 0.4 * rnd(),
        lean = (rnd() - 0.5) * 0.5;
      for (const skin of [0, 1]) {
        const at = P.length / 3;
        for (let j = 0; j <= M; j++) {
          const v = j / M,
            th = v * curl,
            s = half * 1.25 - L * (Math.sin(th) / curl),
            out = r + 0.02 + skin * t * (1 - 0.7 * v) + L * ((1 - Math.cos(th)) / curl),
            w = 1 - (1 - slim) * v * v;
          for (const e of [-1, 1]) {
            const a = (a0 + a1) / 2 + lean * v + (e * (a1 - a0) * w) / 2,
              n = Math.cos(a) * out,
              z = Math.sin(a) * out;
            P.push(sign * (u + dir[0] * end * s + e1[0] * n), y + dir[1] * end * s + e1[1] * n, Math.min(-0.012, z));
            U.push((a * r) / 1.4, s / 1.4);
          }
        }
        for (let j = 0; j < M; j++)
          I.push(at + 2 * j, at + 2 * j + 1, at + 2 * j + 2, at + 2 * j + 1, at + 2 * j + 3, at + 2 * j + 2);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}

/** Every break of a run: [station, what gives way, when]. */
export function breaksOf(run) {
  const list = [];
  for (const e of run.events) {
    const pipe =
      e.id === 'poolCrack'
        ? 'crack'
        : e.id === 'poolSnap'
          ? 'pool'
          : /sea water pipe are wrecked/.test(e.text || '')
            ? 'sea'
            : e.id.startsWith('break-')
              ? e.id.slice(6)
              : '';
    if (BREAKS[pipe]) for (const u of e.unit === 'both' ? ['active', 'passive'] : [e.unit]) list.push([u, pipe, e.t]);
  }
  return list;
}
