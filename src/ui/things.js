// Everything that can be asked about: what it is, what it does right now, and how long it lasts.
import { temp, flood, failed } from './labels.js';
const pct = (x) => Math.round(Math.max(0, Math.min(1, x)) * 100) + '%';
const turning = (n, off) => (n > 0.92 ? 'Running.' : n > 0.03 ? 'Slowing down.' : 'Stopped. ' + off);
const live = (s) => (s.ac ? 'It has power.' : 'It has no power.');

const pushed = (s) =>
  s.qPress > 0.004
    ? 'It pushes its water in.'
    : s.press > 0.97
      ? 'Full. It waits.'
      : s.press > 0.03
        ? pct(s.press) + ' left.'
        : 'Empty. It has done its work.';
const GUIDE =
  'A thin wall in the gap between steel and concrete. Outside air has to go down behind it to the very bottom, and then up along the hot steel, so all of the steel is cooled and not only its top.';

/** What can be broken among them. */
export const PART = { 'Diesel engines': 'diesel', Batteries: 'battery' };

// [name, station, box on the cut, what it is, what it does now, the view to see it closer]
export const THINGS = [
  [
    'Drying plates',
    'ap',
    [56.4, 30.6, 63.6, 33.3],
    'They catch the last drops in the steam, so that only dry steam reaches the turbine.',
    (s) => (s.qSteam > 0.02 ? 'Steam passes.' : 'Hardly any steam comes.'),
    'reactor',
  ],
  [
    'Crane',
    'ap',
    [54, 38.8, 88, 42.4],
    'Lifts the lid and the fuel when the reactor is opened, about every 18 months.',
    (s, kind) => (kind === 'active' && s.explosionT >= 0 ? 'Fallen, with the roof.' : 'Parked.'),
    'reactor',
  ],
  [
    'Steam vent',
    'ap',
    [46.1, 24.6, 47.7, 30.2],
    'When no sea water comes to turn the boiler’s steam back into water, the steam leaves here, over the roof. It is clean, because it never touched the fuel. But every puff is water that the boiler has to get back.',
    (s) => (s.qSky > 0.0005 ? 'It lets steam out.' : 'It is shut.'),
    'power',
  ],
  [
    'Steam pump',
    'a',
    [43.4, 11.2, 46.1, 21.2],
    'It needs no power line. Steam from the boiler blows through the wheel above. The screw below sits on the same shaft, and lifts spare water to the boiler. But its valve lives on the batteries.',
    (s) => (s.nAux > 0.05 ? 'Running.' : s.ac || s.dc ? 'Waiting.' : 'Stopped, because the batteries are gone.'),
    'engine',
  ],
  [
    'Floor drain',
    'a',
    [82.7, -5.8, 85.4, -3.95],
    'When the spare tank is empty, the emergency pump drinks the spilled water from here. After a big break, torn insulation can block its grid.',
    (s) => (s.sump < 0.03 ? 'Dry.' : failed(s) ? 'Clogged.' : 'Under water.'),
    'reactor',
  ],
  [
    'Hose connection',
    'a',
    [87.9, 6, 94.6, 8.1],
    'A fire engine can couple its hose here and fill the spare tank from outside.',
    (s) => (s.hose > 0 ? 'In use.' : 'Not in use.'),
    'hose',
  ],
  [
    'Vent of the building',
    'a',
    [92.6, 30, 95, 35],
    'The last way out when the pressure in the building gets too high. Opening it saves the walls, but it lets radioactive steam out.',
    (s) => (s.qVent > 0.01 ? 'It lets steam out.' : 'It is shut.'),
    'reactor',
  ],
  [
    'Cables',
    'ap',
    [29, -3.4, 43, -1.4],
    'The cables of all pumps and gauges run through this one room. When they burn, power no longer reaches the machines.',
    (s) => (s.fire > 0.05 ? 'On fire.' : 'Not burning.'),
    'backup',
  ],
  [
    'Relief valve',
    'ap',
    [76.2, 19.6, 78.2, 25.4],
    'Lets steam out when the pressure climbs too high, and should then shut by itself. At Three Mile Island in 1979 it stayed open for two hours.',
    (s) => (s.valveRelief > 0.04 ? 'Open. Water escapes as steam.' : 'Shut.'),
    'reactor',
  ],
  [
    'Control rods',
    'ap',
    [71.6, 13.6, 77.2, 29],
    'They drop between the fuel rods and stop the chain reaction in about two seconds. They cannot stop the heat that is left in the fuel.',
    (s) => (s.rods > 0.5 ? 'In. The chain reaction has stopped.' : 'Out. The chain reaction runs.'),
    'core',
  ],
  [
    'Fuel',
    'ap',
    [71.4, 4, 77.6, 12.6],
    'Metal rods filled with uranium. After the stop they still give off 6% of their full heat, then 1.5% an hour later and 0.4% after three days. Water has to carry that away all the time.',
    (s) => (s.melt > 0.01 ? 'Melted.' : temp(s.tClad) + (s.level > 0.52 ? ', under water.' : ', out of the water.')),
    'core',
  ],
  [
    'Reactor',
    'ap',
    [69.6, 0.8, 79.4, 21.6],
    'A steel pot with walls as thick as a hand is long. Water flows in at the side, sinks, and rises through the hot fuel.',
    (s) => (s.level > 0.985 ? 'Full of water.' : pct(s.level) + ' full. The fuel ends at 52%.'),
    'core',
  ],
  [
    'Boiler',
    'ap',
    [55.4, 11.5, 64.6, 36],
    'Hot reactor water runs through thin tubes and boils other water around them. The two waters never mix.',
    (s) => (s.sgLevel > 0.45 ? 'Full enough.' : s.sgLevel > 0.06 ? 'Drying out.' : 'Dry: it cools nothing now.'),
    'reactor',
  ],
  [
    'Main pump',
    'ap',
    [60, 2.6, 69.4, 6],
    'Pushes water round between the reactor and the boiler. It needs as much electricity as a small town.',
    (s) => turning(s.nPrimary, live(s)),
    'reactor',
  ],
  [
    'Generator',
    'ap',
    [16.4, 12.6, 26.6, 21],
    'Turned by the turbine. It feeds homes far away, and the pumps of the station itself.',
    (s) =>
      s.mwe > 1 ? 'Makes electricity for about a million homes.' : 'Makes nothing. The station now needs power from outside.',
    'power',
  ],
  [
    'Turbine',
    'ap',
    [27.6, 11.4, 42, 21.6],
    'Steam rushes through its blades and turns them 25 times a second.',
    (s) => (s.nTurbine > 0.9 ? 'Spinning.' : s.nTurbine > 0.03 ? 'Slowing down.' : 'Stopped, because no steam comes.'),
    'power',
  ],
  [
    'Condenser',
    'ap',
    [26.6, 1, 39.8, 9.8],
    'Cold sea water runs through its tubes and turns the used steam back to water. The two never mix.',
    (s) => (s.qSea > 0.1 ? 'The sea takes the heat.' : 'No sea water comes, so it cools nothing.'),
    'power',
  ],
  [
    'Batteries',
    'ap',
    [29.2, -8, 32.4, -2],
    'They keep gauges, lamps and small valves alive for some hours. They are far too weak for the big pumps.',
    (s, kind) =>
      flood(s)
        ? s.battery > 0.02 && kind === 'passive'
          ? 'Under water, but the others still work.'
          : 'Under water.'
        : s.battery > 0.02
          ? pct(s.battery) + ' left.'
          : 'Flat.',
    'backup',
  ],
  [
    'Diesel engines',
    'p',
    [32.4, -8, 45, -1.4],
    'A small set for lamps and comfort. Nothing that cools this reactor needs them, so the story leaves them off.',
    (s) => (flood(s) ? 'Under water. It changes nothing.' : 'Off.'),
    'backup',
  ],
  [
    'Diesel engines',
    'a',
    [32.4, -8, 45, -1.4],
    'They start by themselves when the power lines fail, and drive the pumps. If they fail too, this station has no big pump left.',
    (s) => (s.diesel ? 'Running.' : flood(s) ? 'Under water.' : s.grid ? 'Ready.' : 'Not running.'),
    'backup',
  ],
  [
    'Sea pump',
    'ap',
    [16.6, -15, 28.2, -10.6],
    'Pushes cold sea water to the condenser.',
    (s) => turning(s.nSea, live(s)),
    'backup',
  ],
  [
    'Spare water',
    'a',
    [85.4, -4, 90.8, 5.4],
    'Water for an emergency. It stands lower than the reactor, so only a pump can bring it in.',
    (s) =>
      s.tank < 0.05
        ? 'Used up.'
        : pct(s.tank) + ' full. ' + (s.nInject > 0.3 ? 'Being pumped in.' : s.ac ? 'Waiting.' : 'Useless without a pump.'),
    'reactor',
  ],
  [
    'Emergency pump',
    'a',
    [77.4, -3.8, 85.4, -1],
    'Lifts the spare water into the reactor. It needs electricity.',
    (s) => (s.nInject > 0.3 ? 'Running.' : failed(s) ? 'It has power, but it does not work.' : s.ac ? 'Ready.' : 'No power.'),
    'reactor',
  ],
  [
    'Water pool',
    'p',
    [81.8, 21.6, 89.4, 33.4],
    '2,100 tonnes of water above the reactor. Hot reactor water rises into it by itself, cools and sinks back. When the pool boils, its steam turns to water on the steel shell, and a gutter leads it back in: it refills itself.',
    (s) =>
      (s.pool < 0.04 ? 'Empty.' : pct(s.pool) + ' full, ' + temp(s.tPool) + '. ') +
      (s.qPool > 0.02 ? 'It takes the heat of the reactor.' : s.pool < 0.04 ? '' : 'It waits. No pump, no power.'),
    'reactor',
  ],
  [
    'Roof tank',
    'p',
    [57.6, 52, 84.4, 58.6],
    '2,900 tonnes of water that run slowly down the outside of the steel shell and carry its heat into the air. Slowly is enough: the leftover heat is small. The tank lasts three days, then a fire hose refills it.',
    (s) =>
      s.roofTank < 0.03
        ? 'Empty. Air alone cools the shell now, or a hose refills it.'
        : pct(s.roofTank) + ' full. ' + (s.qFilm > 0.02 ? 'Running down the steel.' : 'Waiting for the valve to open.'),
    'roof',
  ],
  [
    'Roof valve',
    'p',
    [64, 48.4, 78, 51.4],
    'Lets the water of the roof tank run onto the steel shell. Compressed air holds it shut. Without power the air escapes, and a spring opens it.',
    (s) => (s.qFilm > 0.01 ? 'Open.' : s.roofTank < 0.02 ? 'Open, but the tank is empty.' : 'Shut.'),
    'roof',
  ],
  [
    'Pressurised tank',
    'a',
    [84.4, 12.6, 89.4, 21.8],
    'Water with compressed gas above it. When a pipe bursts and the reactor loses its pressure, the gas pushes the water in. It needs no pump, but it works only once.',
    pushed,
    'reactor',
  ],
  [
    'Pressurised tank',
    'p',
    [82.9, -2, 87.9, 5.6],
    'Water with compressed gas above it. When a pipe bursts and the reactor loses its pressure, the gas pushes the water in. It needs no pump, but it works only once.',
    pushed,
    'reactor',
  ],
  [
    'Gutter',
    'p',
    [87.4, 32.6, 89.4, 39],
    'Steam turns to water on the cold steel, clings to it and runs down, like the drops on a cold window. The gutter catches it all round the building and leads it back into the pool. Some also drips from the middle of the dome.',
    (s) => (s.qRain > 0.005 ? 'Running.' : 'Dry.'),
    'reactor',
  ],
  [
    'Air guide',
    'p',
    [50.4, 0, 52.4, 41.5],
    GUIDE,
    (s) => (s.qAir > 0.55 ? 'Warm air rises along the steel and pulls fresh air in.' : 'Hardly any draught: the steel is cool.'),
    'roof',
  ],
  [
    'Air guide',
    'p',
    [89.6, 0, 91.6, 41.5],
    GUIDE,
    (s) => (s.qAir > 0.55 ? 'Warm air rises along the steel and pulls fresh air in.' : 'Hardly any draught: the steel is cool.'),
    'roof',
  ],
];
/** The machine that goes by this name in one of the stations. */
export const thingOf = (unit, part) => THINGS.find((t) => PART[t[0]] === part && t[1].includes(unit[0]));
export const thingAt = (unit, u, y) =>
  THINGS.find((t) => t[1].includes(unit[0]) && u > t[2][0] && u < t[2][2] && y > t[2][1] && y < t[2][3]);

