// Labels in the manner of an exhibition cutaway: a name, what it is doing now, a hair line.
export const temp = (c) => Math.round(c / (c < 400 ? 1 : 10)) * (c < 400 ? 1 : 10) + ' °C';
const pct = (x) => Math.round(Math.max(0, Math.min(1, x)) * 100) + '%';
const run = (n, on = 'running', off = 'stopped') => (n > 0.92 ? [on, ''] : n > 0.03 ? ['slowing down', 'warn'] : [off, 'crit']);
const fuel = (s) =>
  s.melt > 0.5
    ? ['melted', 'crit']
    : s.melt > 0.01
      ? ['melting', 'crit']
      : [temp(s.tClad), s.tClad > 900 ? 'crit' : s.tClad > 420 ? 'warn' : ''];
const water = (s) =>
  s.level > 0.985
    ? ['full']
    : s.level > 0.518
      ? ['fuel still covered', 'warn']
      : s.level > 0.16
        ? ['below the top of the fuel', 'crit']
        : ['gone', 'crit'];
const pool = (s) =>
  s.pool < 0.04
    ? ['empty', s.level > 0.518 ? 'warn' : 'crit']
    : [
        s.poolBoil > 0.05 ? 'boiling, ' + pct(s.pool) + ' full' : s.tPool > 34 ? temp(s.tPool) : 'waiting',
        s.qPool > 0.02 ? 'ok' : '',
      ];
const flood = (s) => s.flood > 0.25;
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
    (s) => (s.sgLevel > 0.45 ? [''] : s.sgLevel > 0.06 ? ['drying out', 'warn'] : ['dry', 'crit']),
  ],
  [
    'station',
    B,
    [34, 27],
    [34, 30.6],
    'mid',
    'Turbine',
    (s) => (s.nTurbine > 0.9 ? [''] : s.nTurbine > 0.03 ? ['slowing down', ''] : ['stopped', '']),
  ],
  [
    'station',
    B,
    [36.5, -8],
    [37, -12.4],
    'mid',
    'Backup diesels',
    (s) =>
      s.fire > 0.1 && s.explosionT < 0
        ? ['cables on fire', 'crit']
        : s.diesel
          ? ['running', 'ok']
          : flood(s)
            ? ['under water', 'crit']
            : s.grid
              ? ['ready']
              : ['dead', 'crit'],
  ],
  ['station', 'p', [85.6, 32.4], [97.5, 35], 'start', 'Water pool', pool],
  [
    'station',
    'p',
    [81, 57.5],
    [94.5, 59.5],
    'start',
    'Roof tank',
    (s) =>
      s.qFilm > 0.02 ? ['wetting the steel, ' + pct(s.roofTank), 'ok'] : s.roofTank < 0.03 ? ['empty', 'warn'] : ['waiting'],
  ],
  [
    'station',
    'a',
    [88, 0.5],
    [90, -12.4],
    'mid',
    'Spare water',
    (s) =>
      s.nInject > 0.3 ? ['pumped in', 'ok'] : s.tank < 0.05 ? ['used up', 'warn'] : s.ac ? [''] : ['no pump to move it', 'crit'],
  ],

  ['reactor', B, [74.5, 8], [66.4, 1.2], 'mid', 'Fuel', fuel],
  [
    'reactor',
    B,
    [60, 38.4],
    [60, 40.4],
    'mid',
    'Boiler',
    (s) => (s.sgLevel > 0.45 ? ['turns heat into steam'] : s.sgLevel > 0.06 ? ['drying out', 'warn'] : ['dry', 'crit']),
  ],
  ['reactor', B, [67.9, 3.6], [67, -3.2], 'mid', 'Main pump', (s) => run(s.nPrimary)],
  ['reactor', B, [75.3, 26], [75.3, 33], 'mid', 'Control rods', (s) => (s.rods > 0.5 ? ['in: reaction stopped'] : ['out'])],
  ['reactor', 'p', [87, 32.6], [86.4, 37.4], 'mid', 'Water pool', pool],
  [
    'reactor',
    'p',
    [80.6, 22],
    [77.2, 37.4],
    'mid',
    'Hot water rises',
    (s) => (s.qPool > 0.02 ? ['by itself', 'ok'] : ['valve shut']),
  ],
  [
    'reactor',
    'a',
    [87.6, 5],
    [87.4, 11.5],
    'mid',
    'Spare water',
    (s) => (s.nInject > 0.3 ? ['pumped in', 'ok'] : s.tank < 0.05 ? ['used up', 'warn'] : [pct(s.tank)]),
  ],
  [
    'reactor',
    'a',
    [80, -2],
    [80, -7.6],
    'mid',
    'Emergency pump',
    (s) => (s.nInject > 0.3 ? ['running', 'ok'] : s.ac ? ['ready'] : ['no power', 'crit']),
  ],

  ['core', B, [76.4, 9], [85.2, 14.6], 'mid', 'Fuel', fuel],
  ['core', B, [73.2, 15.4], [66, 24.4], 'mid', 'Control rods', (s) => (s.rods > 0.5 ? ['in: reaction stopped'] : ['out'])],
  ['core', B, [78, 'level'], [85.6, 20.2], 'mid', 'Water', water],
  [
    'core',
    B,
    [71, 4],
    [66, 0.2],
    'mid',
    'Cold water goes in',
    (s) =>
      s.level < 0.12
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
    (s) => [s.mwe > 1 ? Math.round(s.mwe / 10) * 10 + ' megawatts' : 'no power', s.mwe > 1 ? 'ok' : ''],
  ],
  ['power', B, [33, 5], [43.4, 7.6], 'mid', 'Condenser', () => ['sea water cools the steam']],
  ['power', B, [18.4, 1], [15.4, 7.6], 'mid', 'Warm water', () => ['back to the sea']],
  ['power', B, [22.2, -4], [27, -13.6], 'start', 'Cold sea water', (s) => (s.qSea > 0.1 ? [''] : ['not moving', 'crit'])],

  [
    'backup',
    B,
    [36, -4],
    [38, -11.6],
    'mid',
    'Diesel engines',
    (s) =>
      s.fire > 0.1 && s.explosionT < 0
        ? ['cables on fire', 'crit']
        : s.diesel
          ? ['running', 'ok']
          : flood(s)
            ? ['under water', 'crit']
            : s.grid
              ? ['ready']
              : ['dead', 'crit'],
  ],
  [
    'backup',
    B,
    [30.7, -4.4],
    [30, -11.6],
    'mid',
    'Batteries',
    (s) => (s.battery > 0.02 ? [pct(s.battery), s.battery < 0.3 ? 'warn' : ''] : ['flat', 'crit']),
  ],
  ['backup', B, [18.6, -12.4], [19, -8.4], 'start', 'Sea pump', (s) => run(s.nSea)],
  ['backup', B, [33, 5], [33, 12.2], 'mid', 'Condenser', () => ['sea water cools the steam']],

  [
    'roof',
    'p',
    [81, 57],
    [90, 63.4],
    'mid',
    'Roof tank',
    (s) =>
      s.qFilm > 0.02 ? ['wetting the steel, ' + pct(s.roofTank), 'ok'] : s.roofTank < 0.03 ? ['empty', 'warn'] : ['waiting'],
  ],
  ['roof', 'p', [71, 59], [62, 63.4], 'mid', 'Warm air out', (s) => (s.qAir > 0.03 ? ['rises by itself', 'ok'] : [''])],
  ['roof', 'p', [92.6, 40], [93, 47], 'mid', 'Cool air in', () => ['']],
  [
    'roof',
    'p',
    [71, 49.6],
    [71, 44.4],
    'mid',
    'Steel shell',
    (s) => (s.ctmtSteam > 0.03 ? ['steam turns back to water', 'ok'] : ['']),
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
  ['roof', 'a', [95, 58], [90, 63], 'mid', 'Vent stack', () => ['']],
  ['site', B, [71, 52], [71, 63], 'mid', 'Reactor building', (s) => (s.explosionT >= 0 ? ['blown open', 'crit'] : [''])],
  ['site', B, [34, 27], [34, 38], 'mid', 'Turbine hall', () => ['']],
];

