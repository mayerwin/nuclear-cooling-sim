// What a story adds to a station: engines under fallen concrete, the pressurised tanks on trial, and the one
// drop of water that the tour follows round.
import * as THREE from 'three';
import { mergeGeometries } from './merge.js';
import { PAL } from './fluid.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const scaleUv = (g, k) => {
  const a = g.attributes.uv.array;
  for (let i = 0; i < a.length; i++) a[i] *= k;
  return g;
};
/** Only what the shader reads, and every piece with an index. */
const plain = (g) => {
  if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
  for (const k of Object.keys(g.attributes)) if (!/^(position|normal|uv)$/.test(k)) g.deleteAttribute(k);
  return g;
};

/** The ceiling has come down on the engines: broken slabs, a bent beam, lumps and grit. */
function rubble(seed) {
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    con = [],
    steel = [],
    M = new THREE.Matrix4(),
    E = new THREE.Euler();
  const lump = (x, y, z, a, b, c, rx, ry, rz) => {
    // a box whose corners have been knocked off
    const g = new THREE.BoxGeometry(1, 1, 1, 3, 2, 3),
      p = g.attributes.position,
      key = new Map();
    for (let i = 0; i < p.count; i++) {
      const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(2)).join();
      if (!key.has(k)) key.set(k, [rnd(), rnd(), rnd()]);
      const q = key.get(k),
        out = Math.abs(p.getX(i)) > 0.49 && Math.abs(p.getZ(i)) > 0.49 ? 0.22 : 0.09;
      p.setXYZ(i, p.getX(i) * (1 - out * q[0]), p.getY(i) * (1 - 0.3 * out * q[1]), p.getZ(i) * (1 - out * q[2]));
    }
    g.applyMatrix4(
      M.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(E.set(rx, ry, rz)), new THREE.Vector3(a, b, c)),
    );
    const f = g.toNonIndexed();
    f.computeVertexNormals();
    con.push(plain(scaleUv(f, 1.6)));
  };
  lump(34.6, -4.7, -2.7, 5.4, 0.55, 3.4, 0.12, 0.1, 0.33);
  lump(39.4, -4.9, -2.9, 4.8, 0.55, 3.6, -0.1, -0.12, -0.28);
  lump(43.0, -6.5, -2.1, 3.0, 0.5, 2.6, 0.3, 0.3, -0.75);
  for (let i = 0; i < 34; i++) {
    const s = 0.25 + 0.75 * rnd() ** 2,
      x = 31.4 + 12.8 * rnd();
    lump(x, -8.2 + s * 0.32, -0.5 - 1.3 * rnd(), s * 1.3, s * 0.8, s, rnd() * 3, rnd() * 3, rnd() * 3);
  }
  const beam = (a, b, r) => {
    const g = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        a,
        a
          .clone()
          .lerp(b, 0.45)
          .add(new THREE.Vector3(0, -0.7, 0.2)),
        b,
      ]),
      14,
      r,
      5,
    );
    steel.push(plain(scaleUv(g, 3)));
  };
  beam(new THREE.Vector3(32.2, -1.9, -1.5), new THREE.Vector3(41.2, -6.4, -0.9), 0.17);
  beam(new THREE.Vector3(44.2, -1.8, -2.2), new THREE.Vector3(37.0, -5.6, -1.0), 0.13);
  return [mergeGeometries(con), mergeGeometries(steel)];
}

// the pressurised tanks: middle, floor, height, radius, and the way of their pipe to the reactor
const TANK = {
  active: {
    u: 86.9,
    y: 9.2,
    h: 8.6,
    r: 2.3,
    pipe: [
      [86.9, 9.6],
      [86.9, 7.6],
      [78.6, 7.6],
    ],
  },
  passive: {
    u: 85.4,
    y: -2.6,
    h: 6.8,
    r: 2.3,
    pipe: [
      [85.4, -2.2],
      [85.4, -3.3],
      [81.6, -3.3],
      [81.6, 4.6],
      [78.5, 4.6],
    ],
  },
};
const outline = (r, h, y) => {
  const p = [],
    n = 12,
    k = r * 0.62; // flat domes, like every pressure vessel
  for (let i = 0; i <= n; i++) p.push([r * Math.sin((i / n) * (Math.PI / 2)), y + k - k * Math.cos((i / n) * (Math.PI / 2))]);
  for (let i = 0; i <= n; i++) p.push([r * Math.cos((i / n) * (Math.PI / 2)), y + h - k + k * Math.sin((i / n) * (Math.PI / 2))]);
  return p;
};
const WATER_V =
  'out vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
