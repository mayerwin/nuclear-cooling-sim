// What moves or glows inside the steel: fuel, control rods, tube banks, rotors.
import * as THREE from 'three';
import { mergeGeometries } from './merge.js';
import { LIGHT } from './surface.js';
import { PAL } from './fluid.js';

const TUBE_V =
  'in vec4 info; out vec4 vI; out vec3 vP, vN; out vec2 vT; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vI = info; vT = uv; gl_Position = projectionMatrix * viewMatrix * w; }';
const TUBE_F =
  'precision highp float;\n' +
  LIGHT +
  PAL +
  `uniform vec3 uLamp, uAmb; uniform vec4 uT; uniform float uFlow; in vec4 vI; in vec3 vP, vN; in vec2 vT; out vec4 o;
float h(float n) { return fract(sin(n) * 43758.5453); } float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h(i), h(i + 1.), f); }
void main() { vec3 N = normalize(vN), V = normalize(cameraPosition - vP); if (dot(N, V) < 0.) N = -N; float s = vI.x, pr = vI.y; if (uT.w > 0.) { pr = .5 * clamp((vP.y - 15.9) / clamp(uT.w - 15.9, 1.5, 7.5), 0., 1.); if (vI.y > .5) pr = 1. - pr; pr *= smoothstep(0., 8., uT.w - 15.9); /* the less water, the less they cool: bare tubes stay hot, but at their end they meet the cold pipe */ pr = max(pr, smoothstep(.74, 1., vI.y)); } float t = mix(uT.x, uT.y, smoothstep(0., 1., pr)); vec3 c = mix(pal(t), vec3(.50, .53, .56), uT.z); float nv = max(dot(N, V), 0.);
  float st = n1(s * 1.6 - uFlow + vI.z * 37.) * .6 + n1(s * 4.3 - uFlow * 2.4 + vI.z * 91.) * .4; float core = smoothstep(.25, .95, nv) * (1. - uT.z); vec3 li = uAmb * (.55 + .45 * max(dot(N, uSunDir), 0.) + .15 * N.y);
  vec3 col = c * li * (1.0 + .8 * core * (st - .35)) * 1.25 + c * .10; vec3 H = normalize(V + normalize(uSunDir + vec3(0, 0, .8))); col += li * (.42 * pow(max(dot(N, H), 0.), 38.) + .10 * pow(1. - nv, 3.)); o = vec4(col, 1.); }`;

