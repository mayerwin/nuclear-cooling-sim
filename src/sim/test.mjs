// node src/sim/test.mjs            every check, about 20 s on a busy laptop
// node src/sim/test.mjs --table    also prints the table of outcomes
//
// Three kinds of check: the books close (mass, energy), the story matches
// published accidents, and the run object keeps the promises its readers rely on.
import {
  createPlant,
  step,
  advance,
  chooseDt,
  jolt,
  scram,
  breakPipe,
  readout,
  decayFrac,
  psat,
  tsat,
  rhoL,
  rhoG,
  waterIn,
  energyIn,
  FUEL_TOP,
  LERP,
  STEP,
  STATUS,
  PIPES,
} from './model.js';
import { simulate, SCENARIOS, HOURS_72 } from './run.js';

let bad = 0,
  good = 0;
const ok = (cond, what, got = '') => {
  if (cond) good++;
  else {
    bad++;
    console.log('FAIL', what, got);
  }
};
const near = (x, want, tol, what) => ok(Math.abs(x - want) <= tol, what, `got ${x}, wanted ${want} within ${tol}`);
const between = (x, a, b, what) => ok(x !== null && x >= a && x <= b, what, `got ${x}, wanted ${a} to ${b}`);
const H = 3600,
  M = 60;
const seen = (r, unit, id) => {
  const e = r.events.find((x) => x.id === id && (x.unit === unit || x.unit === 'both'));
  return e ? e.t : null;
};

// ---- 1. water, steam and decay heat against tables --------------------------------
near(psat(100), 0.1014, 0.0005, 'water boils at 100 C at sea level');
near(tsat(15.5), 344.8, 0.5, 'boiling point at 15.5 MPa');
near(tsat(7.0), 285.8, 0.5, 'boiling point at 7 MPa');
near(rhoL(100), 958, 2, 'density of water at 100 C');
near(rhoG(285), 36.5, 1.5, 'density of steam at 285 C');
between(decayFrac(1), 0.06, 0.068, 'decay heat after 1 s, about 6.5 percent');
between(decayFrac(H), 0.013, 0.016, 'decay heat after 1 h, about 1.5 percent');
between(decayFrac(86400), 0.004, 0.006, 'decay heat after 1 day, about 0.5 percent');

// ---- 2. the books: every kilogram and joule accounted for ---------------------------
for (const [name, kind, act] of [
  [
    'active blackout to explosion',
    'active',
    (p) => {
      p.grid = 0;
      p.dieselOk = false;
    },
  ],
  [
    'passive blackout',
    'passive',
    (p) => {
      p.grid = 0;
    },
  ],
  [
    'active main pipe break',
    'active',
    (p) => {
      breakPipe(p, 'coldleg');
    },
  ],
  [
    'passive main pipe break',
    'passive',
    (p) => {
      breakPipe(p, 'hotleg');
      p.grid = 0;
    },
  ],
  [
    'passive torn building and drained pool',
    'passive',
    (p) => {
      p.grid = 0;
      breakPipe(p, 'containment');
      breakPipe(p, 'drain');
    },
  ],
]) {
  const p = createPlant(kind),
    w0 = waterIn(p),
    e0 = energyIn(p);
  jolt(p);
  act(p);
  step(p, HOURS_72);
  const dw = waterIn(p) - w0 - p.mExt,
    de = (energyIn(p) - e0 - p.eNuc - p.eChem - p.eExt) / p.eNuc;
  ok(Math.abs(dw) < 1, `water balance closes within 1 kg: ${name}`, dw);
  ok(Math.abs(de) < 1e-5, `energy balance closes within 0.001 percent: ${name}`, de);
}

