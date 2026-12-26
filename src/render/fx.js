// Steam, smoke, fire, jets, and the dome that comes apart. Everything here is
// switched by the model's numbers; the one-shots start with the model's events.
import * as THREE from 'three';
import { BREAKS } from './breaks.js';
import { texture, json, gunzip } from './load.js';
import { LIGHT } from './surface.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const PV =
  'uniform vec3 uPos; uniform vec2 uSize, uAnc; uniform float uRotZ; out vec2 vU; out vec3 vP; void main() { vec2 q = (position.xy + .5 - uAnc) * uSize; float c = cos(uRotZ), s = sin(uRotZ); q = vec2(c * q.x - s * q.y, s * q.x + c * q.y); vec3 r = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0])); vec3 w = uPos + r * q.x + vec3(0, 1, 0) * q.y; vU = position.xy + .5; vP = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }';
const PF =
  'precision highp float; precision highp sampler2D;\n' +
  LIGHT +
  `uniform sampler2D tA, tDepth; uniform mat4 uInvVP; uniform vec4 uVp; uniform vec2 uRes, uGrid; uniform float uF, uN, uAl, uSoft, uLoop, uEm, uFlame; uniform vec3 uTint, uUnder, uLampL; in vec2 vU; in vec3 vP; out vec4 o;
vec4 cell(float f) { f = uLoop > .5 ? mod(f, uN) : min(f, uN - 1.); vec2 c = vec2(mod(f, uGrid.x), floor(f / uGrid.x)); vec2 u = clamp(vU, .004, .996); return texture(tA, vec2((c.x + u.x) / uGrid.x, 1. - (c.y + 1. - u.y) / uGrid.y)); }
void main() { float f0 = floor(uF); vec4 c = mix(cell(f0), cell(f0 + 1.), uF - f0); vec2 uv = gl_FragCoord.xy / uRes; vec4 q = uInvVP * vec4((uv - uVp.xy) / uVp.zw * 2. - 1., texture(tDepth, uv).r * 2. - 1., 1.); float d = distance(q.xyz / q.w, cameraPosition) - distance(vP, cameraPosition); float a = c.a * uAl * clamp(d / uSoft + .15, 0., 1.); if (uFlame > .5) a *= smoothstep(.02, .13, vU.y - .035 * (1. + sin(vU.x * 41. + uF * .33) * sin(vU.x * 23. - uF * .21))); if (a < .003) discard;
  vec2 l = c.rg * c.rg; vec3 col = uTint * (1. - c.b) * (uDay * (l.r * .95 + l.g * .30) + uDay * .10 + uLampL * (l.g * .5 + l.r * .3) + uUnder * (1. - vU.y) * (1. - vU.y) * .8); float e = c.b * uEm, t = clamp(e * 1.5 - .5, 0., 1.); col += uFlame > .5 ? vec3(3. * pow(t, 1.2), 1.05 * pow(t, 2.8), .22 * pow(t, 8.)) : vec3(2.6, .62, .07) * e * e * 1.15 + vec3(1.4, 1.0, .35) * pow(e, 6.) * 1.3; o = vec4(col, a); }`;
