// Labels in the manner of an exhibition cutaway: a name, what it is doing now, a hair line.
import { FUEL_TOP } from '../sim/run.js';
import { tr } from '../i18n.js';
export const temp = (c) => Math.round(c / (c < 400 ? 1 : 10)) * (c < 400 ? 1 : 10) + ' °C';
const pct = (x) => Math.round(Math.max(0, Math.min(1, x)) * 100) + '%';
const run = (n, on = 'running', off = 'stopped') => (n > 0.92 ? [on, ''] : n > 0.03 ? ['slowing down', 'warn'] : [off, 'crit']);
// the temperature of the fuel changes many times a second: every place that says it says the same number
const said = {};
export const heat = (s, kind) => {
  const t = performance.now(),
    q = (said[kind] ||= { t: -1e9, v: 0 });
  if (t - q.t > 350) {
    q.t = t;
    q.v = s.tClad;
  }
  return temp(q.v);
};
const fuel = (s, kind) =>
  s.melt > 0.5
    ? ['melted', 'crit']
    : s.melt > 0.01
      ? ['melting', 'crit']
      : [heat(s, kind), s.tClad > 900 ? 'crit' : s.tClad > 420 ? 'warn' : ''];
// the fuel stands in the lower half of the reactor, from about 13% to 52% of its water
const water = (s) =>
  s.level > 0.985
    ? ['full']
    : s.level > 0.62
      ? ['above the fuel', s.level > 0.8 ? '' : 'warn']
      : s.level > FUEL_TOP
        ? ['just above the fuel', 'warn']
        : s.level > 0.42
          ? ['below the top of the fuel', 'crit']
          : s.level > 0.2
            ? ['halfway down the fuel', 'crit']
            : ['gone', 'crit'];
const engines = (s, kind) =>
  s.diesel
    ? ['running', 'ok']
    : now >= hurt[kind]
      ? alone(kind)
        ? ['wrecked, not needed']
        : ['wrecked', 'crit']
      : flood(s)
        ? alone(kind)
          ? ['not needed']
          : ['under water', 'crit']
        : s.fire > 0.1 && s.explosionT < 0
          ? ['cables on fire', alone(kind) ? 'warn' : 'crit']
          : alone(kind)
            ? ['not needed']
            : s.grid
              ? ['ready']
              : ['not running', 'crit'];
const boiler = (s, kind) =>
  /^Living/.test(s.status)
    ? ['filled by the steam pump', 'warn']
    : s.sgLevel > 0.45
      ? kind === 'passive' && s.qPool > 0.02
        ? ['not needed now']
        : /^(Full|Low)/.test(s.status)
          ? ['turns heat into steam']
          : s.level < FUEL_TOP || (s.melt > 0.05 && s.qAux < 0.02)
            ? ['cools nothing now']
            : ['takes the leftover heat']
      : calm(s, kind)
        ? ['not needed now']
        : s.sgLevel > 0.03
          ? ['drying out', 'warn']
          : ['dry', 'crit'];
// the pump on the boiler's own steam: it needs no power line, but its valves hang on the batteries
const backup = (s) => s.nAux > 0.05 && s.ac;
const steampump = (s) =>
  backup(s)
    ? null
    : s.nAux > 0.05
      ? ['driven by the boiler’s own steam', 'ok']
      : s.ac
        ? ['ready']
        : s.dc
          ? ['waiting']
          : ['stopped: no batteries', 'crit'];
// in the passive station a machine that stands still is no bad news once the pool has taken over
const calm = (s, kind) => kind === 'passive' && (s.qPool > 0.02 || s.valveDrain > 0.5);
const condenser = (s, kind) =>
  s.qSea < 0.1
    ? calm(s, kind)
      ? ['not needed']
      : ['no sea water comes', 'crit']
    : s.qSteam > 0.01
      ? ['sea water cools the steam']
      : ['no steam comes'];
// a pump that turns can still push hardly anything: that is what the crew did in 1979
const spare = (s) =>
  s.nInject > 0.3
    ? s.qInject > 0.035
      ? ['pumped in', 'ok']
      : s.status === 'Losing water' || s.level < 0.9
        ? ['turned down to a trickle', 'crit']
        : ['tops the reactor up', 'ok']
    : s.tank < 0.05
      ? ['used up', 'warn']
      : s.nAux > 0.05 && s.qSea < 0.1 && !(s.hose > 0)
        ? ['goes to the boiler, ' + pct(s.tank) + ' left']
        : s.ac
          ? [pct(s.tank)]
          : ['no pump to move it', 'crit'];