function bank(list, r, seg = 10) {
  const g = list.map(({ pts, t, seed }) => {
    const c = new THREE.CurvePath();
    for (let i = 1; i < pts.length; i++) c.add(new THREE.LineCurve3(pts[i - 1], pts[i]));
    const v = pts,
      n = v.length;
    const L = [0];
    for (let i = 1; i < n; i++) L.push(L[i - 1] + v[i].distanceTo(v[i - 1]));
    const P = [],
      N = [],
      I = [],
      U = [],
      X = [];
    let nr = new THREE.Vector3(0, 0, 1);
    for (let i = 0; i < n; i++) {
      const T = v[Math.min(i + 1, n - 1)]
        .clone()
        .sub(v[Math.max(i - 1, 0)])
        .normalize();
      nr = nr.clone().addScaledVector(T, -nr.dot(T)).normalize();
      const b = T.clone().cross(nr);
      for (let k = 0; k <= seg; k++) {
        const a = (k / seg) * Math.PI * 2,
          d = nr.clone().multiplyScalar(Math.cos(a)).addScaledVector(b, Math.sin(a));
        P.push(v[i].x + d.x * r, v[i].y + d.y * r, v[i].z + d.z * r);
        N.push(d.x, d.y, d.z);
        I.push(L[i], t[0] + ((t[1] - t[0]) * L[i]) / L[n - 1], seed, 0);
        U.push(k / seg, L[i]);
      }
    }
    for (let i = 0; i < n - 1; i++)
      for (let k = 0; k < seg; k++) {
        const a = i * (seg + 1) + k,
          b = a + seg + 1;
        X.push(a, b, a + 1, b, b + 1, a + 1);
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    geo.setAttribute('info', new THREE.Float32BufferAttribute(I, 4));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    geo.setIndex(X);
    return geo;
  });
  return mergeGeometries(g);
}
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
function bendTo(pts, a, c, r, a0, a1, z, n = 12) {
  for (let i = 0; i <= n; i++) {
    const q = a0 + ((a1 - a0) * i) / n;
    pts.push(V3(a + r * Math.cos(q), c + r * Math.sin(q), z));
  }
}

export class TubeBank {
  constructor(geo, shared, light, scene, sign) {
    this.u = { ...shared, ...light, uT: { value: new THREE.Vector4(0.9, 0.1, 0, 0) }, uFlow: { value: 0 } };
    this.mesh = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader: TUBE_V,
        fragmentShader: TUBE_F,
        uniforms: this.u,
        side: THREE.DoubleSide,
      }),
    );
    this.mesh.scale.x = sign;
    scene.add(this.mesh);
  }
  /** dry: 1 when the water has gone and only bare tubes are left. level: up to where water stands round them (0: all of them) */
  set(t0, t1, speed, dt, dry = 0, level = 0) {
    this.u.uT.value.set(t0, t1, dry, level);
    this.u.uFlow.value += speed * dt;
  }
}
export const banks = {
  boiler() {
    const L = [];
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 5; i++) {
        const r = 0.42 + i * 0.53,
          z = -0.24 - j * 0.62;
        if (Math.hypot(r, z) > 2.95) continue;
        const p = [V3(60 + r, 15.9, z)];
        for (let k = 1; k <= 14; k++) p.push(V3(60 + r, 15.9 + ((23.4 - 15.9) * k) / 14, z));
        bendTo(p, 60, 23.4, r, 0, Math.PI, z);
        for (let k = 1; k <= 14; k++) p.push(V3(60 - r, 23.4 - ((23.4 - 15.9) * k) / 14, z));
        L.push({ pts: p, t: [0, 1], seed: Math.random() });
      }
    return bank(L, 0.15);
  },
  condenser() {
    const L = [];
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 8; i++) {
        const y = 3.15 + i * 0.58,
          up = y > 4.75;
        if (Math.abs(y - 4.75) < 0.28) continue;
        const z = -0.26 - j * 0.72,
          p = [];
        for (let k = 0; k <= 10; k++) p.push(V3(28.2 + ((37.95 - 28.2) * k) / 10, y, z));
        if (up) p.reverse();
        L.push({ pts: p, t: up ? [0.5, 1] : [0, 0.5], seed: Math.random() });
      }
    return bank(L, 0.16);
  },
  pool() {
    const L = [];
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 4; i++) {
        const z = -0.35 - j * 0.85,
          x0 = 85.0,
          y0 = 30.1 - i * 0.34,
          x1 = 87.45 - i * 0.36,
          y1 = 24.25,
          r = 0.3,
          p = [V3(x0, y0, z)];
        for (let k = 1; k <= 4; k++) p.push(V3(x0 + ((x1 - r - x0) * k) / 4, y0, z));
        bendTo(p, x1 - r, y0 - r, r, Math.PI / 2, 0, z, 6);
        for (let k = 1; k <= 10; k++) p.push(V3(x1, y0 - r + ((y1 - y0 + r) * k) / 10, z));
        L.push({ pts: p, t: [0, 1], seed: Math.random() });
      }
    return bank(L, 0.12);
  },
};

const ROD_V = `uniform float uMelt, uTime; in vec3 at; out vec3 vP, vN, vL; float hh(vec2 p) { return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); }
void main() { vec3 p = position; float hgt = p.y; float s = hh(at.xz), m = clamp(uMelt * 1.55 - .42 * pow(abs(at.x) / 2.75, 2.) - s * .13, 0., 1.), tip = 7. * (1. - m), soft = smoothstep(.0, .08, m) * smoothstep(tip - 1.6, tip, hgt); /* the same line as lost() in flip.js */ p.xz *= 1. + soft * (.30 + .35 * sin(hgt * 5. + s * 40.)); p.x += (hh(at.zx + 3.) - .5) * soft * .34; p.z += (hh(at.zx + 7.) - .8) * soft * .2; vec4 w = modelMatrix * vec4(p + at, 1.); if (m > 0.) w.z = min(w.z, -.02); vP = w.xyz; vL = vec3(hgt / 7., m, s); vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
const ROD_F =
  'precision highp float;\n' +
  LIGHT +
  `uniform vec3 uAmb, uLamp; uniform float uHot, uFission, uLevel, uMelt; in vec3 vP, vN, vL; out vec4 o;