// ---- 3. steady power, coast-down, natural circulation --------------------------------
{
  const p = createPlant('active'),
    o = {};
  step(p, 3000);
  readout(p, o);
  near(o.power, 1, 0.001, 'full power holds');
  near(o.mwe, 1120, 1, 'electricity at full power');
  near(o.sgLevel, 0.66, 0.001, 'boiler level at power');
  // let the equations themselves run at full power: they must stay where they are
  jolt(p);
  step(p, 600);
  readout(p, o);
  near(o.power, 1, 0.02, 'full power is a balance of the equations');
  near(o.pVessel, 15.5, 0.4, 'pressure holds at power');
  near(p.tW, 308, 3, 'water temperature holds at power');
  const q = createPlant('active');
  jolt(q);
  q.grid = 0;
  q.dieselOk = false;
  step(q, 60);
  readout(q, o);
  between(o.nPrimary, 0.1, 0.35, 'heavy pump wheels still turn after a minute');
  step(q, 540);
  readout(q, o);
  ok(o.nPrimary < 0.02, 'and stand still after ten', o.nPrimary);
  between(o.qPrimary, 0.02, 0.06, 'natural circulation is a few percent of pumped flow');
  between(o.fission, 0, 1e-3, 'the chain reaction has stopped');
}

// ---- 4. the scenarios against what is known ---------------------------------------------
const cold = performance.now();
simulate('blackout');
const coldMs = performance.now() - cold;
const runs = {};
for (const s of SCENARIOS) runs[s.id] = simulate(s.id);
const off = {};
for (const s of SCENARIOS) if (s.id !== 'normal') off[s.id] = simulate(s.id, { disablePassive: true });
const torn = simulate('everything', { breaks: [{ t: 20, unit: 'passive', pipe: 'containment' }] });
const V = (r, u) => r.verdict[u];
{
  const r = runs.blackout,
    a = V(r, 'active'),
    p = V(r, 'passive');
  between(seen(r, 'active', 'batteryDead'), 7.5 * H, 8.5 * H, 'blackout: batteries last about 8 h');
  const chain = ['batteryDead', 'boilerDry', 'uncover', 'oxid', 'melt', 'breach', 'vent', 'explosion'].map((id) =>
    seen(r, 'active', id),
  );
  ok(
    chain.every((t, i) => t !== null && (i === 0 || t >= chain[i - 1])),
    'blackout: battery, dry boiler, bare fuel, hydrogen, melt, breach, vent, explosion in that order',
    chain,
  );
  ok(a.outcome === 'released' && a.ines === 7, 'blackout: active plant releases', a.outcome);
  ok(p.outcome === 'safe' && p.releasedPBq < 1e-6, 'blackout: passive plant is safe', p.outcome);
  ok(seen(r, 'passive', 'poolOpen') - 10 < 60, 'passive: the pool loop starts in under a minute');
  ok(r.sample(70).passive.qPool > 0.3, 'passive: and flows', r.sample(70).passive.qPool);
  between(seen(r, 'passive', 'poolBoil'), 2 * H, 6 * H, 'passive: the pool boils after a few hours');
  ok(
    r.sample(71 * H).passive.roofTank > 0 && r.sample(72 * H).passive.roofTank < 0.03,
    'passive: the roof tank lasts 72 h',
    r.sample(72 * H).passive.roofTank,
  );
  ok(
    r.sample(20 * H).passive.qRain > 0 && r.sample(72 * H).passive.pool > 0.8,
    'passive: steam rains back into the pool',
    r.sample(72 * H).passive.pool,
  );
}
{
  const r = runs.tsunami,
    a = V(r, 'active');
  ok(seen(r, 'active', 'dieselStart') < 30, 'tsunami: diesels start first');
  between(seen(r, 'active', 'dieselDrown'), 50 * M, 52 * M, 'tsunami: and drown 50 minutes later');
  between(a.tExplosion, 20 * H, 28 * H, 'Fukushima: hydrogen explosion near 24 h');
  between(a.releasedPBq, 6, 20, 'Fukushima: 6 to 20 PBq of caesium-137');
  between(a.evacuated, 1e5, 2e5, 'Fukushima: about 150,000 people');
  ok(V(r, 'passive').outcome === 'safe', 'tsunami: passive plant is safe');
}
{
  const r = runs.stuckvalve,
    a = V(r, 'active');
  between(a.tUncovered, 90 * M, 115 * M, 'Three Mile Island: fuel bare near 100 minutes');
  between(a.tMelt, 115 * M, 150 * M, 'Three Mile Island: melting before 150 minutes');
  const o = r.sample(3 * H).active;
  between(o.melt, 0.3, 0.65, 'Three Mile Island: about half the core melted');
  ok(a.outcome === 'melted' && a.tBreach === null && a.ines === 5, 'Three Mile Island: the vessel holds, level 5', a.outcome);
  ok(a.releasedPBq < 0.001, 'Three Mile Island: next to nothing escapes', a.releasedPBq);
  ok(V(r, 'passive').tUncovered === null, 'stuck valve: passive plant keeps its fuel covered');
}
{
  const r = runs.pipebreak;
  for (const u of ['active', 'passive']) {
    ok(V(r, u).tUncovered < 30, `large break: ${u} fuel is bare in seconds`, V(r, u).tUncovered);
    between(seen(r, u, 'covered'), 30, 180, `large break: ${u} is refilled within minutes`);
    ok(
      r.sample(300)[u].tClad < V(r, u).maxClad - 300 && r.sample(1200)[u].tClad < 250,
      `large break: ${u} fuel cools within minutes, not hours`,
      [r.sample(300)[u].tClad, r.sample(1200)[u].tClad],
    );
  }
  ok(
    V(r, 'passive').maxClad < 1204,
    'large break: refilled fuel stays below the 1204 C licensing limit',
    V(r, 'passive').maxClad,
  );
  ok(
    V(off.pipebreak, 'passive').tMelt < 15 * M,
    'large break: without refill it melts within minutes',
    V(off.pipebreak, 'passive').tMelt,
  );
  ok(V(r, 'active').outcome === 'melted', 'large break: clogged floor drains undo the active plant');
}
{
  const r = runs.quake,
    p = V(r, 'passive');
  ok(
    p.outcome === 'safe' && p.minLevel > FUEL_TOP && p.minLevel < 0.8,
    'cracked pool: passive plant survives with less margin',
    p.minLevel,
  );
  ok(r.sample(12 * H).passive.pool < 0.25, 'cracked pool: most of the pool is lost', r.sample(12 * H).passive.pool);
  ok(V(r, 'active').outcome === 'released', 'cracked pool: active plant melts');
}
{
  const r = runs.runaway,
    a = V(r, 'active');
  between(a.tExplosion - 46, 1, 10, 'Chernobyl: destroyed seconds after the button');
  between(a.releasedPBq, 60, 100, 'Chernobyl: about 85 PBq of caesium-137');
  between(a.evacuated, 2.5e5, 4e5, 'Chernobyl: about 335,000 people');
  let peak = 0;
  for (let t = 46; t < 50; t += 0.02) peak = Math.max(peak, r.sample(t).active.fission);
  between(peak, 20, 150, 'Chernobyl: power leaps to about a hundred times normal');
  let top = 0;
  for (let t = 0; t < 120; t += 0.1) top = Math.max(top, r.sample(t).passive.fission);
  ok(top < 0.09 && V(r, 'passive').outcome === 'safe', 'water reactor: the same test does nothing', top);
}
ok(V(runs.heatsink, 'active').outcome === 'safe' && V(runs.heatsink, 'passive').outcome === 'safe', 'lost sea: both cope');
ok(
  V(runs.fire, 'active').outcome === 'safe' && V(runs.fire, 'active').minLevel < 0.62,
  'Browns Ferry: saved, but only just',
  V(runs.fire, 'active').minLevel,
);
ok(
  V(runs.everything, 'passive').outcome === 'safe' && V(runs.everything, 'active').outcome === 'released',
  'everything at once: passive holds, active does not',
);
// where passive loses
ok(
  V(torn, 'passive').outcome === 'released' && V(torn, 'passive').tMelt > 12 * H,
  'everything and a torn building: the passive plant loses too',
  V(torn, 'passive').outcome,
);
ok(V(off.blackout, 'passive').tMelt !== null, 'passive safety switched off: it melts in a blackout');
// The steel building is the stronger one: a hydrogen burn does not open it (NUREG-1793, 19.1), and
// where it fails for want of water on the roof, it does so after the first day.
for (const [id, r] of Object.entries(off)) {
  const p = V(r, 'passive'),
    split = r.events.find((e) => e.unit === 'passive' && e.id === 'ctmtFail');
  ok(p.tExplosion === null, `${id}, passive off: no explosion opens the steel building`);
  ok(!split || split.t > 24 * H, `${id}, passive off: the building holds for a day`, split?.t);
}
for (const [id, r] of [...Object.entries(runs), ...Object.entries(off)])
  ok(
    V(r, 'passive').evacuated <= V(r, 'active').evacuated,
    `${id}${r.disablePassive ? ', passive off' : ''}: no more people leave than around the older station`,
    V(r, 'passive').evacuated,
  );