/** The emergency pump has power and is wanted, and yet it stands still: choked, or its cables have burnt. */
export const failed = (s) => s.ac && s.nInject < 0.1 && /^(Nothing|Losing|Fuel|Melted through)/.test(s.status);
const mainpump = (s, kind) => (calm(s, kind) ? ['not needed'] : run(s.nPrimary));
let burnt = {}, // when the batteries burnt, by station
  torn = 0, // when the passive station's pool pipe broke
  hurt = {}, // when the engines were wrecked, by station
  now = 0,
  off = false, // is the passive safety switched off?
  drop = null; // the drop the tour follows
export const follow = (d) => (drop = d);
// the passive station needs neither engines nor batteries, unless its own safety is switched off
const alone = (kind) => kind === 'passive' && !off;
const pipe = (s) =>
  torn && now >= torn
    ? ['stopped: the pipe is broken', 'crit']
    : s.valveDrain > 0.5
      ? ['done: the pool falls in']
      : s.valvePool > 0.5
        ? ['stopped: the pool is too low', 'warn']
        : ['full, waiting'];
const pool = (s) =>
  s.pool < 0.04
    ? ['empty', s.level > FUEL_TOP ? 'warn' : 'crit']
    : s.pool < 0.25 && s.qPool < 0.02
      ? ['nearly empty', 'warn']
      : [
          s.poolBoil > 0.05 ? 'boiling, ' + pct(s.pool) + ' full' : s.tPool > 34 ? temp(s.tPool) : 'waiting',
          s.qPool > 0.02 ? 'ok' : '',
        ];
const wire = (s) => (s.mwe > 1 ? ['carries power away', 'ok'] : s.grid ? ['brings power in', 'ok'] : ['dead', 'crit']);
const roof = (s) =>
  s.qFilm > 0.02
    ? s.roofTank < 0.05
      ? ['nearly empty, a hose can refill it', 'warn']
      : ['runs down the steel, ' + pct(s.roofTank) + ' left', 'ok']
    : s.roofTank < 0.03
      ? ['empty', 'warn']
      : ['waiting'];
const roofvalve = (s) => (s.qFilm > 0.01 || s.roofTank < 0.02 ? ['open, by itself'] : ['shut, opens without power']);
// the depth at which the model stops the engines
export const flood = (s) => s.flood > 0.12;
const press = (s) =>
  s.qPress > 0.004
    ? ['pushes its water in', 'ok']
    : s.press > 0.97
      ? ['full, waiting']
      : s.press > 0.03
        ? [pct(s.press) + ' left']
        : ['has done its work'];
// they melt with the fuel
const rods = (s) => (s.melt > 0.45 ? null : s.rods > 0.5 ? ['in: reaction stopped'] : ['out']);
const A = 'a',
  P = 'p',
  B = 'ap';

