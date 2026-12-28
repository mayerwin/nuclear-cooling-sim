// The chain: five links from electricity to the walls, once for each station. When one falls it takes the
// next one with it, and the word "so" lights up between them. On the right the first link may break and
// nothing follows: gravity does not need it. A tag under a link says what knocked it over; the line beside
// the name says where the heat goes; the line at the end says how long the fuel has left.
import { heat } from './labels.js';
import { FUEL_TOP } from '../sim/run.js';
import { tr } from '../i18n.js';

const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICON = {
  power: svg('<path d="M13.500 3L6 13.500h5L10 21l8-11h-5.500z"/>'),
  pumps: svg(
    '<circle cx="12" cy="12" r="8.500"/><path d="M12 12c-.5-4 2.500-5.500 4.500-4.500M12 12c3.700-1.500 6 1 5.200 3.400M12 12c1.200 3.800-1.200 6-3.800 5.300M12 12c-3 2.500-6 .8-5.800-1.800"/>',
  ),
  gravity: svg(
    '<path d="M12 3v8.500M8.500 8.500l3.500 3.500 3.500-3.500M4 16.500c1.600-1.300 3.200-1.300 5 0s3.400 1.300 5.200 0 3.600-1.300 5.800 0M4 20.500c1.600-1.300 3.200-1.300 5 0s3.400 1.300 5.200 0 3.600-1.300 5.800 0"/>',
  ),
  water: svg('<path d="M12 3.500c3.800 4.500 6 7.400 6 10.300a6 6 0 0 1-12 0c0-2.900 2.200-5.800 6-10.300z"/>'),
  fuel: svg('<path d="M7 5v14M12 5v14M17 5v14M4.500 7.500h15M4.500 16.500h15"/>'),
  walls: svg('<path d="M5 20.500V11a7 7 0 0 1 14 0v9.500zM10 20.500v-5h4v5"/>'),
};
const NAME = { power: 'Electricity', pumps: 'Pumps', gravity: 'Gravity', water: 'Water', fuel: 'Fuel', walls: 'Walls' };
const KEYS = ['power', 'move', 'water', 'fuel', 'walls'];
const VIEW = { power: 'backup', move: 'reactor', water: 'core', fuel: 'core', walls: 'roof' };
export const linkIcon = (i, own) => ICON[i === 1 ? (own ? 'gravity' : 'pumps') : KEYS[i]];
export const linkName = (i, own) => NAME[i === 1 ? (own ? 'gravity' : 'pumps') : KEYS[i]];

// what knocked a link over, and what put it up again: event -> [link, words, good news?]
const CAUSE = {
  gridLost: [0, 'power lines down'],
  quake: [0, 'earthquake'],
  dieselFail: [0, 'engines fail to start'],
  dieselWreck: [0, 'engines wrecked'],
  dieselStart: [0, 'engines start', 1],
  dieselDrown: [0, 'engines drowned'],
  batteryDrown: [0, 'batteries drowned'],
  batteryDead: [0, 'batteries empty'],
  batteryFire: [0, 'batteries burnt'],
  'break-grid': [0, 'power lines down'],
  'break-diesel': [0, 'engines wrecked'],
  'break-battery': [0, 'batteries burnt'],
  test: [1, 'pumps slowed down'],
  wires: [1, 'cables burnt'],
  improvise: [1, 'started by hand', 1],
  seaLost: [1, 'sea water blocked'],
  hotPumps: [1, 'big pumps too hot'],
  pumpsOff: [1, 'main pumps stopped'],
  clog: [1, 'drains clogged'],
  poolOpen: [1, 'valve opened by itself', 1],
  poolCrack: [1, 'pool cracked'],
  drainOpen: [1, 'last valve opened', 1],
  'break-pool': [1, 'pool pipe broken'],
  'break-drain': [1, 'pool drains away'],
  'break-steam': [1, 'steam pipe broken'],
  'break-feed': [1, 'boiler pipe broken'],
  'break-sea': [1, 'sea pipe broken'],
  'break-inject': [1, 'spare pipe broken'],
  stuck: [2, 'valve stuck open'],
  throttle: [2, 'crew turns water down'],
  valveShut: [2, 'valve closed', 1],
  refillCore: [2, 'crew turns water up', 1],
  'break-hotleg': [2, 'pipe burst'],
  'break-coldleg': [2, 'pipe burst'],
  button: [3, 'reaction runs wild'],
  breach: [3, 'burnt through its pot'],
  burn: [4, 'hydrogen burns'],
  vent: [4, 'steam let out'],
  ctmtFail: [4, 'wall splits'],
  explosion: [4, 'hydrogen explodes'],
  'break-containment': [4, 'wall torn open'],
};
/** What each link of one station hangs on at time t: [words, good news] or nothing. */
export function causes(run, unit, t, own) {
  const out = [];
  for (const e of run.events) {
    if (e.t > t) break;
    if (e.unit !== 'both' && e.unit !== unit) continue;
    const c = CAUSE[e.id === 'dieselFail' && /wreck/.test(e.text) ? 'dieselWreck' : e.id];
    if (!c) continue;
    // a station that needs neither cables nor sea has nothing to lose with them
    if (own && /^(wires|seaLost|test|button)$/.test(e.id)) continue;
    if (e.id === 'button' && !run.scenario.reactor) continue;
    out[c[0]] = [e.id === 'explosion' && run.scenario.reactor ? 'blown apart' : c[1], c[2]];
  }
  return out;
}

