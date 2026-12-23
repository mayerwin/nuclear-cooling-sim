// What the electricity is for: a city across the bay. Its windows go out, block by block, when the power does.
import * as THREE from 'three';
import { LIGHT } from './surface.js';

const HAZE =
  'float hz = 1. - exp(-max(length(vP - cameraPosition) - 230., 0.) * .00062); vec3 V = normalize(cameraPosition - vP); col = mix(col, env(normalize(vec3(-V.x, .06, -V.z)), .55) * uSky, hz * .8);';
const BV =
  'in vec3 at; in vec4 box; out vec3 vP, vN; out vec2 vW; out float vS; void main() { vec3 p = position * box.xyz + at + vec3(0., box.y * .5, 0.); vP = p; vN = normal; vW = vec2(abs(normal.x) > .5 ? position.z * box.z : position.x * box.x, (position.y + .5) * box.y); vS = box.w; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }';
const BF =
  'precision highp float;\n' +
  LIGHT +
  `uniform float uCity, uNight; in vec3 vP, vN; in vec2 vW; in float vS; out vec4 o; float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() { float s = h(vec2(vS, 1.)), t = h(vec2(vS, 2.)); vec3 a = s < .35 ? vec3(.52, .50, .47) : s < .6 ? vec3(.46, .36, .29) : s < .85 ? vec3(.62, .60, .56) : vec3(.27, .33, .38); a *= .8 + .4 * t; vec3 col = a * uDay * (.42 + .75 * max(dot(vN, uSunDir), 0.) + .12 * vN.y);
  if (vN.y < .5) { vec2 g = vec2(3.1 + t, 3.6), c = floor(vW / g), f = fract(vW / g); float w = step(.20, f.x) * step(f.x, .80) * step(.25, f.y) * step(f.y, .80) * step(3., vW.y), on = step(h(c + vS * 7.), .40 + .30 * uNight) * smoothstep(vS * .93, vS * .93 + .06, uCity); vec3 lit = mix(vec3(1.55, .98, .40), vec3(1.25, 1.18, .95), h(c.yx + vS)); col = mix(col, mix(vec3(.06, .08, .10) * uDay, lit * (.95 + .55 * uNight), on), w); }
  ${HAZE} o = vec4(col, 1.); }`;
const LV =
  'out vec3 vP, vN; void main() { vP = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }';
const LF =
  'precision highp float;\n' +
  LIGHT +
  `uniform float uCity, uNight; in vec3 vP, vN; out vec4 o; float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() { vec3 N = normalize(vN); float t = n2(vP.xz * .06) * .6 + n2(vP.xz * .23) * .4; vec3 a = mix(vec3(.10, .14, .06), vec3(.24, .24, .13), t); a = mix(vec3(.34, .33, .30), a, smoothstep(-3.6, -1.8, vP.y)); vec3 col = a * uDay * (.5 + .7 * max(dot(N, uSunDir), 0.)); ${HAZE}
  if (vP.y < 0. && vP.y > -4.) { vec2 g = vec2(vP.x / 14., 0.), f = fract(g) - .5; col += vec3(1.3, .85, .35) * uCity * (.25 + .9 * uNight) * smoothstep(.10, .0, length(vec2(f.x * 1.6, (vP.y + 1.6) * .35))); } o = vec4(col, 1.); }`;

export class City {
  constructor(shared, scene) {
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    this.u = { ...shared, uCity: { value: 1 }, uNight: { value: 0 } };
    // the far shore, low and long
    const top = (x, k) => {
      const w = Math.exp(-(((x - 30) / 620) ** 2)),
        n = 5 * Math.sin(x * 0.011 + 1) + 4 * Math.sin(x * 0.027) + 2 * Math.sin(x * 0.071 + 2);
      return k === 0 ? -7 : k === 1 ? -0.6 : k === 2 ? 1.5 : (24 + n * 1.6) * w * (k === 3 ? 0.55 : 1) - 5 * (1 - w);
    };
    const zs = [-690, -704, -860, -1010, -1160],
      xs = Array.from({ length: 141 }, (_, i) => -1400 + i * 20),
      P = [],
      I = [];
    zs.forEach((z, k) => xs.forEach((x) => P.push(x, top(x, k), z + 14 * Math.sin(x * 0.02) * (k < 2 ? 1 : 0))));
    for (let j = 0; j < zs.length - 1; j++)
      for (let i = 0; i < xs.length - 1; i++) {
        const a = j * xs.length + i,
          b = a + xs.length;
        I.push(a, a + 1, b, a + 1, b + 1, b);
      }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    lg.setIndex(I);
    lg.computeVertexNormals();
    const land = new THREE.Mesh(
      lg,
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader: LV,
        fragmentShader: LF,
        uniforms: this.u,
        side: THREE.DoubleSide,
      }),
    );
    // the blocks: tall in two centres, low towards the ends
    const at = [],
      box = [];
    for (let row = 0; row < 5; row++)
      for (let x = -430; x < 470; x += 15 + rnd() * 13) {
        const c = Math.max(
          Math.exp(-(((x + 20) / 62) ** 2)),
          0.72 * Math.exp(-(((x - 150) / 48) ** 2)),
          0.5 * Math.exp(-(((x + 190) / 60) ** 2)),
        );
        if (rnd() > 0.55 + c * 0.6) continue;
        const h = 9 + 11 * rnd() + 58 * c * (0.35 + 0.65 * rnd()) * (row < 1 ? 0.45 : 1),
          z = -716 - row * 27 - rnd() * 8;
        at.push(x + rnd() * 6, -1 + Math.max(0, row - 1) * 0.6, z);
        box.push(10 + rnd() * 11, h, 10 + rnd() * 8, rnd());
      }
    const g = new THREE.InstancedBufferGeometry(),
      b = new THREE.BoxGeometry(1, 1, 1);
    g.index = b.index;
    g.setAttribute('position', b.attributes.position);
    g.setAttribute('normal', b.attributes.normal);
    g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(at), 3));
    g.setAttribute('box', new THREE.InstancedBufferAttribute(new Float32Array(box), 4));
    g.instanceCount = at.length / 3;
    const town = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: BV, fragmentShader: BF, uniforms: this.u }),
    );
    for (const m of [land, town]) {
      m.frustumCulled = false;
      scene.add(m);
    }
  }
  /** lit: 0 dark, 1 all windows; night: 0 to 1. */
  set(lit, night, dt) {
    const c = this.u.uCity;
    c.value += (lit - c.value) * (1 - Math.exp(-dt * 1.1));
    this.u.uNight.value = night;
  }
}