// [views, station, point, text, align, name, state]
const L = [
  ['station', B, [74.5, 28.6], [74.5, 32.2], 'mid', 'Reactor', fuel],
  [
    'station',
    B,
    [60, 38.2],
    [60, 41.2],
    'mid',
    'Boiler',
    (s, kind) =>
      s.sgLevel > 0.45 ? [''] : calm(s, kind) ? ['not needed now'] : s.sgLevel > 0.03 ? ['drying out', 'warn'] : ['dry', 'crit'],
  ],
  [
    'station',
    B,
    [34, 27],
    [34, 30.6],
    'mid',
    'Turbine',
    (s) => (s.mwe > 1 ? ['makes electricity', 'ok'] : s.nTurbine > 0.03 ? ['slowing down', ''] : ['stopped', '']),
  ],
  ['station', B, [6, 22, -95], [15, 45], 'mid', 'Power line', wire],
  ['station', B, [36.5, -8], [37, -12.4], 'mid', 'Backup diesels', engines],
  ['station', 'p', [85.6, 32.4], [97.5, 35], 'start', 'Water pool', pool],
  ['station', 'p', [81, 57.5], [94.5, 59.5], 'start', 'Roof tank', roof],
  ['station', 'a', [88, 0.5], [90, -12.4], 'mid', 'Spare water', spare],
  ['needs', 'a', [87.8, 1], [87.8, -4.6], 'mid', 'Spare water', spare],

  ['reactor', B, [74.5, 5], [74.5, -2.6], 'mid', 'Fuel', fuel],
  ['reactor', B, [60, 38.4], [60, 40.4], 'mid', 'Boiler', boiler],
  ['reactor needs', B, [67.9, 3.6], [67, -3.2], 'mid', 'Main pump', mainpump],
  [
    'reactor',
    B,
    [77.1, 23],
    [70.6, 27.4],
    'mid',
    'Relief valve',
    (s, kind) =>
      s.valveRelief < 0.04
        ? null
        : kind === 'passive' && s.valveDrain > 0
          ? ['open, so the pool can fall in', 'ok']
          : ['open: water escapes', 'crit'],
  ],
  ['reactor', B, [75.3, 26], [75.3, 33], 'mid', 'Control rods', rods],
  [
    'reactor station',
    A,
    [94, 33],
    [99, 37],
    'start',
    'Vent',
    (s) => (s.qVent > 0.01 ? ['open: radioactive steam out', 'crit'] : null),
  ],
  [
    'reactor',
    A,
    [84, -5],
    [87.6, -7.6],
    'start',
    'Floor drain',
    (s) =>
      s.sump < 0.03 || s.tank > 0.09
        ? null
        : failed(s)
          ? ['clogged with torn insulation', 'crit']
          : s.nInject > 0.3
            ? ['the pump drinks from it', 'ok']
            : null,
  ],
  [
    'power engine',
    B,
    [46.9, 29],
    [50.5, 32.4],
    'start',
    'Steam vent',
    (s) => (s.qSky > 0.0005 ? ['lets the boiler’s steam out', 'warn'] : null),
  ],
  ['engine', A, [44.3, 12.8], [40.6, 9.2], 'mid', 'Steam pump', steampump],
  [
    'engine spend station',
    A,
    [44.3, 12.8],
    [40.6, 9.2],
    'mid',
    'Backup pump',
    (s) => (backup(s) ? ['running, fills the boiler', 'ok'] : null),
  ],
  ['engine', B, [60, 26], [60, 40.4], 'mid', 'Boiler', boiler],
  ['hose reactor', A, [100, 2.4], [100, 6.4], 'mid', 'Fire engine', (s) => (s.hose > 0 ? ['fills the tank', 'ok'] : null)],
  ['hose', A, [87.6, 4], [84, 9.6], 'mid', 'Spare water', spare],
  ['reactor', 'p', [87, 32.6], [86.4, 37.4], 'mid', 'Water pool', pool],
  [
    'reactor',
    'p',
    [80.6, 22],
    [77.2, 37.4],
    'mid',
    'Hot water rises',
    // once the pool has fallen in there is nothing left in this pipe
    (s) => (s.valveDrain > 0.5 ? null : s.qPool > 0.02 ? ['by itself', 'ok'] : pipe(s)),
  ],
  [
    'reactor',
    'p',
    [87.4, 12],
    [96.5, 9],
    'start',
    'Cool water sinks',
    (s) => (s.valveDrain > 0.5 ? null : s.qPool > 0.02 ? ['no pump needed', 'ok'] : pipe(s)),
  ],
  [
    'reactor roof',
    'p',
    [89.8, 31],
    [96.5, 31],
    'start',
    'Roof water',
    (s) => (s.qFilm > 0.02 ? ['runs down the steel', 'ok'] : null),
  ],
  [
    'reactor roof',
    'p',
    [90.9, 24],
    [96.5, 25],
    'start',
    'Outside air',
    (s) => (s.qAir > 0.55 ? ['takes the heat away', 'ok'] : ['cools the steel shell']),
  ],
  ['passive', 'p', [85.6, 32], [97.5, 35], 'start', 'Water pool', pool],
  ['passive', 'p', [81, 57.5], [94.5, 61], 'start', 'Roof tank', roof],
  ['passive', 'p', [66, 46.9], [66, 42.8], 'mid', 'Steel shell', () => ['turns steam back to water']],
  [
    'passive',
    'p',
    [88.3, 36],
    [97.5, 38.6],
    'start',
    'Gutter',
    (s) => (s.qRain > 0.005 ? ['leads the water home', 'ok'] : ['waiting']),
  ],
  ['passive', 'p', [74.5, 5], [74.5, -2.6], 'mid', 'Fuel', fuel],
  ['reactor', 'a', [87.6, 4], [87.4, 8.2], 'mid', 'Spare water', spare],
  [
    'reactor',
    'a',
    [80, -2],
    [80, -7.6],
    'mid',
    'Emergency pump',
    (s) =>
      s.nInject > 0.3
        ? s.qInject > 0.035 || s.level > 0.9
          ? ['running', 'ok']
          : ['turned down', 'crit']
        : failed(s)
          ? ['does not work', 'crit']
          : s.ac
            ? ['ready']
            : ['no power', 'crit'],
  ],

  ['core', B, [76.4, 7], [85.2, 5.6], 'mid', 'Fuel', fuel],
  ['core', B, [77.5, 11.6], [85.4, 11.6], 'mid', 'Top of the fuel', (s) => (s.level < 0.9 && s.melt < 0.3 ? [''] : null)],
  ['core', B, [73.2, 15.4], [66, 24.4], 'mid', 'Control rods', rods],
  ['core', A, [78, 'level'], [83.4, 25.4], 'mid', 'Water', water], // clear of the pressurised tank
  ['core', P, [78, 'level'], [85.6, 20.2], 'mid', 'Water', water],
  [
    'core',
    B,
    [71, 4],
    [66, 0.2],
    'mid',
    'Cold water goes in',
    (s) =>
      s.level < 0.12 || (s.level < FUEL_TOP && s.qPrimary < 0.3 && s.qPool < 0.02)
        ? null
        : [
            s.qPrimary > 0.3 ? 'pushed by the pump' : s.qPool > 0.02 ? 'pulled by gravity' : 'hardly moving',
            s.qPrimary > 0.3 ? '' : s.qPool > 0.02 ? 'ok' : 'warn',
          ],
  ],
  [
    'core',
    B,
    [74.5, -3],
    [82, -2.6],
    'start',
    'Molten fuel',
    (s) => (s.corium > 0.02 ? ['on the concrete floor', 'crit'] : null),
  ],

  [
    'power',
    B,
    [34, 20.6],
    [34, 25.4],
    'mid',
    'Turbine',
    (s) => (s.nTurbine > 0.9 ? ['spun by steam'] : s.nTurbine > 0.03 ? ['slowing down', 'warn'] : ['stopped', '']),
  ],
  [
    'power',
    B,
    [21.5, 19.4],
    [21.5, 25.4],
    'mid',
    'Generator',
    (s) => (s.mwe > 1 ? ['makes electricity', 'ok'] : ['makes nothing', '']),
  ],
  ['power', B, [33, 5], [43.4, 7.6], 'mid', 'Condenser', condenser],
  ['power', B, [18.4, 1], [15.4, 7.6], 'mid', 'Warm water', (s) => (s.qSea > 0.1 ? ['back to the sea'] : null)],
  [
    'power',
    B,
    [22.2, -4],
    [27, -13.6],
    'start',
    'Cold sea water',
    (s, kind) => (s.qSea > 0.1 ? [''] : ['not moving', calm(s, kind) ? '' : 'crit']),
  ],

  ['backup', B, [36, -4], [38, -11.6], 'mid', 'Diesel engines', engines],
  [
    'backup',
    B,
    [30.7, -4.4],
    [30, -11.6],
    'mid',
    'Batteries',
    (s, kind) =>
      now >= burnt[kind]
        ? alone(kind)
          ? ['burnt, not needed']
          : ['burnt', 'crit']
        : alone(kind) && s.battery <= 0.02
          ? ['gone, not needed']
          : flood(s)
            ? kind === 'passive'
              ? ['others still work']
              : s.battery > 0.02
                ? ['drowning', 'warn']
                : ['under water', 'crit']
            : s.battery > 0.02
              ? [pct(s.battery), s.battery < 0.3 ? 'warn' : '']
              : ['flat', 'crit'],
  ],
  [
    'backup',
    B,
    [18.6, -12.4],
    [19, -8.4],
    'start',
    'Sea pump',
    // after the stop it turns at less than half speed: that is all the leftover heat needs
    (s, kind) => (calm(s, kind) ? ['not needed'] : s.ac && s.qSea > 0.3 ? ['running'] : run(s.nSea)),
  ],
  ['backup', B, [33, 5], [33, 12.2], 'mid', 'Condenser', condenser],

  [
    'drop',
    'p',
    () => [drop.x, drop.y],
    () => [drop.x + (drop.x > 80 ? 6.4 : -6.4), drop.y + 1],
    'mid',
    'One drop of water',
    () =>
      ({
        fuel: ['heated by the fuel', 'warn'],
        up: ['hot and light: it rises', 'warn'],
        pool: ['gives its heat to the pool', 'ok'],
        down: ['cool and heavy: it sinks', 'ok'],
      })[drop.part],
  ],
  [
    'reactor',
    'a',
    () => [drop.x, drop.y],
    () => [drop.x + (drop.x > 70 ? 7 : -7), drop.y + 3],
    'mid',
    'One drop of water',
    () =>
      ({
        fuel: ['heated by the fuel', 'warn'],
        hot: ['hot: to the boiler', 'warn'],
        tubes: ['gives its heat to the boiler', 'ok'],
        back: ['cool: back to the fuel', 'ok'],
      })[drop?.part],
  ],
  [
    'passive',
    'p',
    () => [drop.x, drop.y],
    () => [drop.x - 12, drop.y + 1.6],
    'mid',
    'One drop of water',
    () => ({ steam: ['rises as steam', ''], rain: ['turns to rain', 'ok'] })[drop?.part],
  ],
  ['drop', 'p', [87, 32.6], [86.4, 37.4], 'mid', 'Water pool', pool],
  ['reactor', A, [86.9, 17.5], [86.9, 24.4], 'mid', 'Pressurised tank', press],
  ['reactor', P, [86.6, 2], [96.5, 1.4], 'start', 'Pressurised tank', press],
  ['roof', 'p', [81, 57], [90, 63.4], 'mid', 'Roof tank', roof],
  ['roof', 'p', [71, 59], [62, 63.4], 'mid', 'Warm air out', (s) => (s.qAir > 0.03 ? ['rises by itself', 'ok'] : [''])],
  ['roof', 'p', [92.6, 40], [93, 47], 'mid', 'Cool air in', () => ['']],
  ['roof', 'p', [74.9, 49.4], [82, 45.2], 'mid', 'Roof valve', roofvalve],
  ['roof', 'p', [51.6, 34], [47.4, 45], 'mid', 'Air guide', () => ['cool air down, warm air up']],
  ['roof', 'p', [49.8, 31], [44.6, 34], 'mid', 'Concrete wall', () => ['protects the steel, stays dry']],
  [
    'roof',
    'p',
    [88.3, 36],
    [96, 34],
    'start',
    'Gutter',
    (s) => (s.qRain > 0.005 ? ['leads the water back to the pool', 'ok'] : ['waiting']),
  ],
  [
    'roof',
    'p',
    [71, 49.6],
    [71, 44.4],
    'mid',
    'Steel shell',
    (s) => (s.qRain > 0.005 || s.ctmtSteam > 0.03 ? ['steam turns to water on its cold inside', 'ok'] : ['cold']),
  ],
  [
    'roof',
    'a',
    [71, 52],
    [71, 57],
    'mid',
    'Concrete dome',
    (s) =>
      s.explosionT >= 0
        ? ['blown open', 'crit']
        : s.ctmtOpen > 0.1
          ? ['leaking', 'crit']
          : s.pCtmt > 0.35
            ? ['pressure rising', 'warn']
            : ['closed'],
  ],
  ['site', B, [71, 52], [71, 63], 'mid', 'Reactor building', (s) => (s.explosionT >= 0 ? ['blown open', 'crit'] : [''])],
  ['site', B, [34, 27], [34, 38], 'mid', 'Turbine hall', () => ['']],
];