ok(V(off.blackout, 'passive').tMelt <= V(runs.blackout, 'active').tMelt, 'and no later than the active plant');

// ---- 5. pipes broken from a normal day ------------------------------------------------------
const cut = {};
for (const pipe of PIPES) {
  const r = (cut[pipe] = simulate('normal', {
    breaks: [
      { t: 300, unit: 'active', pipe },
      { t: 300, unit: 'passive', pipe },
    ],
  }));
  for (const u of ['active', 'passive']) {
    const none = u === 'active' ? pipe === 'pool' || pipe === 'drain' : pipe === 'inject';
    ok(
      r.events.some((e) => e.t === 300 && (e.unit === u || e.unit === 'both') && e.id === (none ? 'nopipe-' : 'break-') + pipe),
      `${u} ${pipe}: the break is told`,
    );
    // a wrecked backup stops nothing while the line still brings power
    const idle = none || pipe === 'diesel' || pipe === 'battery';
    ok(idle === (r.sample(400)[u].rods === 0), `${u} ${pipe}: the plant shuts down only if it was hit`);
    if (!idle && pipe !== 'containment' && pipe !== 'grid') {
      let q = 0;
      for (let t = 300; t < 420; t++) q = Math.max(q, r.sample(t)[u].qBreak);
      ok(q > 0 || pipe === 'inject', `${u} ${pipe}: something comes out`, q);
    }
    ok(V(r, u).outcome === 'safe', `${u} ${pipe}: one broken pipe is within the design`, V(r, u).outcome);
  }
}
{
  const r = simulate('blackout', {
    breaks: [
      { t: 60, unit: 'active', pipe: 'inject' },
      { t: 60, unit: 'active', pipe: 'coldleg' },
    ],
  });
  ok(V(r, 'active').tMelt < 2 * H, 'a big break without power melts the active plant quickly', V(r, 'active').tMelt);
}
{
  // the three supplies of electricity, one blow after the other
  const hit = (...list) =>
      simulate('normal', {
        breaks: list.flatMap((pipe, i) => ['active', 'passive'].map((unit) => ({ t: 10 + 600 * i, unit, pipe }))),
      }),
    line = hit('grid'),
    two = hit('grid', 'diesel'),
    three = hit('grid', 'diesel', 'battery'),
    began = performance.now(),
    spare = hit('diesel', 'battery'),
    took = performance.now() - began;
  ok(took < 3000, 'a running plant without its backups is worked out at once, not step by step', Math.round(took));
  ok(
    line.events.some((e) => e.id === 'dieselStart' && e.unit === 'active') && line.sample(60).active.ac,
    'no line: the engines start',
  );
  ok(!two.sample(700).active.ac && two.sample(700).active.nAux > 0.05, 'no line, no engines: the steam pump is left');
  ok(!three.sample(1400).active.dc && three.sample(1400).active.nAux < 0.05, 'and without batteries that stops too');
  ok(V(two, 'active').tMelt > V(three, 'active').tMelt, 'the batteries buy hours', [
    V(two, 'active').tMelt,
    V(three, 'active').tMelt,
  ]);
  ok(V(spare, 'active').outcome === 'safe' && spare.sample(9000).active.rods === 0, 'the backups alone: nothing happens');
  for (const r of [line, two, three, spare]) ok(V(r, 'passive').outcome === 'safe', 'the passive plant needs none of them');
}