/** What carries the heat away, in the visitor's words. It leans on the status, which does not flicker
 *  while a pump goes on and off; a line that is alive but turns no pump cools nothing. */
export function source(s, passive, off) {
  if (/^(Nothing|Boiler running|Reactor destroyed)/.test(s.status)) return ['stopped', 'crit'];
  if (passive && !off) {
    const snapped = s.poolCrack && s.valvePool < 0.02 && s.valveDrain < 0.02 && s.qPool < 0.004 && !s.grid;
    if (/^Using up/.test(s.status) || snapped) return ['boiler water only', 'warn'];
    if (s.valveDrain > 0.5) return [s.pool > 0.08 ? 'pool falls in' : 'rain falls back in', 'ok'];
    if (s.qPool > 0.015 || s.qDrain > 0.02 || s.qPress > 0.02 || (!s.grid && !s.diesel)) return ['at work', 'ok'];
  }
  if (/^Living on/.test(s.status)) return ['one steam pump', 'warn'];
  if (/spare water/.test(s.status) && s.nPrimary < 0.05) return ['small ones only', 'warn'];
  if ((s.grid || s.diesel) && s.nPrimary < 0.05 && s.nInject > 0.3)
    return passive && !off ? ['waiting', 'ok'] : ['emergency pumps', 'ok'];
  const turns =
    /normally|by the pumps|Refilling|spare water|diesels/.test(s.status) || Math.max(s.nPrimary, s.nInject, s.nFeed) > 0.05;
  if ((s.grid || s.diesel) && turns)
    return passive && !off
      ? ['waiting', 'ok']
      : Math.max(s.nPrimary, s.nInject, s.nFeed) > 0.05
        ? ['running', 'ok']
        : ['small ones only', 'ok'];
  return s.nAux > 0.05 ? ['one steam pump', 'warn'] : ['stopped', 'crit'];
}
/** Where the heat of the fuel ends up: [words, tone, the circuits that carry it]. */
export function sink(s, passive, off) {
  if (s.status === 'Reactor destroyed') return ['the open air', 'crit', []];
  const own = passive && !off;
  if (own) {
    if (s.valveDrain > 0.5) return ['the outside air', 'ok', ['rain', 'film', 'air']];
    if (s.qPool > 0.015)
      return s.poolBoil > 0.08 ? ['the outside air', 'ok', ['rain', 'film', 'air']] : ['the pool', 'ok', ['pool']];
  }
  // steam let out in puffs is still a way out, so this goes by the status and not by the flow of the moment;
  // as long as sea water is pumped through the condenser, the steam ends there
  if (s.sgLevel > 0.02 && (s.qSky > 0.05 || /^(Shutting|Living|Boil|Running on|Nothing|Using up)/.test(s.status)))
    return s.nSea > 0.2 && s.ac ? ['the sea', 'ok', ['steam', 'sea']] : ['the sky, as steam', 'warn', ['feed']];
  const [, tone] = source(s, passive, off);
  if (own && tone === 'ok' && !s.grid && !s.diesel)
    return s.qFilm > 0.02 ? ['the outside air', 'ok', ['rain', 'film', 'air']] : ['the pool', 'ok', ['pool']];
  if (tone === 'crit' || s.level < FUEL_TOP || (s.melt > 0.01 && s.nInject < 0.3)) return ['nowhere', 'crit', []];
  return ['the sea', 'ok', s.nInject > 0.3 ? ['inject'] : ['steam', 'sea']];
}
/** The five links of one station: [text, tone]. again: the fuel was bare and is under water again. */
export function links(s, passive, off, again = false) {
  const power = s.grid
    ? ['power lines', 'ok']
    : s.diesel
      ? ['diesel engines', 'warn']
      : s.battery > 0.02 && s.dc
        ? ['batteries only', 'crit']
        : ['none', 'crit'];
  const water =
    s.level > 0.985
      ? ['full', 'ok']
      : s.level > FUEL_TOP
        ? [Math.round(s.level * 100) + '%', s.level > 0.8 ? 'ok' : 'warn']
        : [s.level < 0.12 ? 'gone' : 'fuel is bare', 'crit'];
  const fuel =
    s.melt > 0.5
      ? ['melted', 'crit']
      : s.melt > 0.01
        ? ['melting', 'crit']
        : again && s.tClad > 420 && s.level > FUEL_TOP
          ? ['cooling down', 'warn']
          : [heat(s, passive ? 'passive' : 'active'), s.tClad > 900 ? 'crit' : s.tClad > 420 ? 'warn' : 'ok'];
  const walls =
    s.released >= 0.5
      ? ['radiation out', 'crit']
      : s.explosionT >= 0
        ? ['blown open', 'crit']
        : s.ctmtOpen > 0.1
          ? ['leaking', 'crit']
          : s.pCtmt > 0.35
            ? ['under pressure', 'warn']
            : ['closed', 'ok'];
  return [power, source(s, passive, off), water, fuel, walls];
}
const span = (t) => {
  if (t < 1.5) return '1 second';
  if (t < 90) return Math.round(t) + ' seconds';
  const m = Math.round(t / 60);
  if (m < 90) return m + ' minutes';
  return t < 36 * 3600 ? Math.round(t / 3600) + ' hours' : Math.round(t / 86400) + ' days';
};
/** How long the fuel has left, read from the finished run: [words, tone]. bare: when it is out of the water. */
export function left(s, bare, t, passive, off) {
  const own = passive && !off,
    now = bare.find((b) => t >= b[0] && t < b[1]),
    next = bare.find((b) => b[0] > t),
    d = next ? next[0] - t : null;
  if (s.status === 'Reactor destroyed') return ['Reactor destroyed', 'crit'];
  if (now) return [`Fuel bare for ${span(Math.max(1, t - now[0]))}`, 'crit'];
  if (s.melt > 0.01) return ['Too late: the fuel has melted', 'crit'];
  if (s.tClad > 420 && bare.some((b) => b[1] <= t)) return ['Fuel under water again', 'warn'];
  const [, tone] = source(s, passive, off);
  // nothing has gone wrong yet, or the reaction itself is what goes wrong: no countdown
  if (s.fission > 1.2) return ['The reaction runs wild', 'crit'];
  if (d !== null && (s.status === 'Losing water' || (d < 60 && s.level < 0.985)))
    return [`${s.status === 'Losing water' ? 'Leaking. ' : ''}Fuel bare in ${span(d)}`, d < 3600 ? 'crit' : 'warn'];
  if (tone === 'crit') {
    if (d === null) return ['Nothing cools it for now', 'warn'];
    return [`${own ? 'Gravity stopped' : 'No pump left'}. Fuel bare in ${span(d)}`, d < 3600 ? 'crit' : 'warn'];
  }
  if (tone === 'warn') return ['Cooling still works', 'warn'];
  return [own && !s.grid && !s.diesel ? 'Cooling works, no power needed' : 'Cooling works', 'ok'];
}

