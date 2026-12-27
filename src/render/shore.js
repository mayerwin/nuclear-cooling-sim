// The land on the other side of the bay: low, green and quiet. The power line goes over it and away.
import * as THREE from 'three';
import { LIGHT } from './surface.js';

const HAZE =
  'float hz = 1. - exp(-max(length(vP - cameraPosition) - 230., 0.) * .00062); vec3 V = normalize(cameraPosition - vP); col = mix(col, env(normalize(vec3(-V.x, .06, -V.z)), .55) * uSky, hz * .8);';
const LV =
  'out vec3 vP, vN; void main() { vP = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }';
const LF =
  'precision highp float;\n' +
  LIGHT +
  `in vec3 vP, vN; out vec4 o; float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() { vec3 N = normalize(vN); float t = n2(vP.xz * .06) * .6 + n2(vP.xz * .23) * .4; vec3 a = mix(vec3(.10, .14, .06), vec3(.24, .24, .13), t); a = mix(vec3(.34, .33, .30), a, smoothstep(-3.6, -1.8, vP.y)); vec3 col = a * uDay * (.5 + .7 * max(dot(N, uSunDir), 0.)); ${HAZE} o = vec4(col, 1.); }`;

// how high the far land is at x, on five lines that run along the shore
const ZS = [-690, -704, -860, -1010, -1160];
const top = (x, k) => {
  const w = Math.exp(-(((x - 30) / 620) ** 2)),
    n = 5 * Math.sin(x * 0.011 + 1) + 4 * Math.sin(x * 0.027) + 2 * Math.sin(x * 0.071 + 2);
  return k === 0 ? -7 : k === 1 ? -0.6 : k === 2 ? 1.5 : (24 + n * 1.6) * w * (k === 3 ? 0.55 : 1) - 5 * (1 - w);
};
/** The height of the far land under a point. */
export const ground = (x, z) => {
  let k = 0;
  while (k < ZS.length - 2 && z < ZS[k + 1]) k++;
  const t = (z - ZS[k]) / (ZS[k + 1] - ZS[k]);
  return top(x, k) + (top(x, k + 1) - top(x, k)) * Math.min(1, t);
};

// the power line's towers: how far out, and how high their feet stand
export const PYLON = [-95, -205, -335, -490, -650, -800, -950, -1100, -1290].map((z) => [
  z,
  z > -690 ? -3.2 : ground(0, z) - (z < -1200 ? 30 : 0.5),
]);

export class Shore {
  constructor(shared, scene) {
    // the far shore, low and long
    const zs = ZS,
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
        uniforms: { ...shared },
        side: THREE.DoubleSide,
      }),
    );
    land.frustumCulled = false;
    scene.add(land);
    // the towers in the bay stand on blocks of concrete
    const feet = PYLON.filter(([z]) => z > -690),
      g = new THREE.CylinderGeometry(5.6, 6.6, 9, 8).toNonIndexed();
    g.rotateY(Math.PI / 8);
    g.computeVertexNormals();
    const p = [],
      n = [];
    for (const [z, y] of feet) {
      const a = g.attributes.position.array,
        b = g.attributes.normal.array;
      for (let i = 0; i < a.length; i += 3) p.push(a[i], a[i + 1] + y - 4.45, a[i + 2] + z);
      n.push(...b);
    }
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    fg.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    const foot = new THREE.Mesh(
      fg,
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader: LV,
        fragmentShader: LF.replace(
          'a = mix(vec3(.34, .33, .30), a, smoothstep(-3.6, -1.8, vP.y));',
          'a = vec3(.40, .39, .37) * (.8 + .3 * t) * mix(.5, 1., smoothstep(-4.6, -4.1, vP.y));',
        ),
        uniforms: { ...shared },
        side: THREE.DoubleSide,
      }),
    );
    foot.frustumCulled = false;
    scene.add(foot);
  }
}