vec3 black(float t) { return vec3(smoothstep(0., .42, t) * 1.6, smoothstep(.26, .95, t) * .82, smoothstep(.66, 1.3, t) * .42) * (.25 + t * 2.7); }
float h(vec2 p) { return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); } float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() { float tip = 1. - vL.y, off = tip - vL.x + (n2(vP.xy * vec2(9., 5.) + vL.z * 30.) - .5) * .05; if (vL.y > .002 && off < 0.) discard; float run = vL.y > .002 ? smoothstep(.22, .0, off) : 0.; vec3 N = normalize(vN), V = normalize(cameraPosition - vP); float dry = smoothstep(-.6, 1.4, vP.y - uLevel); float t = uHot * mix(.35, 1., max(dry, vL.y)) * (.82 + .3 * n2(vP.xy * vec2(2., .8))); float wet = smoothstep(-.2, .8, uLevel - vP.y); t *= (1. - wet * step(.01, uMelt)) * (1. - .30 * smoothstep(0., .15, uMelt)); vec3 base = mix(vec3(.30, .32, .35), vec3(.10, .09, .085), clamp(uHot * 1.4, 0., 1.)); float gr = step(.93, fract(vL.x * 7.)); base = mix(base, vec3(.55, .56, .55), gr * (1. - uHot));
  vec3 c = base * uAmb * (.35 + .65 * max(dot(N, V), 0.)); c += vec3(.01, .13, .75) * uFission * sin(3.14 * clamp(vL.x, 0., 1.)) * (.5 + .9 * pow(1. - max(dot(N, V), 0.), 2.)); float nv = max(dot(N, V), 0.); c += black(t) * mix(.75 + .25 * nv, .30 + .70 * nv * nv, smoothstep(0., .15, uMelt)); float cr = n2(vP.xy * 2.6 + uTime * .06) * .6 + n2(vP.xy * 7. - uTime * .09) * .4;
  // its end is liquid and runs down over the rest
  float drip = run * (.55 + .45 * smoothstep(.3, .7, n2(vec2(vP.x * 14., vP.y * 1.6 + uTime * 1.3)))); c = mix(c, black(clamp(uHot * (.56 + .35 * cr), 0., 1.)) * (.8 + .5 * cr), drip * (1. - wet));
  // under water a molten core has a dark crust, with a dull glow in its cracks
  float under = wet * run; vec3 crust = vec3(.055, .050, .048) * uAmb * (.5 + .9 * cr) + vec3(.55, .060, .008) * smoothstep(.62, .80, cr) * (.35 + .65 * uHot); c = mix(c, crust, under); o = vec4(c, 1.); }`;

// what has fallen: a heap of broken fuel on the stumps of the rods, melted together where it is hot
const HEAP_V = `uniform float uMelt, uOut; in vec4 at, turn; out vec3 vP, vN, vL; vec3 rot(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main() { float gone = clamp(uMelt * 1.55 - .25, 0., 1.), low = 7. * (1. - .96 * gone) - .45, tall = (.55 + 1.25 * min(1., uMelt * 1.6)) * (1. - .72 * uOut), k = smoothstep(at.w * .55, at.w * .55 + .05, uMelt * 1.4); vec3 c = vec3(at.x, max(low, .05) + at.y * tall * (1. - .35 * abs(at.x) / 2.6), at.z); vec4 w = modelMatrix * vec4(c + rot(turn, position) * k, 1.); w.z = min(w.z, -.02); vP = w.xyz; vL = vec3(at.y, c.y, k); vN = rot(turn, normal); gl_Position = projectionMatrix * viewMatrix * w; if (k <= 0.) gl_Position = vec4(9.); }`;
const HEAP_F =
  'precision highp float;\n' +
  LIGHT +
  `uniform vec3 uAmb; uniform float uHot, uLevel; in vec3 vP, vN, vL; out vec4 o;
vec3 black(float t) { return vec3(smoothstep(0., .42, t) * 1.6, smoothstep(.26, .95, t) * .82, smoothstep(.66, 1.3, t) * .42) * (.25 + t * 2.7); }
float h3(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); } float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
void main() { vec3 N = normalize(cross(dFdx(vP), dFdy(vP))), V = normalize(cameraPosition - vP); if (dot(N, V) < 0.) N = -N; float wet = smoothstep(-.2, .5, uLevel - vP.y), n = n3(vP * 2.1 + vec3(0., uTime * .03, 0.)) * .6 + n3(vP * 6.3) * .4, up = .5 + .5 * N.y, vein = smoothstep(.10, .0, abs(n3(vP * 3.1 + 7.) - .5));
  vec3 c = vec3(.115, .105, .10) * (.6 + .8 * n) * uAmb * (.35 + .5 * max(dot(N, V), 0.) + .45 * up); float hot = uHot * (1. - wet * .82), t = hot * (.10 + .52 * n + .30 * (1. - vL.x) + .38 * vein - .16 * up); c += black(clamp(t, 0., .95)) * smoothstep(.04, .3, hot) * (.28 + .42 * max(dot(N, V), 0.)); c += vec3(.75, .09, .012) * vein * wet * smoothstep(.05, .5, uHot) * (1. - .5 * vL.x); o = vec4(c, 1.); }`;

export class Core {
  constructor(shared, light, scene, sign, D) {
    const c = D.CORE,
      geo = new THREE.InstancedBufferGeometry(),
      g = new THREE.CylinderGeometry(0.105, 0.105, 7, 10, 14, false);
    g.translate(0, 3.5, 0);
    geo.index = g.index;
    geo.setAttribute('position', g.attributes.position);
    geo.setAttribute('normal', g.attributes.normal);
    const at = [];
    for (let i = -8; i <= 8; i++)
      for (let j = 0; j < 9; j++) {
        const x = i * 0.32 + (i > 0 ? 0.02 : i < 0 ? -0.02 : 0),
          z = -0.14 - j * 0.31;
        if (Math.hypot(x, z) < c.r - 0.06 && !(Math.abs(i) % 4 === 2 && j % 3 === 0)) at.push(x, 0, z);
      }
    geo.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(at), 3));
    geo.instanceCount = at.length / 3;
    this.u = {
      ...shared,
      ...light,
      uHot: { value: 0 },
      uFission: { value: 1 },
      uLevel: { value: 21 },
      uMelt: { value: 0 },
      uOut: { value: 0 },
    };
    this.mesh = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: ROD_V, fragmentShader: ROD_F, uniforms: this.u }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.position.set(sign * c.u, c.y0, 0);
    scene.add(this.mesh);
    const heap = new THREE.InstancedBufferGeometry(),
      lump = new THREE.IcosahedronGeometry(1, 0),
      A = [],
      Q = [],
      rnd = (i, k) => {
        const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
        return v - Math.floor(v);
      };
    // not round: each lump is a broken block
    const lp = lump.attributes.position;
    for (let i = 0; i < lp.count; i++) {
      const k = 0.24 * (0.7 + 0.6 * rnd(Math.round(lp.getX(i) * 9 + lp.getY(i) * 31 + lp.getZ(i) * 57), 1));
      lp.setXYZ(i, lp.getX(i) * k * 1.25, lp.getY(i) * k * 0.8, lp.getZ(i) * k);
    }
    for (let i = 0; A.length < 4 * 420; i++) {
      const x = (rnd(i, 2) * 2 - 1) * (c.r - 0.2),
        z = -0.1 - rnd(i, 3) ** 1.5 * 2.2;
      if (Math.hypot(x, z) > c.r - 0.15) continue;
      A.push(x, rnd(i, 4), z, rnd(i, 5));
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(i, 6) * 6, rnd(i, 7) * 6, rnd(i, 8) * 6));
      Q.push(q.x, q.y, q.z, q.w);
    }
    heap.setAttribute('position', lp);
    heap.setAttribute('normal', lump.attributes.normal);
    heap.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(A), 4));
    heap.setAttribute('turn', new THREE.InstancedBufferAttribute(new Float32Array(Q), 4));
    heap.instanceCount = A.length / 4;
    this.heap = new THREE.Mesh(
      heap,
      new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: HEAP_V, fragmentShader: HEAP_F, uniforms: this.u }),
    );
    this.heap.frustumCulled = false;
    this.heap.position.copy(this.mesh.position);
    scene.add(this.heap);
    // the control rods: dark absorber on a bright shaft, one cluster under each drive. What stands in the fuel melts
    // down with it, the shafts stay: they hang from the drives (hang 1). The bars that join them on top of the fuel melt
    // where they are (hang 2), each towards its middle: it is the hottest place
    const parts = [],
      part = (g, hang, mid = [0, 0, 0]) => {
        const n = g.attributes.position.count;
        g.setAttribute('hang', new THREE.Float32BufferAttribute(new Array(n).fill(hang), 1));
        g.setAttribute('mid', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => mid).flat(), 3));
        parts.push(g);
      };
    for (const [i, j] of [
      [-2, 0],
      [-1, 0],
      [0, 0],
      [1, 0],
      [-2, 1],
      [-1, 1],
      [0, 1],
      [1, 1],
    ]) {
      const x = i * 1.05 + 0,
        z = -[0.42, 1.5][j];
      for (const [dx, dz] of [
        [0, 0],
        [0.2, 0],
        [-0.2, 0],
        [0, -0.2],
      ]) {
        const b = new THREE.CylinderGeometry(0.06, 0.06, 6.6, 8);
        b.translate(x + dx, 3.3, z + dz);
        part(b, 0, [x + dx, 3.3, z + dz]);
      }
      // the first row runs in the tubes that are cut open, so its shafts stand close to the cut
      const zs = j ? z : -0.1,
        s = new THREE.CylinderGeometry(0.07, 0.07, 9.4, 8);
      s.translate(x, 11.2, zs);
      part(s, 1);
      const h = new THREE.BoxGeometry(0.62, 0.16, 0.42 + zs - z);
      h.translate(x, 6.6, (z + zs) / 2);
      part(h, 2, [x, 6.6, (z + zs) / 2]);
    }
    this.rods = new THREE.Mesh(
      mergeGeometries(parts),
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader:
          'uniform float uMelt; in float hang; in vec3 mid; out vec3 vP, vN; out vec4 vR; void main() { vec3 p = hang > 1.5 ? mix(position, mid, smoothstep(0., .1, uMelt)) : position; float s = fract(sin(dot(mid.xz, vec2(12.98, 78.23))) * 43758.5), m = uMelt > .002 ? clamp(uMelt * 6.5 - s * .55, 0., 1.) : 0.; vR = vec4(hang, position.y / 6.6, m, s); vec4 w = modelMatrix * vec4(p, 1.); vP = w.xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader:
          // each one melts down at its own time, to an uneven end that is hotter than the rest, and glows as the fuel round it does
          'precision highp float; uniform vec3 uAmb; uniform float uHot, uLevel; in vec3 vP, vN; in vec4 vR; out vec4 o; vec3 black(float t) { return vec3(smoothstep(0., .42, t) * 1.6, smoothstep(.26, .95, t) * .82, smoothstep(.66, 1.3, t) * .42) * (.25 + t * 2.7); } void main() { float end = 0.; if (vR.x < .5) { float off = 1. - vR.z - vR.y + .012 * sin(vP.x * 70. + vR.w * 40.) + .008 * sin(vP.x * 131.); if (vR.z > 0. && off < 0.) discard; end = vR.z > 0. ? smoothstep(.10, 0., off) : 0.; } vec3 V = normalize(cameraPosition - vP); float n = max(dot(normalize(vN), V), 0.); float hot = vR.x > .5 && vR.x < 1.5 ? 0. : uHot * smoothstep(-.4, 1.4, vP.y - uLevel); o = vec4(vec3(.50, .54, .60) * uAmb * (.25 + .75 * n) * (1. - .6 * clamp(hot * 1.4, 0., 1.)) + uAmb * .25 * pow(n, 24.) + black(hot * mix(.58, .95, end)) * mix(.45, .9, end) * (.4 + .6 * n), 1.); }',
        uniforms: this.u,
      }),
    );
    this.rods.position.set(sign * c.u, 0, 0);
    this.rods.scale.x = sign;
    scene.add(this.rods);
    this.c = c;
    this.pos = 0;
  }
  set(s, levelY, dt) {
    this.u.uHot.value = s.glow;
    this.u.uFission.value = Math.min(s.fission, 1.6);
    this.u.uLevel.value = levelY;
    this.u.uMelt.value = s.melt;
    this.u.uOut.value = Math.min(1, s.corium + s.slump / Math.max(0.01, s.melt)); // what has left the basket, up or down
    this.heap.visible = s.melt > 0.01 && this.apart; // only a core that was blown apart is a heap of pieces
    this.pos += (s.rods - this.pos) * (this.now ? 1 : Math.min(1, dt * 5));
    this.now = false;
    this.rods.position.y = this.c.y0 + 0.2 + (1 - this.pos) * 6.7;
    this.rods.visible = true; // the world hides them while the station rises, and when the lid is blown off
  }
}