class Plume {
  constructor(fx, name, order = 14) {
    const m = fx.man[name];
    this.fx = fx;
    this.m = m;
    this.u = {
      ...fx.sh,
      tA: { value: fx.tex[name] },
      uPos: { value: new THREE.Vector3() },
      uSize: { value: new THREE.Vector2(1, 1) },
      uAnc: { value: new THREE.Vector2(...(m.anchor || [0.5, 0.04])) },
      uRotZ: { value: 0 },
      uGrid: { value: new THREE.Vector2(m.cols || 8, m.rows || 8) },
      uF: { value: Math.random() * 60 },
      uN: { value: m.frames || 64 },
      uAl: { value: 0 },
      uSoft: { value: 3 },
      uLoop: { value: m.loop ? 1 : 0 },
      uEm: { value: 1 },
      uFlame: { value: name === 'fire' ? 1 : 0 },
      uTint: { value: new THREE.Vector3(1, 1, 1) },
      uUnder: { value: new THREE.Vector3() },
      uLampL: { value: new THREE.Vector3() },
    };
    this.mesh = new THREE.Mesh(
      fx.quad,
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader: PV,
        fragmentShader: PF,
        uniforms: this.u,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
    this.mesh.visible = false;
    fx.scene.add(this.mesh);
    this.al = 0;
    this.fps = m.fps || 24;
  }
  at(x, y, z, w, rot = 0) {
    this.u.uPos.value.set(x, y, z);
    this.u.uSize.value.set(w * (this.m.aspect || 1), w);
    this.u.uRotZ.value = rot;
    this.u.uSoft.value = Math.max(0.5, w * 0.08);
    return this;
  }
  tint(r, g, b) {
    this.u.uTint.value.set(r, g, b);
    return this;
  }
  show(a, dt, speed = 1, quick = 1.6) {
    // someone who jumps into the middle of it finds it as it would be by then
    this.al = this.fx.jump ? a : this.al + (a - this.al) * Math.min(1, dt * quick);
    this.u.uAl.value = this.al;
    this.mesh.visible = this.al > 0.012;
    if (this.mesh.visible)
      this.u.uF.value = this.m.loop ? (this.u.uF.value + dt * this.fps * speed) % (this.m.frames || 64) : this.u.uF.value;
  }
}

// drops thrown from a hole: thrown, pulled down, stretched along their way
const JV = `uniform vec3 uPos, uDir; uniform float uTime, uAmt, uFloor, uSpeed, uSpread, uPx; uniform vec3 uCam; out vec2 vQ; out float vA; float h(float n) { return fract(sin(n * 91.345) * 47453.5453); }
void main() { float i = float(gl_InstanceID), life = .7 + .8 * h(i + 3.), a = fract(uTime / life + h(i)) * life; float k = floor(uTime / life + h(i)); vec3 r = vec3(h(i + k * 7.1), h(i * 1.7 + k * 3.3), h(i * 2.9 + k * 5.7)) - .5; vec3 v = (normalize(uDir + r * uSpread)) * uSpeed * (.55 + .6 * h(i + 9.)); vec3 p = uPos + v * a + vec3(0, -4.905, 0) * a * a, d = v + vec3(0, -9.81, 0) * a; if (p.y < uFloor) p.y = -999.; p.z = min(p.z, .25) ; vec3 s = normalize(d), f = normalize(uCam - p), t = normalize(cross(s, f)); float w = max(.032 + .06 * h(i + 1.), length(uCam - p) * uPx * .6), l = .10 + length(d) * .028; p += s * position.y * 2. * l + t * position.x * 2. * w; vQ = position.xy * 2.; vA = step(h(i + 11.), uAmt) * smoothstep(0., .04, a); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); if (vA < .01) gl_Position = vec4(9.); }`;
const JF =
  'precision highp float;\n' +
  LIGHT +
  'uniform vec3 uAmb; in vec2 vQ; in float vA; out vec4 o; void main() { float q = dot(vQ, vQ); if (q > 1.) discard; o = vec4(vec3(.62, .80, .90) * (uAmb * .9 + .05), (1. - q) * .62 * vA); }';
// a torn hole: dark inside, bright bent metal round it
const HF =
  'precision highp float; uniform vec3 uAmb; uniform float uSeed; in vec2 vU; out vec4 o; float h(float n) { return fract(sin(n * 12.9898 + uSeed) * 43758.5); } void main() { vec2 q = (vU - .5) * 2.; float a = atan(q.y, q.x) / 6.2832 * 11. + 11., i = floor(a), f = fract(a), r = mix(h(mod(i, 11.)), h(mod(i + 1., 11.)), f) * .42 + .42, d = length(q); if (d > r + .14) discard; float e = smoothstep(r - .02, r + .02, d); vec3 c = mix(vec3(.012, .030, .040) + vec3(.03, .10, .13) * uAmb * smoothstep(.1, r, d), vec3(.42, .43, .45) * uAmb * (.5 + .7 * h(i + 3.)), e); o = vec4(c, 1. - smoothstep(r + .03, r + .09, d)); }';
const HV =
  'uniform vec3 uPos; uniform float uR; out vec2 vU; void main() { vU = position.xy + .5; gl_Position = projectionMatrix * viewMatrix * vec4(uPos + vec3(position.xy * 2. * uR, 0.), 1.); }';

const DV =
  'in vec4 meta; uniform sampler2D tT; uniform float uX; out vec3 vP, vN, vR; out float vF; vec3 rot(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); } void main() { int s = int(meta.x + .5); vec4 a = texelFetch(tT, ivec2(s, 0), 0), q = normalize(texelFetch(tT, ivec2(s, 1), 0)), r = texelFetch(tT, ivec2(s, 2), 0); vec3 w = rot(q, position) + a.xyz; w.x += uX; vP = w; vN = rot(q, normal); vR = position + r.xyz; vF = meta.y; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }';
const DF =
  'precision highp float; precision highp sampler2D;\n' +
  LIGHT +
  'uniform sampler2D tC, tK; uniform vec3 uGlow; in vec3 vP, vN, vR; in float vF; out vec4 o; void main() { vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; bool br = vF > .5 && vF < 1.5, sec = vF > 2.5; vec3 b = abs(N); vec2 t = b.y > .6 ? vR.xz : b.x > .6 ? vR.zy : vR.xy; vec3 c = br || sec ? texture(tK, t / 2.6).rgb * vec3(.84, .81, .77) * (br ? .82 : 1.) : texture(tC, t / 7.).rgb * vec3(1.2, 1.18, 1.13); float nl = max(dot(N, uSunDir), 0.); vec3 E = uDay * (nl * 1.02 + .34 + .22 * N.y); if (vF > 1.5 && vF < 2.5) E *= .62; if (vP.y < 36.) E *= .8; c *= E + uGlow * .06 * max(0., -N.y + .3); if (br) { float r = smoothstep(.93, .96, sin(vR.x * 8.) * .5 + .5) * smoothstep(.8, .9, sin(vR.z * 8. + vR.y * 5.) * .5 + .5); c = mix(c, vec3(.20, .09, .05) * E, r); } float hz = 1. - exp(-max(length(vP - cameraPosition) - 230., 0.) * .00085); o = vec4(mix(c, env(vec3(0., .06, -1.), .55) * uSky, hz * .6), 1.); }';

const PLUME = [
  ['drift0', -74, 40, 118, 1.02, 0.9, 0.42],
  ['drift1', -112, 58, 150, 1.32, 0.7, 0.5],
];
/** When the engines were wrecked, for each station. */
const W0 = (run) =>
  Object.fromEntries(
    ['active', 'passive'].map((u) => {
      const e = run.events.find((q) => /wreck/.test(q.text || '') && (q.unit === u || q.unit === 'both'));
      return [u, e ? e.t : 1e12];
    }),
  );

export class FX {
  /** Drops from a point: thrown, pulled down, gone at the floor. */
  drops(un, pos, dir, { n = 900, floor = 0, speed = 11, spread = 0.35 }) {
    const g = new THREE.InstancedBufferGeometry();
    g.index = this.quad.index;
    g.setAttribute('position', this.quad.attributes.position);
    g.instanceCount = n;
    const u = {
        ...this.w.shared,
        uAmb: un.light.uAmb,
        uPos: { value: pos },
        uDir: { value: dir },
        uAmt: { value: 0 },
        uFloor: { value: floor },
        uSpeed: { value: speed },
        uSpread: { value: spread },
      },
      m = new THREE.Mesh(
        g,
        new THREE.ShaderMaterial({
          glslVersion: THREE.GLSL3,
          vertexShader: JV,
          fragmentShader: JF,
          uniforms: u,
          transparent: true,
          depthTest: false,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
    m.renderOrder = 13;
    m.frustumCulled = false;
    m.visible = false;
    return { m, u };
  }
  constructor(world) {
    this.w = world;
    this.scene = world.stage.glass;
    this.boom = -1;
    this.jets = [];
  }
  async load(base, track) {
    const w = this.w,
      st = w.stage;
    this.man = await json(`${base}fx/fx.json`);
    this.man.steam ??= this.man.smoke;
    this.man.fire ??= this.man.blast;
    delete this.man._about;
    this.tex = {};
    const jobs = Object.entries(this.man).map(([k, m]) =>
      track(
        texture(`${base}fx/${m.file}`, { repeat: false, aniso: 2 }).then((t) => {
          this.tex[k] = t;
        }),
      ),
    );
    let buf, J;
    jobs.push(
      track(
        Promise.all([gunzip(`${base}fx/dome.bin.gz`), json(`${base}fx/dome.json`)]).then((r) => {
          [buf, J] = r;
        }),
      ),
    );
    await Promise.all(jobs);
    this.quad = new THREE.PlaneGeometry(1, 1);
    this.sh = { ...w.shared, tDepth: st.uDepth, uInvVP: st.inv, uRes: st.res };
    const P = (this.p = {});
    const mk = (n, k, o) => {
      P[n] = new Plume(this, k, o);
    };
    mk('roof', 'steam', 9);
    mk('pool', 'steam', 12);
    mk('reliefA', 'steam', 12);
    mk('reliefP', 'steam', 12);
    mk('stack', 'steam', 9);
    mk('sky', 'steam', 9);
    mk('smoke', 'smoke', 14);
    mk('smoke2', 'smoke', 13);
    mk('blast', 'blast', 15);
    mk('fire', 'fire', 13);
    mk('fire2', 'fire', 13);
    mk('fsmoke', 'smoke', 12);
    mk('fireP', 'fire', 13);
    mk('fsmokeP', 'smoke', 12);
    mk('leakA', 'steam', 13);
    mk('leakP', 'steam', 13);
    for (const [n] of PLUME) mk(n, 'smoke', 13.2);
    mk('thump', 'blast', 15);
    mk('soot', 'smoke', 12.5);
    mk('dust', 'smoke', 13);
    mk('dustP', 'smoke', 13);
    P.roof.at(71, 59, -1.2, 30);
    P.pool.at(85.7, 31, -3, 13);
    P.reliefA.at(-77.1, 24, -0.2, 12);
    P.reliefP.at(77.1, 24, -0.2, 12);
    P.stack.at(-95.2, 55.6, -1.3, 26);
    P.sky.at(-52, 27.6, -8, 26);
    P.smoke.at(-71, 40, -5, 84).tint(0.27, 0.265, 0.26);
    P.smoke2.at(-64, 38, -10, 60).tint(0.36, 0.35, 0.345);
    P.blast.at(-71, 33, -3, 96).tint(0.62, 0.58, 0.54);
    P.fire.at(-36.5, -8.2, -0.3, 9.5).tint(0.2, 0.19, 0.185);
    P.fire2.at(-74.5, 12, -2, 13).tint(0.3, 0.28, 0.27);
    P.fsmoke.at(-36.5, -5, -1.8, 13).tint(0.16, 0.15, 0.15);
    P.fireP.at(36.5, -8.2, -0.3, 9.5).tint(0.2, 0.19, 0.185);
    P.fsmokeP.at(36.5, -5, -1.8, 13).tint(0.16, 0.15, 0.15);
    P.leakA.at(-87, 42, -1, 34).tint(0.72, 0.72, 0.74);
    P.leakP.at(87, 42, -1, 34);
    P.thump.tint(0.5, 0.46, 0.43);
    P.soot.tint(0.13, 0.125, 0.12);
    P.dust.at(-37.5, -8.2, -1.1, 8.5).tint(0.62, 0.57, 0.5);
    P.dustP.at(37.5, -8.2, -1.1, 8.5).tint(0.62, 0.57, 0.5);
    // the dome
    const L = J.layout,
      n = J.vertices,
      S = J.shards,
      F = J.frames,
      g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buf, L.position.offset, n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, L.normal.offset, n * 4), 4, true));
    g.setAttribute('meta', new THREE.BufferAttribute(new Uint8Array(buf, L.meta.offset, n * 4), 4, false));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, L.index.offset, J.triangles * 3), 1));
    this.D = {
      S,
      F,
      fps: J.fps,
      p: new Float32Array(buf, L.shardPosition.offset, F * S * 3),
      q: new Int16Array(buf, L.shardQuaternion.offset, F * S * 4),
      a: new Float32Array(S * 3 * 4),
    };
    const t = (this.D.t = new THREE.DataTexture(this.D.a, S, 3, THREE.RGBAFormat, THREE.FloatType));
    for (let i = 0; i < S; i++) for (let k = 0; k < 3; k++) this.D.a[(2 * S + i) * 4 + k] = this.D.p[i * 3 + k];
    this.dome = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader: DV,
        fragmentShader: DF,
        side: THREE.DoubleSide,
        uniforms: {
          ...w.shared,
          tT: { value: t },
          uX: { value: -71 },
          tC: { value: w.surf.tex.concrete_c },
          tK: { value: w.surf.tex.concrete_cut_c },
          uGlow: w.units[0].light.uGlow,
        },
      }),
    );
    this.dome.frustumCulled = false;
    this.dome.visible = false;
    st.opaque.add(this.dome);
    this.poseDome(0);
    this.ready = true;
  }
  poseDome(sec) {
    const D = this.D,
      x = clamp(sec * D.fps, 0, D.F - 1),
      i = Math.min(D.F - 2, Math.floor(x)),
      f = x - i,
      S = D.S;
    if (x === this.dx) return;
    this.dx = x;
    for (let s = 0; s < S; s++) {
      const a = (i * S + s) * 3,
        b = a + S * 3,
        c = (i * S + s) * 4,
        d = c + S * 4,
        o = s * 4,
        q = (S + s) * 4;
      for (let k = 0; k < 3; k++) D.a[o + k] = D.p[a + k] + (D.p[b + k] - D.p[a + k]) * f;
      let dot = 0;
      for (let k = 0; k < 4; k++) dot += D.q[c + k] * D.q[d + k];
      const m = dot < 0 ? -1 : 1;
      for (let k = 0; k < 4; k++) D.a[q + k] = (D.q[c + k] * (1 - f) + D.q[d + k] * m * f) / 32767;
    }
    D.t.needsUpdate = true;
  }
  /** One hole per break in this run, open from its moment on. */
  restart(run, t) {
    if (!this.ready) return;
    for (const u of this.w.units) u.light.uHole.value.z = 0;
    for (const j of this.jets)
      for (const m of j.meshes) {
        this.scene.remove(m);
        m.material.dispose();
      }
    this.jets = [];
    for (const p of Object.values(this.p)) {
      p.al = 0;
      p.mesh.visible = false;
    }
    this.boom = this.thump = -1;
    this.wreck = W0(run);
    const list = [];
    for (const e of run.events) {
      const m = /^poolCrack/.test(e.id) ? [0, 'crack'] : e.id === 'poolSnap' ? [0, 'pool'] : /^break-(\w+)/.exec(e.id);
      if (m && BREAKS[m[1]]) for (const u of e.unit === 'both' ? ['active', 'passive'] : [e.unit]) list.push([u, m[1], e.t]);
    }
    for (const [unit, pipe, at] of list) {
      const [u, y, dx, dy, r, kind] = BREAKS[pipe],
        sg = unit === 'active' ? -1 : 1,
        un = this.w.units[sg < 0 ? 0 : 1],
        pos = new THREE.Vector3(u * sg, y, 0.06),
        dir = new THREE.Vector3(dx * sg, dy, 0.12).normalize(),
        meshes = [];
      const hole = new THREE.Mesh(
        this.quad,
        new THREE.ShaderMaterial({
          glslVersion: THREE.GLSL3,
          vertexShader: HV,
          fragmentShader: HF,
          transparent: true,
          depthTest: false,
          depthWrite: false,
          uniforms: { uPos: { value: pos }, uR: { value: r }, uSeed: { value: u }, uAmb: un.light.uAmb },
        }),
      );
      hole.renderOrder = 12;
      meshes.push(hole);
      const J = { unit, pipe, at, kind, meshes, hole };
      if (kind !== 'air') {
        const wet = kind === 'wet',
          d = this.drops(un, pos, dir, {
            n: wet ? 900 : 260,
            floor: u > 49 ? -4 : 0,
            speed: wet ? 11 : 15,
            spread: wet ? 0.35 : 0.55,
          });
        J.u = d.u;
        meshes.push(d.m);
      }
      if (kind !== 'wet') {
        J.puff = new Plume(this, 'steam', 14);
        J.puff.at(pos.x, pos.y, 0.1, kind === 'air' ? 26 : 19, Math.atan2(dir.y, dir.x) - Math.PI / 2);
        J.puff.u.uSoft.value = 0.03;
        meshes.push(J.puff.mesh);
      }
      for (const m of meshes) {
        m.frustumCulled = false;
        m.visible = false;
        if (!m.parent) this.scene.add(m);
      }
      this.jets.push(J);
    }
    this.seek(run, t);
  }
  seek(run, t) {
    if (this.ready) {
      this.boom = run.sample(t).active.explosionT >= 0 ? 99 : -1;
      this.thump = -1;
      this.jump = true;
      for (const p of Object.values(this.p)) p.al = 0;
    }
  }
  event(e) {
    if (this.ready && e.id === 'burn') {
      this.thump = 0;
      this.side = e.unit === 'passive' ? 1 : -1;
    }
    if (this.ready && /^explosion/.test(e.id) && e.unit !== 'passive') this.boom = 0;
  }
  frame(dt, snap, clock) {
    if (!this.ready) return;
    const a = snap.active,
      p = snap.passive,
      P = this.p,
      W = this.w,
      on = W.q.on.smoke ? 1 : 0,
      open = a.explosionT >= 0;
    if (!open) this.boom = -1;
    else if (this.boom < 0) this.boom = 99;
    else this.boom += dt;
    const B = this.boom;
    const lamp = (q, u) => {
      q.u.uLampL.value.copy(u.light.uLamp.value).multiplyScalar(0.7);
    };
    lamp(P.pool, W.units[1]);
    lamp(P.reliefA, W.units[0]);
    lamp(P.reliefP, W.units[1]);
    if (!this.pour)
      this.pour = [-1, 1].map((s) => {
        const d = this.drops(W.units[1], new THREE.Vector3(71 + s * 5.2, 48.6, -0.1), new THREE.Vector3(-s * 0.5, -1, 0), {
          n: 260,
          floor: 47.5,
          speed: 2.2,
          spread: 0.5,
        });
        this.scene.add(d.m);
        return d;
      });
    for (const d of this.pour) {
      d.m.visible = on > 0 && p.qFilm > 0.02;
      d.u.uAmt.value = clamp(0.4 + p.qFilm);
    }
    P.roof.show(on * clamp(p.qFilm * 1.3 + (p.qAir - 0.25) * 0.35) * 0.85, dt, 1);
    P.pool.show(on * clamp(p.poolBoil * 1.4) * 0.8, dt, 1.3);
    P.reliefA.show(on * clamp(a.qRelief * 2) * 0.85, dt, 2.2);
    P.reliefP.show(on * clamp(p.qRelief * 2) * 0.85, dt, 2.2);
    P.stack.show(on * clamp(a.qVent * 1.5) * 0.8, dt, 1.2);
    P.sky.show(on * clamp((a.qSky || 0) * 6) * 0.85, dt, 1.4);
    // the explosion: a flash and a fireball, then the smoke of days
    const u = W.units[0];
    u.light.uBlown.value = open ? 1 : 0;
    this.dome.visible = open;
    if (open) this.poseDome(Math.min(B, this.D.F / this.D.fps));
    const bl = P.blast;
    bl.u.uF.value = Math.max(0, B) * (bl.fps || 24);
    bl.al = on * (open && B < bl.m.frames / bl.fps ? 1 : 0);
    bl.u.uAl.value = bl.al;
    bl.mesh.visible = bl.al > 0;
    bl.u.uEm.value = 1;
    const g = u.light.uGlow.value;
    for (const s of [P.smoke, P.smoke2])
      s.u.uUnder.value.set(g.x * 0.07 + a.fire * 0.9, g.y * 0.05 + a.fire * 0.3, g.z * 0.04 + a.fire * 0.05);
    const age = clamp(1 - (clock.t - a.explosionT) / 90000, 0.28, 1);
    const sm = open && B > 1.4 ? Math.max(age, clamp(a.fire * 1.3)) : 0;
    P.smoke.show(on * sm * 0.92, dt, 0.8, 0.9);
    P.smoke2.show(on * sm * 0.55, dt, 0.65, 0.7);
    const inside = !open && a.fire > 0.02;
    P.fire.show(on * (inside ? clamp(a.fire * 1.2) : 0), dt, 1);
    P.fsmoke.show(on * (inside ? clamp(a.fire) * 0.75 : 0), dt, 0.8);
    for (const q of [P.fire, P.fireP, P.fire2]) q.u.uEm.value = 0.95;
    P.fireP.show(on * clamp(p.fire * 1.2), dt, 1);
    P.fsmokeP.show(on * clamp(p.fire) * 0.75, dt, 0.8);
    P.fire2.show(on * (open ? clamp(a.fire * 1.1) : 0), dt, 1);
    // the wind off the sea carries it inland, over the land behind the station
    const far = clock.t - a.explosionT,
      out = open ? clamp((B < 90 ? B - 3 : 99) / 6) * Math.max(0.5, age) : 0;
    // columns of smoke lying down in the wind, one growing out of the other
    for (const [n, x, y, w, rot, al, tint] of PLUME)
      P[n]
        .at(x, y, -16, w, rot)
        .tint(tint, tint * 0.98, tint * 0.965)
        .show(on * out * al * clamp(far), dt, 0.6, 2);
    // hydrogen that burns under a roof which holds: a flash, then soot that hangs for hours
    if (this.thump >= 0) this.thump += dt;
    const H = this.thump,
      th = P.thump,
      sd = this.side || -1;
    th.at(71 * sd, 19, -4, 38);
    th.u.uF.value = Math.max(0, H) * (th.fps || 24) * 0.8;
    th.al = on * (H >= 0 && H * 0.8 < th.m.frames / th.fps ? 0.95 : 0);
    th.u.uAl.value = th.al;
    th.mesh.visible = th.al > 0;
    const last = clock.run.events.find((e) => e.id === 'burn'),
      since = last ? clock.t - last.t : -1,
      su = last && last.unit === 'passive' ? 1 : -1;
    P.soot.at(71 * su, 22, -3, 30);
    P.soot.show(on * (since > 0 && !open ? 0.62 * Math.exp(-since / 9000) : 0), dt, 0.35, 0.8);
    // the ceiling that came down on the engines
    for (const [n, u] of [
      ['dust', 'active'],
      ['dustP', 'passive'],
    ]) {
      const x = clock.t - this.wreck[u];
      P[n].show(on * (x > 0.6 && x < 90 ? 0.8 * (1 - x / 90) : 0), dt, 0.6, 4);
    }
    P.leakA.show(on * (!open && a.ctmtOpen > 0.05 && a.ctmtSteam > 0.02 ? 0.8 : 0), dt, 1);
    P.leakP.show(on * (p.ctmtOpen > 0.05 && p.ctmtSteam > 0.02 ? 0.7 : 0), dt, 1);
    for (const J of this.jets) {
      const s = snap[J.unit],
        live = clock.t >= J.at,
        f = clamp(
          J.pipe === 'containment'
            ? s.ctmtSteam * 1.5
            : J.pipe === 'crack'
              ? s.qCrack * 1.2
              : Math.max(s.qBreak * 1.6, clock.t - J.at < 40 ? 0.9 : 0.04),
        );
      J.hole.visible = live && J.kind !== 'air';
      if (J.kind === 'air')
        W.units[J.unit === 'active' ? 0 : 1].light.uHole.value.set(
          J.unit === 'active' ? -86.6 : 86.6,
          43.2,
          live && !(J.unit === 'active' && open) ? 2.9 : 0,
          0,
        );
      if (J.u) {
        J.meshes[1].visible = live && f > 0.03 && on > 0;
        J.u.uAmt.value = f;
      }
      if (J.puff) {
        J.puff.show(on * (live ? f : 0) * 0.9, dt, 2.6, 5);
      }
    }
    this.jump = false;
  }
}
