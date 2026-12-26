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
void main() { vec3 N = normalize(vN), V = normalize(cameraPosition - vP); if (dot(N, V) < 0.) N = -N; float s = vI.x, t = mix(uT.x, uT.y, smoothstep(0., 1., vI.y)); vec3 c = pal(t); float nv = max(dot(N, V), 0.);
  float st = n1(s * 1.6 - uFlow + vI.z * 37.) * .6 + n1(s * 4.3 - uFlow * 2.4 + vI.z * 91.) * .4; float core = smoothstep(.25, .95, nv); vec3 li = uAmb * (.55 + .45 * max(dot(N, uSunDir), 0.) + .15 * N.y);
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
  set(t0, t1, speed, dt) {
    this.u.uT.value.set(t0, t1, 0, 0);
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
void main() { vec3 p = position; float hgt = p.y; float s = hh(at.xz), m = clamp(uMelt * 1.55 - s * .4 - (1. - abs(at.x) / 3.) * .1, 0., 1.); float keep = 1. - m * .86; p.y *= keep; float sag = m * (1. - m * .3); p.x += sin(p.y * 1.7 + s * 40.) * sag * .35; p.xz *= 1. + sag * 1.4 * (1. - hgt / 7.); vec4 w = modelMatrix * vec4(p + at, 1.); vP = w.xyz; vL = vec3(hgt / 7., m, s); vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
const ROD_F =
  'precision highp float;\n' +
  LIGHT +
  `uniform vec3 uAmb, uLamp; uniform float uHot, uFission, uLevel, uMelt; in vec3 vP, vN, vL; out vec4 o;
vec3 black(float t) { return vec3(smoothstep(0., .42, t) * 1.6, smoothstep(.26, .95, t) * .82, smoothstep(.66, 1.3, t) * .42) * (.25 + t * 2.7); }
float h(vec2 p) { return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); } float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() { vec3 N = normalize(vN), V = normalize(cameraPosition - vP); float dry = smoothstep(-.6, 1.4, vP.y - uLevel); float t = uHot * mix(.35, 1., max(dry, vL.y)) * (.82 + .3 * n2(vP.xy * vec2(2., .8))) ; vec3 base = mix(vec3(.30, .32, .35), vec3(.10, .09, .085), clamp(uHot * 1.4, 0., 1.)); float gr = step(.93, fract(vL.x * 7.)); base = mix(base, vec3(.55, .56, .55), gr * (1. - uHot));
  vec3 c = base * uAmb * (.35 + .65 * max(dot(N, V), 0.)); c += vec3(.01, .13, .75) * uFission * sin(3.14 * clamp(vL.x, 0., 1.)) * (.5 + .9 * pow(1. - max(dot(N, V), 0.), 2.)); c += black(t) * (.75 + .25 * max(dot(N, V), 0.)); float cr = n2(vP.xy * 2.6 + uTime * .06) * .6 + n2(vP.xy * 7. - uTime * .09) * .4; c = mix(c, black(clamp(uHot * (.42 + .62 * smoothstep(.30, .72, cr)), 0., 1.)) * (.35 + .75 * smoothstep(.25, .7, cr)), smoothstep(.2, .7, vL.y) * step(.01, uHot)); o = vec4(c, 1.); }`;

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
    this.u = { ...shared, ...light, uHot: { value: 0 }, uFission: { value: 1 }, uLevel: { value: 21 }, uMelt: { value: 0 } };
    this.mesh = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: ROD_V, fragmentShader: ROD_F, uniforms: this.u }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.position.set(sign * c.u, c.y0, 0);
    scene.add(this.mesh);
    // the control rods: dark absorber on a bright shaft, one cluster under each drive
    const parts = [];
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
        parts.push(b);
      }
      const s = new THREE.CylinderGeometry(0.07, 0.07, 9.4, 8);
      s.translate(x, 11.2, z);
      parts.push(s);
      const h = new THREE.BoxGeometry(0.62, 0.16, 0.42);
      h.translate(x, 6.6, z);
      parts.push(h);
    }
    this.rods = new THREE.Mesh(
      mergeGeometries(parts),
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader:
          'out vec3 vP, vN; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader:
          'precision highp float; uniform vec3 uAmb; in vec3 vP, vN; out vec4 o; void main() { vec3 V = normalize(cameraPosition - vP); float n = max(dot(normalize(vN), V), 0.); o = vec4(vec3(.50, .54, .60) * uAmb * (.25 + .75 * n) + uAmb * .25 * pow(n, 24.), 1.); }',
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
    this.pos += (s.rods - this.pos) * (this.now ? 1 : Math.min(1, dt * 5));
    this.now = false;
    this.rods.position.y = this.c.y0 + 0.2 + (1 - this.pos) * 6.7;
    this.rods.visible = s.melt < 0.5;
  }
}