const WATER_F =
  'precision highp float;\n' +
  PAL +
  `uniform vec3 uAmb; uniform float uTop, uTime; in vec3 vP; out vec4 o;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() { float s = uTop - vP.y + .05 * sin(vP.x * 2.1 + uTime * 1.3); if (s < 0.) discard; vec3 c = pal(.13); float w = n(vP.xy * 1.1 + uTime * vec2(.06, .09)) * .6 + n(vP.xy * 2.7 - uTime * .1) * .4; vec3 q = c * (uAmb + .15) * (1.5 + .9 * w) + uAmb * .16 * smoothstep(.22, .0, s); o = vec4(q, .90); }`;

const DROP_V = `in vec3 at; uniform float uPx; uniform vec3 uCam; out vec2 vQ; out float vA;
void main() { vQ = position.xy * 2.; vA = at.z; float r = max(length(uCam - vec3(at.xy, 0.)) * uPx * 15., .5) * (.30 + .70 * at.z); gl_Position = projectionMatrix * viewMatrix * vec4(at.xy + vQ * r, .3, 1.); }`;
const DROP_F =
  'precision highp float;\n' +
  PAL +
  `uniform float uT, uShow; in vec2 vQ; in float vA; out vec4 o;
void main() { float d = length(vQ), w = fwidth(d) + .01, in_ = 1. - smoothstep(.62 - w, .62 + w, d), rim = (1. - smoothstep(.80 - w, .80 + w, d)) * smoothstep(.60 - w, .60 + w, d); vec3 c = pal(uT) * 1.7 + .5 * pow(max(0., 1. - length(vQ - vec2(-.22, .25)) * 2.6), 2.); float head = step(.99, vA); vec3 col = c * in_ + vec3(1.5) * rim * head; float a = max(in_, rim * head) * (head > .5 ? 1. : vA * .75); if (head > .5) { float g = smoothstep(1., .8, d) * .35; a = max(a, g); } a *= uShow; o = vec4(col * a, a); }`;
const TAIL = 18;

