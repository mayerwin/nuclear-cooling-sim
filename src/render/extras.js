// What a story adds to a station: engines under fallen concrete, and the one drop of water that the tour
// follows round.
import * as THREE from 'three';
import { mergeGeometries } from './merge.js';
import { PAL, R } from './fluid.js';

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

/** The cables of the engine room, on both racks: they lie higher than the rails, so that they are seen from the front. */
function cables(seed) {
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    paint = ['dark', 'copper', 'dark', 'red', 'dark', 'dark', 'yellow', 'dark'],
    by = {};
  for (const y of [-2.05, -3.05])
    for (let k = 0; k < 16; k++) {
      const row = k < 7 ? 0 : k < 12 ? 1 : 2,
        z = -0.4 - 0.13 * [k, k - 6.5, k - 11][row],
        h = y + 0.12 + 0.09 * row,
        a = rnd() * 6,
        p = [];
      for (let i = 0; i <= 26; i++)
        p.push(new THREE.Vector3(29.4 + i * 0.5, h + 0.018 * Math.sin(a + i * 0.9), z + 0.03 * Math.sin(a * 2 + i * 0.7)));
      p.push(new THREE.Vector3(42.75, h + 0.35, z), new THREE.Vector3(42.75, -0.5, z));
      const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 48, 0.045 + 0.02 * rnd(), 5);
      (by[paint[(k * 5 + (y < -3 ? 2 : 0)) % paint.length]] ||= []).push(plain(g));
    }
  return Object.entries(by).map(([name, list]) => [name, mergeGeometries(list)]);
}

const DROP_V = `in vec3 at; uniform float uPx; uniform vec3 uCam; out vec2 vQ; out float vA;
void main() { vQ = position.xy * 2.; vA = at.z; float r = max(length(uCam - vec3(at.xy, 0.)) * uPx * 15., .5) * (.30 + .70 * at.z); gl_Position = projectionMatrix * viewMatrix * vec4(at.xy + vQ * r, .3, 1.); }`;
const DROP_F =
  'precision highp float;\n' +
  PAL +
  `uniform float uT, uShow; in vec2 vQ; in float vA; out vec4 o;
void main() { float d = length(vQ), w = fwidth(d) + .01, in_ = 1. - smoothstep(.62 - w, .62 + w, d), rim = (1. - smoothstep(.80 - w, .80 + w, d)) * smoothstep(.60 - w, .60 + w, d); vec3 c = pal(uT) * 1.7 + .5 * pow(max(0., 1. - length(vQ - vec2(-.22, .25)) * 2.6), 2.); float head = step(.99, vA); vec3 col = c * in_ + vec3(1.5) * rim * head; float a = max(in_, rim * head) * (head > .5 ? 1. : vA * .75); if (head > .5) { float g = smoothstep(1., .8, d) * .35; a = max(a, g); } a *= uShow; o = vec4(col * a, a); }`;
const TAIL = 18;
// how much daylight, lamp light and glow reaches each loose thing
const LIT = [
  ['crane', 0.24, 0.62, 0.02],
  ['hang', 0.24, 0.62, 0.02],
  ['lid', 0.62, 0.5, 0.05],
  ['wool', 0.4, 0.75, 0.02],
  ['weed', 0.5, 0.1, 0],
  ['engine', 1, 0.1, 0],
];

