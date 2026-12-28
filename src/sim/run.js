// ---------------------------------------------------------------------------
// run.js: plays a whole accident through model.js in one go and keeps it, so
// the viewer can move freely through time.
//
//   const run = simulate('blackout', { disablePassive: false, breaks: [] });
//   run.sample(3600).active.level      one moment, blended, no allocation
//   run.events, run.chapters           the diary and the story
//   run.pace(t)                        how fast to play it
//   run.verdict.active                 how it ended
//
// Everything said about a run is read back from the run itself. The scripted
// chapters of scenarios.js are used only while the visitor has changed nothing.
// ---------------------------------------------------------------------------
import {
  createPlant,
  setPower,
  chooseDt,
  advance,
  readout,
  jolt,
  breakPipe,
  LERP,
  STEP,
  STATUS,
  PIPES,
  FUEL_TOP,
  POOL0,
} from './model.js';
import { SCENARIOS, scenarioById } from './scenarios.js';

export { SCENARIOS, PIPES, FUEL_TOP };
export const HOURS_72 = 259200;
export const WAVE_TRAVEL = 60; // s from the moment the wave is seen to its arrival at the wall
const WALL = 8; // m, sea wall top above the normal sea
const PLAY = 100; // s, a whole run at the recommended pace
const LOW = 0.8; // of the reactor's water: from here on anyone can see it sink