// ---- 6. what the readers of a run rely on -----------------------------------------------------
const FIELDS = (
  'power fission heatMW rods level tCold tHot tClad glow boil oxid h2kg damage melt breach corium pVessel qPrimary qSteam qFeed qSea qPool qDrain ' +
  'qInject qRelief qBreak qLoss qSpill qAir qFilm valveRoof qVent nPrimary nFeed nSea nInject nTurbine mwe slump qSlump tWall sgLevel pool tPool poolBoil tank roofTank sump tCtmt pCtmt ctmtSteam ' +
  'ctmtOpen explosionT vented grid diesel battery ac dc flood release released valvePool valveDrain valveRelief poolCrack fire'
).split(' ');
const UNIT = (
  'rods level glow boil oxid damage melt breach corium nPrimary nFeed nSea nInject nTurbine sgLevel pool poolBoil tank roofTank ctmtSteam ctmtOpen vented ' +
  'slump grid diesel battery ac dc flood valvePool valveDrain valveRelief poolCrack fire'
).split(' ');
for (const f of FIELDS) ok(LERP.includes(f) || STEP.includes(f), `field ${f} exists`);
for (const [s, tone] of STATUS)
  ok(s.split(' ').length <= 4 && ['ok', 'watch', 'bad', 'dead'].includes(tone), 'status in at most four words', s);
