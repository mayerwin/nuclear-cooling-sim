// Puts the two stations on one coast and keeps the picture equal to the model.
import * as THREE from 'three';
import { station, field, texture, environment, json } from './load.js';
import { Surfaces, TEXTURES } from './surface.js';
import { Fluid, R } from './fluid.js';
import { TubeBank, banks, Core } from './machines.js';
import { Melt } from './melt.js';
import { Stage } from './stage.js';
import { Sea, SEA } from './sea.js';
import { FX } from './fx.js';
import { Tops } from './tops.js';
import { Power } from './power.js';
import { Arrows } from './arrows.js';
import { Shore } from './shore.js';
import { Extras } from './extras.js';
import { Falls } from './falls.js';
import { GAPS, breaksOf, walls } from './breaks.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const LAMP = [1.0, 0.87, 0.7];
// the steam pump's valve: there must be steam to drive it, and a battery to hold it open
const steamOn = (s) => (s.nAux > 0.03 && (s.dc || s.ac) && s.pBoiler > 0.3 ? 1 : 0);
const WET = V(1, 1, 1);
const FR = new THREE.Frustum(),
  PV = new THREE.Matrix4();

export class World {
  constructor(canvas, quality) {
    this.q = quality;
    const sun = V(-0.5, 0.62, 0.6).normalize();
    this.shared = {
      tEnv: { value: null },
      uDay: { value: V(1, 1, 1) },
      uSunDir: { value: sun },
      uSky: { value: V(1, 1, 1) },
      uDusk: { value: 0 }, // 1: no sun, so nothing throws a hard shadow
      uTime: { value: 0 },
      uCam: { value: V(0, 0, 0) },
      uPx: { value: 0.001 },
      uVp: { value: new THREE.Vector4(0, 0, 1, 1) },
      uVoid: { value: V(0.0085, 0.0125, 0.0165) },
      uClip: { value: new THREE.Vector4(1e4, 0, 0, 0) },
    };
    this.stage = new Stage(canvas, this.shared, quality);
    this.units = [];
    this.flash = 0;
    this.reveal = 1;
    this.fill = 1;
    this.calm = false; // a film may want lamps that go out without a flicker
    this.shake = 0;
    this.jolt = 0;
    this.anim = [];
    this.last = -1;
  }
  async load(base, progress = () => {}) {
    const st = this.stage,
      tex = {};
    let done = 0,
      total = 5;
    const track = (p) => {
      total++;
      return p.then((v) => {
        done++;
        progress(done / total);
        return v;
      });
    };
    const jobs = TEXTURES.flatMap((n) => [
      track(
        texture(`${base}tex/${n}_c.webp`, { srgb: true, aniso: Math.min(8, st.anis) }).then((t) => {
          tex[n + '_c'] = t;
        }),
      ),
      track(
        texture(`${base}tex/${n}_n.webp`, { aniso: 4 }).then((t) => {
          tex[n + '_n'] = t;
        }),
      ),
    ]);
    const maps = {};
    for (const k of ['active', 'passive'])
      for (const g of ['I', 'L'])
        for (const l of ['day', 'aux'])
          jobs.push(
            track(
              texture(`${base}world/${k}_${g}_${l}.webp`, { repeat: false, aniso: 4 }).then((t) => {
                maps[k + g + l] = t;
              }),
            ),
          );
    const [env, sky, D, ...rest] = await Promise.all([
      track(environment(`${base}tex/env.png`)),
      track(texture(`${base}tex/sky.webp`, { mip: false, repeat: false })),
      track(json(`${base}world/layout.json`)),
      ...['active', 'passive'].flatMap((k) => [track(station(`${base}world/`, k)), track(field(`${base}world/`, k))]),
      ...jobs,
    ]);
    this.D = D;
    this.shared.tEnv.value = env;
    st.sky.u.tSky.value = sky;
    this.surf = new Surfaces(tex, this.shared);
    this.sea = new Sea(st.r, st.glass, this.shared, st);
    const survey = [];
    ['active', 'passive'].forEach((kind, i) => {
      const sign = kind === 'active' ? -1 : 1,
        unit = {
          kind,
          sign,
          light: {
            uLamp: { value: V(...LAMP) },
            uGlow: { value: V(0, 0, 0) },
            uFire: { value: V(0, 0, 0) },
            uAmb: { value: V(1, 1, 1) },
            uBlown: { value: 0 },
            uHole: { value: new THREE.Vector4(0, 0, 0, 0) },
            uFilm: { value: V(0, 0, 0) },
            uGapA: { value: Array.from({ length: GAPS }, () => new THREE.Vector4()) },
            uGapB: { value: Array.from({ length: GAPS }, () => new THREE.Vector4()) },
            uCrack: { value: new THREE.Vector4() },
            uSoot: { value: 0 },
            uCells: { value: 0 },
          },
          spin: {},
          dyn: {},
          mats: [],
          solid: [],
        },
        depth = this.surf.depth(unit),
        turns = [];
      for (const g of rest[i * 2]) {
        const L = g.name.slice(2),
          dyn = !g.name.startsWith('G_'),
          light = dyn ? 'D' : L;
        const mats = g.materials.map((m) =>
          this.surf.make(
            m,
            light,
            unit,
            g.uvw,
            dyn || light === 'V' ? null : { day: maps[kind + L + 'day'], aux: maps[kind + L + 'aux'] },
          ),
        );
        const mesh = new THREE.Mesh(g.geometry, mats);
        mesh.position.set(...g.lo);
        mesh.scale.set(...g.size);
        unit.mats.push(...mats);
        if (dyn) {
          const p = new THREE.Group();
          p.position.set(...g.origin);
          p.add(mesh);
          turns.push(p);
          if (g.name.startsWith('dyn_')) {
            // it comes, goes or falls with the story: extras.js moves it
            p.visible = false;
            unit.dyn[g.name.slice(4)] = { p, mats, at: [...g.origin] };
            if (g.name === 'dyn_lid') for (const m of mats) m.uniforms.uBlown = { value: 0 }; // it is not where it was
          } else {
            unit.spin[g.name] = { p, mats, a: 0, w: 0, y: g.origin[1], tint: mats.map((m) => m.uniforms.uTint.value.clone()) };
          }
        } else {
          mesh.renderOrder = 5;
          mesh.matrixAutoUpdate = false;
          mesh.updateMatrix();
          st.opaque.add(mesh);
          if (L !== 'V') survey.push(mesh);
          const d = depth.map((m, i) => {
            const q = new THREE.Mesh(g.geometry, m);
            q.position.copy(mesh.position);
            q.scale.copy(mesh.scale);
            q.renderOrder = -5;
            q.visible = !i;
            q.matrixAutoUpdate = false;
            q.updateMatrix();
            st.opaque.add(q);
            return q;
          });
          unit.solid.push({ mesh, d, box: new THREE.Box3(V(...g.lo), V(...g.lo).add(V(...g.size))) });
        }
      }
      const sh = {
        ...this.shared,
        tScene: st.uScene,
        tDepth: st.uDepth,
        uInvVP: st.inv,
        uRes: st.res,
        tWave: this.sea.tex,
        uWaveWin: { value: new THREE.Vector4(SEA.x0, SEA.z0, SEA.w, SEA.d) },
      };
      // what belongs to one station hangs together, so a camera that does not see it draws none of it
      unit.inside = new THREE.Object3D();
      unit.wet = new THREE.Object3D();
      st.opaque.add(unit.inside);
      st.glass.add(unit.wet);
      unit.room = new THREE.Box3(V(sign > 0 ? 0 : -98, -20, -24), V(sign > 0 ? 98 : 0, 62, 1));
      unit.seen = true;
      rest[i * 2 + 1].fork = D.VENT;
      unit.fluid = new Fluid(st.r, rest[i * 2 + 1], unit, sh, this.q.fluid);
      unit.wet.add(unit.fluid.mesh, unit.fluid.points);
      unit.boiler = new TubeBank(banks.boiler(), this.shared, unit.light, unit.inside, sign);
      unit.condenser = new TubeBank(banks.condenser(), this.shared, unit.light, unit.inside, sign);
      if (kind === 'passive') unit.pool = new TubeBank(banks.pool(), this.shared, unit.light, unit.inside, sign);
      unit.melt = new Melt(st.r, unit.fluid.section, this.q.fluid);
      unit.core = new Core(this.shared, unit.light, unit.inside, sign, D);
      unit.tops = new Tops(unit, sh, unit.wet, D);
      unit.falls = new Falls(unit, sh, D);
      unit.power = new Power(unit, sh, st, sign);
      unit.arrows = new Arrows(unit, sh, unit.wet, D);
      if (turns.length) unit.inside.add(...turns);
      unit.lv = {};
      unit.gates = this.gates(unit);
      this.units.push(unit);
    });
    this.sea.survey(survey);
    new Shore(this.shared, st.opaque);
    this.extras = new Extras(this);
    this.stir = 60;
    this.fx = new FX(this);
    try {
      await this.fx.load(base, track);
    } catch (e) {
      console.warn('effects', e);
    }
    await track(
      st.warm(
        [this.sea.vel, this.sea.hgt, ...this.units.flatMap((u) => [u.fluid.sim, u.fluid.psim])],
        [env, sky, ...Object.values(tex), ...Object.values(maps)],
      ),
    );
  }
  /** The plates that shut the standby pipes. Power holds them shut; they slide out of the bore without it. */
  gates(unit) {
    const line = this.D[unit.kind].pipes.find((p) => p.name === 'pressline').pts,
      wet = (s) => (s.roofTank < 0.02 ? 1 : clamp(s.qFilm * 12, 0, 1)),
      L = [
        ['relief', 77.1, 22.3, 0.42, 1, (s) => clamp(s.valveRelief * 4, 0, 1)],
        ['vent', this.D.VENT, 25.5, 0.34, 1, (s) => clamp(s.qSky * 60, 0, 1)],
        ['pressline', 83.3, line[2][1], 0.42, 1, (s) => clamp(s.qPress * 20, 0, 1), true],
      ];
    if (unit.kind === 'active')
      L.push(
        ['ctvent', 93.15, 31, 0.42, 1, (s) => clamp(s.qVent * 30, 0, 1), true],
        ['auxsteam', this.D.AUX.u, this.D.AUX.valve, 0.3, -1, steamOn],
      );
    if (unit.kind === 'passive')
      L.push(
        ['pooldown', 86.9, 13.4, 0.6, -1, (s) => s.valvePool],
        ['drain', 83.7, 16.2, 0.55, 1, (s) => s.valveDrain],
        ['spray1', this.D.CX + 3.9, 49.35, 0.36, 1, wet, true],
        ['spray2', this.D.CX - 3.9, 49.35, 0.36, 1, wet, true],
      );
    return L.map(([name, u, y, r, side, open, flat]) => {
      const m = this.surf.make('yellow', 'D', unit, [0, 0, 1, 1], null),
        mesh = new THREE.Mesh(new THREE.BoxGeometry(flat ? 0.24 : r * 1.98, flat ? r * 1.98 : 0.3, r * 0.7), m);
      m.uniforms.uDyn.value.set(0.9, 0.9, 0);
      mesh.position.set(unit.sign * u, y, -r * 0.35 - 0.02);
      unit.inside.add(mesh);
      return { name, u, y, r, side, open, mesh, flat };
    });
  }
  /** Everything drawn is read from the snapshot. */
  apply(u, s, site, dt) {
    const f = u.fluid,
      R0 = f.R0,
      R1 = f.R1,
      P = u.kind === 'passive',
      D = this.D,
      day = this.day;
    const fill = this.fill,
      T = D.PRESS[u.kind],
      // a torn pipe runs empty down to the tear
      cut = (pipe, y, whole) => (this.cuts && this.when >= this.cuts[u.kind][pipe] ? Math.min(y, whole) : whole),
      base = { 1: 1, 2: 16.2, 4: 1, 6: P ? 22 : -3.4, 9: 52.6, 11: 1, 19: T.y0 },
      // a level that settles instead of jumping, except when the visitor jumps in time
      ease = (k, to) => (u.lv[k] = u.lv[k] === undefined ? to : u.lv[k] + (to - u.lv[k]) * (1 - Math.exp(-dt * 0.9))),
      set = (r, lev, lo, hi, boil, gas, q) => {
        if (fill < 1 && lev > -90) {
          if (base[r] !== undefined) lev = mix(base[r], Math.min(lev, 24 + (r === 9 ? 40 : r === 6 ? 12 : 0)), fill);
          gas *= fill * fill;
        }
        R0[r].set(lev, lo, hi, boil);
        R1[r].set(gas, q, 0, 0);
      };
    // ---- light: the mains, or the red emergency lamps on the battery, or nothing ----
    const on = s.ac ? 1 : 0,
      em = !s.ac && s.dc ? 1 : 0;
    const fade = (v = 0, to, k, least) => {
      const w = mix(v, to, 1 - Math.exp(-dt * k));
      return w + clamp(to - w, -dt * least, dt * least);
    };
    u.lamp = fade(u.lamp ?? on, on, on ? 1.5 : this.calm ? 2 : 5, on ? 0 : 0.5);
    u.em = fade(u.em ?? em, em, 1.2, em ? 0 : 0.25);
    const fl = !this.calm && u.lamp > 0.02 && u.lamp < 0.95 ? 0.6 + 0.4 * Math.sin(this.time * 47) * Math.sin(this.time * 31) : 1,
      k = 1.15;
    const l = u.light;
    l.uLamp.value.set(
      LAMP[0] * u.lamp * fl * k + u.em * 0.3,
      LAMP[1] * u.lamp * fl * k + u.em * 0.175,
      LAMP[2] * u.lamp * fl * k + u.em * 0.065,
    );
    // the melt breaks through the vessel in a second or two, not between two pictures
    u.lv.pour = !s.breach ? 0 : u.lv.pour === undefined ? 1 : Math.min(1, u.lv.pour + dt / 1.8);
    const open = s.explosionT >= 0,
      mol =
        Math.max(s.corium * (this.extras.rbmk ? 1 : 0.55) * ss(0.35, 0.75, u.lv.pour), open ? s.fire * 0.8 : 0) *
        (0.8 + 0.2 * Math.sin(this.time * 3.1));
    l.uGlow.value.set(3.2 * mol, 0.95 * mol, 0.2 * mol);
    const fi = (open ? 0 : s.fire) * (0.7 + 0.3 * Math.sin(this.time * 17) * Math.sin(this.time * 7.3));
    l.uFire.value.set(1.9 * fi, 0.66 * fi, 0.14 * fi);
    l.uAmb.value.set(
      day.x * 0.74 + l.uLamp.value.x * 0.22 + 0.05 + mol * 0.3,
      day.y * 0.74 + l.uLamp.value.y * 0.22 + 0.055 + mol * 0.1,
      day.z * 0.74 + l.uLamp.value.z * 0.22 + 0.065,
    );
    // ---- temperatures become colours: each circuit is spread over its own cold and hot ends ----
    const av = (s.tCold + s.tHot) / 2,
      ce = mix(0.1, 0.6, clamp((av - 40) / 265, 0, 1)),
      // water that goes round by itself is slow, so its two ends lie further apart than the mean of the core tells
      drift = Math.max(
        clamp(s.qPool * 6, 0, 1),
        ss(0.004, 0.02, s.qPrimary) * ss(0.4, 0.15, s.qPrimary) * clamp(s.sgLevel * 12, 0, 1),
      ),
      sp = Math.max(clamp((s.tHot - s.tCold) / 34, 0, 1) * 0.4 + 0.02, 0.17 * drift),
      // the last of it in the bottom goes round no more: what is not quite boiling there is no cold end of anything
      rest = ss(0.5, 0.3, s.level) * ss(255, 328, av),
      // and near the boiling point under full pressure (350 degrees) all of it is hot, whether its ends differ or not
      lo = clamp(Math.max(ce - sp, 0.8 * Math.max(rest, ss(308, 348, s.tCold))), 0, 1),
      hi = clamp(Math.max(ce + sp * 0.82, 0.8 * ss(308, 348, s.tHot)), 0, 1);
    const lev = 1.5 + s.level * 19.5;
    u.level = lev;
    // water that runs in over a molten core, through whose hole the melt is falling, boils at once
    const quench = s.level > 0.02 ? Math.max(s.breach ? Math.max(s.boil, clamp(s.qPress * 2)) : 0, 0.9 * clamp(s.qSlump * 4)) : 0;
    f.quench.value = quench;
    set(
      R.primary,
      s.level > 0.985 ? 22 : lev,
      lo,
      hi,
      Math.max(s.boil, quench),
      0.55 * ss(1, 0.9, s.level) + s.qRelief * 0.5 + 0.4 * quench,
      14 * s.qPrimary,
    );
    // the last three hundredths are drops and steam: from there on it is dry, and nothing stands in it
    const sg = 15.88 + clamp((s.sgLevel - 0.03) / 0.97) * 17.62,
      sgb = clamp(s.qSteam, 0, 1);
    // the bubbles follow in a second or two when a valve shuts or opens: they do not all go out at once
    set(R.sgwater, sg, 0.16, 0.5, ease('sgboil', 0.1 + 0.75 * sgb), 0.22 + 0.5 * sgb, 6.5 * s.qFeed);
    // the steam pump comes into this pipe from the side: what stands below that place does not move with it
    const own = P ? 0 : clamp(s.nAux * 1.2, 0, 1),
      lift = own * (0.3 + 0.5 * clamp(s.qAux, 0, 1)),
      main = s.nFeed > 0.02 ? s.qFeed : 0,
      up = P ? s.qFeed : Math.max(main, lift);
    set(R.feed, ease('feed', cut('feed', 10.8, 40)), 0.15, 0.6, 0, 0.1, 6.5 * up);
    R1[R.feed].z = P ? 1 : main / Math.max(1e-6, up);
    if (!P) {
      const on = steamOn(s) * own;
      set(R.auxsteam, -99, 0.5, 0.6, 0, 0.1 + 1.1 * on, 7 * on);
      set(R.auxwater, 40, 0.13, 0.13, 0, 0, 4 * lift);
    }
    // over the roof with it, when no sea water turns it back to water
    set(R.vent, -99, 0.5, 0.6, 0, s.qSky > 0.0005 ? 0.35 + 0.5 * clamp(s.qSky * 20, 0, 1) : 0.1, 9 * clamp(s.qSky * 30, 0, 1));
    // what leaves over the roof does not go on to the turbine and the condenser
    const onward = Math.max(0, s.qSteam - s.qSky);
    set(R.steam, -99, 0.5, 0.7, 0, 0.16 + 0.62 * clamp(s.qSteam, 0, 1), 34 * s.qSteam);
    R1[R.steam].z = onward / Math.max(1e-6, s.qSteam);
    set(R.condenser, 2.6, 0.14, 0.3, 0, 0.05 + 0.42 * clamp(onward, 0, 1), 9 * onward);
    set(R.sea, -5, 0.1, 0.44, 0, 0, 10 * s.qSea);
    R1[R.sea].z = ease('sea', cut('sea', -5, 40));
    // one scale for all water: the pool boils at 100 degrees, which is still cool beside a reactor
    const tp = P ? clamp((s.tPool - 20) / 85, 0, 1) : 0.1,
      st = 0.12 + tp * 0.22,
      go = clamp(s.qPool * 5, 0, 1);
    set(R.store, P ? 22 + s.pool * 9.6 : -3.4 + s.tank * 8.0, st, st + 0.03, P ? s.poolBoil : 0, 0, 0);
    // the standby pipes: full to the top behind a shut valve, as long as there is water at either end
    const loop = ease('loop', cut('pool', 21.2, s.level > 0.6 ? 40 : lev)),
      dry = clamp((28 - loop) / 8, 0, 1);
    if (P) {
      set(R.poolup, loop, hi, mix(st, hi - 0.03, go), 0, 0, 0);
      set(R.pooldown, ease('down', cut('pool', 12.9, s.level > 0.6 ? 40 : lev)), lo, mix(st, st * 0.6 + lo * 0.4, go), 0, 0, 0);
      // torn above its valve: when the pool is empty, what stands on the shut valve stays there
      set(
        R.drain,
        ease('drain', s.pool > 0.02 ? 40 : cut('drain', 18.7, 40) < 40 && s.valveDrain < 0.02 ? 18.7 : lev),
        lo,
        st,
        0,
        0,
        0,
      );
    } else {
      // it opens into the vessel at 8.8: when nothing stands before that mouth, the pipe has run out as far as its bend
      const mouth = lev < 9.4 && s.nInject < 0.05;
      set(
        R.inject,
        ease('inject', cut('inject', 2.6, mouth ? Math.max(8.2, lev) : s.tank > 0.03 || s.nInject > 0.05 ? 40 : lev)),
        lo,
        st,
        0,
        mouth ? 0.4 : 0,
        0,
      );
    }
    set(R.rod, s.level > 0.985 ? 99 : lev, hi, hi, 0, 0.3, 0);
    if (!P) set(R.ctvent, -99, 0.4, 0.4, 0, s.qVent > 0.005 ? 0.75 : 0, 7 * clamp(s.qVent * 1.5, 0, 1));
    if (!P) set(R.fill, s.hose > 0.02 ? 99 : -99, 0.12, 0.12, 0, 0, 2.6 * (s.hose || 0));
    set(
      R.ctmt,
      // the pit in the floor fills first
      P ? -4 + s.sump : s.sump < 0.03 ? mix(-5.65, -3.97, s.sump / 0.03) : -4 + s.sump,
      0.3,
      0.3,
      0,
      clamp(s.ctmtSteam, 0, 1) * 0.9 * (s.explosionT >= 0 && this.fx && this.fx.ready ? clamp(1 - this.fx.boom / 3, 0.12, 1) : 1),
      0.25 + 1.2 * clamp(s.ctmtSteam, 0, 1),
    );
    set(R.air, -99, 0, clamp((s.tCtmt - 30) / 80, 0, 1), 0, P ? clamp((s.qAir - 0.48) * 3, 0, 1) : 0, 16 * s.qAir);
    // the tanks that push their water in by themselves, and the pipe that stands full as long as they are not empty
    set(R.press, T.y0 + (T.y1 - T.y0) * 0.8 * s.press, 0.13, 0.13, 0, 0, 3 * s.qPress);
    set(R.pressline, ease('press', s.press > 0.01 ? 40 : lev), 0.13, 0.13, 0, 0, 3 * s.qPress);
    if (P) {
      // the roof tank feeds a pipe on each side; past the valve there is water only while it runs
      const wets = s.qFilm > 0.01;
      set(R.roof, s.roofTank < 0.004 ? 48 : 52.6 + s.roofTank * 4.2, 0.12, 0.12, 0, 0, 1.2 * s.qFilm);
      set(R.spray, wets ? 99 : -99, 0.12, 0.12, 0, 0, 1.2 * s.qFilm);
      set(R.gutter, s.qRain > 0.005 ? 38.05 + 0.4 * clamp(s.qRain * 3, 0, 1) : -99, 0.2, 0.2, 0, 0, 0);
      set(R.spout, s.qRain > 0.005 ? 99 : -99, 0.2, 0.2, 0, 0, 0);
    }
    // the pump room fills first, and the engines stand half under when the model stops them (flood 0.12)
    const F = clamp(s.flood, 0, 1),
      deep =
        F < 0.04
          ? mix(-15.4, -8.2, F / 0.04)
          : F < 0.12
            ? mix(-8.2, -5.4, (F - 0.04) / 0.08)
            : mix(-5.4, -1.2, (F - 0.12) / 0.88);
    set(R.cellar, F > 0 ? deep : -99, 0.2, 0.2, 0, 0, 0);
    // it runs in through the gate and over the floor of the hall, as long as there is room below
    const over = 1.05 * ss(0, 0.02, F) * (1 - ss(0.8, 1, F));
    set(R.hall, over > 0.03 ? over : -99, 0.2, 0.2, 0, 0, 0);
    l.uFilm.value.set(
      P ? clamp(s.qFilm / Math.max(0.02, s.valveRoof), 0, 1) : 0,
      P ? clamp(s.qRain || 0, 0, 1) : 0,
      P ? 1 + s.valveRoof : 0,
    );
    // 0 until the plate of a valve has left its pipe altogether
    const past = (n) => {
      const g = u.gates.find((q) => q.name === n);
      return g ? clamp(((g.w ?? g.open(s)) - 0.97) * 33) : 1;
    };
    f.Q.set(
      P ? 5.5 * s.qPool * past('pooldown') : 0,
      P ? 6 * s.qDrain * past('drain') : 6 * s.qInject,
      9 * s.qRelief,
      P ? 0.1 * clamp(s.qPool * 1.4 + s.poolBoil, 0, 1) : 0,
    );
    const c = f.section;
    c.uFission.value = clamp(s.fission, 0, 1.5) * fill;
    c.uHeat.value.set(s.glow, u.lv.pour, s.corium, s.melt);
    // what has run out after the melt stands on it in the pit, until the floor is dry
    c.uLay.value =
      s.breach && s.corium > 0.05
        ? ss(0.035, 0.16, s.sump) *
          Math.max(0.42 + 0.6 * Math.min(s.sump, 0.5), s.sump - 1.5 * s.corium) *
          ss(0.1, 0.4, s.corium) *
          (1 - s.press)
        : 0;
    c.uPour.value = clamp(s.qMelt * 25 - 0.1); // it thins out, and ends
    c.uSlump.value.set(s.slump, clamp(s.qSlump * 2.5), clamp((s.tWall - 560) / 620), s.glow * ss(0.05, 0.3, s.melt));
    u.boiler.set(hi, lo, 7 * s.qPrimary, dt, dry, R0[R.sgwater].x);
    u.condenser.set(0.05, 0.4, 5 * s.qSea, dt);
    if (u.pool) u.pool.set(mix(st, hi, go), mix(st, st * 0.6 + lo * 0.4, go), 4 * s.qPool, dt, dry);
    u.core.apart = this.extras.rbmk;
    u.core.set(s, lev, dt);
    u.melt.frame(s, lev, dt, u.seen, this.extras.rbmk);
    u.tops.set(s, R0, u.level);
    u.falls.flood(over, deep, s.hose || 0, R0[R.store].x);
    if (P) u.falls.set(s, R0[R.store].x);
    u.power.set(s, dt, this.when - this.extras.u[u.sign < 0 ? 0 : 1].line);
    u.arrows.set(s, dt, this.shared.uPx.value * this.shared.uCam.value.z, past);
    for (const g of u.gates) {
      const w = g.open(s);
      g.w = g.w === undefined ? w : g.w + (w - g.w) * Math.min(1, dt * 9);
      // the plate slides into the thick wall of its valve, and what is in there is not seen
      const back = g.r * (2.05 * g.w - 0.99),
        front = Math.max(back + 0.02, Math.min(g.r * (2.05 * g.w + 0.99), g.r * 1.45)),
        at = (g.side * (back + front)) / 2,
        long = (front - back) / (g.r * 1.98);
      if (g.flat) {
        g.mesh.position.y = g.y + at;
        g.mesh.scale.y = long;
      } else {
        g.mesh.position.x = u.sign * (g.u + at);
        g.mesh.scale.x = long;
      }
    }
    // ---- rotors ----
    const w = {
      rotor: 22 * s.nTurbine,
      imp_rcp: 16 * s.nPrimary,
      imp_seapump: 13 * s.nSea,
      imp_feedpump: 18 * s.nFeed,
      imp_injpump: 20 * s.nInject,
      imp_steampump: 9 * s.nAux,
    };
    for (const n in u.spin) {
      const q = u.spin[n];
      // what turns has weight: it runs up and coasts down before one's eyes, also when an hour passes in a second
      q.w = u.lv.spun ? q.w + ((w[n] || 0) - q.w) * (1 - Math.exp(-dt * 1.5)) : w[n] || 0;
      if (Math.abs(q.w) < 0.05) q.w = 0;
      // each screw turns so that it pushes its water the way the water goes
      q.a -= q.w * dt;
      const up = n === 'imp_steampump', // the one shaft that stands
        a = up ? -q.a : q.a,
        c2 = Math.cos(a),
        s2 = Math.sin(a);
      q.p.rotation[up ? 'y' : 'x'] = a;
      // seen through water, steel under warm lamps is not golden; in steam it is itself
      const wet = n === 'imp_rcp' ? ss(-1, 1, lev - q.y) : /^imp_(inj|sea|feed)pump/.test(n) ? 1 : 0;
      for (const [i, m] of q.mats.entries()) {
        WET.set(mix(1, 0.5, wet), mix(1, 0.78, wet), mix(1, 1.18, wet));
        m.uniforms.uTint.value.copy(q.tint[i]).multiply(WET);
        if (up) m.uniforms.uRot.value.set(c2, 0, s2, 0, 1, 0, -s2, 0, c2);
        else m.uniforms.uRot.value.set(1, 0, 0, 0, c2, -s2, 0, s2, c2);
        m.uniforms.uDyn.value.set(0.95, 0.9, 0);
      }
    }
    u.lv.spun = 1;
  }
  /** Before each view: only the parts that this camera sees, and the depth pass that suits their state.
   *  lit: with their light; otherwise nothing but the depth. */
  cull(cam, lit) {
    FR.setFromProjectionMatrix(PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (const u of this.units) {
      const here = FR.intersectsBox(u.room);
      u.inside.visible = u.wet.visible = here;
      u.seen ||= here;
      const cut =
        this.shared.uClip.value.x < 1e3 || u.light.uBlown.value > 0.5 || u.light.uHole.value.z > 0 || u.light.uGapB.value[0].x > 0
          ? 1
          : 0;
      for (const s of u.solid) {
        const on = FR.intersectsBox(s.box);
        s.mesh.visible = on && lit;
        s.d[cut].visible = on;
        s.d[1 - cut].visible = false;
      }
    }
  }
  // ---- the run --------------------------------------------------------------------------------
  restart(run, t) {
    this.jolt = 0;
    this.flash = 0;
    this.wasWave = -1;
    if (this.sea) this.sea.reset();
    this.settle();
    this.cuts = { active: {}, passive: {} };
    for (const [u, pipe, t] of breaksOf(run)) this.cuts[u][pipe] = Math.min(t, this.cuts[u][pipe] ?? 1e12);
    if (this.extras) this.extras.restart(run);
    if (this.fx) this.fx.restart(run, t);
  }
  /** After a jump in time nothing fades to its new state, for the clock may be standing still. */
  settle() {
    for (const u of this.units) {
      u.lv = {};
      u.lamp = u.em = undefined;
      u.power.now = u.arrows.now = u.core.now = u.melt.now = true;
      for (const g of u.gates) g.w = undefined;
    }
  }
  seek(run, t) {
    this.jolt = this.flash = 0;
    this.settle();
    if (this.sea) this.sea.reset();
    if (this.fx) this.fx.seek(run, t);
  }
  event(e) {
    if (/^explosion/.test(e.id)) {
      this.jolt = 1.5;
      this.flash = 1;
    } else if (/^(burn|breach)/.test(e.id)) this.jolt = 0.5;
    else if (/^break-/.test(e.id)) this.jolt = 0.7;
    else if (/^flood/.test(e.id)) this.jolt = 0.4;
    if (this.fx) this.fx.event(e);
  }
  animate(key, to, sec) {
    return new Promise((ok) => {
      this.anim = this.anim.filter((a) => a.key !== key);
      this.anim.push({ key, from: this[key], to, sec, t: 0, ok });
    });
  }
  requality() {
    const S = this.stage;
    S.A.dispose();
    S.A.samples = this.q.msaa;
    S.W = 0;
  }
  /** The breakable thing under a point of the cut, within m metres. */
  pipeAt(x, y, m, focus) {
    const unit = x < 0 ? 'active' : 'passive',
      u = Math.abs(x);
    if (focus && focus !== unit) return null;
    let best = null,
      bd = m;
    const NAME = {
      hotleg: ['hotleg', 'Hot pipe'],
      coldleg: ['coldleg', 'Cold pipe'],
      steam: ['steam', 'Steam pipe'],
      feed: ['feed', 'Boiler water pipe'],
      intake: ['sea', 'Sea water pipe'],
      outfall: ['sea', 'Sea water pipe'],
      poolup: ['pool', 'Pool pipe'],
      pooldown: ['pool', 'Pool pipe'],
      drain: ['drain', 'Pool drain'],
      inject: ['inject', 'Emergency pipe'],
    };
    for (const p of this.D[unit].pipes) {
      const n = NAME[p.name];
      if (!n) continue;
      const L = p.line;
      for (let i = 1; i < L.length; i++) {
        const [ax, ay] = L[i - 1],
          [bx, by] = L[i],
          dx = bx - ax,
          dy = by - ay,
          t = clamp(((u - ax) * dx + (y - ay) * dy) / Math.max(dx * dx + dy * dy, 1e-9), 0, 1),
          d = Math.hypot(u - ax - dx * t, y - ay - dy * t) - p.r - p.t;
        if (d < bd) {
          bd = d;
          best = { unit, pipe: n[0], name: n[1] };
        }
      }
    }
    if (best) return best;
    let odd = false;
    this.shell ??= { active: walls(this.D, 'active'), passive: walls(this.D, 'passive') };
    for (const L of this.shell[unit])
      for (let i = 0, j = L.length - 1; i < L.length; j = i++)
        if (L[i][1] > y !== L[j][1] > y && u < L[i][0] + ((L[j][0] - L[i][0]) * (y - L[i][1])) / (L[j][1] - L[i][1])) odd = !odd;
    return odd ? { unit, pipe: 'containment', name: 'Reactor building' } : null;
  }
  frame(dt, snap, views, clock) {
    const real = Math.min(0.1, this.now ? (performance.now() - this.now) / 1000 : 0);
    this.now = performance.now();
    for (const a of this.anim) {
      a.t += Math.min(real, 0.05);
      const x = clamp(a.t / a.sec, 0, 1);
      this[a.key] = a.from + (a.to - a.from) * x * x * (3 - 2 * x);
      if (x >= 1) a.ok();
    }
    this.anim = this.anim.filter((a) => a.t < a.sec);
    this.jolt *= Math.exp(-dt * 1.5);
    this.flash *= Math.exp(-dt * 3.4);
    this.shake = Math.max(snap.site.quake * 1.1, this.jolt);
    this.stage.fin.u.uFlash.value = Math.min(0.85, this.flash * 0.9);
    const cl = this.shared.uClip.value;
    cl.x = this.reveal < 1 ? mix(-84, 0.4, this.reveal) : 1e4;
    cl.y = this.reveal < 1 ? 1 : 0;
    this.time = (this.time || 0) + dt;
    this.shared.uTime.value = this.time % 3600;
    const d = snap.site.day * Math.PI * 2,
      alt = Math.sin(d - Math.PI / 2 + 0.2);
    const dl = ss(-0.12, 0.28, alt),
      gold = ss(0.45, 0.05, alt) * dl;
    this.dl = dl;
    this.shared.uDusk.value = 1 - ss(0.1, 0.85, dl);
    this.shared.uSky.value.set(mix(0.05, 1, dl), mix(0.068, 1, dl), mix(0.115, 1, dl));
    this.day = this.shared.uDay.value.set(
      mix(0.115, 1.0, dl),
      mix(0.15, mix(1.0, 0.8, gold), dl),
      mix(0.235, mix(1.0, 0.56, gold), dl),
    );
    this.when = clock.t;
    const S = this.stage;
    S.sky.u.uNight.value = S.fin.u.uLift.value = 1 - dl;
    S.sky.u.uTintLow.value.set(1, mix(1, 0.72, gold), mix(1, 0.46, gold));
    S.sky.u.uTintTop.value.set(1, mix(1, 0.9, gold), mix(1, 0.84, gold));
    S.fin.u.uExp.value = mix(1.55, 1.24, dl);
    snap.active.hose = this.extras.hose(snap.active, clock);
    this.apply(this.units[0], snap.active, snap.site, dt);
    this.apply(this.units[1], snap.passive, snap.site, dt);
    // while the stations grow out of the ground, nothing that belongs to them hangs in the air
    for (const u of this.units) {
      u.fluid.mesh.visible = this.reveal > 0.995;
      u.tops.root.visible = u.power.mesh.visible = u.fluid.mesh.visible;
      u.falls.root.visible = u.fluid.mesh.visible;
      if (this.fill < 0.99) u.arrows.mesh.visible = false;
      for (const g of u.gates) g.mesh.visible = this.reveal > 0.985 && !(g.name === 'relief' && u.light.uBlown.value > 1.5);
      u.fluid.points.visible = this.reveal > 0.995 && this.fill > 0.6 && this.q.on.water;
      for (const b of [u.boiler, u.condenser, u.pool, u.core])
        if (b) {
          b.mesh.visible = this.reveal > 0.985;
          if (b.rods && (this.reveal < 0.985 || u.light.uBlown.value > 1.5)) b.rods.visible = false;
        }
    }
    const n = this.stir > 0 ? 6 : 1;
    if ((this.q.on.water || n > 1) && dt > 0)
      for (let i = 0; i < n; i++) for (const u of this.units) if (u.seen || n > 1) u.fluid.step(n > 1 ? 0.04 : dt);
    this.stir--;
    for (const u of this.units) u.seen = false;
    if (this.q.on.sea) this.sea.follow(dt, snap.site.waveT);
    S.fin.u.uBloom.value = this.q.on.glow ? 0.9 : 0;
    if (this.fx) this.fx.frame(dt, snap, clock);
    this.extras.frame(snap, clock, this.follow);
    S.render(views, (cam, lit) => this.cull(cam, lit));
  }
}
