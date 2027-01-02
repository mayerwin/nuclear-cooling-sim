// ---------------------------------------------------------------------------
// scenarios.js: what goes wrong, and when. A scenario only turns things off,
// breaks them or moves a valve; what follows is worked out by model.js.
//
// timeline: act(t, who, change, id, kind, text)
//   who    'both' | 'active' | 'passive'
//   change (plant) => void, applied once at t seconds
//   text   one sentence for the diary, or { active, passive, off } when the two
//          stations see it differently (off: passive safety switched off)
// chapters: at is a time in seconds, or [unit, event id] of the finished run,
//   or 'end'. Used when the run is the plain scenario; a run that the visitor
//   has changed gets chapters written from what really happened (run.js).
// ---------------------------------------------------------------------------
import { scram, breakPipe } from './model.js';

const act = (t, who, change, id, kind, text) => ({ t, who, change, id, kind, text });
// off: what the right station says instead when its passive safety is switched off
const page = (at, title, active, passive, off = passive) => ({ at, title, active, passive, off });

// one sentence for both stations; off: when the passive safety is switched off
// play: a small run of its own that the picture shows while the sentence is read, so the tour can act
const step = (at, look, title, one, off, play) => ({ at, title, one, off, look, play, active: '', passive: '' });
// how every accident opens: what to expect, in one breath
const calm = (next) => step(0, 'day', 'A normal day', 'Both stations run at full power. ' + next);

