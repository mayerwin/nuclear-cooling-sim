// node src/sim/audit.mjs [scenario ...]      about 10 s
//
// Things that cannot be true together. Every scenario is played, with and without the passive safety, and
// each rule below is asked all the way through. A rule says what is impossible and for how many seconds of
// the accident it may still look that way while something settles.
import { simulate, SCENARIOS } from './run.js';
import { sink, source, left } from '../ui/tape.js';

// how high the water stands in the basement, as src/render/world.js draws it; its floor is at -8.2
const cellar = (F) =>
  F <= 0
    ? -99
    : F < 0.04
      ? -15.4 + (7.2 * F) / 0.04
      : F < 0.12
        ? -8.2 + (2.8 * (F - 0.04)) / 0.08
        : -5.4 + (4.2 * (F - 0.12)) / 0.88;
const none = (s) => !s.grid && !s.diesel;

const RULES = [
  ['a fire burns under water', (s) => s.fire > 0.05 && cellar(s.flood) > -7.6, 0],
  ['a fire burns after half a day', (s, c) => s.fire > 0.05 && c.t > 43200, 0],
  ['an engine runs in the water', (s) => s.diesel && s.flood > 0.13, 0],
  ['an engine runs in a fire', (s) => s.diesel && s.fire > 0.3, 0],
  ['lamps burn without power', (s) => s.ac && none(s), 2],
  ['the main pump turns without power', (s) => s.nPrimary > 0.1 && none(s), 200],
  ['the emergency pump turns without power', (s) => s.nInject > 0.1 && none(s), 60],
  ['the sea pump turns without power', (s) => s.nSea > 0.1 && none(s), 200],
  ['the steam pump runs on empty batteries', (s) => s.nAux > 0.1 && !s.dc, 60],
  ['the emergency pump runs with nothing to pump', (s) => s.nInject > 0.3 && s.tank < 0.02 && s.sump < 0.1, 60],
  [
    'water flows from an empty pool',
    (s) => (s.qPool > 0.02 && s.pool < 0.03) || (s.qDrain > 0.02 && s.pool < 0.005 && s.sump < 0.5),
    60,
  ],
  ['the pool boils cold or empty', (s) => s.poolBoil > 0.05 && (s.tPool < 92 || s.pool < 0.02), 30],
  ['roof water runs from an empty tank', (s) => s.qFilm > 0.02 && s.roofTank < 0.005, 60],
  ['a dry boiler gives steam', (s) => (s.qSteam > 0.05 || s.qSky > 0.02) && s.sgLevel < 0.01, 30],
  ['an empty reactor boils', (s) => (s.boil > 0.1 || s.qPrimary > 0.02) && s.level < 0.02, 60],
  ['electricity after the stop', (s) => s.mwe > 1 && s.scrammed, 5],
  ['the reaction goes on with the rods in', (s) => s.fission > 0.12 && s.rods > 0.9 && s.explosionT < 0, 20],
  [
    '"running", but no pump turns',
    (s, c) => source(s, c.right, c.off)[0] === 'running' && Math.max(s.nPrimary, s.nInject, s.nFeed) < 0.04,
    30,
  ],
  [
    '"at work", but no water moves',
    (s, c) => c.own && source(s, true, false)[0] === 'at work' && s.qPool < 0.004 && s.qDrain < 0.004,
    60,
  ],
  [
    '"boiler water only", but the pool cools',
    (s, c) => c.own && source(s, true, false)[0] === 'boiler water only' && s.qPool > 0.05,
    30,
  ],
  ['heat "to the sea", but no sea water moves', (s, c) => sink(s, c.right, c.off)[0] === 'the sea' && s.qSea < 0.05, 60],
  ['heat "to the pool", but none arrives', (s, c) => sink(s, c.right, c.off)[0] === 'the pool' && s.qPool < 0.004, 30],
  ['heat "to the sky", but the boiler is dry', (s, c) => /sky/.test(sink(s, c.right, c.off)[0]) && s.sgLevel < 0.02, 60],
  [
    'a countdown before anything has gone wrong',
    (s, c) => c.t < c.first && /bare/.test(left(s, c.bare, c.t, c.right, c.off)[0]),
    0,
  ],
];

const want = process.argv.slice(2);
let bad = 0,
  asked = 0;
const T = [];
for (let t = 0; t <= 259200; t += t < 400 ? 2 : t < 5000 ? 15 : 300) T.push(t);
for (const sc of SCENARIOS)
  for (const off of sc.id === 'normal' ? [false] : [false, true]) {
    if (want.length && !want.includes(sc.id)) continue;
    const r = simulate(sc.id, { disablePassive: off }),
      first = sc.timeline.length ? sc.timeline[0].t : 1e12,
      since = {},
      told = {};
    for (const t of T) {
      if (t > r.duration) break;
      const q = r.sample(t);
      for (const k of ['active', 'passive'])
        for (const [what, is, may] of RULES) {
          const id = k + what;
          asked++;
          if (!is(q[k], { t, off, first, right: k === 'passive', own: k === 'passive' && !off, bare: r.bare[k] }))
            delete since[id];
          else if (t - (since[id] ??= t) >= may && !told[id]) {
            told[id] = 1;
            bad++;
            console.log(`FAIL ${sc.id}${off ? ', passive safety off' : ''}, ${k}: ${what}, from ${since[id]} s`);
          }
        }
    }
  }
console.log(bad ? `${bad} impossible things` : `nothing impossible in ${asked} looks`);
process.exit(bad ? 1 : 0);