export class Extras {
  constructor(world) {
    this.w = world;
    this.u = world.units.map((unit) => {
      const o = { unit, wreck: new THREE.Group(), hurt: 1e12 },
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
      for (const [name, g] of cables(11)) put(name, g, [0.5, 1, 0], unit.inside);
      o.wreck.visible = false;
      unit.inside.add(o.wreck);
      return o;
    });
    for (const { dyn } of world.units)
      for (const [n, day, lamp, glow] of LIT) if (dyn[n]) for (const m of dyn[n].mats) m.uniforms.uDyn.value.set(day, lamp, glow);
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
    const when = (id, text) => run.events.find((q) => id.test(q.id) && (!text || text.test(q.text)))?.t ?? 1e12,
      hit = (id, unit) => run.events.find((q) => q.id === id && (q.unit === unit || q.unit === 'both'))?.t ?? 1e12;
    for (const o of this.u) {
      const k = o.unit.kind;
      // the earth shakes under both; a hammer hits one
      o.hurt = Math.min(when(/^(dieselFail|quake)$/, /wreck/), hit('break-diesel', k));
      o.cells = Math.min(when(/^batteryFire$/), hit('break-battery', k));
      o.own = hit('break-battery', k);
      o.line = hit('break-grid', k);
    }
    this.weeds = when(/^seaLost$/, /[Ww]eed/);
    this.engine = when(/^refill$/);
    this.clog = when(/^clog$/);
    this.burning = Math.min(when(/^fire$/), when(/^quake$/, /starts a fire/));
    this.cells = when(/^batteryFire$/);
    this.rbmk = run.scenario.reactor === 'rbmk';
  }
  /** How hard the fire engine pumps: only as long as the tank has room. */
  hose(s, clock) {
    return clock.t < this.engine + 20 ? 0 : s.tank < 0.73 ? 1 : 0.25;
  }
  /** Everything loose stands where the story has it at this moment. */
  loose(snap, clock) {
    const t = clock.t;
    for (const { unit, cells } of this.u) {
      const { dyn, sign, kind, light } = unit,
        s = snap[kind],
        boom = this.w.fx.boom ?? -1,
        blown = kind === 'active' && s.explosionT >= 0;
      light.uSoot.value = t > this.cells ? 1 : clamp((t - this.burning) / 400);
      light.uCells.value = clamp((t - cells) / 60);
      if (dyn.weed) {
        const x = clamp((t - this.weeds) / 9);
        dyn.weed.p.visible = x > 0;
        dyn.weed.p.position.x = dyn.weed.at[0] - sign * 9 * (1 - x) ** 2;
        dyn.weed.p.rotation.z = 0.5 * (1 - x) + 0.02 * Math.sin(this.w.time * 0.9);
      }
      if (kind !== 'active') continue;
      dyn.engine.p.visible = t >= this.engine;
      dyn.wool.p.visible = t >= this.clog;
      // the crane rests on the dome: when that goes the crane comes down, and ends up leaning on the wall
      const x = blown ? clamp(boom, 0, 9) : 0,
        f = clamp(x / 2.4),
        k = f * f,
        c = dyn.crane;
      c.p.visible = this.w.reveal > 0.985;
      dyn.hang.p.visible = c.p.visible && !blown;
      c.p.position.set(
        c.at[0] + sign * 9.9 * k,
        c.at[1] - 27.6 * k + (f < 1 ? 0 : 0.35 * Math.sin(x * 9) * Math.exp(-2.2 * (x - 2.4))),
        c.at[2],
      );
      c.p.rotation.z = sign * 1.08 * k;
      const l = dyn.lid;
      l.p.visible = blown && this.rbmk;
      if (l.p.visible) {
        // up through the roof, over, and back down across the mouth it came from
        const T = 3.4,
          a = clamp(x / T),
          h = 4.9 * T * T * a * (1 - a);
        l.p.position.set(l.at[0] - sign * 0.55 * a, l.at[1] + h - 1.68 * a, l.at[2]);
        l.p.rotation.z = -sign * (a * Math.PI * 2 + 0.489 * a);
      }
    }
  }
  /** Where the drop is after x seconds: once round in LAP seconds, on the circuit that is named. i: the station. */
  where(name, x, lap, i = 1) {
    const c = this.w.units[i].arrows.list.find((q) => q.name === name),
      [a, z] = [c.pts[0], c.pts.at(-1)],
      len = c.len + (name === 'pool' ? Math.hypot(a[0] - z[0], a[1] - z[1]) : 0),
      s = ((((x / lap) * c.len) % len) + len) % len,
      d = s / len;
    let n = 0;
    if (s > c.len) {
      const t = (s - c.len) / (len - c.len);
      return [z[0] + (a[0] - z[0]) * t, z[1] + (a[1] - z[1]) * t, d, c.pts.length - 1];
    }
    while (n < c.L.length - 2 && c.L[n + 1] < s) n++;
    const t = (s - c.L[n]) / (c.L[n + 1] - c.L[n] || 1);
    return [c.pts[n][0] + (c.pts[n + 1][0] - c.pts[n][0]) * t, c.pts[n][1] + (c.pts[n + 1][1] - c.pts[n][1]) * t, d, n];
  }
  /** follow: {path, x, from, lap} while a story follows the drop. 'loop' is the one of the main pump, in the active station. */
  frame(snap, clock, follow) {
    this.loose(snap, clock);
    for (const o of this.u) {
      const x = clock.t - o.hurt;
      o.wreck.visible = x >= 0;
      // it comes down with the shaking
      if (x >= 0) o.wreck.position.y = 2.6 * (1 - clamp(x / 1.1) ** 2);
    }
    const f = follow;
    this.drop.visible = !!f;
    if (!f) {
      this.here.part = '';
      return;
    }
    const a = this.at.array,
      own = f.path === 'loop' ? 0 : 1;
    let head;
    for (let i = 0; i < TAIL; i++) {
      const p = this.where(f.path, f.x + (f.from || 0) - (TAIL - 1 - i) * 0.055, f.lap, own);
      a[i * 3] = own ? p[0] : -p[0];
      a[i * 3 + 1] = p[1];
      a[i * 3 + 2] = i === TAIL - 1 ? 1 : (0.75 * i) / TAIL;
      head = p;
    }
    this.at.needsUpdate = true;
    // as warm as the water around it: hot from the fuel up to the pool, cooling there, cool all the way down
    const [x, y, d, leg] = head,
      s = own ? snap.passive : snap.active,
      R0 = this.w.units[own].fluid.R0,
      hot = own ? R0[R.poolup].z : R0[R.primary].z,
      cool = own ? R0[R.pooldown].z : R0[R.primary].y;
    let t = 0.3,
      part = '';
    if (f.path === 'loop') {
      // in the core, over to the boiler, through its tubes, and back by way of the pump
      const core = x > 73.9 && x < 75.1,
        tube = y > 15.2 && x < 62;
      part = core ? 'fuel' : tube ? 'tubes' : x < 73.5 && y > 12 ? 'hot' : 'back';
      t = core
        ? cool + (hot - cool) * clamp((y - 4) / 7)
        : tube
          ? hot + (cool - hot) * clamp(x > 60 ? (y - 15.2) / 17 : 0.5 + (22.6 - y) / 17)
          : part === 'hot'
            ? hot
            : cool;
    } else if (f.path === 'pool') {
      const up = x < 84 && y > 13 && d < 0.5,
        pool = y > 22 && x >= 81;
      t = pool
        ? hot + (cool - hot) * THREE.MathUtils.smoothstep(x - 85 + 29.6 - y, 0, 7.9) // like the tubes it is in
        : up
          ? hot
          : y < 14 && x < 77.6
            ? cool + (hot - cool) * clamp((y - 3.4) / 9)
            : cool;
      part = pool ? 'pool' : up ? 'up' : x < 77.6 ? 'fuel' : 'down';
    } else {
      // steam up to the steel, water from there on
      part = leg < 3 ? 'steam' : 'rain';
      t = leg < 3 ? 0.32 : 0.2;
    }
    this.du.uT.value = t;
    this.du.uShow.value = clamp(f.x * 2) * clamp((f.end - f.x) * 2);
    Object.assign(this.here, { x, y, t, part, s, side: own ? 1 : -1 });
  }
}