const DASH = /[\u2012-\u2015]/;
const words = (s) => s.trim().split(/\s+/).length;
const checkRun = (name, r, full = true) => {
  let wrong = '';
  for (let i = 0; i <= 300 && !wrong; i++) {
    const t = i < 150 ? i * 0.7 : r.duration * ((i - 150) / 150) ** 2,
      o = r.sample(t);
    for (const u of ['active', 'passive']) {
      for (const f of FIELDS) if (!Number.isFinite(o[u][f])) wrong = `${u}.${f} at ${t}: ${o[u][f]}`;
      for (const f of UNIT) if (o[u][f] < -1e-6 || o[u][f] > 1 + 1e-6) wrong = `${u}.${f} at ${t}: ${o[u][f]}`;
      if (o[u].pVessel < 0 || o[u].pVessel > 19 || o[u].pCtmt < 0.05 || o[u].pCtmt > 1.6 || o[u].tClad < 15 || o[u].tClad > 4500)
        wrong = `${u} out of bounds at ${t}`;
      if (typeof o[u].status !== 'string' || !o[u].tone) wrong = `${u} status at ${t}`;
    }
    for (const f of ['quake', 'waveT', 'sea', 'day']) if (!Number.isFinite(o.site[f])) wrong = `site.${f} at ${t}`;
  }
  ok(!wrong, `${name}: every number is finite and in range`, wrong);
  ok(
    r.events.every((e, i) => i === 0 || e.t >= r.events[i - 1].t),
    `${name}: events in order`,
  );
  ok(r.verdict.active.releasedPBq >= 0 && r.verdict.passive.releasedPBq >= 0, `${name}: releases are numbers`);
  if (!full) return;
  for (let i = 0; i <= 60; i++) {
    const s = r.sample((i / 60) * r.end);
    for (const u of ['active', 'passive'])
      ok(s[u].level > 0.05 || s[u].qPrimary < 0.3, `${name}: no water, no flow`, `${u} ${s[u].qPrimary}`);
  }
  for (const e of r.events) {
    ok(e.text.length <= 92 && !DASH.test(e.text), `${name}: event text is short and plain`, `${e.text.length} ${e.text}`);
    ok(
      ['info', 'good', 'warn', 'crit'].includes(e.kind) && ['both', 'active', 'passive'].includes(e.unit) && e.id,
      `${name}: event is complete`,
      e.id,
    );
  }
  between(r.chapters.length, 5, name === 'normal' ? 13 : 10, `${name}: 5 to 10 (the tour 13) chapters`);
  ok(r.chapters[0].t === 0, `${name}: the story starts on a normal day`);
  for (const [i, c] of r.chapters.entries()) {
    ok(
      words(c.title) <= 5 && c.active.length <= 95 && c.passive.length <= 95 && !DASH.test(c.title + c.active + c.passive),
      `${name}: chapter is short`,
      `${c.title} | ${c.active} | ${c.passive}`,
    );
    ok(i === 0 || c.t > r.chapters[i - 1].t, `${name}: chapters in order`, c.title);
  }
  // the clock
  if (r.duration > 3600) {
    let t = 0,
      s = 0,
      jump = 0,
      v = r.pace(0),
      slow = 0;
    const wall = r.chapters.map(() => 0);
    while (t < r.duration && s < 300) {
      t += r.pace(t) * 0.02;
      s += 0.02;
      const w = r.pace(t);
      jump = Math.max(jump, Math.abs(Math.log(w / v)));
      v = w;
      if (t < 60) slow = Math.max(slow, w);
      r.chapters.forEach((c, i) => {
        if (!wall[i] && t >= c.t - 1e-6) wall[i] = s;
      });
    }
    between(s, 90, 112, `${name}: plays in about 100 s`);
    ok(jump < 0.08, `${name}: the clock never jumps`, jump);
    const gap = Math.min(...wall.slice(1).map((x, i) => x - wall[i]));
    ok(gap > 1.8, `${name}: time to read each chapter`, `${gap.toFixed(1)} s`);
  }
};
for (const [id, r] of Object.entries(runs)) {
  checkRun(id, r);
  const s = r.scenario;
  ok(
    s.title &&
      s.place &&
      s.hook.length <= 110 &&
      s.lesson.length <= 140 &&
      (s.year === null || Number.isInteger(s.year)) &&
      !DASH.test(s.title + s.place + s.hook + s.lesson + (s.note || '')),
    `${id}: card texts`,
    `${s.hook.length} ${s.lesson.length}`,
  );
  ok(r.duration === (id === 'normal' ? 3600 : HOURS_72), `${id}: duration`);
  ok(
    r.chapters.length === s.chapters.length,
    `${id}: every scripted chapter found its moment`,
    `${r.chapters.length} of ${s.chapters.length}`,
  );
}
for (const [id, r] of Object.entries(off)) checkRun(id + ' without passive safety', r);
for (const [id, r] of Object.entries(cut)) checkRun('broken ' + id, r);
checkRun('everything and a torn building', torn);
{
  const r = runs.tsunami,
    a = r.sample(100),
    first = a.active;
  ok(r.sample(200) === a && r.sample(5).active === first, 'sample() reuses its objects');
  const x = r.sample(-5).active.power;
  near(x, 1, 1e-6, 'sample() clamps before the start');
  ok(Number.isFinite(r.sample(1e9).active.power), 'and after the end');
  const fwd = [];
  for (let t = 0; t < 259200; t += 7777) fwd.push(r.sample(t).active.level);
  const back = [];
  for (let t = 7777 * (fwd.length - 1); t >= 0; t -= 7777) back.push(r.sample(t).active.level);
  ok(
    fwd.every((v, i) => v === back[fwd.length - 1 - i]),
    'the same moment reads the same, forwards and backwards',
  );
  near(r.sample(0).site.day, 0.615, 1e-9, 'the day starts at the hour of the earthquake, 14:46');
  ok(r.sample(60).site.quake > 0.5 && r.sample(5).site.quake === 0, 'the ground shakes when it should');
  ok(
    r.sample(2900).site.waveT === -1 && r.sample(2990).site.waveT > 0 && r.sample(2930).site.sea < -2,
    'the sea draws back before the wave',
  );
  near(r.sample(3050).site.sea, 14, 1, 'the wave is 14 m high');
}