export const SCENARIOS = [
  {
    id: 'normal',
    title: 'A normal day',
    year: null,
    place: 'Two stations by the sea',
    hook: 'Two nuclear stations at full power. Look around, then break something.',
    lesson: 'Even after the off switch, nuclear fuel keeps making heat. Cooling must never stop.',
    site: {},
    timeline: [],
    chapters: [
      step(0, 'day', 'A normal day', 'Two nuclear stations by the sea. Both make electricity in the same way. Here is how.'),
      step(
        9,
        'bench',
        'One flame, one loop',
        'Warm water is lighter, so it climbs. The radiator cools it, and it sinks back to the flame. A nuclear station is this loop, built very large.',
      ),
      step(
        24,
        'heat',
        'The fuel is the flame',
        'A neutron splits an atom of uranium. That gives heat, and new neutrons, which split the next atoms. This is the chain reaction.',
      ),
      step(
        33,
        'carry',
        'Water carries it away',
        'A pump pushes the hot water to the boiler, where it turns other water into steam. Then it comes back for more.',
      ),
      step(44, 'power', 'Steam makes electricity', 'The steam spins a turbine, and the turbine turns a generator.'),
      step(
        52,
        'line',
        'Power for homes far away',
        'The current leaves over the power line. Some of it stays, because the station’s own pumps live on it.',
      ),
      step(
        60,
        'sink',
        'The sea takes the rest',
        'Cold sea water turns the used steam back into water, and the circle starts again.',
      ),
      step(
        69,
        'decay',
        'Heat you cannot switch off',
        'Control rods fall between the fuel rods and swallow the neutrons, so no more atoms split. But the pieces go on giving off heat for days.',
        undefined,
        { run: 'stop', who: 'active', at: 0, rate: 1 },
      ),
      step(
        81,
        'needs',
        'Active: it needs power',
        'Pumps move its water, and its spare water lies low. When the power lines fail, diesel engines in the basement must take over.',
        undefined,
        { run: 'cut', who: 'active', at: 0, rate: 1.7 },
      ),
      step(
        93,
        'waits',
        'Passive: it needs gravity',
        'Its cold water waits high above the reactor. When the power fails, a valve opens by itself. Hot water rises, cool water sinks. No pump.',
        'Its passive safety is switched off, so this station now needs pumps just the same.',
        { run: 'cut', who: 'passive', at: 0, rate: 1 },
      ),
      step(
        105,
        'drop',
        'Follow one drop',
        'The fuel makes it hot and light, so it rises. The pool cools it, and it sinks again. Nothing pushes it.',
        'Its passive safety is switched off, so no drop goes round by itself.',
        { run: 'cut', who: 'passive', at: 40, rate: 1 },
      ),
      step(
        121,
        'shell',
        'The water comes back',
        'After hours the pool boils. Its steam turns to water on the steel shell, and a gutter leads it back in. Roof water and air cool the shell.',
        'Without its pool, roof water and air draught, nothing here cools the fuel when the pumps stop.',
        { run: 'boil', who: 'passive', at: 20000, rate: 20 },
      ),
      step(
        133,
        'yours',
        'Now break something',
        'Cut the power, send a wave, burst a pipe. The chain at the top shows what fails, and what fails next.',
      ),
    ],
  },

  {
    id: 'blackout',
    title: 'Total blackout',
    year: null,
    place: 'Any station, any night',
    hook: 'The power lines fail and the backup engines will not start. Who keeps the fuel cool?',
    lesson: 'Pumps need power. Gravity, boiling and rain do not, and they never run flat.',
    site: {},
    timeline: [
      act(
        10,
        'both',
        (p) => {
          p.grid = 0;
        },
        'gridLost',
        'crit',
        'Every power line to the station goes dead.',
      ),
      act(
        14,
        'active',
        (p) => {
          p.dieselOk = false;
        },
        'dieselFail',
        'crit',
        'The backup diesel engines do not start. The big pumps have no power.',
      ),
    ],
    chapters: [
      calm('In a moment every power line goes dead.'),
      page(
        10,
        'The lights go out',
        'The backup engines fail too, so every electric pump slows to a stop.',
        'With no power, valves spring open and hot water climbs to the pool.',
      ),
      page(
        600,
        'One pump left',
        'A pump driven by the reactor’s own steam still works, but it needs batteries.',
        'Hot water rises, cold water sinks. That alone carries the heat to the pool.',
      ),
      page(
        ['passive', 'poolBoil'],
        'The pool boils',
        'The backup pump still runs, but its batteries drain hour by hour.',
        'This is the plan: steam cools on the steel shell and runs back as water.',
      ),
      page(
        ['active', 'batteryDead'],
        'Batteries run flat',
        'The last pump stops, so the boiler will dry out and stop cooling.',
        'Its batteries are not needed. Gravity never runs flat.',
      ),
      page(
        ['active', 'low'],
        'The water boils away',
        'Nothing refills the reactor. Its water boils off until the fuel sticks out.',
        'The pool takes the heat, so the water in this reactor stays.',
      ),
      page(
        ['active', 'melt'],
        'Meltdown',
        'The water has boiled away. Bare fuel burns in steam and melts.',
        'The fuel is still deep under water, because the pool still takes its heat.',
      ),
      page(
        ['active', 'explosion'],
        'The roof blows off',
        'Hydrogen made by the burning fuel leaked under the roof and exploded.',
        'The fuel was never bare, so there is no hydrogen to explode.',
      ),
      page(
        'end',
        'Three days later',
        'The core has melted and radioactive dust drifts over the land.',
        'Nothing escaped. Soon the roof tank needs a refill from a hose.',
      ),
    ],
  },

  {
    id: 'tsunami',
    title: 'The great wave',
    year: 2011,
    place: 'Fukushima, Japan',
    hook: 'An earthquake cuts the power lines. Fifty minutes later a 14 metre wave arrives.',
    lesson: 'Backups in the same basement fail together. Fukushima lost its pumps, then three reactors.',
    site: { clock: 0.615, quake: [{ t: 10, dur: 120, amp: 0.9 }], wave: { arrive: 3010, height: 14 } },
    timeline: [
      act(
        10,
        'both',
        (p) => {
          p.grid = 0;
        },
        'quake',
        'crit',
        'A huge earthquake shakes the coast and cuts the power lines.',
      ),
      act(
        3018,
        'both',
        (p) => {
          p.floodTarget = 1;
          p.siteOpen = false;
        },
        'flood',
        'crit',
        'The wave pours over the sea wall and into the basements.',
      ),
    ],
    chapters: [
      calm('In a moment the ground will shake.'),
      page(
        10,
        'The earthquake',
        'The reactor stops, the power lines fall and diesel engines take over.',
        'The reactor stops, valves spring open and the pool starts to cool it.',
      ),
      page(
        2960,
        'The wave is coming',
        'The engines in the basement still drive the pumps.',
        'The pool is cooling the reactor. No engine is running.',
      ),
      page(
        3018,
        'The engines drown',
        'Sea water drowns the engines, then the batteries. Soon every pump stops.',
        'The basement floods here too, but nothing down there does the cooling.',
      ),
      page(
        ['active', 'boilerDry'],
        'The boiler runs dry',
        'No pump fills the boiler, so the reactor now boils off its own water.',
        'The pool grows hot, but it can take heat for days by boiling.',
      ),
      page(
        ['active', 'low'],
        'The water boils away',
        'Nothing refills the reactor. Its water boils off until the fuel sticks out.',
        'This reactor stays full. The pool boils in its place.',
      ),
      page(
        ['active', 'melt'],
        'Meltdown',
        'The fuel is bare. Its metal skin burns in steam, and it melts.',
        'The pool boils, and its steam turns back to water on the cool steel shell.',
      ),
      page(
        ['active', 'breach'],
        'Through the bottom',
        'The molten fuel burns a hole in the reactor and drops to the floor.',
        'The fuel is whole, covered by water, and cooling down.',
      ),
      page(
        ['active', 'explosion'],
        'The roof blows off',
        'Hydrogen from the burnt fuel leaked under the roof and exploded.',
        'No bare fuel, so no hydrogen. Outside air carries the heat away.',
      ),
      page(
        'end',
        'Three days later',
        'As in Japan in 2011, a whole region has to leave home.',
        'Everyone nearby can stay at home. Nothing escaped.',
      ),
    ],
  },

  {
    id: 'pipebreak',
    title: 'The big pipe bursts',
    year: null,
    place: 'A pipe as wide as a car wheel',
    hook: 'The largest pipe tears open and the reactor empties in seconds. Can water win the race?',
    lesson: 'Refilling takes a minute. Keeping it filled for days is the hard part for pumps.',
    site: {},
    setup: (p) => {
      p.debris = true;
    },
    timeline: [
      act(10, 'both', (p) => {
        breakPipe(p, 'coldleg');
      }),
      act(
        11,
        'both',
        (p) => {
          p.grid = 0;
        },
        'gridLost',
        'warn',
        'At the same moment the power lines fail.',
      ),
    ],
    chapters: [
      calm('In a moment their largest pipe tears open.'),
      page(
        10,
        'The pipe tears open',
        'Water flashes to steam and roars out. The fuel is bare in seconds.',
        'The same break, the same danger. The fuel is bare here too.',
      ),
      page(
        ['active', 'covered'],
        'Water wins the race',
        'Pressurised tanks and diesel-powered pumps cover the fuel in about a minute.',
        'Pressurised tanks and the falling pool cover the fuel in about a minute.',
      ),
      page(
        ['active', 'recirc'],
        'Drinking from the floor',
        'The tank is empty, so the pumps suck up the water spilled on the floor.',
        'Steam turns to water on the steel shell and runs back by itself.',
      ),
      page(
        ['active', 'clog'],
        'The drains clog',
        'Torn insulation blocks the floor drains, so the pumps choke and stop.',
        'There is no pump to choke. Falling water needs no suction.',
      ),
      page(
        ['active', 'melt'],
        'Meltdown',
        'Without new water the reactor boils dry and the fuel melts.',
        'Rain from the steel shell keeps the fuel covered.',
      ),
      page(
        ['active', 'burn'],
        'Hydrogen burns',
        'Hydrogen burns inside the building. This time the thick walls hold.',
        'The fuel was bare for less than a minute, so it made almost no hydrogen.',
      ),
      page(
        'end',
        'Three days later',
        'The core has melted, but the building kept nearly everything inside.',
        'The outside air takes the heat, and the fuel is under water.',
      ),
    ],
  },

  {
    id: 'stuckvalve',
    title: 'The stuck valve',
    year: 1979,
    place: 'Three Mile Island, USA',
    hook: 'A small valve sticks open and the gauges mislead the crew. Before breakfast, the fuel melts.',
    lesson: 'People can be fooled at 4 in the morning. A strong building kept the damage inside.',
    site: { clock: 0.167 },
    timeline: [
      act(
        10,
        'both',
        (p) => {
          p.feedOk = false;
          p.auxOk = false;
          p.steamPumpOk = false;
          p.crew = false;
          scram(p);
        },
        'feedLost',
        'warn',
        'The pumps that fill the boiler stop. The spare ones are shut off by mistake.',
      ),
      act(
        22,
        'both',
        (p) => {
          p.reliefStuck = 0.0024;
        },
        'stuck',
        'crit',
        'A relief valve opens and sticks. Hot water escapes, and nobody notices.',
      ),
      act(
        288,
        'active',
        (p) => {
          p.injThrottle = 0.28;
        },
        'throttle',
        'crit',
        'The gauges mislead the crew. They turn the emergency water down.',
      ),
      act(
        490,
        'active',
        (p) => {
          p.auxOk = true;
        },
        'auxBack',
        'info',
        'The crew finds the shut valves and fills the boiler again.',
      ),
      act(
        6000,
        'active',
        (p) => {
          p.rcpOn = false;
        },
        'pumpsOff',
        'warn',
        'The main pumps shake badly on the steamy water. The crew stops them.',
      ),
      act(
        8530,
        'both',
        (p) => {
          p.reliefStuck = 0;
        },
        'valveShut',
        'good',
        'Someone finally closes the leak with a second valve.',
      ),
      act(
        9700,
        'active',
        (p) => {
          p.injThrottle = 1;
          p.crew = true;
          p.bleed = true;
        },
        'refillCore',
        'good',
        'The crew turns the emergency water back up.',
      ),
    ],
    chapters: [
      calm('In a moment the pumps that fill the boilers stop.'),
      page(
        10,
        'A valve sticks open',
        'Pressure jumps, a valve opens and sticks. Water leaks out, but a lamp suggests it is closed.',
        'The same valve sticks. Low pressure opens the way to the pool.',
      ),
      page(
        288,
        'An honest mistake',
        'The gauges say the reactor is too full, so the crew turns the water down.',
        'Nobody has to decide. The pool and the pressurised tanks act by themselves.',
      ),
      page(
        ['active', 'low'],
        'The water leaks away',
        'More water leaks out than comes in, and no gauge shows how little is left.',
        'Pressurised tanks replace what leaks out, so the water here stays.',
      ),
      page(
        ['active', 'uncover'],
        'The fuel is bare',
        'After nearly two hours of leaking, water drops below the top of the fuel.',
        'Pressurised tanks replaced the lost water, so the fuel stays covered.',
      ),
      page(
        ['active', 'melt'],
        'The fuel melts',
        'Bare fuel burns in the steam, and the top of the core melts.',
        'The pool takes the heat, valve or no valve.',
      ),
      page(
        9700,
        'Water at last',
        'The crew turns the water back on, just before it melts through.',
        'The leak is closed, and the pool goes on cooling.',
      ),
      page(
        ['active', 'burn'],
        'A thump inside',
        'Hydrogen burns inside the building, but its thick walls hold.',
        'The fuel was never bare, so there is no hydrogen.',
      ),
      page(
        'end',
        'Three days later',
        'The core is ruined, but the walls kept nearly everything in.',
        'The reactor can be repaired and used again.',
      ),
    ],
  },

  {
    id: 'quake',
    title: 'The cracked pool',
    year: 2007,
    place: 'Kashiwazaki, Japan, but far stronger',
    hook: 'A giant earthquake breaks the backups of one station and cracks the pool of the other.',
    lesson: 'Damage costs the passive station most of its margin, but gravity still finds a way.',
    site: { clock: 0.426, quake: [{ t: 10, dur: 90, amp: 1 }] },
    timeline: [
      act(
        10,
        'both',
        (p) => {
          p.grid = 0;
          p.siteOpen = false;
        },
        'quake',
        'crit',
        'A giant earthquake hits. The power lines and the roads are gone.',
      ),
      act(
        16,
        'passive',
        (p) => {
          p.poolCrack = 1;
        },
        'poolCrack',
        'crit',
        'The pool above the reactor cracks. Its water runs onto the floor.',
      ),
      act(
        19,
        'active',
        (p) => {
          p.dieselOk = false;
          p.seaOk = false;
          p.battery = 0.5;
        },
        'dieselFail',
        'crit',
        'The diesel engines and the sea water pipe are wrecked. Half the batteries too.',
      ),
    ],
    chapters: [
      calm('In a moment a giant earthquake hits.'),
      page(
        10,
        'The ground shakes',
        'The quake wrecks the engines, so only a steam-driven pump is left.',
        'The pool cracks, and the water it needs pours onto the floor.',
      ),
      page(
        1200,
        'Counting what is left',
        'The steam-driven pump works, but half its batteries are broken.',
        'The pool is draining, but what is left still takes the heat.',
      ),
      page(
        ['active', 'batteryDead'],
        'Batteries run flat',
        'The last pump stops, so nothing fills the boiler any more.',
        'The pool is now too low to cool well, so the reactor slowly heats up.',
      ),
      page(
        ['passive', 'reliefOpen'],
        'The last resort',
        'The boiler is empty, so the reactor starts to boil off its own water.',
        'Valves let the pressure out, so the last of the pool can fall in.',
      ),
      page(
        ['active', 'low'],
        'The water boils away',
        'Nothing refills the reactor. Its water boils off until the fuel sticks out.',
        'The last of the pool has fallen in. It is just enough to cover the fuel.',
      ),
      page(
        ['active', 'melt'],
        'Meltdown',
        'The reactor has boiled dry, so the bare fuel melts.',
        'The last of the pool has fallen in, and steam keeps running back as water.',
      ),
      page(
        ['active', 'explosion'],
        'The roof blows off',
        'Hydrogen from the burnt fuel leaked under the roof and exploded.',
        'Steam cools on the steel shell and runs back in, again and again.',
      ),
      page(
        'end',
        'Three days later',
        'The core has melted, and radioactive dust has escaped.',
        'It held, but the damage used up much of its safety margin.',
      ),
    ],
  },

  {
    id: 'runaway',
    title: 'The runaway reactor',
    year: 1986,
    place: 'Chernobyl, Ukraine',
    hook: 'A night test goes wrong. The active station is now a Soviet RBMK, a different kind of reactor.',
    lesson: 'This was a design flaw, not lost cooling. In the other reactors here, losing water stops the reaction.',
    note: 'The active station stands in for a Soviet RBMK reactor. It had graphite, no strong building, and is a different kind from all the other stories.',
    site: { clock: 0.058 },
    reactor: 'rbmk',
    power: 0.07,
    timeline: [
      act(
        10,
        'both',
        (p) => {
          p.flowGoal = 0.72;
          p.rcpOn = false;
        },
        'test',
        'info',
        'The test begins. The crew lets the pumps slow down.',
      ),
      act(
        46,
        'both',
        (p) => {
          scram(p);
        },
        'button',
        'warn',
        'The crew presses the emergency stop button.',
      ),
      // the test is over: where there is still a reactor its pumps are switched back on
      act(75, 'passive', (p) => {
        p.rcpOn = true;
      }),
    ],
    chapters: [
      page(
        0,
        'The night test',
        'This is a Soviet RBMK, a different kind of reactor, running at low power.',
        'The modern station runs the same test at the same low power.',
      ),
      page(
        10,
        'The pumps slow down',
        'Less water means more steam, and in this design steam speeds it up.',
        'Less water makes this reaction weaker. The reactor calms itself.',
      ),
      page(
        38,
        'The emergency button',
        'The crew hits the stop button, but the tips of the rods first add power.',
        'The same button. The rods fall in three seconds, and the reaction stops.',
      ),
      page(
        ['active', 'explosion'],
        'The reactor explodes',
        'Power leaps to a hundred times normal and bursts the reactor.',
        'Only leftover heat remains, and the pool above the reactor takes it.',
      ),
      page(
        6 * 3600,
        'The fire burns',
        'Burning graphite lifts radioactive dust high into the sky.',
        'The water goes on rising and sinking by itself. Nothing is damaged.',
      ),
      page(
        36 * 3600,
        'The town must leave',
        'The next day, buses take 49,000 people out of the nearest town.',
        'The reactor is cool and quiet, so no one has to go anywhere.',
      ),
      page(
        'end',
        'Three days later',
        'It still burns, and no strong building was there to hold it in.',
        'Nothing escaped. The station could start again.',
      ),
    ],
  },

  {
    id: 'heatsink',
    title: 'The intake is blocked',
    year: 2009,
    place: 'Cruas, France',
    hook: 'Weeds block the cooling water intake. Where can the heat go now?',
    lesson: 'With power and time, both stations cope. One needs trucks of water, the other does not.',
    site: {},
    timeline: [
      act(
        10,
        'both',
        (p) => {
          p.seaOk = false;
        },
        'seaLost',
        'crit',
        'Weeds and storm debris block the water intake. No sea water comes in.',
      ),
    ],
    chapters: [
      calm('In a moment weeds block the cooling water from the sea.'),
      page(
        10,
        'No sea water',
        'The reactor stops. Its heat now has to boil spare water into the sky.',
        'The reactor stops. Its heat now goes to the pool above it.',
      ),
      page(
        ['active', 'hotPumps'],
        'Pumps overheat',
        'Big pumps need sea water to stay cool, so only small ones still run.',
        'The water moves without pumps, because hot water rises.',
      ),
      page(
        ['passive', 'poolBoil'],
        'The pool boils',
        'The spare water tank sinks a little every hour.',
        'Steam from the pool turns back to water on the steel shell.',
      ),
      page(
        24 * 3600,
        'One day later',
        'More than half of the spare water is gone, but the power is still on.',
        'Its water goes round in a circle, so very little is lost.',
      ),
      page(
        ['active', 'refill'],
        'Fire engines arrive',
        'Crews refill the tank by hose, just as it runs low.',
        'No help is needed yet.',
      ),
      page(
        'end',
        'Three days later',
        'Safe, because the power stayed on and people brought water.',
        'Safe, and it hardly needed anyone.',
      ),
    ],
  },

  {
    id: 'fire',
    title: 'The candle',
    year: 1975,
    place: 'Browns Ferry, USA',
    hook: 'A worker looks for air leaks with a candle and burns 1,600 cables.',
    lesson: 'Backups that share one cable room can all fail at once. Quick thinking saved the day.',
    site: {},
    timeline: [
      act(
        10,
        'both',
        (p) => {
          p.fireTarget = 0.9;
        },
        'fire',
        'warn',
        'A candle sets fire to the cables of every backup.',
      ),
      act(
        100,
        'both',
        (p) => {
          p.wiresCut = true;
          p.rcpOn = false;
          p.feedOk = false;
          p.auxOk = false;
          p.injOk = false;
          p.steamPumpOk = false;
          scram(p);
        },
        'wires',
        'crit',
        {
          active: 'The cables burn through. Pumps and gauges stop working, one after another.',
          passive: 'The cables burn through. The valves lose power, and so they spring open.',
          off: 'The cables burn through. Pumps and gauges stop working, one after another.',
        },
      ),
      act(
        7200,
        'active',
        (p) => {
          p.injOk = true;
          p.auxOk = true;
          p.injThrottle = 0.5;
        },
        'improvise',
        'good',
        'The crew gets a small pump running by hand, just in time.',
      ),
      act(
        25200,
        'both',
        (p) => {
          p.fireTarget = 0;
        },
        'fireOut',
        'good',
        'After seven hours the fire is finally put out.',
      ),
    ],
    chapters: [
      calm('In a room full of cables, a worker lights a candle.'),
      page(
        10,
        'A candle and cables',
        'A candle flame sets the cables on fire, and all backups share that room.',
        'The same fire starts in this station.',
      ),
      page(
        100,
        'The controls burn',
        'Without cables, the pumps stop even though there is power.',
        'Without cables, the valves spring open and the pool takes over.',
      ),
      page(
        ['active', 'relief'],
        'Boiling dry',
        'The boiler is empty, so the reactor boils off its own water.',
        'The pool takes the heat, so the fuel stays deep under water.',
      ),
      page(
        ['active', 'improvise'],
        'Saved by hand',
        'The crew starts one pump by hand, with little water left above the fuel.',
        'The crew here can look after the fire, not the reactor.',
      ),
      page(
        25200,
        'The fire is out',
        'The refilled reactor is safe, thanks to clever people.',
        'The pool is boiling, and the steel shell turns the steam back to water.',
      ),
      page('end', 'Three days later', 'Safe, after a very close call.', 'Safe. The burnt cables did not matter for cooling.'),
    ],
  },

  {
    id: 'everything',
    title: 'Everything at once',
    year: null,
    place: 'A deliberately unfair test',
    hook: 'Earthquake, fire, blackout, broken pool and a 16 metre wave. All on one day.',
    lesson: 'Passive is strong, not magic: tear its building open as well, and it melts too. Try it.',
    site: { quake: [{ t: 10, dur: 120, amp: 1 }], wave: { arrive: 900, height: 16 } },
    timeline: [
      act(
        10,
        'both',
        (p) => {
          p.grid = 0;
          p.dieselOk = false;
          p.siteOpen = false;
          p.crew = false;
          p.fireTarget = 1;
        },
        'quake',
        'crit',
        'A giant earthquake cuts the power, wrecks the engines and starts a fire.',
      ),
      act(
        16,
        'passive',
        (p) => {
          p.poolCrack = 1;
          p.crackArea = 0.035;
          p.prhrOk = false;
        },
        'poolCrack',
        'crit',
        'The pool cracks wide open.',
      ),
      act(17, 'passive', () => {}, 'poolSnap', 'crit', 'The pipes of its cooler snap.'),
      act(
        22,
        'both',
        (p) => {
          p.battery = 0;
          p.dcOk = false;
        },
        'batteryFire',
        'crit',
        'The fire takes the batteries. The control room goes dark.',
      ),
      act(
        908,
        'both',
        (p) => {
          p.floodTarget = 1;
        },
        'flood',
        'crit',
        'The wave pours over the sea wall and into the basements.',
      ),
    ],
    chapters: [
      calm('In a moment everything goes wrong at once.'),
      page(
        10,
        'All at once',
        'No power lines, no engines, no batteries: every pump stops for good.',
        'The pool cracks and its cooler breaks off. This station is hurt too.',
      ),
      page(
        850,
        'Then the wave',
        'The sea puts the fire out and fills the basement. There was nothing left to lose down there.',
        'Its cooler is gone, and the cracked pool is draining onto the floor.',
      ),
      page(
        ['active', 'boilerDry'],
        'The boilers run dry',
        'With no pump to fill it, the boiler is empty and cools nothing.',
        'Its boiler is almost empty too, and the reactor heats up.',
      ),
      page(
        ['passive', 'reliefOpen'],
        'The last resort',
        'The reactor boils off its own water, and nothing replaces it.',
        'Valves let the pressure out, so what is left of the pool can fall in.',
      ),
      page(
        ['active', 'low'],
        'The water boils away',
        'Nothing refills the reactor. Its water boils off until the fuel sticks out.',
        'What was left of the pool has fallen in. It is just enough to cover the fuel.',
      ),
      page(
        ['active', 'melt'],
        'Meltdown',
        'The fuel is bare, so it burns in steam and melts.',
        'Steam cools on the steel shell and runs back over the fuel.',
      ),
      page(
        ['active', 'explosion'],
        'The roof blows off',
        'Hydrogen from the burnt fuel leaked under the roof and exploded.',
        'Air outside the steel shell carries the heat away.',
      ),
      page(
        'end',
        'Three days later',
        'The core has melted, and a whole region has to leave.',
        'It held, because its building did. Break that too, and it loses.',
      ),
    ],
  },
];