export class Tape {
  constructor(root, app) {
    this.app = app;
    const node = (k) =>
      `<button class="ln" data-k="${k}"><i></i><span class="n"></span><b></b><span class="tag"></span></button>`; // each says what it says by itself
    root.innerHTML = [
      ['a', 'Active', 'needs pumps'],
      ['p', 'Passive', 'needs only gravity'],
    ]
      .map(
        ([k, who, by]) =>
          `<div class="ch" data-u="${k}"><div class="hd"><span class="who">${who}</span><span class="by" data-own>${by}</span><span class="heat">Heat <s>goes</s> to <b data-own></b></span><span class="left" data-own></span></div><div class="lk" data-own>${KEYS.map((n, i) => (i ? `<span class="so" data-i="${i}"><em></em></span>` : '') + node(n)).join('')}</div></div>`,
      )
      .join('');
    this.q = {};
    for (const c of root.querySelectorAll('.ch')) {
      const q = (this.q[c.dataset.u] = {
        c,
        by: c.querySelector('.by'),
        heat: c.querySelector('.heat b'),
        left: c.querySelector('.left'),
        n: [...c.querySelectorAll('.ln')].map((e) => ({
          e,
          i: e.querySelector('i'),
          n: e.querySelector('.n'),
          b: e.querySelector('b'),
          tag: e.querySelector('.tag'),
        })),
        so: [...c.querySelectorAll('.so')].map((e) => ({ e, t: e.firstChild })),
        wait: 0,
      });
      c.addEventListener('click', (e) => {
        const b = e.target.closest('.ln');
        if (b) app.go(VIEW[b.dataset.k], q === this.q.a ? 'active' : 'passive');
      });
    }
    this.clock = 0;
  }
  /** Everything is said again, in the language of the moment. */
  relang() {
    for (const q of Object.values(this.q)) {
      for (const o of [q, ...q.n, ...q.so]) for (const k in o) if (k.endsWith('_')) delete o[k];
      for (const n of q.n) n.id = n.why = null;
    }
    this.clock = 0;
  }
  update(dt, snap, off) {
    this.clock -= dt;
    if (this.clock > 0) return;
    this.clock = 0.15;
    const { player, director } = this.app,
      live = !player.jumped && player.playing,
      tour = player.id === 'normal' && !player.breaks.length;
    for (const [k, s, bare] of [
      ['a', snap.active, player.run.bare.active],
      ['p', snap.passive, player.run.bare.passive],
    ]) {
      const q = this.q[k],
        kind = k === 'a' ? 'active' : 'passive',
        own = k === 'p' && !off,
        L = links(
          s,
          k === 'p',
          off,
          bare.some((b) => b[1] <= player.t),
        ),
        C = tour ? [] : causes(player.run, kind, player.t, own);
      // a standby pump needs a second or two to start: that is not yet a failure
      const late = live && L[1][1] === 'crit' && player.t >= q.good && player.t - q.good < 4;
      if (late) L[1] = q.src;
      else [q.good, q.src] = live && L[1][1] !== 'crit' ? [player.t, L[1]] : [-9, L[1]];
      const set = (o, key, txt) => {
        if (o[key + '_'] !== txt) {
          o[key].textContent = tr(txt);
          o[key + '_'] = txt;
        }
      };
      const tone = (o, c) => {
        if (o.c !== c) {
          o.e.className = o.base + ' ' + c;
          o.c = c;
        }
      };
      set(q, 'by', k === 'a' ? 'needs pumps' : off ? 'passive safety off' : 'needs only gravity');
      L.forEach(([t, c], i) => {
        const n = q.n[i],
          id = KEYS[i] === 'move' ? (own ? 'gravity' : 'pumps') : KEYS[i];
        n.base = 'ln';
        if (n.id !== id) {
          n.id = id;
          n.i.innerHTML = ICON[id];
          n.n.textContent = tr(NAME[id]);
        }
        set(n, 'b', t);
        // what is behind it: a new reason drops in, a repaired one is green
        const [why = '', good] = C[i] || [];
        if (n.why !== why) {
          n.why = why;
          n.tag.textContent = tr(why);
          n.tag.className = 'tag' + (why ? ' on' : '') + (good ? ' good' : '') + (live ? ' new' : '');
        }
        if (n.c && n.c !== c && c === 'crit' && live) {
          n.e.classList.remove('fall');
          void n.e.offsetWidth;
          n.c = c;
          n.e.className = 'ln crit fall';
          // not for the first link of the right station: nothing hangs on it
          if (!(own && !i)) {
            director.fell(kind);
            if (!tour) player.brake = 2;
          }
        } else tone(n, c);
        if (!i) return;
        const o = q.so[i - 1],
          up = L[i - 1][1],
          free = own && i === 1;
        o.base = 'so';
        // the first link of the right station is not a link at all
        const st = free
          ? up === 'crit'
            ? 'free'
            : 'idle'
          : up === 'crit' && c === 'crit'
            ? 'crit'
            : up === 'crit' || c === 'crit'
              ? 'dead'
              : up === 'warn' || c === 'warn'
                ? 'warn'
                : 'ok';
        tone(o, st);
        set(o, 't', st === 'crit' ? 'so' : st === 'free' ? 'not needed' : '');
      });
      // where the heat goes; it has to stay that way for a moment before it is said
      if (late) continue;
      const [to, tc, path] = sink(s, k === 'p', off);
      q.wait = to === q.heat_ ? 0 : q.wait + 0.15;
      if (q.wait > 0.6 || !live) {
        if (to !== q.heat_ && live && path.length) director.way(kind, path);
        set(q, 'heat', to);
        if (q.hc !== tc) q.heat.className = q.hc = tc;
        q.wait = 0;
      }
      const [txt, c] = left(s, bare, player.t, k === 'p', off);
      set(q, 'left', txt);
      if (q.lc !== c) q.left.className = 'left ' + (q.lc = c);
    }
  }
}