// ---- 7. a smaller step tells the same story -----------------------------------------------------
{
  const melt = (cap) => {
    const p = createPlant('active');
    step(p, 10);
    jolt(p);
    p.grid = 0;
    p.dieselOk = false;
    p.dcOk = false;
    while (p.t < 9 * H && p.seen.melt === undefined) advance(p, Math.min(cap, chooseDt(p)));
    return p.seen.melt;
  };
  const a = melt(1e9),
    b = melt(8);
  ok(Math.abs(a / b - 1) < 0.03, 'time to melt does not depend on the step', `${a} against ${b}`);
}

// ---- 8. anything the visitor may break, at any time -----------------------------------------------
{
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 24; i++) {
    const id = SCENARIOS[Math.floor(rnd() * SCENARIOS.length)].id,
      breaks = [];
    for (let k = 1 + Math.floor(rnd() * 3); k > 0; k--)
      breaks.push({
        t: Math.round(Math.exp(rnd() * 11)),
        unit: rnd() < 0.5 ? 'active' : 'passive',
        pipe: PIPES[Math.floor(rnd() * PIPES.length)],
      });
    const disablePassive = rnd() < 0.3,
      r = simulate(id, { breaks, disablePassive });
    checkRun(
      `random ${id} ${disablePassive ? 'off ' : ''}${breaks.map((b) => `${b.unit[0]}:${b.pipe}@${b.t}`).join(',')}`,
      r,
      false,
    );
  }
}