const VIEW = { blast: 'station' },
  ALSO = { needs: 'backup', steamline: 'reactor', floor: 'reactor', spend: 'reactor' };
const NS = 'http://www.w3.org/2000/svg',
  SIDE = { mid: 0, start: 1 },
  GAP = 4;
const over = (a, b) =>
  Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > -GAP && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > -GAP / 2;

// the captions of what the hammer can hit besides pipes and walls
const ALIAS = { grid: ['Power line'], diesel: ['Diesel engines', 'Backup diesels'], battery: ['Batteries'] };

export class Labels {
  constructor(root, svg) {
    this.on = true;
    this.off = false;
    this.list = [];
    this.mine = []; // what the visitor broke, among the machines that have a caption of their own
    this.clock = 0;
    this.root = root;
    this.svg = svg;
    for (const l of L) for (const k of l[1]) this.add(l, k);
  }
  /** What the visitor broke says so itself. where: the place of each break in the drawing. */
  broke(where, list, name, snap = 0, wrecks = {}, fires = {}) {
    hurt = wrecks;
    burnt = fires;
    for (const l of this.list) if (l.own) for (const e of [l.e, l.p, l.c]) e.remove();
    this.list = this.list.filter((l) => !l.own);
    torn = list.find((b) => b.pipe === 'pool' && b.unit === 'passive')?.t || snap;
    // one caption is enough for a machine that has one already
    this.mine = list.filter((b) => ALIAS[b.pipe]).map((b) => ({ kind: b.unit, t: b.t, names: ALIAS[b.pipe] }));
    for (const b of list) {
      const [u, y, z, to = [u - 1, y + 7]] = where[b.pipe],
        say = () => (ALIAS[b.pipe] && alone(b.unit) ? [name(b.pipe) + ', not needed'] : [name(b.pipe), 'crit']);
      this.add(['*', '', [u, y, z], to, 'mid', 'You broke this', say], b.unit[0], b.t);
    }
  }
  add([views, , at, to, align, name, state], k, from) {
    const sign = k === 'a' ? -1 : 1,
      e = document.createElement('div'),
      p = document.createElementNS(NS, 'path'),
      c = document.createElementNS(NS, 'circle');
    e.className = 'lab ' + align;
    e.innerHTML = `${tr(name)}<small></small>`;
    c.setAttribute('r', 2.4);
    p.style.opacity = c.style.opacity = 0;
    this.root.append(e);
    this.svg.append(p, c);
    this.list[from === undefined ? 'push' : 'unshift']({
      name,
      own: from !== undefined,
      from,
      views: views.split(' '),
      kind: k === 'a' ? 'active' : 'passive',
      sign,
      at,
      to,
      side: SIDE[align] * sign,
      e,
      sub: e.lastChild,
      p,
      c,
      state,
      txt: '',
      tone: '',
      x: 0,
      y: 0,
      w: 0,
      h: 0,
      a: {},
      b: {},
      shown: false,
    });
  }

