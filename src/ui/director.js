// Where to look. Every chapter names the parts it talks about; the rest of the picture steps back
// while the words are read, the left station first, then the right one, then both together.

/** The parts of a station as boxes on the cut, in metres: from the sea outwards, and up. */
export const SPOT = {
  core: [68.6, -1.5, 80.4, 22.5],
  fuel: [70.2, 2.5, 78.8, 14],
  loop: [55, 1.5, 80.4, 22.5],
  boiler: [54.4, 11, 65.6, 39.5],
  mainpump: [58, 1.5, 70.6, 7.6],
  turbine: [26, 9.4, 43.4, 25],
  generator: [14.8, 11.8, 27.6, 25],
  condenser: [25.4, -0.4, 41.2, 11],
  seapipes: [11, -16, 41.2, 11],
  diesel: [28, -9.4, 46, 0.4],
  battery: [28, -9.4, 33.4, 0.4],
  seapump: [15.4, -16.4, 29.4, -9.6],
  spare: [76, -5, 93, 11],
  tank: [84, -5, 93, 7.5],
  pressA: [80, 9.6, 91, 23],
  pressP: [79, -4.6, 90, 6.4],
  relief: [73.6, 16.6, 81.6, 28],
  burst: [60.5, 2.4, 71, 12],
  floor: [51, -5, 91, 0.6],
  pit: [74.4, -6.6, 91.6, 3.4],
  pool: [79.4, 20.4, 91.4, 36.4],
  poolloop: [71, 2, 91.4, 36.4],
  shell: [49, 30, 93, 53.4],
  roof: [55, 46.6, 87, 61.6],
  building: [48.6, -6, 93.4, 60],
  steampump: [42.6, 10.8, 48.2, 21.6],
  steamvent: [43, 22, 50.6, 36],
  gate: [13.4, -1, 27, 5.4],
  cables: [28.6, -4.6, 43.6, -0.6],
  engine: [92.6, -0.6, 106.4, 7.6],
  line: [-10, 2, 26, 34, -95], // out over the bay, so it has a depth
  // where a pipe gives way
  hot: [61, 11, 72, 24],
  steamtear: [36.4, 18.4, 48.4, 32],
  feedtear: [41.6, 6, 51, 17],
  pooltear: [76.6, 13, 91.4, 34],
  draintear: [77.6, 8, 88, 24],
};