// ---- 9. speed: processor time, so that a busy machine does not blur it ------------------------------
{
  const ms = [];
  let steps = 0;
  for (const s of SCENARIOS)
    if (s.id !== 'normal') {
      const c = process.cpuUsage();
      for (let i = 0; i < 4; i++) simulate(s.id);
      const d = process.cpuUsage(c);
      ms.push([s.id, (d.user + d.system) / 4000]);
    }
  const worst = Math.max(...ms.map((x) => x[1]));
  ok(worst < 150, 'simulate() under 150 ms once the engine is warm', worst);
  console.log(`first simulate() of the session, on the clock: ${coldMs.toFixed(0)} ms (the engine is still compiling the model)`);
  console.log('warm simulate(), ms of processor time:', ms.map(([id, x]) => `${id} ${x.toFixed(0)}`).join(', '));
}

if (process.argv.includes('--table')) {
  const h = (t) =>
    t === null ? '-' : t < 120 ? `${t.toFixed(0)} s` : t < 2 * H ? `${(t / 60).toFixed(0)} min` : `${(t / H).toFixed(1)} h`;
  const row = (name, r, u) => {
    const v = r.verdict[u];
    console.log(
      [
        name,
        u,
        h(v.tUncovered),
        h(v.tMelt),
        h(v.tBreach),
        h(v.tExplosion),
        v.releasedPBq < 0.001 ? (v.releasedPBq > 1e-5 ? '<0.001' : '0') : v.releasedPBq.toPrecision(3),
        v.outcome,
        v.status,
      ].join(' | '),
    );
  };
  console.log('scenario | unit | uncovered | melt | breach | explosion | PBq Cs-137 | outcome | status at 72 h');
  for (const [id, r] of Object.entries(runs))
    if (id !== 'normal') {
      row(id, r, 'active');
      row(id, r, 'passive');
    }
  row('everything + torn building', torn, 'passive');
  for (const id of ['blackout', 'pipebreak', 'quake', 'heatsink']) row(id + ', passive off', off[id], 'passive');
}
console.log(bad ? `${bad} FAILED, ${good} passed` : `all ${good} checks passed`);
process.exit(bad ? 1 : 0);