  /** The names again, in the language of the moment. */
  relang() {
    for (const l of this.list) {
      l.e.firstChild.data = tr(l.name);
      l.txt = null;
      l.w = 0;
    }
  }

  /** Reworded five times a second, placed every frame. */
  update(dt, rig, world, snap, ready) {
    now = this.t;
    off = this.off;
    this.clock -= dt;
    // while the camera travels the words step aside
    ready = ready && rig.since > 0.75;
    const say = this.clock < 0;
    if (say) this.clock = 0.2;
    const put = [];
    for (const l of this.list) {
      const v = rig.viewOf(l.kind),
        view = VIEW[v] || v;
      if (
        !(
          this.on &&
          ready &&
          (l.own ? this.t >= l.from : l.views.includes(view) || l.views.includes(ALSO[view])) &&
          (rig.focus === 'both' || rig.focus === l.kind)
        ) ||
        (!l.own && this.mine.some((m) => m.kind === l.kind && this.t >= m.t && m.names.includes(l.name))) ||
        (this.lit && !l.own && l.at.length > 1 && !this.lit(l.kind, l.at[0], l.at[1] === 'level' ? 10 : l.at[1]))
      ) {
        this.show(l, false);
        continue;
      }
      if (say) this.word(l, snap[l.kind]);
      if (l.none || !this.place(l, rig, snap[l.kind])) {
        this.show(l, false);
        continue;
      }
      if (this.settle(l, put, rig)) {
        put.push(l);
        this.draw(l);
        this.show(l, true);
      } else this.show(l, false);
    }
  }