const NS = 'http://www.w3.org/2000/svg',
  SIDE = { mid: 0, start: 1 },
  GAP = 4;
const over = (a, b) =>
  Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > -GAP && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > -GAP / 2;

export class Labels {
  constructor(root, svg) {
    this.on = true;
    this.list = [];
    this.clock = 0;
    for (const [views, kinds, at, to, align, name, state] of L)
      for (const k of kinds) {
        const sign = k === 'a' ? -1 : 1,
          e = document.createElement('div'),
          p = document.createElementNS(NS, 'path'),
          c = document.createElementNS(NS, 'circle');
        e.className = 'lab ' + align;
        e.innerHTML = `${name}<small></small>`;
        c.setAttribute('r', 2.4);
        p.style.opacity = c.style.opacity = 0;
        root.append(e);
        svg.append(p, c);
        this.list.push({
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
  }

  /** Reworded five times a second, placed every frame. */
  update(dt, rig, world, snap, ready) {
    this.clock -= dt;
    const say = this.clock < 0;
    if (say) this.clock = 0.2;
    const view = rig.view === 'blast' ? 'station' : rig.view,
      put = [];
    for (const l of this.list) {
      if (!(this.on && ready && l.views.includes(view) && (rig.focus === 'both' || rig.focus === l.kind))) {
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
    const r = l.state(s);
    l.none = !r;
    if (!r) return;
    const [text = '', tone = ''] = r;
    if (text !== l.txt) {
      l.sub.textContent = l.txt = text;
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
      y = l.at[1] === 'level' ? Math.max(5, Math.min(18.5, 1.5 + s.level * 19.5)) : l.at[1],
      { a, b } = l;
    if (!rig.project(v, l.at[0] * l.sign, y, -0.3, a) || !rig.project(v, l.to[0] * l.sign, l.to[1], 0, b)) return false;
    const x0 = v.px[0] + 6,
      x1 = v.px[0] + v.px[2] - 6;
    if (b.x < x0 - 30 || b.x > x1 + 30 || b.y < 0 || b.y > innerHeight || a.x < x0 - 40 || a.x > x1 + 40) return false;
    if (!l.w) {
      l.w = l.e.offsetWidth;
      l.h = l.e.offsetHeight;
    }
    l.x = Math.max(x0, Math.min(x1 - l.w, l.side > 0 ? b.x : l.side < 0 ? b.x - l.w : b.x - l.w / 2));
    l.y = b.y - l.h / 2;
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
    l.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    l.p.setAttribute('d', `M${sx.toFixed(1)} ${sy.toFixed(1)}L${a.x.toFixed(1)} ${a.y.toFixed(1)}`);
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