// What each chapter looks at: names from src/ui/director.js.
const LOOK = {
  blackout: ['day', 'dark', 'steampump', 'rainflat', 'flat', 'bare', 'melt', 'blast', 'end'],
  tsunami: ['day', 'quake', 'wave', 'wave', 'dry', 'bare', 'meltrain', 'melt', 'blast', 'end'],
  pipebreak: ['day', 'burst', 'cover', 'floor', 'clog', 'meltrain', 'thump', 'end'],
  stuckvalve: ['day', 'valve', 'mistake', 'bare', 'bare', 'bare', 'hand', 'thump', 'end'],
  quake: ['day', 'crack', 'steampump', 'flat', 'resort', 'bare', 'meltrain', 'blast', 'end'],
  runaway: ['day', 'reactor', 'reactor', 'blast', 'end', 'end', 'end'],
  heatsink: ['day', 'seagone', 'wires', 'spend', 'spend', 'hose', 'end'],
  fire: ['day', 'fire', 'wires', 'dry', 'handpump', 'after', 'end'],
  everything: ['day', 'crack', 'wavepool', 'dry', 'resort', 'bare', 'meltrain', 'blast', 'end'],
};
for (const s of SCENARIOS)
  if (LOOK[s.id])
    s.chapters.forEach((c, i) => {
      c.look = LOOK[s.id][i];
    });

// Short runs behind the steps of the tour: nobody picks them, the picture borrows them.
const lines = act(
  2,
  'both',
  (p) => {
    p.grid = 0;
  },
  'gridLost',
  'crit',
  'Every power line to the station goes dead.',
);
const ASIDES = [
  {
    id: 'stop',
    length: 60,
    timeline: [
      act(
        2.5,
        'both',
        (p) => {
          scram(p);
        },
        'button',
        'warn',
        'The crew presses the stop button.',
      ),
    ],
  },
  { id: 'cut', length: 90, timeline: [lines] },
  { id: 'boil', length: 30000, timeline: [lines] },
].map((s) => ({ ...s, title: s.id, site: {}, chapters: [step(0, 'day', s.id, s.id)] }));

export const scenarioById = (id) => SCENARIOS.find((s) => s.id === id) || ASIDES.find((s) => s.id === id);