  word(l, s) {
    const r = l.state(s, l.kind);
    l.none = !r;
    if (!r) return;
    const [text = '', tone = ''] = r;
    if (text !== l.txt) {
      l.sub.textContent = tr((l.txt = text));
      l.w = 0;
    }
    if (tone !== l.tone) {
      l.e.classList.remove('ok', 'warn', 'crit');
      if (tone) l.e.classList.add(tone);
      l.tone = tone;
    }
  }

  /** Where the text wants to be. */
  place(l, rig, s) {
    const v = rig.split ? rig.views[l.sign > 0 ? 1 : 0] : rig.one[0],
      at = l.at.call ? l.at() : l.at,
      to = l.to.call ? l.to() : l.to,
      y = at[1] === 'level' ? (s.level < 0.3 ? 15.5 : Math.min(18.5, 1.5 + s.level * 19.5)) : at[1],
      { a, b } = l;
    if (!rig.project(v, at[0] * l.sign, y, at[2] ?? -0.3, a) || !rig.project(v, to[0] * l.sign, to[1], at[2] ?? 0, b))
      return false;
    const x0 = v.px[0] + 6,
      x1 = v.px[0] + v.px[2] - 6;
    // a label stays in the part of the picture that belongs to its station
    const y0 = v.px[1],
      y1 = y0 + v.px[3];
    if (b.x < x0 - 30 || b.x > x1 + 30 || b.y < y0 || b.y > y1 || a.x < x0 - 40 || a.x > x1 + 40 || a.y < y0 || a.y > y1)
      return false;
    // nor does a line cross the words to reach something that lies under them
    if (rig.words.some((q) => q.fixed < 0 && a.x > q.x && a.x < q.x + q.w && a.y > q.y && a.y < q.y + q.h) || a.y > rig.foot)
      return false;
    if (!l.w) {
      l.w = l.e.offsetWidth;
      l.h = l.e.offsetHeight;
    }
    l.x = Math.max(x0, Math.min(x1 - l.w, l.side > 0 ? b.x : l.side < 0 ? b.x - l.w : b.x - l.w / 2));
    l.y = b.y - l.h / 2;
    // the names of what runs down outside the steel stand outside it, or nowhere: on a phone they would hide the pool
    if (at[0] > 89 && l.side && l.x < a.x && l.x + l.w > a.x) return false;
    return true;
  }