const NL = LERP.length,
  NF = NL + STEP.length;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const smooth = (a, b, x) => {
  const u = clamp((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};

// ---- one plant, start to finish ---------------------------------------------
class Track {
  constructor() {
    this.n = 0;
    this.t = new Float64Array(2048);
    this.v = new Float32Array(2048 * NF);
    this.i = 0;
  }
  put(t, o) {
    if (this.n === this.t.length) {
      const a = new Float64Array(this.n * 2);
      a.set(this.t);
      this.t = a;
      const b = new Float32Array(this.n * 2 * NF);
      b.set(this.v);
      this.v = b;
    }
    let k = this.n * NF;
    const v = this.v;
    this.t[this.n++] = t;
    for (let i = 0; i < NL; i++) v[k++] = o[LERP[i]];
    for (let i = 0; i < STEP.length; i++) v[k++] = o[STEP[i]];
  }
  /** When the fuel stands out of the water: [[from, to], ...]. Gaps of under two minutes do not count. */
  bare() {
    const k = LERP.indexOf('level'),
      out = [];
    for (let i = 0; i < this.n; i++) {
      if (this.v[i * NF + k] >= FUEL_TOP) continue;
      const last = out[out.length - 1],
        t = this.t[i],
        to = i + 1 < this.n ? this.t[i + 1] : Infinity;
      if (last && t - last[1] < 120) last[1] = to;
      else out.push([t, to]);
    }
    return out;
  }
  trim() {
    this.t = this.t.slice(0, this.n);
    this.v = this.v.slice(0, this.n * NF);
  }
  read(t, o) {
    const T = this.t,
      last = this.n - 1;
    let i = this.i;
    if (!(T[i] <= t && (i === last || t < T[i + 1]))) {
      if (i < last && T[i + 1] <= t && (i + 1 === last || t < T[i + 2])) i++;
      else {
        let a = 0,
          b = last;
        while (a < b) {
          const m = (a + b + 1) >> 1;
          if (T[m] <= t) a = m;
          else b = m - 1;
        }
        i = a;
      }
      this.i = i;
    }
    const j = i < last ? i + 1 : i,
      d = T[j] - T[i],
      f = d > 0 ? clamp((t - T[i]) / d) : 0,
      v = this.v,
      p = i * NF,
      q = j * NF;
    for (let k = 0; k < NL; k++) o[LERP[k]] = v[p + k] + (v[q + k] - v[p + k]) * f;
    for (let k = 0; k < STEP.length; k++) o[STEP[k]] = v[p + NL + k];
    const s = STATUS[o.statusId];
    o.status = s[0];
    o.tone = s[1];
    return o;
  }
}
const blank = () => {
  const o = {};
  for (const k of LERP) o[k] = 0.5;
  for (const k of STEP) o[k] = 0.5;
  for (const k of LERP) o[k] = 0;
  for (const k of STEP) o[k] = 0;
  o.status = '';
  o.tone = 'ok';
  return o;
};
blank();

const NOPIPE = 'This station has no such pipe, so nothing breaks here.';

function play(sc, kind, duration, disablePassive, breaks) {
  const s = createPlant(kind, { disablePassive, reactor: kind === 'active' ? sc.reactor || 'pwr' : 'pwr' });
  if (sc.power) setPower(s, sc.power);
  if (sc.setup) sc.setup(s);
  const acts = sc.timeline.filter((a) => a.who === 'both' || a.who === kind).map((a) => ({ t: a.t, act: a }));
  for (const b of breaks) if (b.unit === kind) acts.push({ t: clamp(+b.t || 0, 0, duration - 1), pipe: b.pipe });
  acts.sort((a, b) => a.t - b.t);

  const track = new Track(),
    min = { level: 1, tClad: 0, pool: 1, pCtmt: 0 };
  let now = readout(s, blank()),
    old = blank(),
    stored = 0,
    k = 0,
    skip = 0,
    logged = 0;
  track.put(0, now);
  while (s.t < duration - 1e-6) {
    const next = k < acts.length ? acts[k].t : duration;
    if (next - s.t > 1e-6) {
      const dt = Math.min(next - s.t, chooseDt(s));
      advance(s, dt);
      if (s.level < min.level) min.level = s.level;
      if (s.level < LOW && s.seen.low === undefined) s.seen.low = s.t;
      if (s.tClad > min.tClad) min.tClad = s.tClad;
      if (s.passive && s.mPool / POOL0 < min.pool) min.pool = s.mPool / POOL0;
      if (s.pC > min.pCtmt) min.pCtmt = s.pC;
      const news = s.log.length !== logged || s.tEvent === s.t;
      if (news || dt > 60 || ++skip >= 4 || s.t - stored > 90 || s.t >= duration - 1e-6) {
        const x = old;
        old = now;
        now = readout(s, x);
        // a sudden change must not be smeared over the time before it
        if (news && s.t - stored > 0.6) track.put(s.t - 0.3, old);
        track.put(s.t, now);
        stored = s.t;
        skip = 0;
        logged = s.log.length;
      }
    }
    while (k < acts.length && acts[k].t <= s.t + 1e-6) {
      const a = acts[k++];
      if (stored < s.t) {
        track.put(s.t, readout(s, now));
        stored = s.t;
      }
      if (a.pipe) {
        if (!breakPipe(s, a.pipe)) s.log.push({ t: s.t, unit: kind, kind: 'info', id: 'nopipe-' + a.pipe, text: NOPIPE });
      } else {
        jolt(s);
        const tx = a.act.text,
          text = !tx || typeof tx === 'string' ? tx : s.disabled && tx.off ? tx.off : tx[kind];
        if (text) {
          s.seen[a.act.id] = s.t;
          s.log.push({ t: s.t, unit: kind, kind: a.act.kind, id: a.act.id, text });
        }
        a.act.change(s);
      }
      readout(s, now);
      track.put(s.t, now);
      stored = s.t;
      logged = s.log.length;
    }
  }
  track.trim();
  return { s, track, min, end: readout(s, blank()) };
}

// ---- the coast ----------------------------------------------------------------
function coastAt(site, t, o) {
  let q = 0;
  if (site.quake)
    for (let i = 0; i < site.quake.length; i++) {
      const e = site.quake[i],
        x = t - e.t;
      if (x > 0 && x < e.dur) q = Math.max(q, e.amp * smooth(0, 4, x) * (1 - smooth(e.dur * 0.45, e.dur, x)));
    }
  o.quake = q;
  let sea = 0,
    wt = -1;
  if (site.wave) {
    const x = t - site.wave.arrive,
      H = site.wave.height;
    if (x >= -WAVE_TRAVEL) wt = x + WAVE_TRAVEL;
    // the sea draws back first, then rises for minutes; a second, lower wave follows
    if (x > -420)
      sea =
        -3 * smooth(-420, -90, x) * (1 - smooth(-14, 2, x)) +
        H * smooth(-12, 16, x) * (1 - smooth(240, 900, x)) -
        2 * smooth(500, 950, x) * (1 - smooth(1100, 1900, x)) +
        0.5 * H * smooth(1900, 1990, x) * (1 - smooth(2200, 3000, x));
  }
  o.sea = sea;
  o.waveT = wt;
  const d = (site.clock ?? 0.55) + t / 86400; // the hour it really happened, where there is one
  o.day = d - Math.floor(d);
  return o;
}

// ---- one sentence for a station whose story nobody has written ------------------
function tell(o, kind) {
  switch (o.statusId) {
    case 0:
      return kind === 'active'
        ? 'All is normal. Pumps carry the waste heat to the sea.'
        : 'All is normal. The pool above the reactor waits, just in case.';
    case 1:
      return 'The reaction has stopped, but the fuel still makes heat that must go somewhere.';
    case 2:
      return 'The power is on, so pumps carry the leftover heat away.';
    case 3:
      return o.poolBoil > 0.05
        ? 'The pool boils, and its steam carries the heat to the cool steel shell.'
        : 'Hot water rises to the pool, cools down and sinks back. No pump is needed.';
    case 4:
      return 'The pool falls into the reactor by its own weight and keeps the fuel covered.';
    case 5:
      return o.ctmtOpen > 0.5
        ? 'Steam escapes through the torn building, so less water runs back each time.'
        : 'Steam turns back to water on the steel shell, and the outside air takes the heat.';
    case 6:
      return 'Diesel engines power the pumps, and the pumps keep the fuel cool.';
    case 7:
      return 'One steam-driven pump fills the boiler, but it needs batteries to go on.';
    case 8:
      return 'It boils spare water into the sky, because the sea cannot take the heat.';
    case 9:
      return 'Water is escaping, and not enough is coming back in.';
    case 10:
      return 'Nothing carries the heat away, so the reactor boils off its own water.';
    case 11:
      return 'No pump fills the boiler, so it is slowly boiling dry.';
    case 12:
      return 'The top of the fuel is out of the water, so it heats up fast.';
    case 13:
      return o.level > FUEL_TOP - 0.03
        ? 'Water is back, and the red-hot fuel is cooling down.'
        : 'The bare fuel is so hot that its metal skin burns in the steam.';
    case 14:
      return 'The fuel is melting, because no water reaches it.';
    case 15:
      return 'Molten fuel burnt through the reactor and lies on the floor of the building.';
    case 16:
      return 'The fuel melted, and an explosion opened the building. Radioactive dust escapes.';
    case 17:
      return 'Fuel has melted, but water covers it and the walls keep it in.';
    case 18:
      return 'The reactor is destroyed and burns under the open sky.';
    case 19:
      return 'The fuel is damaged, but water covers it again.';
    case 20:
      return 'Water pours back into the reactor to cover the fuel.';
    case 21:
      return 'The reactor runs at low power for a test.';
    case 22:
      return 'The cracked pool is draining, but what is left still cools the reactor.';
    case 23:
      return 'The fuel has melted and the building leaks, so radioactive dust escapes.';
    case 24:
      return 'Pumps push cold water in and cool what spills out.';
    default:
      return 'It lives on the water left in its boiler, while the heat slowly fades.';
  }
}

// Titles for chapters written from what happened; the first number is how much it matters.
const HEAD = {
  explosion: [9.8, 'An explosion'],
  melt: [10, 'Meltdown'],
  ctmtFail: [9, 'The building splits'],
  uncover: [8, 'The fuel is bare'],
  breach: [7, 'Through the bottom'],
  drainOpen: [7, 'The pool falls in'],
  batteryDead: [7, 'Batteries run flat'],
  covered: [6, 'Water covers the fuel'],
  flood: [8, 'The wave'],
  clog: [6, 'The drains clog'],
  poolOpen: [5, 'The pool takes over'],
  bleed: [6, 'Flood it by hand'],
  boilerDry: [5, 'The boiler runs dry'],
  refill: [5, 'Fire engines arrive'],
  refillCore: [6, 'Water at last'],
  improvise: [6, 'Saved by hand'],
  poolBoil: [4, 'The pool boils'],
  relief: [3, 'Boiling its own water'],
  vent: [4, 'Letting out steam'],
  burn: [5, 'Hydrogen burns'],
  recirc: [3, 'Drinking from the floor'],
  hotPumps: [3, 'Pumps overheat'],
  rain: [3, 'Rain inside'],
  dieselStart: [2, 'Engines to the rescue'],
  fireOut: [2, 'The fire is out'],
  roofEmpty: [3, 'The roof tank empties'],
  low: [5.5, 'The water sinks'],
};
const BREAK = {
  hotleg: 'A big pipe bursts',
  coldleg: 'A big pipe bursts',
  steam: 'The steam pipe bursts',
  feed: 'The boiler pipe breaks',
  sea: 'The sea pipe breaks',
  pool: 'The pool pipe snaps',
  drain: 'The pool drains away',
  inject: 'The spare pipe breaks',
  containment: 'The building tears open',
  grid: 'The power line tears',
  diesel: 'The engines are wrecked',
  battery: 'The batteries burn out',
};

function chapters(run, sc, changed, ev, res) {
  const o = blank(),
    text = (u, t, own) => own || tell(res[u].track.read(clamp(t, 0, run.duration), o), u);
  if (!changed) {
    const out = [];
    for (const c of sc.chapters) {
      let t = c.at;
      if (t === 'end') t = run.duration;
      else if (typeof t !== 'number') {
        t = res[t[0]].s.seen[t[1]];
        if (t === undefined) continue;
      }
      const one = c.one && (run.disablePassive && c.off ? c.off : c.one);
      out.push({
        t,
        n: sc.chapters.indexOf(c),
        title: c.title,
        active: c.active,
        passive: run.disablePassive ? c.off : c.passive,
        one,
        look: c.look,
        play: c.play,
      });
    }
    return out.sort((a, b) => a.t - b.t);
  }
  // candidates: the breaks, what started it, and the model's own diary
  const list = [],
    first = sc.timeline.length ? sc.timeline[0].t : Infinity,
    side = (e) => e.unit,
    melt = (e) =>
      ev.some((q) => q.id === 'melt' && q.unit !== e.unit && q.t < e.t)
        ? `Now the ${side(e)} one melts`
        : `The ${side(e)} one melts`;
  for (const e of ev) {
    const pipe = e.id.startsWith('break-') ? e.id.slice(6) : null,
      h = pipe ? [9.9, BREAK[pipe]] : e.t === first && sc.chapters[1] ? [9.6, sc.chapters[1].title] : HEAD[e.id];
    if (h && !e.id.startsWith('nopipe'))
      list.push({
        t: e.t,
        w: h[0],
        title: e.id === 'melt' && e.unit !== 'both' ? melt(e) : h[1],
        e,
      });
  }
  // the slow part between "the last pump stopped" and "the fuel is bare", if there is one
  for (const u of ['active', 'passive']) {
    const { low, uncover } = res[u].s.seen;
    if (uncover !== undefined && uncover - low > 600)
      list.push({
        t: low,
        w: HEAD.low[0],
        title: HEAD.low[1],
        e: { id: 'low', unit: u, text: 'Nothing refills the reactor. Its water boils off until the fuel sticks out.' },
      });
  }
  list.sort((a, b) => b.w - a.w || a.t - b.t);
  const pick = [],
    from = list.length ? Math.min(...list.map((c) => c.t)) : 0;
  for (const c of list) {
    if (pick.length >= 6) break;
    // not two chapters on top of each other: the reader needs a moment in between
    // (what the visitor breaks by hand is always told, however soon after the last blow)
    const own = (q) => q.w === 9.9;
    if (
      pick.some((p) =>
        own(p) && own(c)
          ? Math.abs(p.t - c.t) < 8
          : p.title === c.title || Math.abs(p.t - c.t) < Math.max(8, 0.4 * (Math.min(p.t, c.t) - from)),
      )
    )
      continue;
    pick.push(c);
  }
  const start = {
    t: 0,
    title: sc.reactor ? 'The night test' : 'A normal day',
    look: 'day',
    active: text('active', 0),
    passive: run.disablePassive ? 'All is normal, but its passive safety has been switched off.' : text('passive', 0),
  };
  const out = [start];
  for (const c of pick.sort((a, b) => a.t - b.t)) {
    const both = c.e.unit === 'both' && c.w !== 9.6,
      at = c.t + (c.w === 9.6 ? 15 : 1),
      // the same blow in the other station, which may mean something else there
      twin = c.w === 9.9 && ev.find((e) => e.id === c.e.id && e.unit !== c.e.unit && Math.abs(e.t - c.t) < 3),
      told = (u) => (both || (c.e.unit === u && c.w !== 9.6) ? c.e.text : twin && twin.unit === u ? twin.text : text(u, at));
    out.push({
      t: c.t,
      title: c.title,
      look: c.w === 9.6 ? sc.chapters[1].look : c.e.id,
      // the station that was hit is read first
      first: c.e.unit === 'passive' ? 'p' : 'a',
      active: told('active'),
      passive: told('passive'),
    });
  }
  // a break that the station shrugs off is a result too, and is told as one
  const fine =
    pick.length < 2 && ['active', 'passive'].every((u) => run.verdict[u].outcome === 'safe' && run.verdict[u].minLevel > LOW);
  for (const [dt, title] of [
    [86400, fine ? 'Nothing else fails' : 'One day later'],
    [3600, 'One hour later'],
    [28800, 'Eight hours later'],
    [172800, 'Two days later'],
  ]) {
    if (out.length >= 4) break;
    const t = from + dt;
    if (t < run.duration - 3600) out.push({ t, title, look: 'end', active: text('active', t), passive: text('passive', t) });
  }
  out.push({
    t: run.duration,
    title: 'Three days later',
    look: 'end',
    active: text('active', run.duration),
    passive: text('passive', run.duration),
  });
  return out.sort((a, b) => a.t - b.t);
}

// ---- how fast to play it ----------------------------------------------------------
// Around every moment that matters the clock slows to that moment's own speed and
// picks up again in proportion to the distance: even steps on a logarithmic scale.
// One number, k, sets how briskly, and is solved so that the whole run takes PLAY.
const SPEED = {
  explosion: 6,
  'explosion-core': 1.2,
  uncover: 20,
  melt: 60,
  breach: 40,
  drainOpen: 15,
  reliefOpen: 15,
  covered: 6,
  ctmtFail: 30,
  flood: 5,
  batteryDead: 60,
  poolBoil: 120,
  burn: 40,
  improvise: 60,
  refill: 120,
  end: 400,
};
function pacer(run, sc, chaps, ev) {
  if (run.duration <= 3600) return { pace: () => 1, seconds: run.duration };
  const T = [],
    V = [],
    first = Math.min(
      sc.timeline.length ? sc.timeline[0].t : Infinity,
      ...ev.filter((e) => e.id.startsWith('break-')).map((e) => e.t),
    );
  const add = (t, v) => {
    for (let i = 0; i < T.length; i++)
      if (Math.abs(T[i] - t) < 0.5 * v) {
        V[i] = Math.min(V[i], v);
        return;
      }
    T.push(t);
    V.push(v);
  };
  add(Number.isFinite(first) ? first : 0, sc.reactor ? 1.5 : 2);
  if (Number.isFinite(first) && first > 5) add(0, first > 100 ? 4 : 1.5);
  for (const e of ev) {
    if (e.id.startsWith('break-')) add(e.t, 2);
    else if (SPEED[e.id] && e.t - first > 1)
      add(e.t, sc.reactor && e.id === 'explosion' ? 1.2 : clamp((e.t - first) / 6, 2, SPEED[e.id]));
  }
  for (const c of chaps) if (c.t > first) add(c.t, c.t >= run.duration ? SPEED.end : clamp((c.t - first) / 6, 2, 150));
  if (sc.site.wave) add(sc.site.wave.arrive - 20, 6);
  const n = T.length,
    ts = Float64Array.from(T),
    vs = Float64Array.from(V);
  const at = (t, k) => {
    let a = 0;
    for (let i = 0; i < n; i++) {
      const d = t - ts[i],
        v = vs[i],
        x = 1 / (v + k * (Math.sqrt(d * d + v * v) - v));
      a += x * x * x * x;
    }
    return 1 / Math.sqrt(Math.sqrt(a));
  };
  const total = (k) => {
    let t = 0,
      s = 0;
    const h = 0.2;
    while (t < run.duration && s < 4 * PLAY) {
      const v = at(t, k);
      t += at(Math.min(run.duration, t + 0.5 * h * v), k) * h;
      s += h;
    }
    return s;
  };
  let a = 0.02,
    b = 8;
  for (let i = 0; i < 14; i++) {
    const m = Math.sqrt(a * b);
    if (total(m) > PLAY) a = m;
    else b = m;
  }
  const k = Math.sqrt(a * b);
  return { pace: (t) => at(clamp(t, 0, run.duration), k), seconds: total(k) };
}

// ---- how it ended --------------------------------------------------------------------
// Measured against three real accidents by the caesium-137 that got out:
//   Three Mile Island 1979   next to nothing   level 5
//   Fukushima 2011           about 15 PBq      level 7, 154,000 people, about 1,100 km2
//   Chernobyl 1986           about 85 PBq      level 7, 335,000 people, about 10,000 km2
function verdict(r, kind, disabled) {
  const { s, min, end } = r,
    q = s.csOut,
    melted = end.melt > 0.01,
    seen = s.seen;
  const out = q >= 0.01,
    outcome = out ? 'released' : melted ? 'melted' : end.damage > 0.01 ? 'damaged' : 'safe';
  const tMelt = melted ? (s.destroyed ? s.tDestroyed : (seen.melt ?? null)) : null;
  const tUncovered = s.destroyed ? s.tDestroyed : (seen.uncover ?? null);
  const evacuated = out ? Math.round((154000 * Math.pow(q / 15, 0.45)) / 1000) * 1000 : 0;
  const landKm2 = out ? Number((1100 * Math.pow(q / 15, 1.27)).toPrecision(2)) : 0;
  const lost = s.live && (!s.ac || !s.grid || !s.seaOk || s.wiresCut || Object.keys(s.broken).length > 0 || s.adsOn);
  let ines = 0;
  if (q >= 1.25) ines = 7;
  else if (q >= 0.125) ines = 6;
  else if (out || melted) ines = 5;
  else if (outcome === 'damaged') ines = 4;
  else if (min.level < 0.7) ines = 3;
  else if (lost) ines = 2;
  else if (s.live) ines = 1;
  let headline,
    like = null;
  if (s.destroyed) {
    headline = 'The reactor exploded and burned in the open air.';
    like = 'Chernobyl, 1986';
  } else if (out) {
    headline =
      q > 1
        ? 'The core melted, and radioactive dust spread over the land.'
        : 'The core melted, and some radioactive dust escaped.';
    like = 'Fukushima, 2011';
  } else if (melted) {
    headline = 'The core melted, but the building kept nearly everything in.';
    like = 'Three Mile Island, 1979';
  } else if (outcome === 'damaged') headline = 'The fuel is damaged for good, but nearly nothing escaped.';
  else if (!s.live)
    headline = Object.keys(s.broken).length
      ? 'It has lost its backup, and it is still making electricity.'
      : 'Nothing happened here. It is still making electricity.';
  else if (min.level < FUEL_TOP) headline = 'Safe. The fuel was bare for a moment, then covered again.';
  else if (min.level < 0.6) headline = 'Safe, but only just: water fell close to the top of the fuel.';
  else if (min.level < 0.8) headline = 'Safe, but it used up much of its safety margin.';
  else if (kind === 'passive' && !disabled && s.prhrOn) headline = 'Safe. Gravity, water and air kept the fuel cool.';
  else headline = 'Safe. The pumps had power, so the fuel stayed cool.';
  return {
    outcome,
    headline,
    tMelt,
    tUncovered,
    tBreach: s.breach ? s.tBreach : null,
    tExplosion: s.explosionT >= 0 ? s.explosionT : null,
    releasedPBq: q,
    evacuated,
    landKm2,
    ines,
    like,
    status: STATUS[end.statusId][0],
    minLevel: min.level,
    maxClad: min.tClad,
    minPool: min.pool,
    maxPressure: min.pCtmt,
  };
}

// ---- the run ---------------------------------------------------------------------------
export function simulate(id, { disablePassive = false, breaks = [] } = {}) {
  const sc = scenarioById(id);
  if (!sc) throw new Error('no scenario called ' + id);
  const cuts = breaks.filter((b) => b && PIPES.includes(b.pipe) && (b.unit === 'active' || b.unit === 'passive'));
  const changed = (disablePassive && id !== 'normal') || cuts.length > 0;
  const duration = sc.length || (id === 'normal' && !cuts.length ? 3600 : HOURS_72);
  const res = { active: play(sc, 'active', duration, false, cuts), passive: play(sc, 'passive', duration, disablePassive, cuts) };

  const run = {
    id,
    scenario: sc,
    duration,
    disablePassive,
    breaks: cuts,
    wave: sc.site.wave
      ? { launch: sc.site.wave.arrive - WAVE_TRAVEL, arrive: sc.site.wave.arrive, height: sc.site.wave.height, wall: WALL }
      : null,
  };

  // the diary: what happened to both at once is told once
  const ev = [],
    other = res.passive.s.log.slice();
  for (const e of res.active.s.log) {
    const j = other.findIndex((x) => x.id === e.id && x.text === e.text && Math.abs(x.t - e.t) < 3);
    if (j >= 0) other.splice(j, 1);
    ev.push(j >= 0 ? { t: e.t, unit: 'both', kind: e.kind, id: e.id, text: e.text } : e);
  }
  ev.push(...other);
  if (disablePassive)
    ev.push({
      t: 1,
      unit: 'passive',
      kind: 'warn',
      id: 'passiveOff',
      text: 'In this run the passive safety is switched off.',
    });
  if (sc.site.wave)
    ev.push({
      t: sc.site.wave.arrive - WAVE_TRAVEL,
      unit: 'both',
      kind: 'warn',
      id: 'waveSeen',
      text: `The sea pulls back. A wave ${sc.site.wave.height} metres high is racing toward the shore.`,
    });
  run.verdict = { active: verdict(res.active, 'active', false), passive: verdict(res.passive, 'passive', disablePassive) };
  if (duration === HOURS_72)
    for (const u of ['active', 'passive']) {
      if (run.verdict[u].outcome === 'safe' && res[u].s.live)
        ev.push({
          t: duration,
          unit: u,
          kind: 'good',
          id: 'safe',
          text: 'Three days later the fuel is whole and covered with water.',
        });
    }
  const rank = (e) => (e.id === 'explosion' || e.id === 'flood' || e.id === 'quake' ? 0 : 1);
  run.events = ev.sort((a, b) => a.t - b.t || rank(a) - rank(b));

  run.bare = { active: res.active.track.bare(), passive: res.passive.track.bare() };
  run.chapters = chapters(run, sc, changed, run.events, res);
  const p = pacer(run, sc, run.chapters, run.events);
  run.pace = p.pace;
  run.playSeconds = p.seconds;

  const out = { active: blank(), passive: blank(), site: { quake: 0, waveT: -1, sea: 0, day: 0.55 } };
  run.sample = (t) => {
    const x = t > 0 ? (t < duration ? t : duration) : 0;
    res.active.track.read(x, out.active);
    res.passive.track.read(x, out.passive);
    coastAt(sc.site, x, out.site);
    return out;
  };
  run.snapshots = res.active.track.n + res.passive.track.n;
  run.plants = { active: res.active.s, passive: res.passive.s };
  return run;
}