/** v: the view, or left|right. f: one station only. a, p: the spots. path: the circuits whose arrows light up. */
export const LOOKS = {
  day: { v: 'station' },
  // the tour
  bench: { v: 'station', path: [] },
  heat: { v: 'core', f: 'active', a: ['fuel'], path: ['loop'] },
  carry: { v: 'reactor', f: 'active', a: ['loop', 'boiler'], path: ['loop'] },
  power: { v: 'power', f: 'active', a: ['turbine', 'generator'], path: ['steam'] },
  line: { v: 'station', a: ['generator', 'line'], path: [] },
  sink: { v: 'power', f: 'active', a: ['seapipes'], path: ['sea', 'feed'] },
  decay: { v: 'core', f: 'active', a: ['core'], path: ['loop'] },
  needs: { v: 'needs', f: 'active', a: ['diesel', 'mainpump', 'spare'], path: ['loop', 'sea'] },
  waits: { v: 'reactor', f: 'passive', p: ['poolloop'], path: ['pool'] },
  drop: { v: 'drop', f: 'passive', path: ['pool'] },
  shell: { v: 'passive', f: 'passive', p: ['pool', 'shell', 'roof'], path: ['rain', 'film', 'air'] },
  yours: { v: 'station' },
  // the accidents
  dark: { v: 'backup|reactor', a: ['diesel', 'seapump'], p: ['poolloop'], path: ['pool'] },
  steampump: { v: 'engine|reactor', a: ['steampump'], p: ['poolloop'], path: ['pool', 'pump'] },
  rainflat: { v: 'backup|roof', a: ['battery'], p: ['shell'], path: ['rain', 'film', 'air'] },
  flat: { v: 'backup|reactor', a: ['battery'], p: ['poolloop'], path: ['pool'] },
  melt: { v: 'core', a: ['core'], p: ['core'], path: ['pool', 'drain'] },
  meltrain: { v: 'core|passive', a: ['core'], p: ['shell', 'core'], path: ['rain', 'film', 'air'] },
  blast: { v: 'station', a: ['building'], p: ['building'], path: ['rain', 'film', 'air'] },
  quake: { v: 'backup|reactor', a: ['diesel'], p: ['poolloop'], path: ['pool'] },
  wave: { v: 'backup', a: ['gate', 'diesel', 'seapump'], p: ['gate', 'diesel', 'seapump'], path: [] },
  // the same wave, but here it is the pool that is lost
  wavepool: { v: 'backup|reactor', a: ['diesel', 'seapump'], p: ['pool', 'pooltear', 'floor'], path: [] },
  dry: { v: 'reactor', a: ['boiler'], p: ['poolloop'], path: ['pool'] },
  burst: { v: 'reactor', a: ['burst', 'fuel'], p: ['burst', 'fuel'], path: [] },
  cover: { v: 'reactor', a: ['spare', 'pressA', 'core'], p: ['poolloop', 'pressP'], path: ['inject', 'drain', 'press'] },
  floor: { v: 'floor|roof', a: ['pit'], p: ['shell'], path: ['inject', 'rain', 'film', 'air'] },
  clog: { v: 'floor|reactor', a: ['pit'], p: ['poolloop'], path: ['drain', 'pool'] },
  thump: { v: 'reactor|core', a: ['building'], p: ['core'], path: [] },
  valve: { v: 'reactor', a: ['relief'], p: ['relief', 'pool'], path: ['pool'] },
  mistake: { v: 'reactor', a: ['spare'], p: ['poolloop', 'pressP'], path: ['pool', 'drain', 'press'] },
  bare: { v: 'core|reactor', a: ['core'], p: ['poolloop'], path: ['pool', 'drain'] },
  crack: { v: 'backup|reactor', a: ['diesel'], p: ['pool', 'pooltear', 'floor'], path: ['pool'] },
  resort: { v: 'reactor', a: ['core'], p: ['relief', 'poolloop'], path: ['drain'] },
  reactor: { v: 'core', a: ['core'], p: ['core'], path: ['loop'] },
  fire: { v: 'backup', a: ['cables'], p: ['cables'], path: [] },
  wires: { v: 'reactor', a: ['mainpump'], p: ['poolloop'], path: ['pool'] },
  seagone: { v: 'backup|reactor', a: ['seapipes'], p: ['poolloop'], path: ['pool'] },
  sky: { v: 'reactor|roof', a: ['boiler'], p: ['shell'], path: ['rain', 'film', 'air'] },
  // the spare water that boils away into the sky
  spend: { v: 'spend|roof', a: ['spare', 'steampump'], p: ['shell'], path: ['pump', 'rain', 'film', 'air'] },
  hose: { v: 'hose|roof', a: ['engine', 'tank'], p: ['shell'], path: ['fill', 'rain', 'film', 'air'] },
  after: { v: 'station|roof', a: ['core', 'diesel'], p: ['shell'], path: ['rain', 'film', 'air'] },
  hand: { v: 'reactor', a: ['spare', 'core'], p: ['poolloop'], path: ['inject', 'pool'] },
  handpump: { v: 'spend|reactor', a: ['steampump', 'boiler'], p: ['poolloop'], path: ['pump', 'pool'] },
  roof: { v: 'station|roof', a: ['building'], p: ['roof', 'shell'], path: ['air', 'film'] },
  split: { v: 'roof', a: ['shell'], p: ['shell'], path: ['rain'] },
  // the clock stands still, and both cores are seen at once
  same: { v: 'core', a: ['core'], p: ['core'], path: ['pool', 'drain'] },
  later: { v: 'roof', p: ['roof', 'shell'], path: ['film', 'air', 'rain'] },
  end: { v: 'station', a: ['building'], p: ['building'], path: ['rain', 'film', 'air', 'pool'] },
};
// what a run that the visitor has changed looks at, by the event a chapter was made from
Object.assign(LOOKS, {
  explosion: LOOKS.blast,
  uncover: LOOKS.reactor,
  breach: LOOKS.melt,
  ctmtFail: LOOKS.split,
  drainOpen: LOOKS.cover,
  batteryDead: LOOKS.flat,
  covered: LOOKS.cover,
  flood: LOOKS.wave,
  poolOpen: LOOKS.dry,
  bleed: LOOKS.hand,
  boilerDry: LOOKS.dry,
  refillCore: LOOKS.hand,
  improvise: LOOKS.hand,
  poolBoil: LOOKS.sky,
  relief: LOOKS.valve,
  vent: LOOKS.split,
  burn: LOOKS.thump,
  recirc: LOOKS.floor,
  hotPumps: LOOKS.wires,
  rain: LOOKS.sky,
  dieselStart: LOOKS.dark,
  fireOut: LOOKS.fire,
  roofEmpty: LOOKS.roof,
  low: LOOKS.bare,
  refill: LOOKS.hose,
  'break-hotleg': { v: 'reactor', a: ['hot', 'fuel'], p: ['hot', 'fuel'], path: [] },
  'break-coldleg': LOOKS.burst,
  'break-steam': { v: 'steamline', a: ['steamtear'], p: ['steamtear'], path: ['steam'] },
  'break-feed': { v: 'steamline', a: ['feedtear'], p: ['feedtear'], path: ['feed'] },
  'break-sea': { v: 'backup', a: ['seapipes'], p: ['seapipes'], path: ['sea'] },
  'break-pool': { v: 'reactor', a: ['core'], p: ['pooltear'], path: ['pool', 'drain'] },
  'break-drain': { v: 'reactor', a: ['core'], p: ['draintear'], path: ['pool', 'drain'] },
  'break-inject': { v: 'reactor', a: ['spare'], p: ['core'], path: ['pool', 'inject'] },
  'break-containment': { v: 'roof', a: ['shell'], p: ['shell'], path: ['rain'] },
  'break-grid': { v: 'line', a: ['line'], p: ['line'], path: [] },
  'break-diesel': { v: 'backup', a: ['diesel'], p: ['diesel'], path: [] },
  'break-battery': { v: 'backup', a: ['battery'], p: ['battery'], path: [] },
});