export class Extras {
  constructor(world) {
    this.w = world;
    this.tanks = false;
    this.u = world.units.map((unit) => {
      const o = { unit, wreck: new THREE.Group(), tank: new THREE.Group(), hurt: 1e12 },
        put = (name, g, dyn, to) => {
          const m = world.surf.make(name, 'D', unit, [0, 0, 1, 1], null);
          m.uniforms.uDyn.value.set(...dyn);
          if (unit.sign < 0) {
            // the mirror image: the corners of each face change places, so that its front stays its front
            g = g.clone();
            g.scale(-1, 1, 1);
            const i = g.index.array;
            for (let k = 0; k < i.length; k += 3) [i[k], i[k + 1]] = [i[k + 1], i[k]];
            g.computeVertexNormals();
          }
          to.add(new THREE.Mesh(g, m));
        };
      const [con, steel] = rubble(77);
      put('concrete_cut', con, [0.55, 0.9, 0], o.wreck);
      put('steel', steel, [0.5, 0.8, 0], o.wreck);
      const T = TANK[unit.kind],
        wall = 0.24,
        A = outline(T.r, T.h, T.y),
        B = outline(T.r - wall, T.h - 2 * wall, T.y + wall);
      const shell = new THREE.LatheGeometry(
        [...A, ...B.slice().reverse()].map(([x, y]) => new THREE.Vector2(x, y)),
        28,
        Math.PI / 2,
        Math.PI,
      );
      shell.translate(T.u, 0, 0);
      shell.computeVertexNormals();
      const both = (L) => [
          ...L.map(([x, y]) => new THREE.Vector2(T.u + x, y)),
          ...L.slice()
            .reverse()
            .map(([x, y]) => new THREE.Vector2(T.u - x, y)),
        ],
        ring = new THREE.Shape(both(A));
      ring.holes.push(new THREE.Path(both(B)));
      const P = T.pipe.map(([x, y]) => new THREE.Vector3(x, y, -1.5)),
        way = new THREE.CurvePath();
      for (let i = 1; i < P.length; i++) {
        const a = i > 1 ? P[i - 1].clone().lerp(P[i], Math.min(0.5, 0.8 / P[i - 1].distanceTo(P[i]))) : P[0],
          b = i < P.length - 1 ? P[i].clone().lerp(P[i - 1], Math.min(0.5, 0.8 / P[i - 1].distanceTo(P[i]))) : P[i];
        if (i > 1) way.add(new THREE.QuadraticBezierCurve3(this.end, P[i - 1], a));
        way.add(new THREE.LineCurve3(a, b));
        this.end = b;
      }
      put('steel', plain(scaleUv(shell, 6)), [0.6, 0.9, 0], o.tank);
      put('steel_cut', plain(new THREE.ShapeGeometry(ring)), [0.9, 0.9, 0], o.tank);
      put('lagging', plain(scaleUv(new THREE.TubeGeometry(way, 90, 0.42, 14), 6)), [0.6, 0.9, 0], o.tank);
      o.water = { uAmb: unit.light.uAmb, uTime: world.shared.uTime, uTop: { value: 0 } };
      o.pond = new THREE.Mesh(
        new THREE.ShapeGeometry(new THREE.Shape(both(B))),
        new THREE.ShaderMaterial({
          glslVersion: THREE.GLSL3,
          vertexShader: WATER_V,
          fragmentShader: WATER_F,
          uniforms: o.water,
          transparent: true,
          depthTest: false,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      o.pond.scale.x = unit.sign;
      o.pond.renderOrder = 11;
      o.T = T;
      o.wreck.visible = o.tank.visible = o.pond.visible = false;
      unit.inside.add(o.wreck, o.tank);
      unit.wet.add(o.pond);
      return o;
    });
    // the drop, with the way it has just come behind it
    const g = new THREE.InstancedBufferGeometry(),
      q = new THREE.PlaneGeometry(1, 1);
    g.index = q.index;
    g.setAttribute('position', q.attributes.position);
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(TAIL * 3), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('at', this.at);
    g.instanceCount = TAIL;
    this.du = { uPx: world.shared.uPx, uCam: world.shared.uCam, uT: { value: 0.3 }, uShow: { value: 0 } };
    this.drop = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader: DROP_V,
        fragmentShader: DROP_F,
        uniforms: this.du,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
      }),
    );
    this.drop.frustumCulled = false;
    this.drop.renderOrder = 17;
    this.drop.visible = false;
    world.stage.glass.add(this.drop);
    this.here = { x: 85, y: 16, t: 0.3, part: '' };
  }
  /** When the engines of each station are wrecked, if they are. */
  restart(run) {
    for (const o of this.u) {
      const e = run.events.find(
        (q) => /^(dieselFail|quake)$/.test(q.id) && /wreck/.test(q.text) && (q.unit === 'both' || q.unit === o.unit.kind),
      );
      o.hurt = e ? e.t : 1e12;
    }
  }
  /** Where the drop is after x seconds: once round in LAP seconds, on the circuit that is named. */
  where(name, x, lap) {
    const c = this.w.units[1].arrows.list.find((q) => q.name === name),
      d = (((x / lap) % 1) + 1) % 1,
      s = d * c.len;
    let i = 0;
    while (i < c.L.length - 2 && c.L[i + 1] < s) i++;
    const t = (s - c.L[i]) / (c.L[i + 1] - c.L[i] || 1);
    return [c.pts[i][0] + (c.pts[i + 1][0] - c.pts[i][0]) * t, c.pts[i][1] + (c.pts[i + 1][1] - c.pts[i][1]) * t, d];
  }
  /** follow: {path, x, lap} while a story follows the drop. */
  frame(snap, clock, follow) {
    for (const o of this.u) {
      const s = snap[o.unit.kind],
        x = clock.t - o.hurt;
      o.wreck.visible = x >= 0;
      // it comes down with the shaking
      if (x >= 0) o.wreck.position.y = 2.6 * (1 - clamp(x / 1.1) ** 2);
      o.tank.visible = o.pond.visible = this.tanks && this.w.reveal > 0.985;
      if (this.tanks) o.water.uTop.value = o.T.y + 0.24 + (o.T.h - 0.48) * 0.8 * clamp(s.accum) + 0.02;
    }
    const f = follow;
    this.drop.visible = !!f;
    if (!f) {
      this.here.part = '';
      return;
    }
    const a = this.at.array;
    let head;
    for (let i = 0; i < TAIL; i++) {
      const p = this.where(f.path, f.x - (TAIL - 1 - i) * 0.055, f.lap);
      a[i * 3] = p[0];
      a[i * 3 + 1] = p[1];
      a[i * 3 + 2] = i === TAIL - 1 ? 1 : (0.75 * i) / TAIL;
      head = p;
    }
    this.at.needsUpdate = true;
    // as warm as the water around it: hot from the fuel up to the pool, cooling there, cool all the way down
    const [x, y, d] = head,
      s = snap.passive,
      R0 = this.w.units[1].fluid.R0,
      hot = R0[12].z,
      cool = R0[13].z;
    let t = 0.3,
      part = '';
    if (f.path === 'pool') {
      const up = x < 84 && y > 13 && d < 0.5,
        pool = y > 22 && x >= 81;
      t = pool
        ? hot + (cool - hot) * clamp((x - 81.5) / 5.5)
        : up
          ? hot
          : y < 14 && x < 77.6
            ? cool + (hot - cool) * clamp((y - 3.4) / 9)
            : cool;
      part = pool ? 'pool' : up ? 'up' : x < 77.6 ? 'fuel' : 'down';
    } else {
      part = d < 0.32 ? 'steam' : 'rain';
      t = d < 0.32 ? 0.32 : 0.2;
    }
    this.du.uT.value = t;
    this.du.uShow.value = clamp(f.x * 2) * clamp((f.end - f.x) * 2);
    Object.assign(this.here, { x, y, t, part, s });
  }
}