/** What a pipe does at this moment, for its card. */
export const pipeNow = {
  hotleg: (s) =>
    s.qPrimary > 0.3 ? 'Pushed by the main pump.' : s.qPrimary > 0.01 ? 'Drifting, without a pump.' : 'Not moving.',
  coldleg: (s) =>
    s.qPrimary > 0.3 ? 'Pushed by the main pump.' : s.qPrimary > 0.01 ? 'Drifting, without a pump.' : 'Not moving.',
  steam: (s) => (s.qSteam > 0.05 ? 'Full of rushing steam.' : 'Quiet.'),
  feed: (s) => (s.qFeed > 0.02 ? 'Flowing to the boiler.' : 'Not moving.'),
  sea: (s) => (s.qSea > 0.1 ? 'Flowing.' : 'Not moving.'),
  pool: (s) =>
    s.qPool > 0.02
      ? 'Open and flowing, with no pump.'
      : 'Full of water behind a shut valve. Without power the valve opens by itself.',
  drain: (s) =>
    s.qDrain > 0.02 ? 'Open: the pool falls in.' : 'Full of water behind a shut valve, for the day the reactor loses its own.',
  inject: (s) =>
    s.nInject > 0.3
      ? s.qInject > 0.002 || s.level > 0.9
        ? 'The emergency pump pushes water in.'
        : 'The emergency pump runs, but the pressure in the reactor is higher than its own.'
      : 'Full of water, waiting for the pump.',
  grid: (s) =>
    s.mwe > 1 && s.grid ? 'It carries the station’s electricity to the homes.' : s.grid ? 'It brings power in.' : 'Dead.',
  containment: (s) => (s.explosionT >= 0 ? 'Blown open.' : s.ctmtOpen > 0.1 ? 'Leaking.' : 'Closed.'),
};