/** Seconds to read a sentence and to find what it talks about. */
export const reading = (t) => (t ? 1.7 + t.split(/\s+/).length / 3.3 : 0);
/** hold: seconds the picture stays where it is, so the first failure is seen from where everything still worked. */
export const HOLD = 2.6;
export const need = (c) => (c.one ? reading(c.one) + 2.2 : reading(c.active) + reading(c.passive) + 0.8) + (c.hold ? HOLD : 0);

export class Director {
  constructor(app) {
    this.app = app;
    this.clock = 0;
    this.hold = 0;
    this.alarm = null; // a link of the chain has just fallen: that station gets the light for a moment
    this.new = {}; // the way the heat leaves has just changed: its arrows light up for a moment
    this.dim = 0;
    this.turn = '';
    this.look = LOOKS.day;
    this.box = Array.from({ length: 6 }, () => ({ x: 0, y: 0, w: 0, h: 0, on: false }));
  }
  chapter(c, jumped = false) {
    this.c = c;
    this.next = LOOKS[c.look] || LOOKS.day;
    this.hold = c.hold && !jumped && this.app.auto && !this.app.player.guided ? HOLD : 0;
    if (!this.hold) this.look = this.next;
    this.clock = 0;
    if (jumped) this.alarm = null;
  }
  /** Look at what this chapter talks about, even before its page turns. */
  see(c) {
    if (!c) return;
    this.look = this.next = LOOKS[c.look] || LOOKS.day;
    this.hold = 0;
  }
  /** A link of the chain fell in this station. */
  fell(kind) {
    this.alarm = { k: kind[0], t: 4 };
  }
  /** The heat of this station takes another way out. */
  way(kind, path) {
    this.new[kind[0]] = { path, t: 4 };
  }
  /** Whose turn it is to be read: a, p, one, or nobody's. */
  whose() {
    const { app, c } = this;
    if (!c || !app.started || !app.auto || app.air || this.hold > 0) return '';
    if (c.one) return this.look.a || this.look.p ? 'one' : '';
    const f = app.rig.focus;
    if (app.player.guided) return f === 'both' ? '' : f[0];
    if (f !== 'both') return f[0];
    if (this.alarm) return this.alarm.k;
    const [x, y, p, q] = c.first === 'p' ? ['p', 'a', c.passive, c.active] : ['a', 'p', c.active, c.passive],
      a = reading(p);
    return this.clock < a ? x : this.clock < a + reading(q) ? y : '';
  }
  /** Is this point of the cut inside a lit box? Labels ask. */
  lit(kind, u, y) {
    if (this.dim < 0.3 || !this.spots) return true;
    const L = this.spots[kind === 'active' ? 0 : 1];
    return L.some((n) => {
      const b = SPOT[n];
      return u > b[0] - 2.5 && u < b[2] + 2.5 && y > b[1] - 2.5 && y < b[3] + 2.5;
    });
  }
  update(dt, views) {
    const { app } = this,
      { rig, player } = app,
      on = app.started && app.auto && !app.air && !app.hammer.on && !document.body.classList.contains('cine');
    if (player.playing && !app.air) {
      const d = dt * Math.max(1, player.rate);
      if (this.hold > 0) {
        this.hold -= d;
        if (this.hold <= 0) {
          this.look = this.next;
          if (app.auto && app.started) app.aim();
        }
      } else if (this.alarm) {
        this.alarm.t -= d;
        if (this.alarm.t <= 0) this.alarm = null;
        if (this.alarm && this.alarm.k === this.turn) this.clock += d;
      } else this.clock += d;
      for (const k in this.new) if ((this.new[k].t -= d) <= 0) delete this.new[k];
    }
    const turn = this.whose();
    if (turn !== this.turn) {
      this.turn = turn;
      document.body.dataset.turn = turn;
    }
    const { look } = this,
      A = turn === 'p' ? [] : look.a || [],
      P = turn === 'a' ? [] : look.p || [],
      some = on && A.length + P.length > 0;
    this.spots = [A, P];
    const want = some && app.world.shake < 0.12 ? (turn ? 1 : 0.42) : 0;
    this.dim += (want - this.dim) * (1 - Math.exp(-dt * (want > this.dim ? 2.6 : 4)));
    const u = app.world.stage.fin.u,
      q = app.world.stage.res.value,
      W = innerWidth,
      H = innerHeight,
      one = !rig.split || rig.k * (1 - Math.abs(rig.f)) < 0.02; // the two halves make one picture: light may cross the middle
    u.uDim.value = this.dim;
    [A, P].forEach((L, s) => {
      const v = rig.split ? rig.views[s] : views[0],
        h = u.uHalf.value[s];
      h.set(v.px[0] / W, 1 - (v.px[1] + v.px[3]) / H, (v.px[0] + v.px[2]) / W, 1 - v.px[1] / H);
      if (one) h.set(0, 0, 1, 1);
      h.set(h.x * q.x, h.y * q.y, h.z * q.x, h.w * q.y);
      for (let i = 0; i < 3; i++) {
        const b = this.box[s * 3 + i],
          r = some && SPOT[L[i]],
          t = u.uSpot.value[s * 3 + i];
        if (!r) {
          b.w *= 0.9;
          if (b.w < 2 || !b.on) b.on = false;
          t.set(b.x, b.y, b.on ? b.w : 0, b.h);
          continue;
        }
        const k = s ? 1 : -1;
        let x0 = 1e9,
          x1 = -1e9,
          y0 = 1e9,
          y1 = -1e9;
        for (const [cu, cy] of [
          [r[0], r[1]],
          [r[2], r[1]],
          [r[0], r[3]],
          [r[2], r[3]],
        ]) {
          if (!rig.project(v, cu * k, cy, r[4] || 0, O)) continue;
          x0 = Math.min(x0, O.x);
          x1 = Math.max(x1, O.x);
          y0 = Math.min(y0, O.y);
          y1 = Math.max(y1, O.y);
        }
        const g = b.on ? 1 - Math.exp(-dt * 7) : 1,
          X = ((x0 + x1) / 2 / W) * q.x,
          Y = (1 - (y0 + y1) / 2 / H) * q.y;
        b.on = true;
        b.x += (X - b.x) * g;
        b.y += (Y - b.y) * g;
        b.w += (((x1 - x0) / 2 / W) * q.x - b.w) * g;
        b.h += (((y1 - y0) / 2 / H) * q.y - b.h) * g;
        t.set(b.x, b.y, b.w, b.h);
      }
    });
    for (const n of app.world.units) {
      const k = n.kind[0],
        mine = turn === '' || turn === 'one' || turn === k,
        way = on && this.new[k];
      n.arrows.on = app.labels.on;
      n.arrows.focus(way ? way.path : on && mine ? this.look.path || [] : []);
    }
  }
}
const O = {};