  /** Out of the way of the words and of the labels already placed; false if there is no room. */
  settle(l, put, rig) {
    const y0 = l.y,
      room = 3.2 * l.h;
    let dir = 0;
    for (let n = 0; n < 8; n++) {
      const w = rig.words.find((q) => over(l, q)) || put.find((q) => over(l, q));
      if (!w) return true;
      if (!dir) dir = w.fixed ? w.fixed : l.y + l.h / 2 < w.y + w.h / 2 ? -1 : 1;
      l.y = dir < 0 ? w.y - l.h - GAP : w.y + w.h + GAP;
      if (Math.abs(l.y - y0) > room) return false;
    }
    return false;
  }

  /** The line leaves the text on the side that faces its object. */
  draw(l) {
    const { a, x, y, w, h } = l,
      up = a.y < y,
      down = a.y > y + h;
    let sx, sy;
    if (Math.abs(a.x - x - w / 2) > w / 2 + 10 && !(up || down)) {
      sx = a.x < x ? x - 5 : x + w + 5;
      sy = y + h / 2;
    } else if (l.side) {
      sx = l.side > 0 ? x - 5 : x + w + 5;
      sy = y + 8;
    } else {
      sx = Math.max(x + 4, Math.min(x + w - 4, a.x));
      sy = down ? y + h + 3 : y - 3;
    }
    // while the camera stands still nothing moves, and the browser has nothing to paint
    const at = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`,
      d = `M${sx.toFixed(1)} ${sy.toFixed(1)}L${a.x.toFixed(1)} ${a.y.toFixed(1)}`;
    if (at !== l.at_) l.e.style.transform = l.at_ = at;
    if (d === l.d_) return;
    l.p.setAttribute('d', (l.d_ = d));
    l.c.setAttribute('cx', a.x.toFixed(1));
    l.c.setAttribute('cy', a.y.toFixed(1));
  }

  show(l, on) {
    if (on === l.shown) return;
    l.shown = on;
    l.e.classList.toggle('on', on);
    l.p.style.opacity = l.c.style.opacity = on ? '' : 0;
  }
}
