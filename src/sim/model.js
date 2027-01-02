// ---------------------------------------------------------------------------
// model.js: two nuclear stations as lumped masses of water, steam, metal and
// fuel. Everything on screen is read from here.
//
//   active  : a 1970s pressurised-water reactor. Heat leaves only while pumps
//             run, and pumps need the grid, diesels, batteries and the sea.
//   passive : an AP1000-like reactor. Heat leaves by gravity, boiling and the
//             outside air. Its valves open when they LOSE power.
//
// Mass and energy are conserved explicitly: every kilogram and joule taken out
// of one lump is put into another, or booked in `mExt` / `eExt` when it crosses
// the site boundary (sea, sky, power line). test.mjs closes both balances.
// No label drives the physics: `status` is worked out last and read by nobody.
//
// Units inside: kg, J, W, s, m3, degrees C, MPa. No DOM, no dependencies.
// ---------------------------------------------------------------------------

export const P0 = 3.4e9; // W, rated core heat of both plants
const MWE = 1120; // MW of electricity at full power

const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const smooth = (a, b, x) => {
  const u = clamp((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};

// ---- water and steam --------------------------------------------------------
// Saturation line from the IAPWS auxiliary equations, tabulated once. Energies
// use a constant liquid heat capacity and a constant steam energy: between 50
// and 345 C that reproduces the latent heat to about 5 percent (2.26 MJ/kg at
// 100 C, 1.45 at 285 C) and lets the energy ledger close exactly.
const CL = 4400; // J/kg/K, liquid
const HG = 2.7e6; // J/kg, steam, above liquid at 0 C
const HV0 = 2.5e6,
  CVV = 1900; // containment vapour: HV0 + CVV * T
const CVA = 718,
  CVH = 10100; // J/kg/K, air and hydrogen

const NT = 374;
const PS = new Float64Array(NT),
  RL = new Float64Array(NT),
  RG = new Float64Array(NT);
for (let i = 0; i < NT; i++) {
  const T = Math.min(i + 273.15, 647),
    k = 1 - T / 647.096;
  PS[i] =
    22.064 *
    Math.exp(
      (647.096 / T) *
        (-7.85951783 * k +
          1.84408259 * k ** 1.5 -
          11.7866497 * k ** 3 +
          22.6807411 * k ** 3.5 -
          15.9618719 * k ** 4 +
          1.80122502 * k ** 7.5),
    );
  RL[i] =
    322 *
    (1 +
      1.99274064 * k ** (1 / 3) +
      1.09965342 * k ** (2 / 3) -
      0.510839303 * k ** (5 / 3) -
      1.75493479 * k ** (16 / 3) -
      45.5170352 * k ** (43 / 3) -
      6.7469445e5 * k ** (110 / 3));
  RG[i] =
    322 *
    Math.exp(
      -2.0315024 * k ** (2 / 6) -
        2.6830294 * k ** (4 / 6) -
        5.38626492 * k ** (8 / 6) -
        17.2991605 * k ** 3 -
        44.7586581 * k ** (37 / 6) -
        63.9201063 * k ** (71 / 6),
    );
}
const look = (tab, T) => {
  const x = T < 0 ? 0 : T > NT - 1.001 ? NT - 1.001 : T,
    i = x | 0;
  return tab[i] + (tab[i + 1] - tab[i]) * (x - i);
};
// inverse tables, uniform in the logarithm
const inverse = (tab, n = 1024) => {
  const lo = Math.log(tab[0]),
    hi = Math.log(tab[NT - 1]),
    out = new Float64Array(n + 1);
  let i = 0;
  for (let k = 0; k <= n; k++) {
    const v = lo + ((hi - lo) * k) / n;
    while (i < NT - 2 && Math.log(tab[i + 1]) < v) i++;
    const a = Math.log(tab[i]),
      b = Math.log(tab[i + 1]);
    out[k] = i + clamp((v - a) / (b - a));
  }
  return { out, lo, k: n / (hi - lo), n };
};
const find = (inv, v) => {
  const x = clamp((Math.log(v) - inv.lo) * inv.k, 0, inv.n - 0.001),
    i = x | 0;
  return inv.out[i] + (inv.out[i + 1] - inv.out[i]) * (x - i);
};
const invP = inverse(PS),
  invG = inverse(RG);
export const psat = (T) => look(PS, T);
export const tsat = (p) => find(invP, p);
export const rhoL = (T) => look(RL, T);
export const rhoG = (T) => look(RG, T);

// ---- geometry --------------------------------------------------------------
export const FUEL_TOP = 0.518,
  FUEL_BOT = 0.159; // fractions of the vessel cavity
const VP = 340; // m3, reactor vessel, loops and pressuriser
// Litres of water left in the system against the level seen in the vessel: the
// pressuriser and boiler tubes empty first (1), then the upper head and the
// loops (to 0.60, the pipe nozzles), then the vessel itself.
const LV = [0, 45, 95, 118, 250],
  LL = [0, FUEL_BOT, FUEL_TOP, 0.6, 1];
const levelOf = (v) => {
  if (v >= LV[4]) return 1;
  let i = 0;
  while (v > LV[i + 1]) i++;
  return LL[i] + ((LL[i + 1] - LL[i]) * (v - LV[i])) / (LV[i + 1] - LV[i]);
};
const HX_LO = 0.2,
  HX_HI = 0.75; // where the pool cooler's tubes hang, as fractions of the pool's depth
const V_NOZZLE = 116; // m3 left when the level is at the pipe nozzles

// ---- fuel ------------------------------------------------------------------
const N = 8; // slices of the core, bottom to top
const AX = [0.74, 0.98, 1.12, 1.16, 1.16, 1.12, 0.98, 0.74].map((x) => x / 8);
const DZ = (FUEL_TOP - FUEL_BOT) / N;
const CN = 4.2e7 / N; // J/K per slice: 100 t of fuel, 25 t of zirconium, steel
const TMELT = 2250,
  LN = 3.6e10 / N; // C and J per slice to melt it
const HW = 5.3e6 / N; // W/K per slice, fuel to water when wet
const MZR = 25000 / N; // kg zirconium per slice
const Q_OX = 6.43e6; // J per kg of zirconium burnt in steam
const RAD = (20 / N) * 5.67e-8; // W/K4, radiation to the steel around the core
const CM = 5.0e8; // J/K, steel of the vessel and loops
const CWALL = 4.0e7; // J/K, bottom of the vessel under the debris
const CS0 = 260; // PBq of caesium-137 in a full core

const SG0 = 180000,
  SGMAX = SG0 / 0.66;
const UASG = P0 / (308 - 283); // W/K, boiler tubes at full flow
const FEED0 = P0 / (HG - CL * 225); // kg/s, rated feed water and steam
export const WP0 = 17700; // kg/s, rated primary flow
export const POOL0 = 2.1e6; // kg, the pool above the passive reactor
export const TANK0 = 1.5e6; // kg, emergency tank of the active plant
export const ROOF0 = 2.9e6; // kg, water on the passive roof
export const FLOOR = 900; // m2 of open containment floor
const RELIEF0 = 50,
  INJ0 = 450,
  DRAIN0 = 30,
  FILM0 = 28;
/** What a visitor can break: eight pipes, the building, and what brings electricity. */
export const PIPES = [
  'hotleg',
  'coldleg',
  'steam',
  'feed',
  'sea',
  'pool',
  'drain',
  'inject',
  'containment',
  'grid',
  'diesel',
  'battery',
];

// ---- a plant ---------------------------------------------------------------
export function createPlant(kind, { disablePassive = false, reactor = 'pwr' } = {}) {
  const passive = kind === 'passive';
  const Vc = passive ? 58000 : 52000;
  const s = {
    kind,
    passive,
    reactor,
    disabled: disablePassive && passive,
    t: 0,
    tEvent: 0,
    tNoAc: 0,
    tValve: 0,
    live: false,
    log: [],
    seen: Object.create(null),

    // chain reaction and decay heat
    n: 1,
    c1: 1,
    c2: 1,
    c3: 1,
    scrammed: false,
    tScram: 0,
    rods: 0,
    rodTime: reactor === 'rbmk' ? 18 : 2.4,
    pBase: 1,
    extra: 0,
    void: 0.05,
    void0: 0.05,
    heatW: P0,
    coreFlow: 1,
    destroyed: false,
    tDestroyed: 0,

    // fuel slices
    T: new Float64Array(N),
    ox: new Float64Array(N),
    mf: new Float64Array(N),
    lf: new Float64Array(N),
    gone: new Float64Array(N),
    dmg: new Float64Array(N),
    dryHot: new Uint8Array(N),
    wasWet: new Float64Array(N),
    tClad: 345,
    fD: 0,
    fDrate: 0,
    eD: 0,
    tWall: 300,
    fX: 0,
    eX: 0,
    breach: false,
    tBreach: 0,
    h2mcci: 0,
    pit: 0, // m of concrete that the melt has eaten

    // primary: liquid, its temperature, steam, steel
    mW: 0,
    tW: 308,
    mS: 0,
    tM: 308,
    p: 15.5,
    vl: 318,
    level: 1,
    wBoil: 0,
    boil: 0,
    netW: 0,
    mW0: 0,
    h2P: 0,
    pSet: 15.5,
    // boiler
    mG: SG0,
    tG: 283,
    sgTset: 283,
    // stores of water
    mPool: passive ? POOL0 : 0,
    tPool: 35,
    mTank: passive ? 0 : TANK0,
    mRoof: passive ? ROOF0 : 0,
    mAcc: 100000,
    mCmt: passive ? 140000 : 0,
    poolCrack: 0,
    crackAt: 0.18,
    crackArea: 0.018,
    mSu: 0,
    eSu: 0,

    // containment gas and walls
    Vc,
    mA: 0,
    mO: 0,
    mV: 0,
    mH: 0,
    uG: 0,
    tC: 40,
    pC: 0.101,
    pV: 0,
    tS1: 40,
    tS2: 40,
    tShell: 40,
    ctmtOpen: 0,
    openArea: 0,
    vented: 0,
    tVent: 0,
    burnClock: 0,
    explosionT: -1,
    qVentKg: 0,

    // equipment, set by the scenario
    grid: 1,
    dieselOk: !passive,
    diesel: 0,
    tDiesel: 0,
    dcOk: true,
    battery: 1,
    ac: 1,
    dc: 1,
    seaOk: true,
    seaPumpOk: true,
    feedOk: true,
    auxOk: true,
    steamPumpOk: !passive,
    injOk: !passive,
    injThrottle: 1,
    rcpOn: true,
    reliefStuck: 0,
    reliefForced: false,
    screensClogged: false,
    prhrOk: passive,
    crew: true,
    siteOpen: true,
    hotPumps: 0,
    ventOk: true,
    broken: Object.create(null),
    brkArea: 0,
    brkV: V_NOZZLE,
    brkKg: 0,
    flood: 0,
    floodTarget: 0,
    fire: 0,
    fireTarget: 0,
    // speeds and valves
    nPrimary: 1,
    rcpFed: true, // the main pump is driven, and not only running down
    nFeed: 1,
    nSea: 1,
    nInject: 0,
    nTurbine: 1,
    nAux: 0,
    vPool: 0,
    vDrain: 0,
    vRelief: 0,
    prhrOn: false,
    cmtOn: false,
    adsOn: false,
    filmOn: false,
    vFilm: 0,
    injOn: false,
    bleed: false,
    recirc: false,
    // flows of the last step, kg/s unless noted
    fSteam: FEED0,
    fSky: 0,
    fFeed: FEED0,
    fAux: 0,
    fRelief: 0,
    fBreak: 0,
    fDrain: 0,
    fInject: 0,
    fFilm: 0,
    fCmt: 0,
    fAcc: 0,
    fCrack: 0,
    fGutter: 0,
    natural: 0,
    qPrhr: 0,
    qAirW: 0,
    qPoolSteam: 0,
    qPrimary: 1,
    seaLoad: 1,
    brkQ: 0,

    // caesium, PBq
    csFuel: CS0,
    csAir: 0,
    csDep: 0,
    csOut: 0,
    csRate: 0,

    // working values of the last step
    decay: 0,
    decayScale: 1,
    tf0: 0,
    flowGoal: 1,
    flashed: 0,
    tRate: 0,
    oxRate: 0,
    eToWater: 0,
    eToMetal: 0,
    toGasQ: 0,
    eSg: 0,
    qPool: 0,
    solid: false,
    sprays: false,
    leak: 0,
    mwe: MWE,
    pBurn: 0,
    crewRefilled: false,
    debris: false,
    tClog: 0,
    h2Roof: 0,
    roofClock: 0,
    ventClock: 0,
    wiresCut: false,
    creep: 0,
    bare: false,
    seeRelief: 0,
    seeBreak: 0,
    seePool: 0,
    seeP: 15.5,

    // ledgers
    eNuc: 0,
    eChem: 0,
    eExt: 0,
    mExt: 0,
  };
  s.vl = VP - 22;
  s.mW = s.vl * rhoL(s.tW);
  s.mS = 22 * rhoG(tsat(15.5));
  for (let i = 0; i < N; i++) {
    s.T[i] = 308 + (P0 * AX[i]) / HW;
    s.wasWet[i] = 1;
  }
  const TK = 313.15;
  s.mV = (0.5 * psat(40) * 1e6 * Vc) / (461.5 * TK);
  s.mA = ((0.101e6 - 0.5 * psat(40) * 1e6) * Vc) / (287 * TK);
  s.mO = 0.232 * s.mA;
  s.uG = (CVA * s.mA + CVV * s.mV) * 40 + HV0 * s.mV;
  // Tell the engine every number here is a real number, not a small integer:
  // otherwise it recompiles the model each time a 0 first becomes a 0.3.
  for (const k in s)
    if (typeof s[k] === 'number') {
      const v = s[k];
      s[k] = v + 0.5;
      s[k] = v;
    }
  return s;
}

// The first plant ever made gets a memory layout of its own; from the second on
// they all share one. Make that first one now, so the engine compiles the model once.
createPlant('active');

// Put the plant at another steady power before the story begins (the low-power
// test of 1986). Decay heat still remembers months at full power.
export function setPower(s, frac) {
  s.pBase = frac;
  s.n = s.c1 = s.c2 = s.c3 = frac;
  const q = frac * (1 - DK1) + DK1 * 0.35;
  s.decayScale = 0.35;
  s.heatW = P0 * q;
  for (let i = 0; i < N; i++) s.T[i] = s.tW + (s.heatW * AX[i]) / HW;
  s.tG = s.tW - s.heatW / UASG;
  s.sgTset = s.tG;
  s.fSteam = s.fFeed = s.heatW / (HG - CL * 225);
  s.nTurbine = 1;
  s.tClad = s.tW + 37 * q;
  s.tf0 = meanFuel(s);
}

// one line in the diary, once
export function say(s, id, kind, text, again = false) {
  if (s.seen[id] !== undefined && !again) return;
  s.seen[id] = s.t;
  s.log.push({ t: s.t, unit: s.kind, kind, id, text });
}
// A sudden change: integrate it finely.
export function jolt(s) {
  s.live = true;
  s.tEvent = s.t;
}

export function scram(s) {
  if (s.scrammed) return;
  jolt(s);
  s.scrammed = true;
  s.tScram = s.t;
  if (s.reactor === 'rbmk') say(s, 'scram', 'warn', 'The control rods creep in. This old design needs 18 seconds to stop.');
  else say(s, 'scram', 'info', 'Control rods drop. The chain reaction stops, but the fuel keeps making heat.');
}

// Decay heat of a core that ran for months, the standard curve (ANS 5.1 with the
// heavy elements): 6.5% after a second, 1.5% after an hour, 0.55% after a day.
const DT = [1, 10, 100, 1000, 3600, 36000, 86400, 259200, 2592000].map(Math.log);
const DP = [0.065, 0.05, 0.0335, 0.0205, 0.015, 0.0078, 0.0055, 0.004, 0.0015].map(Math.log);
export const decayFrac = (ts) => {
  if (ts <= 1) return DK1;
  const x = Math.log(ts);
  let i = 0;
  while (i < DT.length - 2 && x > DT[i + 1]) i++;
  return Math.exp(DP[i] + ((DP[i + 1] - DP[i]) * (x - DT[i])) / (DT[i + 1] - DT[i]));
};
const DK1 = 0.065;

// ---- parts broken by hand --------------------------------------------------
export function breakPipe(s, pipe) {
  if (s.broken[pipe] || !PIPES.includes(pipe)) return false;
  if (s.passive ? pipe === 'inject' : pipe === 'pool' || pipe === 'drain') return false;
  s.broken[pipe] = s.t || 1e-9;
  // a station that runs does not notice when its spare engines or its batteries are gone
  if (s.live || (pipe !== 'diesel' && pipe !== 'battery')) jolt(s);
  const L = (text) => say(s, 'break-' + pipe, 'crit', text);
  switch (pipe) {
    case 'hotleg':
    case 'coldleg': // 70 cm pipe torn right through, both ends open
      s.brkArea += pipe === 'hotleg' ? 0.6 : 0.7;
      s.rcpOn = false;
      scram(s);
      L('A main pipe tears open. The reactor loses its water in seconds.');
      break;
    case 'pool': // the pool loop is a pipe off the hot leg
      s.brkArea += 0.02;
      s.prhrOk = false;
      scram(s);
      L('The pipe to the pool cooler snaps. That cooler is gone, and water pours out.');
      break;
    case 'steam':
      scram(s);
      L('The steam pipe bursts. Steam from the boiler roars into the open.');
      break;
    case 'feed':
      s.feedOk = false;
      s.auxOk = false;
      s.steamPumpOk = false;
      scram(s);
      L('The pipe that fills the boiler breaks. The boiler will boil dry.');
      break;
    case 'sea':
      s.seaOk = false;
      scram(s);
      L('The sea water pipe breaks. The plant has lost the sea.');
      break;
    case 'drain':
      scram(s);
      L('The pipe under the pool breaks. The pool pours onto the floor.');
      break;
    case 'inject':
      scram(s);
      L('The emergency pump’s pipe breaks. Its water will never reach the fuel.');
      break;
    case 'containment':
      s.ctmtOpen = 1;
      s.openArea = 9;
      scram(s);
      L('The building around the reactor is torn open.');
      break;
    case 'grid':
      s.grid = 0;
      L('The power line tears. No electricity comes in from outside any more.');
      break;
    case 'diesel':
      s.dieselOk = false;
      L(
        s.passive
          ? 'The falling ceiling wrecks the diesel engines. Nothing that cools this reactor needs them.'
          : s.grid
            ? 'The falling ceiling wrecks the diesel engines. Now the power line is all the pumps have.'
            : 'The falling ceiling wrecks the diesel engines. The big pumps have no power left.',
      );
      break;
    case 'battery':
      s.dcOk = false;
      s.battery = 0;
      L(
        s.passive
          ? 'The batteries burst and burn out. Nothing that cools this reactor needs them.'
          : s.ac
            ? 'The batteries burst and burn out. As long as the big pumps have power, nobody notices.'
            : 'The batteries burst and burn out. The steam-driven pump loses its controls and stops.',
      );
      break;
  }
  return true;
}

// ===========================================================================
// How long a step may be: short after a jolt and while water or heat moves
// fast, long through the quiet hours. Conductive exchanges are integrated
// exactly, so a long step is only a coarser picture, never an unstable one.
export function chooseDt(s) {
  if (!s.live) return 60;
  const te = s.t - s.tEvent;
  let dt = Math.min(te > 7200 ? 220 : 90, 0.1 + 0.025 * te);
  if (s.reactor === 'rbmk' && !s.destroyed) return s.scrammed ? 0.02 : 0.06;
  if (s.reactor === 'rbmk' && s.t - s.tDestroyed < 5) return 0.05;
  if (s.n > 0.2) dt = Math.min(dt, 0.25);
  if (s.tW > 325) dt = Math.min(dt, 45); // about to boil under full pressure: steam and valve chase each other
  if (s.reliefStuck > 0) dt = Math.min(dt, 25);
  if (s.scrammed && s.mG < 0.25 * SGMAX && s.mG > 0.01 * SGMAX && s.fSteam > 1) dt = Math.min(dt, 60);
  const gap = s.p - s.pC;
  if (s.brkArea > 0.05 && gap > 0.15) dt = Math.min(dt, 0.12);
  else if (s.mAcc > 500 && s.fAcc > 200) dt = Math.min(dt, 0.4);
  else if (s.fBreak + s.fRelief > 60)
    dt = Math.min(dt, te < 7200 ? (0.02 * s.mW) / (s.fBreak + s.fRelief) + 0.05 : Math.max(30, (0.01 * s.mW) / (s.netW + 1)));
  if (s.level < FUEL_TOP) {
    dt = Math.min(dt, 45);
    if (s.vl < 1 && s.tClad < 700) dt = Math.min(dt, 5);
    if (s.tClad > 700) dt = Math.min(dt, s.heatW > 6e7 ? 0.6 : 45, Math.max(0.4, 6 / Math.max(0.1, s.tRate)));
    if (s.breach && s.t - s.tBreach > 3600 && s.tRate < 0.1) dt = Math.min(te > 7200 ? 220 : 90, 0.1 + 0.025 * te);
  }
  if (s.vented && s.t - s.tVent < 7200) dt = Math.min(dt, 20);
  if (s.breach && s.t - s.tBreach < 1800) dt = Math.min(dt, s.t - s.tBreach < 120 ? 2 : 8);
  if (s.flood !== s.floodTarget) dt = Math.min(dt, 3);
  return dt;
}

// Advance the plant by dt seconds, in as many inner steps as it takes.
export function step(s, dt) {
  const end = s.t + dt;
  while (end - s.t > 1e-6) advance(s, Math.min(end - s.t, chooseDt(s)));
  return s;
}

// one inner step
export function advance(s, dt) {
  s.t += dt;
  if (!s.live) return; // steady full power: nothing changes
  controls(s, dt);
  nuclear(s, dt);
  core(s, dt);
  if (!s.destroyed) primary(s, dt);
  else if (s.mAcc > 0) {
    // nothing holds the pressurised tank shut any more: its water ends up on the floor
    const m = Math.min(s.mAcc, 2400 * dt);
    s.mAcc -= m;
    s.fAcc = m / dt;
    addSump(s, m, 40);
  } else s.fAcc = 0;
  boiler(s, dt);
  stores(s, dt);
  containment(s, dt);
  caesium(s, dt);
  diary(s);
}

// The moments worth telling, once each.
function diary(s) {
  if (s.destroyed) return;
  const bare = s.level < FUEL_TOP - 0.004;
  if (s.mG < 0.03 * SGMAX && s.scrammed)
    say(
      s,
      'boilerDry',
      s.passive && !s.disabled ? 'info' : 'crit',
      'The boiler has boiled dry. It can take no more heat from the reactor.',
    );
  if (bare && !s.bare) {
    s.bare = true;
    say(s, 'uncover', 'crit', 'The water drops below the top of the fuel. Bare fuel heats up fast.');
  } else if (s.bare && s.level > FUEL_TOP + 0.02 && s.vl > 1) {
    s.bare = false;
    say(s, 'covered', 'good', 'Water covers the fuel again.');
  }
  if (s.h2P + s.mH > 25) say(s, 'oxid', 'crit', 'The metal around the fuel burns in the steam and makes hydrogen gas.');
  if (s.tClad > TMELT - 1) say(s, 'melt', 'crit', 'The fuel is melting.');
  if (s.passive && s.seen.drainOpen !== undefined && s.fGutter > 2 && s.t - s.seen.drainOpen > 3600) {
    say(s, 'rain', 'good', 'Steam turns to rain on the cold steel shell and runs back into the reactor.');
  }
}

// Heat exchanged between two lumps in dt, exact for constant conductance.
const swap = (Ta, Ca, Tb, Cb, UA, dt) => {
  const c = (Ca * Cb) / (Ca + Cb);
  return (Ta - Tb) * c * -Math.expm1((-UA * dt) / c);
};
const coast = (n, dt, tau, drag) => Math.max(0, n / (1 + (n * dt) / tau) - drag * dt);
const toward = (x, y, r) => (x < y ? Math.min(y, x + r) : Math.max(y, x - r));

// ---- power supplies, pumps and valves ---------------------------------------
function controls(s, dt) {
  const P = s.passive,
    D = s.disabled;
  s.flood = toward(s.flood, s.floodTarget, dt / 90);
  // sea water in the basement puts a fire out in seconds; people need minutes
  if (s.flood > 0.02 && s.fireTarget > 0) {
    s.fireTarget = 0;
    say(s, 'fireDrown', 'info', 'The sea water puts the fire out.');
  }
  s.fire = toward(s.fire, s.fireTarget, dt / (s.fireTarget > s.fire ? 120 : s.flood > 0.02 ? 5 : 300));
  if (s.flood > 0.12) {
    if (s.dieselOk) {
      s.dieselOk = false;
      if (s.diesel) say(s, 'dieselDrown', 'crit', 'Sea water drowns the diesel engines in the basement. No more electricity.');
    }
    s.seaPumpOk = false;
    if (s.flood > 0.6 && !P && s.dcOk) {
      s.dcOk = false;
      s.battery = 0;
      say(s, 'batteryDrown', 'crit', 'The batteries are under water too. The backup pump loses its controls.');
    }
  }
  // electricity
  if (!s.grid && s.dieselOk) {
    s.tDiesel += dt;
    if (s.tDiesel > 9 && !s.diesel) {
      s.diesel = 1;
      say(s, 'dieselStart', 'good', 'The diesel engines start. The pumps have power again.');
    }
  } else {
    s.diesel = 0;
    s.tDiesel = 0;
  }
  const hadAc = s.ac;
  s.ac = s.grid || s.diesel ? 1 : 0;
  if (hadAc !== s.ac) {
    s.tEvent = s.t;
    s.tNoAc = s.t;
  }
  if (!s.dcOk) s.battery = 0;
  else s.battery = clamp(s.battery + (s.ac ? dt / 36000 : -dt / ((P ? 78 : 8) * 3600)));
  if (s.battery === 0 && s.dcOk && !s.breach && (P || s.brkArea === 0))
    say(
      s,
      'batteryDead',
      P ? 'info' : 'crit',
      P
        ? 'The batteries run flat. Nothing here needs them.'
        : 'The batteries run flat. Without them the steam-driven pump stops as well.',
    );
  s.dc = s.battery > 0 && s.dcOk ? 1 : 0;

  const seaUp = s.seaOk && s.seaPumpOk && s.ac;
  // the big electric pumps cook their bearings without sea water to cool them
  s.hotPumps = s.ac && !(s.seaOk && s.seaPumpOk) ? s.hotPumps + dt : 0;
  const cooked = s.hotPumps > 3600;
  if (cooked && !P) say(s, 'hotPumps', 'warn', 'Without sea water the big electric pumps overheat and have to stop.');

  // automatic shutdown
  if (
    !s.scrammed &&
    s.reactor !== 'rbmk' &&
    (!s.ac || !s.grid || !seaUp || !s.feedOk || s.p < 12.8 || s.p > 16.6 || s.mG < 0.3 * SG0 || s.level < 0.97)
  )
    scram(s);

  // pump wheels: driven, or coasting on their own inertia
  if (s.p < 9 && s.brkArea > 0) s.rcpOn = false;
  const rcp = s.ac && s.rcpOn && !cooked && !(P && (s.cmtOn || s.adsOn));
  s.rcpFed = rcp;
  s.nPrimary = rcp ? Math.min(1, s.nPrimary + dt / 10) : coast(s.nPrimary, dt, 18, 0.0012);
  s.nFeed = s.ac && s.feedOk && s.grid ? toward(s.nFeed, s.scrammed ? 0.25 : 1, dt / 40) : coast(s.nFeed, dt, 7, 0.006);
  s.nSea = seaUp ? toward(s.nSea, s.scrammed ? 0.4 : 1, dt / 30) : coast(s.nSea, dt, 12, 0.008);
  s.nTurbine = s.scrammed ? coast(s.nTurbine, dt, 420, 0.0004) : 1;

  // emergency injection pump of the active plant
  if (!P) {
    const want = (s.p < 10.3 && s.pSet > 15) || s.pC > 0.135 || s.level < 0.97 || s.bleed;
    s.injOn = Boolean(
      s.ac &&
      s.injOk &&
      !cooked &&
      s.injThrottle > 0 &&
      !s.destroyed &&
      (s.injOn ? !(s.level >= 1 && s.p > 13 && !s.bleed) : want && s.scrammed) &&
      (s.recirc ? !s.screensClogged && s.mSu > 5e4 : s.mTank > 0.08 * TANK0 || s.mSu > 1e5),
    );
    // boiler dry but pumps alive: the crew opens the relief valve and floods the reactor instead
    if (
      !s.bleed &&
      s.ac &&
      s.injOk &&
      s.injThrottle > 0 &&
      !cooked &&
      s.crew &&
      s.scrammed &&
      s.mG < 0.08 * SGMAX &&
      s.brkArea === 0
    ) {
      s.bleed = true;
      s.tValve = s.t;
      jolt(s);
      say(s, 'bleed', 'warn', 'The crew opens the reactor’s relief valve and pumps cold water straight in.');
    }
  }
  if (s.bleed && s.level >= 1 && s.tW < 175 && s.mG > 0.5 * SG0) s.bleed = false;
  s.nInject = s.injOn ? Math.min(1, s.nInject + dt / 5) : coast(s.nInject, dt, 6, 0.02);

  // valves of the passive plant: held shut by power and signals, open without
  // (a crew cooling the plant down lowers the pressure on purpose: no alarm for that)
  if (P && !D && s.scrammed) {
    const signal =
      !s.ac || (s.p < 10.3 && s.pSet > 15) || s.level < 0.97 || s.mG < 0.45 * SG0 || s.pC > 0.135 || !s.seaOk || s.wiresCut;
    if (signal && !s.prhrOn) {
      s.prhrOn = true;
      if (s.prhrOk && s.brkArea < 0.05)
        say(
          s,
          'poolOpen',
          'good',
          s.ac
            ? 'Valves to the pool swing open. Hot water rises to it all by itself.'
            : 'No power, so the valves to the pool spring open. Hot water rises to it by itself.',
        );
    }
    if (signal) s.cmtOn = true;
    const noSink = s.p > 15.9 && s.tW > 338;
    if (!s.adsOn && (((s.level < 0.9 || s.brkArea > 0) && s.mCmt < 0.67 * 140000) || s.level < 0.72 || noSink)) {
      s.adsOn = true;
      s.tValve = s.t;
      jolt(s);
      say(s, 'reliefOpen', 'warn', 'Relief valves open on purpose. Once the pressure is gone, water can fall in.');
    }
    if ((!s.ac || s.pC > 0.13 || s.tC > 65) && !s.filmOn && s.mRoof > 0) {
      s.filmOn = true;
      say(s, 'roofWater', 'good', 'Water from the roof tank trickles down the steel shell to keep it cool.');
    }
  }
  s.vPool = toward(s.vPool, s.prhrOn && s.prhrOk ? 1 : 0, dt / 12);
  if (s.adsOn) s.vRelief = Math.min(1, s.vRelief + dt / 200);
  if (s.adsOn && s.p - s.pC < 0.5 && s.vDrain < 1) {
    if (s.vDrain === 0) jolt(s);
    s.vDrain = Math.min(1, s.vDrain + dt / 8);
  }
}

// ---- the chain reaction ------------------------------------------------------
function nuclear(s, dt) {
  if (s.destroyed) {
    s.n = s.c1 = s.c2 = s.c3 = 0;
    s.rods = Math.min(1, s.rods);
  } else {
    if (s.scrammed) s.rods = Math.min(1, s.rods + dt / s.rodTime);
    s.coreFlow = toward(s.coreFlow, s.flowGoal, dt * 0.0078);
    let rho; // reactivity in dollars
    if (s.reactor === 'rbmk') {
      // More steam in the channels means MORE power here, and the first metre
      // of the rods pushes water out before it absorbs anything.
      const vt = clamp(
        0.05 + 0.95 * (1 - Math.exp(-1.1 * Math.max(0, s.n / Math.max(0.05, s.qPrimary) - 0.06))) + 0.35 * (1 - s.qPrimary),
        0,
        1,
      );
      s.void += (vt - s.void) * -Math.expm1(-dt / 0.8);
      const tip = s.rods > 0 ? 0.7 * smooth(0, 0.2, s.rods) - 14 * smooth(0.3, 1, s.rods) : 0;
      const doppler = -0.0011 * (meanFuel(s) - s.tf0);
      const raw = 4.5 * (s.void - s.void0) + tip + doppler;
      rho = s.scrammed ? raw : Math.min(raw, 0.012); // the regulator holds it until it runs out of rods
    } else {
      // Here water is what keeps the reaction going: lose it, and it dies.
      const vt = clamp(1 - s.level, 0, 1) + 0.4 * clamp(1 - s.qPrimary) * clamp(s.n);
      rho = -12 * smooth(0, 1, s.rods) - 9 * vt + s.extra;
    }
    const B = s.reactor === 'rbmk' ? 4 : 200; // beta over neutron lifetime, 1/s
    const src = 0.55 * s.c1 + 0.35 * s.c2 + 0.1 * s.c3;
    s.n = Math.min(150, (s.n + dt * B * src) / Math.max(0.05, 1 + dt * B * (1 - rho)));
    s.c1 += (s.n - s.c1) * -Math.expm1(-0.35 * dt);
    s.c2 += (s.n - s.c2) * -Math.expm1(-0.05 * dt);
    s.c3 += (s.n - s.c3) * -Math.expm1(-0.0127 * dt);
  }
  if (s.reactor === 'rbmk' && !s.destroyed && meanFuel(s) > 2500) destroy(s);
  const d = s.scrammed ? decayFrac(s.t - s.tScram) : DK1;
  s.decay = d * (s.decayScale || 1);
  s.heatW = P0 * (s.n * (1 - DK1) + s.decay);
  s.eNuc += s.heatW * dt;
}
const meanFuel = (s) => {
  let x = 0;
  for (let i = 0; i < N; i++) x += s.T[i];
  return x / N;
};

// ---- the fuel ----------------------------------------------------------------
// Eight slices from bottom to top. Each keeps its own temperature, burnt
// zirconium and melt. Under water it is cooled by water, above it by the steam
// boiling up from below and by radiation, exactly integrated over the step.
function core(s, dt) {
  const { T, ox, mf, lf, gone, dmg, dryHot } = s;
  if (s.destroyed) {
    openCore(s, dt);
    return;
  }
  const Tw = s.tW,
    Tm = s.tM,
    TmK = Tm + 273.15,
    water = s.vl > 0.5;
  let W = s.wBoil,
    Ts = Tw,
    eW = 0,
    eM = 0,
    peak = 0,
    hGone = 0,
    rate = 0,
    down = 0,
    h2 = 0,
    burnt = 0,
    steamLeft = s.mS * 0.3;
  const torn = s.brkArea > 0.05 && s.p - s.pC > 1;
  const mist = s.fInject + s.fAcc + s.fCmt > 100 && s.brkArea > 0.05 ? 1 : 0; // droplets carried up by the refill
  for (let i = 0; i < N; i++) {
    const g = 1 - gone[i],
      q = s.heatW * AX[i];
    hGone += q * gone[i];
    if (g < 1e-5) continue;
    const w = water ? clamp((s.level - FUEL_BOT - i * DZ) / DZ) : 0,
      dry = 1 - w;
    s.wasWet[i] = w;
    let t = T[i];
    // bare rods, or rods whose water is being torn away by the blowdown, stay dry until they cool
    if (t > 620 && (dry > 0.6 || torn)) dryHot[i] = 1;
    else if (w > 0.3 && t < 430) dryHot[i] = 0;
    const h1 = w * HW * g * (dryHot[i] ? (torn ? 0.17 : 0.09) : 1);
    const tk = t + 273.15;
    const h2_ = dry * g * RAD * (tk * tk + TmK * TmK) * (tk + TmK);
    const h3 = dry * (W * 1700 + mist * 6000); // W/K: steam at 2100 J/kg/K, 80 percent effective
    let Q = q * g;
    // Zirconium burns in steam: Baker-Just parabolic law on a 0.57 mm wall.
    if (dry > 0 && t > 750 && ox[i] < 1) {
      const k = 243 * Math.exp(-22900 / tk);
      let dx = Math.min(1 - ox[i], Math.sqrt(ox[i] * ox[i] + k * dt) - ox[i]) * dry;
      let dz = dx * MZR * g;
      const cap = Math.max(0, (W * dt + steamLeft) * 2.0); // 0.395 kg of steam per kg burnt
      if (dz > cap) {
        dz = cap;
        dx = dz / (MZR * g);
      }
      ox[i] += dx;
      burnt += dz;
      const used = dz * 0.395;
      steamLeft -= Math.max(0, used - W * dt);
      W = Math.max(0, W - used / dt);
      Q += (dz * Q_OX) / dt;
      h2 += dz * 0.0442;
    }
    const C = CN * g,
      H = h1 + h2_ + h3 + 1e-3;
    const Tinf = (Q + h1 * Tw + h2_ * Tm + h3 * Ts) / H;
    const e = -Math.expm1((-H * dt) / C);
    let tn = t + (Tinf - t) * e;
    // the time-integral of the temperature shares the heat out between the sinks
    let area = Tinf * dt + ((t - Tinf) * e * C) / H;
    eW += h1 * (area - Tw * dt);
    eM += h2_ * (area - Tm * dt);
    const eS = h3 * (area - Ts * dt);
    eM += eS;
    if (h3 > 0) Ts = Math.min(tn, Ts + 0.8 * (area / dt - Ts) * dry);
    // melting and freezing at one temperature
    if (tn > TMELT && lf[i] < 1) {
      const m = Math.min(1 - lf[i], (CN * (tn - TMELT)) / LN);
      lf[i] += m;
      tn -= (m * LN) / CN;
      if (lf[i] > mf[i]) mf[i] = lf[i];
    } else if (tn < TMELT && lf[i] > 0) {
      const m = Math.min(lf[i], (CN * (TMELT - tn)) / LN);
      lf[i] -= m;
      tn += (m * LN) / CN;
    }
    rate = Math.max(rate, (tn - t) / dt);
    T[i] = tn;
    const bare = tn * dry + (s.tW + Math.min(tn - s.tW, (s.heatW / P0) * 37 + (dryHot[i] ? tn - s.tW : 0))) * w;
    if (bare > peak) peak = bare;
    const dg = Math.max(smooth(1150, 1700, bare), clamp((ox[i] - 0.12) / 0.5));
    if (dg > dmg[i]) dmg[i] = dg;
    // molten fuel runs down to the bottom of the vessel
    if (lf[i] > 0.45) {
      const d = Math.min(g, (((lf[i] - 0.4) * dt) / 2400) * (1 + 3 * gone[i]));
      gone[i] += d;
      down += d;
      s.fD += d;
      s.eD += d * (CN * tn + LN * lf[i]);
    }
  }
  if (burnt > 0) {
    s.eChem += burnt * Q_OX;
    s.h2P += h2;
    const m = Math.min(s.mS, burnt * 0.395);
    s.mS -= m;
    s.mExt -= m;
    s.eExt -= m * HG;
  }
  s.tClad += (peak - s.tClad) * -Math.expm1(-dt / 3);
  s.tRate = rate;
  s.fDrate = down / dt;
  s.oxRate = burnt / dt; // the thin skin follows in seconds
  // debris at the bottom of the vessel, and under it once the vessel has failed
  const f = s.fD + s.fX;
  if (f > 0) {
    s.eD += (hGone * dt * s.fD) / f;
    s.eX += (hGone * dt * s.fX) / f;
    if (s.fD > 1e-6) {
      const td = debrisT(s.eD, s.fD),
        a = Math.min(1, s.fD / 1.5);
      if (s.vl > 1) {
        const e = Math.min(9e6 * a * dt, CN * s.fD * Math.max(0, td - Tw) * 0.5);
        s.eD -= e;
        eW += e;
      } else {
        const e = swap(td, CN * s.fD, Tm, CM, 6e-7 * a * (td + 273) ** 3, dt);
        s.eD -= e;
        eM += e;
      }
      const e = swap(td, CN * s.fD, s.tWall, CWALL, 4500 * a * (s.vl > 1 ? 0.12 : 1), dt);
      s.eD -= e;
      s.tWall += e / CWALL;
    }
  }
  // vessel bottom: cooled by water inside, or by a flooded floor outside
  if (s.vl > 1) {
    const e = swap(s.tWall, CWALL, Tw, s.mW * CL + 1, 2e5, dt);
    s.tWall -= e / CWALL;
    eW += e;
  }
  // (the passive plant is built for that; the older one wears insulation that keeps water off)
  if (s.mSu / 1000 / FLOOR > 1.5) {
    const e = swap(s.tWall, CWALL, s.eSu / (s.mSu * CL), s.mSu * CL, s.tWall < 130 ? 1.5e4 : s.passive ? 6e4 : 5e3, dt);
    s.tWall -= e / CWALL;
    s.eSu += e;
  }
  // hot steel under load creeps: hours at 900 C, minutes at 1100 C, faster under pressure
  if (s.fD > 0.4 && s.tWall > 700) s.creep += (dt / 3600) * Math.exp((s.tWall - 1000) / 45) * (1 + s.p / 3);
  if (!s.breach && s.creep > 1) {
    s.breach = true;
    s.tBreach = s.t;
    jolt(s);
    say(s, 'breach', 'crit', 'Molten fuel eats through the bottom of the reactor and falls to the floor.');
  }
  if (s.breach && s.fD > 0) {
    const k = -Math.expm1(-dt / 25),
      d = s.fD * k;
    s.fD -= d;
    s.fX += d;
    s.eX += s.eD * k;
    s.eD -= s.eD * k;
  }
  s.eToWater = eW;
  s.eToMetal = eM;
}
const debrisT = (e, f) => {
  const u = e / f,
    a = CN * TMELT;
  return u < a ? u / CN : u < a + LN ? TMELT : (u - LN) / CN;
};

// The 1986 reactor after its lid has gone: hot rubble and burning graphite
// open to the sky.
function openCore(s, dt) {
  const { T, mf } = s,
    h = (s.t - s.tDestroyed) / 3600;
  const burn = 6.0e7 * Math.exp(-h / 60) * smooth(0, 0.5, h); // W, graphite fire
  s.eChem += burn * dt;
  let peak = 0;
  for (let i = 0; i < N; i++) {
    const q = (s.heatW + burn) * AX[i],
      tk = T[i] + 273.15;
    const H = 3.5 * RAD * tk * tk * tk + 900,
      Tinf = 20 + q / H,
      tn = T[i] + (Tinf - T[i]) * -Math.expm1((-H * dt) / CN);
    s.eExt -= q * dt - (tn - T[i]) * CN;
    T[i] = tn;
    peak = Math.max(peak, tn);
    mf[i] = Math.max(mf[i], Math.min(0.75, h / 30) * (i < 4 ? 1 : 0.8));
  }
  s.tClad = peak;
  s.tRate = 0;
  s.oxRate = 0;
  s.eToWater = 0;
  s.eToMetal = 0;
}

// ---- reactor water -----------------------------------------------------------
const steamFlux = (p, back) => {
  // kg/m2/s through a hole, choked or not
  if (p <= back) return 0;
  const r = back / p;
  return 1460 * p * (r < 0.55 ? 1 : Math.sqrt(Math.max(0, 1 - ((r - 0.55) / 0.45) ** 2)));
};

const mixIn = (s, m, T) => {
  if (m > 0) {
    s.tW = (s.mW * s.tW + m * T) / (s.mW + m);
    s.mW += m;
  }
};

// Let water flash to steam (or steam condense) until the two agree. mismatch() is
// how much too hot the water would be for the steam's density if dm kg had flashed:
// it only ever falls with dm, so a guarded secant always lands.
function mismatch(m, u, S, dm) {
  const mw = m - dm,
    T = (u - dm * HG) / (mw * CL),
    vg = Math.max(0.6, VP - mw / rhoL(T));
  return T - find(invG, Math.max(S + dm, 0.01) / vg);
}
function equilibrate(s, dt) {
  if (s.mW < 200) return;
  const m = s.mW,
    u = m * CL * s.tW,
    S = s.mS,
    g0 = mismatch(m, u, S, 0);
  if (Math.abs(g0) < 0.02) return;
  let lo = 0,
    hi = 0,
    glo = g0,
    ghi = g0,
    share = 1;
  if (g0 > 0) {
    hi = 0.35 * m;
    ghi = -1e3;
  } else {
    // steam over cold water: slow in the still pressuriser, quick in a half empty vessel
    share = -Math.expm1(-dt / (m / rhoL(s.tW) < LV[4] ? 60 : s.ac ? 1e9 : 14400));
    lo = -0.98 * S;
    glo = 1e3;
  }
  const vg = Math.max(0.6, VP - m / rhoL(s.tW)),
    L = HG - CL * s.tW;
  let dm = g0 / (L / (m * CL) + 45 * (1 / Math.max(S, 1) + 1 / (rhoL(s.tW) * vg))); // first guess: 45 K per e-fold of density
  for (let k = 0; k < 14; k++) {
    if (dm <= lo || dm >= hi) dm = 0.5 * (lo + hi);
    const g = mismatch(m, u, S, dm);
    if (g > 0) {
      lo = dm;
      glo = g;
    } else {
      hi = dm;
      ghi = g;
    }
    if (Math.abs(g) < 0.03 || hi - lo < 0.01) break;
    dm =
      Math.abs(glo) < 900 && Math.abs(ghi) < 900
        ? lo + ((hi - lo) * glo) / (glo - ghi)
        : g > 0
          ? dm * 1.6 + 0.5
          : 0.5 * (lo + hi);
    if (k > 5) dm = 0.5 * (lo + hi);
  }
  dm *= share;
  s.mW = m - dm;
  s.mS = S + dm;
  s.tW = (u - dm * HG) / (s.mW * CL);
  s.flashed += dm;
}

// Steam (and swept-out water) through one opening. pset: the pressure it holds.
function opening(s, area, pset, vElev, entrain, dt) {
  outS = outL = 0;
  if (area <= 0) return;
  const ts = tsat(pset),
    vl = s.mW > 0 ? s.mW / rhoL(s.tW) : 0,
    vg = Math.max(0.6, VP - vl);
  const x = vl > vElev ? (entrain > 0.25 ? 0.9 : 0.4) : entrain;
  const need = Math.max(0, s.mS - rhoG(ts) * vg) + (s.mW > 200 ? Math.max(0, s.mW * CL * (s.tW - ts)) / (HG - CL * ts) : 0);
  outS = Math.min(need, area * (1 - x) * steamFlux(s.p, s.pC) * dt);
  if (outS > 0.9 * s.mS) {
    // more than is there: the water boils on to supply it
    const m = Math.min(s.mW * 0.2, outS - 0.9 * s.mS),
      u = s.mW * CL * s.tW - m * HG;
    if (s.mW > 200 && u > 0) {
      s.mW -= m;
      s.mS += m;
      s.tW = u / (s.mW * CL);
    }
    outS = Math.min(outS, 0.9 * s.mS);
  }
  if (s.mW > 200 && x > 0) {
    const r = rhoL(s.tW),
      sub = Math.max(0, s.p - Math.max(psat(s.tW), s.pC)) * 1e6,
      a = 0.6 * Math.sqrt(2 * r * sub);
    const b = 2600 * Math.max(0, s.p - s.pC) + (vl > vElev ? 0.6 * r * Math.sqrt(2 * 9.8 * 0.03 * (vl - vElev)) : 0);
    outL = Math.min(0.35 * s.mW, area * x * Math.sqrt(a * a + b * b) * dt);
    if (vl > vElev && entrain < 0.05) outL = Math.min(outL, (vl - vElev) * r + area * entrain * b * dt);
  }
}
let outS = 0,
  outL = 0;

// What leaves the reactor lands in the building: steam into its air, taking heat
// from the hot steel on the way and hydrogen with it, water onto its floor.
function dump(s, sm, lm) {
  if (sm > 0) {
    const over = Math.max(0, s.tM - s.tW),
      x = Math.min(sm * 1200 * over, CM * over * 0.2);
    s.tM -= x / CM;
    if (s.h2P > 0) {
      const h = Math.min(1, (sm / Math.max(1, s.mS + sm)) * 1.2) * s.h2P;
      s.h2P -= h;
      s.mH += h;
      s.uG += h * CVH * s.tC;
      s.eExt += h * CVH * s.tC;
    }
    s.mS -= sm;
    s.mV += sm;
    s.uG += sm * HG + x;
  }
  if (lm > 0) {
    s.mW -= lm;
    addSump(s, lm, s.tW);
  }
}

function primary(s, dt) {
  const P = s.passive;
  s.flashed = 0;
  s.fInject = s.fDrain = s.fCmt = s.fAcc = s.fRelief = s.fBreak = 0;
  // --- heat from the fuel, and the steel it all sits in
  const wet = clamp(s.vl / 200);
  s.tM += s.eToMetal / CM;
  if (s.mW > 200) {
    s.tW += s.eToWater / (s.mW * CL);
    const e = swap(s.tM, CM, s.tW, s.mW * CL, 2e7 * wet * wet + 100, dt);
    s.tM -= e / CM;
    s.tW += e / (s.mW * CL);
  } else s.tM += s.eToWater / CM;
  const loss = swap(s.tM, CM, s.tC, 1e9, 4500, dt);
  s.tM -= loss / CM;
  s.toGasQ = loss;

  // --- how fast the water goes round: the pumps, or hot water rising
  const sgWet = clamp(s.mG / (0.22 * SGMAX));
  const loopFull = smooth(0.58, 0.8, s.level);
  const prhrWet = P ? clamp((s.mPool / POOL0 - HX_LO) / (HX_HI - HX_LO)) * s.vPool : 0;
  const sink = Math.max(sgWet, prhrWet, 0.12);
  s.natural = 0.045 * Math.cbrt(clamp(s.heatW / P0 / 0.03, 0, 3)) * sink * loopFull;
  s.qPrimary = s.reactor === 'rbmk' ? s.coreFlow : Math.cbrt(s.nPrimary ** 3 * clamp((s.level - 0.45) / 0.3) + s.natural ** 3);

  // --- boiler tubes; with the loops half empty, steam still condenses there
  if (s.mW > 200) {
    const two = s.level < 0.97 ? 0.06 / (1 + s.h2P / 15) : 0, // hydrogen blankets the tubes
      fl = Math.max(Math.pow(s.qPrimary, 0.8), two) * (s.tG > s.tW ? 0.3 : 1);
    const cg = s.mG * CL + 5e7,
      e = swap(s.tW, s.mW * CL, s.tG, cg, UASG * sgWet * fl, dt);
    s.tW -= e / (s.mW * CL);
    s.tG += e / cg;
    s.eSg = e / dt;
  } else s.eSg = 0;

  // --- the pool heat exchanger: natural circulation up to the pool and back
  s.qPrhr = 0;
  s.qPool = 0;
  if (P && prhrWet > 0 && s.mW > 200 && s.mPool > 1000) {
    const dT = s.tW - s.tPool,
      drive = Math.cbrt(clamp(dT / 270)) * (s.level > 0.62 ? 1 : 0.5);
    if (dT > 0) {
      const e = swap(s.tW, s.mW * CL, s.tPool, s.mPool * CL, 2.7e5 * prhrWet * (0.3 + 0.7 * drive), dt);
      s.tW -= e / (s.mW * CL);
      s.tPool += e / (s.mPool * CL);
      s.qPrhr = e / dt;
      s.qPool = prhrWet * drive;
    }
  }

  // --- water in
  const room = Math.max(0, VP - 24 - s.mW / rhoL(s.tW)) * 900; // kg of cold water that still fits
  const back = s.pC;
  const leaky = s.breach || s.brkArea > 0;
  if (
    P
      ? s.scrammed && s.grid && s.seaOk && !s.cmtOn && !s.wiresCut && s.level > 0.9
      : s.scrammed && s.ac && !s.injOn && s.injOk && s.injThrottle > 0 && s.level > 0.9 && s.mTank > 1e4
  ) {
    // charging pump: tops the loops up as the water cools and shrinks
    const m = Math.min(15 * dt, Math.max(0, (300 - s.mW / rhoL(s.tW)) * 900));
    if (P) {
      s.mExt += m;
      s.eExt += m * CL * 30;
    } else s.mTank -= m;
    mixIn(s, m, 30);
  }
  if (s.nInject > 0.05 && !P) {
    let w =
      s.nInject * s.injThrottle * (s.p < 13 ? 48 * Math.sqrt(1 - s.p / 13) : 0) +
      (s.p < 1.5 ? s.nInject * s.injThrottle * 400 * Math.sqrt(1 - s.p / 1.5) : 0);
    let m = w * dt,
      T = 30;
    const spill = s.broken.inject;
    if (!spill && !leaky && !s.bleed) m = Math.min(m, room);
    if (s.mTank > 0.08 * TANK0 && !s.recirc) {
      m = Math.min(m, s.mTank);
      s.mTank -= m;
    } else {
      if (!s.recirc) {
        s.recirc = true;
        if (s.mSu > 1e5) say(s, 'recirc', 'info', 'The tank is empty. The pumps now drink the spilled water from the floor.');
      }
      if (s.debris && !s.screensClogged && (s.tClog += dt) > 900) {
        s.screensClogged = true;
        jolt(s);
        say(s, 'clog', 'crit', 'Torn insulation blocks the floor drains. The pumps choke and stop.');
      }
      if (s.screensClogged || s.mSu < 5e4) m = 0;
      else {
        m = Math.min(m, s.mSu * 0.5);
        const ts = s.eSu / (s.mSu * CL);
        s.mSu -= m;
        s.eSu -= m * CL * ts;
        T = s.seaOk && s.seaPumpOk ? ts - 0.6 * Math.max(0, ts - 22) : ts;
        s.eExt -= m * CL * (ts - T);
      }
    }
    s.fInject = m / dt;
    if (spill) addSump(s, m, T);
    else mixIn(s, m, T);
  }
  // nitrogen-driven tanks both designs have; shut off when the crew lowers the pressure on purpose
  if (s.mAcc > 0 && !s.disabled && s.p < 4.4 && !(s.pSet < 15 && !leaky && !s.bleed && !s.adsOn && !s.reliefStuck)) {
    const full = 100000,
      pa = (4.4 * 60) / (60 + (full - s.mAcc) / 1000);
    if (pa > s.p) {
      const m = Math.min(s.mAcc, 1.15 * Math.sqrt((pa - s.p) * 1e6) * dt, leaky || s.adsOn ? 1e9 : room);
      s.mAcc -= m;
      s.fAcc = m / dt;
      mixIn(s, m, 40);
      if (m > 60 * dt && !s.breach) say(s, 'accum', 'info', 'Pressurised tanks squirt their water in. No pump is needed.');
    }
  }
  if (P && s.cmtOn && s.mCmt > 0) {
    const m = Math.min(s.mCmt, 190 * dt, leaky || s.adsOn ? 1e9 : room);
    s.mCmt -= m;
    s.fCmt = m / dt;
    mixIn(s, m, 40);
  }
  if (P && s.vDrain > 0 && s.mPool > 2000 && !s.disabled) {
    // metres of water between the pool's surface and the water already in the reactor:
    // once the reactor is full the flow stops by itself, and starts again as it boils
    const vl = s.mW / rhoL(s.tW),
      y = vl < V_NOZZLE ? 13 : vl < 250 ? 13 + (8 * (vl - V_NOZZLE)) / (250 - V_NOZZLE) : 21 + (12 * (vl - 250)) / 70;
    const dp = (22 + (11 * s.mPool) / POOL0 - y) * 0.0098 + s.pC - s.p;
    if (dp > 0) {
      if (s.broken.drain) {
        /* the pool empties onto the floor, see stores() */
      } else {
        const m = Math.min(s.mPool * 0.5, DRAIN0 * s.vDrain * Math.sqrt(dp / 0.196) * dt, 1000 * Math.max(0, VP - 22 - vl) + 1);
        s.mPool -= m;
        s.fDrain = m / dt;
        mixIn(s, m, s.tPool);
        say(s, 'drainOpen', 'good', 'The pool pours into the reactor. Gravity does the pumping.');
      }
    }
  }
  if (s.mW < 0) s.mW = 0;

  // --- pressuriser heaters and spray hold the pressure while there is power
  if (s.ac && s.brkArea === 0 && !s.reliefStuck && !s.adsOn && !s.bleed && !s.cmtOn && s.level > 0.97) {
    const vg = VP - s.mW / rhoL(s.tW),
      goal = rhoG(tsat(s.pSet)) * vg - s.mS;
    const m = clamp(goal, -25 * dt, 2.2 * dt);
    if (m > 0) {
      const e = m * (HG - CL * s.tW);
      s.mW -= m;
      s.mS += m;
      s.eExt += e;
    } else {
      const e = -m * HG;
      s.tW = (s.mW * CL * s.tW + e) / ((s.mW - m) * CL);
      s.mW -= m;
      s.mS += m;
    }
  }

  // --- full to the brim: water does not compress, so the valves pass water
  let relS = 0,
    relL = 0,
    brkS = 0,
    brkL = 0;
  const over = s.mW - (VP - 3.2) * rhoL(s.tW);
  s.solid = false;
  if (over > 0 && !s.breach) {
    const m = Math.min(over, 260 * dt);
    dump(s, 0, m);
    if (s.brkArea > 0) brkL = m;
    else {
      relL = m;
      s.solid = !s.adsOn && !s.bleed && !s.reliefStuck && s.tW < 345;
    }
  }
  // --- flash, find the pressure, let it out
  equilibrate(s, dt);
  pressure(s);
  if (s.breach) {
    // a hole in the bottom: everything leaves
    const m = Math.min(s.mW, 400 * dt);
    s.mW -= m;
    addSump(s, m, Math.min(s.tW, tsat(s.pC) + 60));
    s.eSu += m * CL * Math.max(0, s.tW - tsat(s.pC) - 60);
    const g = s.mS * -Math.expm1(-dt / 15);
    dump(s, g, 0);
    s.mH += s.h2P * 0.2;
    s.eExt += s.h2P * 0.2 * CVH * s.tC;
    s.uG += s.h2P * 0.2 * CVH * s.tC;
    s.h2P *= 0.8;
  } else {
    if (s.brkArea > 0) {
      const en = 0.8 * clamp((s.p - s.pC - 0.12) / 1.2) * clamp(s.vl / 40);
      opening(s, s.brkArea, s.pC, s.brkV, en, dt);
      brkS = outS;
      brkL += outL;
      dump(s, outS, outL);
    }
    // (valves opened in this very step pass nothing until the next, shorter one)
    if ((s.adsOn || s.bleed || s.reliefStuck > 0) && s.tValve !== s.t) {
      const a = s.adsOn ? 0.012 + 0.32 * s.vRelief ** 3 : s.bleed ? 0.0045 : s.reliefStuck;
      const en = s.adsOn ? 0.5 * clamp((s.p - s.pC - 0.3) / 6) : s.reliefStuck ? 0.55 * clamp((s.vl - 100) / 50) : 0;
      opening(s, a, s.pC, s.adsOn ? VP - 14 : s.bleed ? VP - 14 : VP - 6, en, dt);
      relS = outS;
      relL += outL;
      dump(s, outS, outL);
    }
    if (s.h2P > 0 && (s.brkArea > 0 || s.adsOn || s.bleed || s.reliefStuck > 0)) {
      const h = s.h2P * -Math.expm1(-dt * (s.brkArea + (s.adsOn ? 0.3 * s.vRelief : 0.001)));
      s.h2P -= h;
      s.mH += h;
      s.uG += h * CVH * s.tC;
      s.eExt += h * CVH * s.tC;
    }
    // spring-loaded relief valves: open at 16.3 MPa and let out just enough
    if (s.p > 16.3) {
      if (s.solid) outS = outL = 0;
      else opening(s, 0.0076, 16.3, VP, 0, dt);
      relS += outS;
      relL += outL;
      dump(s, outS, outL);
      pressure(s);
      if (s.p > 16.4 && s.h2P > 0) {
        // hydrogen lifts the valve too
        const f = Math.min(0.5, 1 - 16.3 / s.p),
          h = s.h2P * f,
          m = s.mS * f;
        s.h2P -= h;
        s.mH += h;
        s.uG += h * CVH * s.tC;
        s.eExt += h * CVH * s.tC;
        s.mS -= m;
        s.mV += m;
        s.uG += m * HG;
      }
      if (s.seeRelief > 2 && !s.reliefStuck)
        say(s, 'relief', 'warn', 'The reactor’s relief valve lifts. Its own cooling water leaves as steam.');
    }
  }
  s.fRelief = (relS + relL) / dt;
  s.fBreak = (brkS + brkL) / dt;
  const lag = -Math.expm1(-dt / (s.p - s.pC > 1 ? 0.4 : 8)); // what the picture shows does not flicker
  s.seeRelief += (s.fRelief - s.seeRelief) * lag;
  s.seeBreak += (s.fBreak - s.seeBreak) * lag;
  s.seeP += (s.p - s.seeP) * lag;
  if (s.mW < 1) s.mW = Math.max(0, s.mW);
  pressure(s);
  // steam made in the core, smoothed: it cools the bare fuel above the water
  const made = (Math.max(0, s.eToWater / dt) / (HG - CL * s.tW)) * clamp(1 - (tsat(Math.max(s.p, 0.05)) - s.tW) / 12);
  s.wBoil += (made - s.wBoil) * -Math.expm1(-dt / 3);
  s.vl = s.mW > 0 ? s.mW / rhoL(s.tW) : 0;
  s.level = levelOf(s.vl);
  s.netW += (Math.abs(s.mW - s.mW0) / dt - s.netW) * Math.min(1, dt / 5);
  s.mW0 = s.mW;
  if (!s.adsOn) {
    const a = s.reliefStuck ? 1 : s.bleed ? 1 : clamp(s.seeRelief / RELIEF0);
    s.vRelief += (a - s.vRelief) * -Math.expm1(-dt / 2);
  }
}
function pressure(s) {
  if (s.solid) {
    s.p = Math.max(16.31, psat(s.tW));
    return;
  } // full to the brim: water does not compress
  const vl = s.mW > 0 ? s.mW / rhoL(s.tW) : 0,
    vg = Math.max(0.6, VP - vl);
  const ph = ((s.h2P * 4124 * (s.tM + 273)) / vg) * 1e-6;
  s.p = clamp(
    psat(find(invG, Math.max(s.mS, 1e-3) / vg)) + ph * 0.5,
    s.breach || s.brkArea > 0 || s.adsOn ? s.pC * 0.999 : 0.02,
    18,
  );
}

// ---- boiler, turbine and sea -------------------------------------------------
const boilerC = (s) => s.mG * CL + 5e7;
function boiler(s, dt) {
  const seaUp = s.seaOk && s.nSea > 0.2 && s.ac && !s.broken.steam;
  let out = 0,
    sky = 0;
  s.fAux = 0;
  s.fFeed = 0;
  // set point: turbine throttle at power, then the crew cools the plant down gently
  let ts = s.scrammed ? 288 : s.sgTset;
  if (s.scrammed && seaUp && s.crew) ts = Math.max(130, 286 - 28 * Math.max(0, (s.t - s.tScram) / 3600 - 1));
  if (s.scrammed && s.broken.steam) ts = Math.max(101, s.tG - 1.2 * dt);
  s.pSet = ts < 280 && s.ac ? Math.max(2.2, psat(Math.min(345, ts + 55))) : 15.5;
  if (s.tG > ts && s.mG > 100) {
    out = Math.min(s.mG * 0.5, (boilerC(s) * (s.tG - ts)) / (HG - CL * ts), 1.15 * FEED0 * dt);
    const e = out * HG,
      u = boilerC(s) * s.tG - e;
    s.mG -= out;
    s.tG = u / boilerC(s);
    s.mExt -= out;
    s.eExt -= e;
    if (!seaUp) sky = out;
  }
  s.fSteam = out / dt;
  s.fSky = sky / dt;
  if (!s.scrammed) s.fSteam = Math.min(s.fSteam, FEED0 * 1.02);
  // feed water back in
  const want = Math.max(0, SG0 - s.mG) / 40 + s.fSteam;
  if (s.nFeed > 0.02 && s.feedOk && (seaUp || !s.scrammed) && s.mG < SG0 * 1.02) {
    const w = Math.min(want, FEED0 * s.nFeed * 1.05),
      m = w * dt,
      T = s.scrammed ? 60 : 225;
    s.tG = (boilerC(s) * s.tG + m * CL * T) / (boilerC(s) + m * CL);
    s.mG += m;
    s.mExt += m;
    s.eExt += m * CL * T;
    s.fFeed = w;
  }
  // backup pump: electric while there is power, otherwise driven by the boiler's own steam
  if (s.scrammed) {
    const elec = s.auxOk && s.ac,
      turb = !s.passive && s.auxOk && s.steamPumpOk && s.dc && s.tG > 165;
    let w = 0;
    if (!s.passive && (elec || turb) && s.fFeed < 5 && s.mTank > 5000 && s.mG < SG0 * 1.01) {
      w = Math.min(60, want);
      const m = Math.min(s.mTank, w * dt);
      // the condenser gives the water back, the sky does not
      if (seaUp) {
        s.mExt += m;
        s.eExt += m * CL * 30;
      } else s.mTank -= m;
      s.tG = (boilerC(s) * s.tG + m * CL * 30) / (boilerC(s) + m * CL);
      s.mG += m;
      s.fAux = m / dt;
      s.fFeed += s.fAux;
      if (!s.ac && s.t - s.tNoAc > 15 && s.brkArea === 0)
        say(s, 'backupStart', 'good', 'A backup pump starts, driven by the reactor’s own steam. It needs batteries.');
    }
    // a pump on steam does not stop each time the boiler is full: it is turned down to a trickle
    const turning = w > 0.5 || (turb && !elec && s.mTank > 5000 && s.mG > 0.5 * SG0);
    s.nAux = turning ? Math.min(1, s.nAux + dt / 8) : coast(s.nAux, dt, 10, 0.01);
    if (!s.passive && !s.crewRefilled && s.crew && s.siteOpen && s.brkArea === 0 && !s.bleed && s.mTank < 0.14 * TANK0) {
      s.crewRefilled = true;
      jolt(s);
      say(s, 'refill', 'good', 'Fire engines arrive and refill the emergency tank by hose.');
    }
    if (s.crewRefilled && s.mTank < 0.75 * TANK0) {
      const m = 30 * dt;
      s.mTank += m;
      s.mExt += m;
      s.eExt += m * CL * 30;
    }
  }
  s.mwe = s.scrammed ? 0 : MWE * clamp(s.fSteam / FEED0, 0, 1.02) * s.nTurbine;
  s.seaLoad = seaUp ? clamp(s.fSteam / FEED0 + 0.06, 0, 1) : 0;
}

// ---- the pool, the roof tank, the cracked wall ---------------------------------
function stores(s, dt) {
  s.fCrack = 0;
  s.qPoolSteam = 0;
  s.fFilm = 0;
  // its valves take a moment, and the water another one to run down the shell
  s.vFilm = toward(s.vFilm, s.filmOn && s.mRoof > 0 && !s.disabled ? 1 : 0, dt / 12);
  if (!s.passive) return;
  if (s.poolCrack || s.broken.drain) {
    const floor = s.broken.drain ? 0.01 : s.crackAt,
      h = (s.mPool / POOL0 - floor) * 11;
    if (h > 0) {
      const a = (s.poolCrack ? s.crackArea : 0) + (s.broken.drain ? 0.02 : 0);
      const m = Math.min(s.mPool * 0.3, s.mPool - floor * POOL0, a * 0.6 * 1000 * Math.sqrt(2 * 9.8 * h) * dt);
      s.mPool -= m;
      s.fCrack = m / dt;
      addSump(s, m, s.tPool);
    }
  }
  const tb = tsat(s.pC);
  if (s.tPool > tb && s.mPool > 100) {
    const m = Math.min(s.mPool, (s.mPool * CL * (s.tPool - tb)) / (HG - CL * tb));
    const u = s.mPool * CL * s.tPool - m * HG;
    s.mPool -= m;
    s.tPool = u / (s.mPool * CL);
    s.mV += m;
    s.uG += m * HG;
    s.qPoolSteam = m / dt;
    if (m > 0) say(s, 'poolBoil', 'info', 'The pool begins to boil. Its steam rises and carries the heat away.');
  }
  s.seePool += (s.qPoolSteam - s.seePool) * -Math.expm1(-dt / 600);
  // Standpipes in the roof tank: generous at first, then just enough for three days.
  if (s.filmOn && s.mRoof > 0 && !s.disabled) {
    const f = s.mRoof / ROOF0;
    s.fFilm = Math.min(s.mRoof / dt, (f > 0.75 ? 28 : f > 0.5 ? 14 : f > 0.25 ? 9.5 : 6.6) * s.vFilm);
    const m = s.fFilm * dt;
    s.mRoof -= m;
    s.mExt -= m;
    s.eExt -= m * CL * 20;
    if (s.mRoof < 1) {
      s.mRoof = 0;
      say(s, 'roofEmpty', 'info', 'The roof tank is empty after three days. Air alone cools the shell now.');
    }
  }
}

function addSump(s, m, T) {
  // water onto the floor; the part above boiling flashes
  if (m <= 0) return;
  const tb = tsat(s.pC);
  if (T > tb) {
    const x = Math.min(1, (CL * (T - tb)) / (HG - CL * tb)),
      v = m * x;
    s.mV += v;
    s.uG += v * HG;
    s.mSu += m - v;
    s.eSu += m * CL * T - v * HG;
  } else {
    s.mSu += m;
    s.eSu += m * CL * T;
  }
}

// ---- the building ---------------------------------------------------------------
const C1 = 3.2e9,
  C2 = 1.25e10; // J/K: steel and concrete skin, deeper concrete
const CSH = 1.7e9; // J/K: the passive plant's steel shell
function gasT(s) {
  const c = CVA * s.mA + CVV * s.mV + CVH * s.mH;
  s.tC = (s.uG - HV0 * s.mV) / c;
  const k = (s.tC + 273.15) / s.Vc;
  s.pV = 461.5 * s.mV * k * 1e-6;
  s.pC = s.pV + (287 * s.mA + 4124 * s.mH) * k * 1e-6;
  return c;
}
// Fog: vapour the air cannot hold falls as rain.
function rain(s, c) {
  for (let k = 0; k < 2; k++) {
    const ps = psat(s.tC);
    if (s.pV <= ps) return c;
    const L = HV0 + (CVV - CL) * s.tC,
      i = Math.max(1, Math.min(NT - 3, s.tC | 0));
    const m = (s.pV - ps) / ((461.5e-6 * (s.tC + 273.15)) / s.Vc + ((PS[i + 1] - PS[i]) * L) / c);
    const d = Math.min(m, s.mV * 0.6);
    s.mV -= d;
    s.uG -= d * CL * s.tC;
    s.mSu += d;
    s.eSu += d * CL * s.tC;
    c = gasT(s);
  }
  return c;
}
// Heat into one wall, J. What condenses on it runs down to the floor. In the passive
// plant the shell's gutter leads back to the pool, which also lies open under the
// dome: about half of what drips from the rest of the building lands in it.
function wall(s, dt, Tw, Cw, A, share, tDew, u, Lh, c, cg) {
  let q = swap(s.tC, c, Tw, Cw, 6 * A, dt);
  s.uG -= q;
  if (tDew > Tw) {
    const e = Math.min(swap(tDew, cg, Tw, Cw, u * A, dt), s.mV * 0.25 * Lh),
      m = e / Lh;
    s.mV -= m;
    s.uG -= m * (HV0 + CVV * tDew);
    q += e;
    const g = m * share,
      r = m - g;
    if (g > 0) {
      s.tPool = (s.mPool * s.tPool + g * tDew) / (s.mPool + g);
      s.mPool += g;
      s.fGutter += g / dt;
    }
    s.mSu += r;
    s.eSu += r * CL * tDew;
  }
  return q;
}
function containment(s, dt) {
  const P = s.passive;
  if (s.destroyed) {
    s.mV = Math.max(500, s.mV * Math.exp(-dt / 60));
    s.uG = (CVA * s.mA + CVV * s.mV) * 40 + HV0 * s.mV;
    gasT(s);
    return;
  }
  s.uG += s.toGasQ || 0;
  // melted fuel on the floor: boils the water it lands in, then eats concrete
  if (s.fX > 1e-6) {
    const tx = debrisT(s.eX, s.fX),
      a = Math.min(1, s.fX / 3);
    if (s.mSu > 3000) {
      const e = Math.min(Math.max(0, s.eX - s.fX * CN * 150), 2.2e7 * a * dt),
        tb = tsat(s.pC),
        ts = s.eSu / (s.mSu * CL);
      s.eX -= e;
      const v = Math.min(s.mSu * 0.5, (e * 0.8) / (HG - CL * ts));
      s.mSu -= v;
      s.eSu -= v * CL * ts;
      s.mV += v;
      s.uG += v * HG;
      s.eSu += e - v * (HG - CL * ts);
    }
    if (tx > 1250) {
      const e = Math.min(4.5e4 * a * (tx - 1250) * dt, s.eX * 0.2);
      s.eX -= e;
      s.eExt -= 0.75 * e;
      s.pit += (0.12 * e) / (5.5e9 * 28); // an eighth of the heat goes down, into the 28 m2 under the vessel; most is lost upwards and to the sides
      s.uG += 0.25 * e;
      const h = Math.min(e * 1.9e-9, Math.max(0, 750 - s.h2mcci));
      s.h2mcci += h;
      s.mH += h;
      s.eExt += h * CVH * s.tC;
      s.uG += h * CVH * s.tC;
      const v = e * 1.4e-8;
      s.mV += v;
      s.mExt += v;
      s.uG += v * HG;
      s.eExt += v * HG;
    }
  }
  let c = gasT(s);
  c = rain(s, c);
  const tDew = Math.min(s.tC, tsat(Math.max(0.0007, s.pV)));
  // steam condensing on cold walls: Uchida, better the less air there is
  const u = Math.min(1500, 380 * Math.pow(Math.max(0.001, s.mV / Math.max(200, s.mA)), 0.707));
  const Lh = HV0 - (CL - CVV) * tDew,
    i = Math.max(1, Math.min(NT - 3, tDew | 0));
  const cg = c + ((Lh * s.Vc) / (461.5e-6 * (tDew + 273))) * (PS[i + 1] - PS[i]); // heat the vapour gives up per degree
  s.fGutter = 0;
  s.tS1 += wall(s, dt, s.tS1, C1, P ? 9000 : 12000, P ? 0.45 : 0, tDew, u, Lh, c, cg) / C1;
  const e12 = swap(s.tS1, C1, s.tS2, C2, P ? 0.9e5 : 1.7e5, dt);
  s.tS1 -= e12 / C1;
  s.tS2 += e12 / C2;
  if (P) {
    c = gasT(s);
    const dry = s.disabled ? 0.25 : 1,
      ok = s.mPool < POOL0;
    s.tShell += wall(s, dt, s.tShell, CSH, 4600, ok ? 0.985 : 0, tDew, u, Lh, c, cg) / CSH;
    // outside of the shell: a film of water that evaporates, and rising air
    let qf = 0;
    if (s.fFilm > 0) {
      const k = 7.6e8,
        ts = s.tShell; // W per MPa of vapour pressure
      const full = Math.max(0, psat(ts) - 0.0023) * k,
        lim = s.fFilm * 2.45e6;
      const sl = k * (psat(ts + 1) - psat(ts));
      qf = Math.min(lim, (full * -Math.expm1((-sl * dt) / CSH)) / ((sl * dt) / CSH + 1e-9));
    }
    const qa = swap(s.tShell, CSH, 20, 1e14, 8.0e4 * dry * (0.55 + 0.45 * Math.cbrt(clamp((s.tShell - 20) / 80, 0, 2))), dt);
    s.tShell -= (qa + qf * dt) / CSH;
    s.eExt -= qa + qf * dt;
    s.qAirW = qa / dt + qf;
  }
  // fans, coolers and sprays: need electricity and the sea
  c = gasT(s);
  // (an accident signal shuts the passive plant's fan lines, like every pipe through the shell)
  if (s.ac && !(P && (s.cmtOn || s.adsOn)) && ((s.seaOk && s.seaPumpOk) || s.tC < 45)) {
    const w = s.pC > 0.115 ? (P ? 4e5 : 1.3e6) : 1e5,
      wet = s.pV > psat(36) * 1.2;
    // never more than the vapour at hand can give, or the air itself would freeze
    const q = Math.min(swap(s.tC, wet ? cg : c, 36, 1e14, w, dt), wet ? (0.3 * s.mV * 2.3e6) / 0.92 : Infinity);
    if (q > 0) {
      const td = Math.min(s.tC, tsat(Math.max(0.0007, s.pV))),
        L = HV0 + CVV * s.tC - CL * td;
      const m = wet ? Math.min(s.mV * 0.35, (0.92 * q) / L) : 0;
      s.mV -= m;
      s.uG -= q + m * CL * td;
      s.eExt -= q;
      s.mSu += m;
      s.eSu += m * CL * td;
    }
    s.sprays = s.pC > 0.12;
  } else s.sprays = false;
  // the wet floor breathes: it evaporates into dry air and boils when hot
  gasT(s);
  if (s.mSu > 1000) {
    let ts = s.eSu / (s.mSu * CL);
    const tb = tsat(s.pC);
    let m = ts > tb ? (s.mSu * CL * (ts - tb)) / (HG - CL * tb) : clamp((psat(ts) - s.pV) * 40, 0, 6) * dt;
    m = Math.min(m, s.mSu * 0.3);
    s.mSu -= m;
    s.eSu -= m * HG;
    s.mV += m;
    s.uG += m * HG;
    if (s.eSu < 0) {
      s.uG += s.eSu;
      s.eSu = 0;
    }
  }
  if (P && s.mPool > 1000 && s.tPool < tsat(s.pC)) {
    const m = clamp((psat(s.tPool) - s.pV) * 12, 0, 3) * dt;
    s.mPool -= m;
    s.tPool -= (m * (HG - CL * s.tPool)) / (s.mPool * CL);
    s.mV += m;
    s.uG += m * HG;
  }
  rain(s, gasT(s));
  leaks(s, dt);
  hydrogen(s, dt);
}

function outflow(s, frac) {
  // a share of everything in the air leaves the building
  s.mExt -= s.mV * frac;
  s.eExt -= s.uG * frac;
  s.uG *= 1 - frac;
  s.mV *= 1 - frac;
  s.mA *= 1 - frac;
  s.mO *= 1 - frac;
  s.mH *= 1 - frac;
  const cs = s.csAir * frac;
  s.csAir -= cs;
  return cs;
}
// MPa, where half of such buildings would fail. Older concrete ones: 95 to 150 psi above the air
// outside (Surry, NUREG-1150 C.8). The passive one is the steel shell of an AP1000 when hot: 135 psi
// (NUREG-1793, 19.2.6.4), so it outlasts one hydrogen burn, and without its film of water it fails late.
const pBurst = (s) => (s.passive ? 1.03 : 0.95);
function leaks(s, dt) {
  const mt = s.mA + s.mV + s.mH;
  s.leak = 0;
  s.qVentKg = 0;
  if (!s.ctmtOpen) {
    // design leakage: half a thousandth of the air a day, more when over-pressurised
    s.leak += outflow(s, 6e-9 * dt * (1 + 60 * clamp((s.pC - 0.45) / 0.3))) * 0.3;
    // near bursting, the big lid of the older building lifts a hair and hisses into the
    // space under the roof, taking hydrogen along (Fukushima again)
    if (!s.passive && s.pC > 0.72) {
      const h = s.mH;
      s.leak += outflow(s, 2.4e-5 * dt * clamp((s.pC - 0.72) / 0.15)) * 0.1;
      s.h2Roof += (h - s.mH) * 0.15;
    }
    const pFail = pBurst(s),
      pVent = 0.5;
    // with no power the vent is cranked open by hand, in the dark: at Fukushima that took most of a day
    s.ventClock = s.pC > pVent ? s.ventClock + dt : 0;
    if (!s.passive && !s.vented && s.ventClock > (s.ac ? 900 : 17 * 3600) && s.ventOk && s.crew) {
      s.vented = 1;
      s.tVent = s.t;
      jolt(s);
      say(s, 'vent', 'crit', 'Pressure is near bursting. The crew opens a vent and lets radioactive steam out.');
    }
    if (s.vented && s.pC > 0.22) {
      const h = s.mH,
        f = -Math.expm1((-0.055 * steamFlux(s.pC, 0.101) * dt) / mt);
      s.qVentKg = (f * mt) / dt;
      s.leak += outflow(s, f) * 0.25;
      s.h2Roof += (h - s.mH) * 0.2; // some of it backs up through the ducts, as at Fukushima
    }
    if (!s.passive && s.h2Roof > 90 && (s.roofClock += dt) > 900) {
      s.explosionT = s.t;
      s.ctmtOpen = 1;
      s.openArea = 16;
      s.h2Roof = 0;
      jolt(s);
      say(s, 'explosion', 'crit', 'Hydrogen from the burnt fuel has leaked under the roof. It explodes.');
      s.leak += outflow(s, 0.5);
    }
    if (s.pC > pFail) burst(s, 0.6, 'The pressure is too much. The building around the reactor splits open.');
  }
  if (s.ctmtOpen) {
    gasT(s);
    const over = Math.max(0, s.pC - 0.1015),
      f = Math.min(0.5, over / s.pC);
    s.leak += outflow(s, f * 0.98);
    // a building torn open high and low is a chimney: warm wet air leaves, cold air comes in
    const v =
        s.openArea *
        (s.broken.containment ? 0.35 : 0.09) *
        Math.sqrt(9.8 * 25 * clamp((s.tC - 10) / 330, 0, 0.5) + 0.4 * (s.pV / 0.1)),
      x = -Math.expm1((-v * dt) / s.Vc);
    s.leak += outflow(s, x);
    gasT(s);
    const need = (Math.max(0, 0.1013 - s.pC) * 1e6 * s.Vc) / (287 * 288);
    s.mA += need;
    s.mO += 0.232 * need;
    s.uG += need * CVA * 15;
    s.eExt += need * CVA * 15;
    s.qVentKg = 0;
    gasT(s);
  }
}
export function burst(s, open, text) {
  s.ctmtOpen = Math.max(s.ctmtOpen, open);
  s.openArea = Math.max(s.openArea, open * 14);
  jolt(s);
  say(s, 'ctmtFail', 'crit', text);
}

// Hydrogen burns only in the right mix: enough of it, enough oxygen, and not too
// much steam. What it does to the building follows from the heat it releases.
function hydrogen(s, dt) {
  if (s.mH < 1) return;
  const nh = s.mH / 2,
    no = s.mO / 32,
    nv = s.mV / 18,
    na = (s.mA - s.mO) / 28,
    nt = nh + no + nv + na;
  if (s.passive && no > 0) {
    // recombiners: plates that turn hydrogen back into water, no power needed
    const h = Math.min(s.mH, 0.016 * clamp(nh / nt / 0.04) * dt),
      w = 9 * h;
    s.mH -= h;
    s.mO -= 8 * h;
    s.mA -= 8 * h;
    s.mV += w;
    s.uG += h * 1.2e8;
    s.eChem += h * 1.2e8;
    s.uG += w * (HV0 + CVV * s.tC) - 8 * h * CVA * s.tC - h * CVH * s.tC;
    s.eExt += w * (HV0 + CVV * s.tC) - 8 * h * CVA * s.tC - h * CVH * s.tC;
    s.mExt += w;
  }
  const xh = nh / nt,
    burns = xh > 0.065 && no / nt > 0.05 && nv / nt < 0.55;
  s.burnClock = burns ? s.burnClock + dt * (1 + 40 * Math.max(0, xh - 0.09)) : 0;
  if (s.burnClock < (s.ac ? 5 * 3600 : 2400)) return;
  // burn it
  s.burnClock = 0;
  jolt(s);
  const h = Math.min(s.mH * clamp((xh - 0.03) / 0.06, 0.3, 1), (s.mO / 8) * 0.95),
    w = 9 * h;
  s.mH -= h;
  s.mO -= 8 * h;
  s.mA -= 8 * h;
  s.mV += w;
  s.mExt += w;
  const move = w * (HV0 + CVV * s.tC) - 8 * h * CVA * s.tC - h * CVH * s.tC;
  s.eExt += move;
  s.uG += move + h * 1.2e8;
  s.eChem += h * 1.2e8;
  gasT(s);
  s.pBurn = s.pC;
  if (s.pC > (s.passive ? 1.3 : 0.9)) {
    s.explosionT = s.t;
    s.ctmtOpen = 1;
    s.openArea = 16;
    say(s, 'explosion', 'crit', 'Hydrogen from the overheated fuel explodes. The top of the building is blown off.');
    s.leak += outflow(s, 0.8);
  } else
    say(
      s,
      'burn',
      'warn',
      s.pC > pBurst(s)
        ? 'Hydrogen from the damaged fuel burns inside the building. The pressure jumps.'
        : 'Hydrogen from the damaged fuel burns off inside the building. The walls hold.',
    );
}

// ---- caesium-137: from the fuel, into the air, onto the ground --------------------
function caesium(s, dt) {
  let out = s.leak || 0;
  if (s.destroyed) {
    const h = (s.t - s.tDestroyed) / 3600,
      r = ((18 * Math.exp(-h / 9)) / 9 + 0.72) * smooth(0, 0.05, h);
    s.csRate = Math.min(r, s.csFuel);
    const d = (s.csRate * dt) / 3600;
    s.csFuel -= d;
    s.csOut += d;
    return;
  }
  let rel = 0;
  for (let i = 0; i < N; i++) {
    const tk = s.T[i] + 273.15;
    if (tk > 1150 && s.gone[i] < 1) rel += (1 - s.gone[i]) * AX[i] * Math.min(1, 3333 * Math.exp(-32100 / tk) * dt);
  }
  if (s.fD + s.fX > 0.01) rel += 0.125 * (s.fD + s.fX) * 2e-5 * dt;
  if (rel > 0) {
    const d = Math.min(s.csFuel, s.csFuel * rel);
    s.csFuel -= d;
    // most sticks to the pipes and to water on its way out
    const held = s.breach ? 0.5 : s.vl > 20 ? 0.93 : 0.75;
    s.csDep += d * held;
    s.csAir += d * (1 - held);
  }
  const k = -Math.expm1(-dt / (s.sprays ? 1200 : s.passive ? 6000 : 9000)),
    f = s.csAir * k;
  s.csAir -= f;
  s.csDep += f;
  // hot dry surfaces slowly give some of it back
  const b = s.csDep * 3e-7 * dt * clamp((s.tC - 60) / 60) * (s.sprays ? 0.02 : 1) * (s.ctmtOpen ? 1 : 0.6);
  s.csDep -= b;
  s.csAir += b;
  s.csOut += out;
  const now = (out / dt) * 3600;
  s.csRate += (now - s.csRate) * -Math.expm1(-dt / 120);
}

// The reactor of 1986 tears itself apart. Called when its fuel shatters.
export function destroy(s) {
  s.destroyed = true;
  s.tDestroyed = s.t;
  s.explosionT = s.t;
  s.breach = true;
  s.tBreach = s.t;
  jolt(s);
  s.ctmtOpen = 1;
  s.openArea = 60;
  s.level = 0;
  s.vl = 0;
  s.mW = 0;
  s.mS = 0;
  s.p = 0.101;
  s.boil = 0;
  s.wBoil = 0;
  s.vRelief = 0;
  s.feedOk = s.auxOk = s.rcpOn = false;
  s.heatW = P0 * s.decay;
  for (let i = 0; i < N; i++) {
    s.dmg[i] = 1;
    s.mf[i] = 0.25;
    s.T[i] = Math.min(s.T[i], 2600);
  }
  s.csAir = 0;
  s.csFuel -= 12;
  s.csOut += 12; // thrown out by the blast itself
  say(s, 'explosion', 'crit', 'Power leaps to a hundred times normal. The reactor blows itself apart.');
}

// ---- what the picture reads --------------------------------------------------------
// The names of brief and snapshot. LERP fields may be blended between two moments,
// STEP fields hold until they change.
export const LERP = [
  'power',
  'fission',
  'heatMW',
  'rods',
  'level',
  'tCold',
  'tHot',
  'tClad',
  'glow',
  'boil',
  'oxid',
  'h2kg',
  'damage',
  'melt',
  'corium',
  'qMelt',
  'slump',
  'qSlump',
  'tWall',
  'pit',
  'pVessel',
  'qPrimary',
  'qSteam',
  'qFeed',
  'qSea',
  'qPool',
  'qDrain',
  'qInject',
  'qRelief',
  'qBreak',
  'qLoss',
  'qSpill',
  'qAir',
  'qFilm',
  'qVent',
  'nPrimary',
  'nFeed',
  'nSea',
  'nInject',
  'nTurbine',
  'mwe',
  'sgLevel',
  'pool',
  'tPool',
  'poolBoil',
  'tank',
  'roofTank',
  'sump',
  'tCtmt',
  'pCtmt',
  'ctmtSteam',
  'ctmtOpen',
  'battery',
  'flood',
  'release',
  'released',
  'valvePool',
  'valveDrain',
  'valveRelief',
  'valveRoof',
  'fire',
  // beyond the brief, for whoever wants to draw them
  'qAux',
  'nAux',
  'qSky',
  'qCrack',
  'qRain',
  'tShell',
  'pBoiler',
  'cmt',
  'accum',
  'press',
  'qPress',
];
export const STEP = ['breach', 'explosionT', 'vented', 'grid', 'diesel', 'ac', 'dc', 'poolCrack', 'rcp', 'statusId'];

export const STATUS = [
  ['Full power', 'ok'],
  ['Shutting down', 'watch'],
  ['Cooling down normally', 'ok'],
  ['Cooled by its pool', 'ok'],
  ['Cooled by falling water', 'ok'],
  ['Cooled by outside air', 'ok'],
  ['Running on diesels', 'watch'],
  ['Living on batteries', 'watch'],
  ['Boiling away spare water', 'watch'],
  ['Losing water', 'watch'],
  ['Nothing is cooling it', 'bad'],
  ['Boiler running dry', 'bad'],
  ['Fuel uncovered', 'bad'],
  ['Fuel overheating', 'bad'],
  ['Fuel is melting', 'dead'],
  ['Melted through', 'dead'],
  ['Building blown open', 'dead'],
  ['Melted, but contained', 'dead'],
  ['Reactor destroyed', 'dead'],
  ['Damaged, but covered', 'bad'],
  ['Refilling the reactor', 'watch'],
  ['Low power test', 'watch'],
  ['Pool leaking, still cooled', 'watch'],
  ['Leaking radiation', 'dead'],
  ['Cooled by the pumps', 'watch'],
  ['Using up boiler water', 'watch'],
];

export function readout(s, o) {
  const P = s.passive;
  let mf = 0,
    dm = 0,
    ox = 0,
    hot = 0;
  for (let i = 0; i < N; i++) {
    mf += s.mf[i] * (1 - s.gone[i]) + s.gone[i];
    dm += Math.max(s.dmg[i], s.gone[i]);
    ox += s.ox[i];
    if (s.gone[i] < 0.95) hot = Math.max(hot, s.T[i] * (1 - s.wasWet[i]));
  }
  mf /= N;
  dm /= N;
  ox /= N;
  const melted = mf > 0.001;
  o.power = s.heatW / P0;
  o.fission = s.n;
  o.heatMW = s.heatW / 1e6;
  o.rods = s.rods;
  o.level = s.level;
  const flow = Math.max(0.004, s.qPrimary),
    dT = Math.min(70, (s.live ? s.heatW : P0 * (s.pBase < 1 ? s.heatW / P0 : 1)) / (flow * WP0 * 5700));
  const top = s.mW > 200 ? Math.max(s.tW, tsat(Math.max(0.05, s.p))) : s.tM;
  o.tHot = Math.min(top, s.tW + dT / 2);
  o.tCold = Math.max(25, 2 * s.tW - o.tHot);
  if (s.vl < 1) {
    o.tHot = o.tCold = s.destroyed ? 60 : Math.min(700, s.tM);
  }
  o.tClad = s.tClad;
  o.glow = clamp(
    (Math.max(
      s.destroyed || s.vl < 1 || s.level < FUEL_TOP || s.tClad > 700 ? s.tClad : 0,
      s.fD > 0.2 ? debrisT(s.eD, s.fD) * 0.9 : 0,
    ) -
      550) /
      1950,
  );
  if (s.breach && !s.destroyed && s.fX > 0.2) o.glow = Math.max(o.glow, clamp((debrisT(s.eX, s.fX) - 550) / 1950));
  // the last puddle at the bottom makes no picture of its own
  const wet = clamp(s.level * 25);
  o.boil = s.live ? clamp(Math.sqrt(s.wBoil / 60)) * wet : 0;
  o.oxid = ox;
  o.h2kg = s.mH + s.h2P;
  o.damage = dm;
  o.melt = mf;
  o.breach = s.breach ? 1 : 0;
  o.corium = s.destroyed ? clamp((s.t - s.tDestroyed) / 86400) * 0.6 : s.fX > 0 ? s.fX / N / Math.max(0.01, mf) : 0;
  o.slump = s.destroyed ? 0 : s.fD / N; // the share of all the fuel that lies melted in the bottom of the vessel
  o.qSlump = s.destroyed ? 0 : (s.fDrate / N) * 3600; // and how much more of it comes down there in an hour
  o.tWall = s.tWall; // the steel under it
  o.pit = s.pit;
  o.qMelt = s.breach && !s.destroyed ? s.fD / N : 0; // what still runs out through the hole: some fifty tonnes, in about a minute
  o.pVessel = s.destroyed ? 0.101 : s.seeP;
  o.qPrimary = s.destroyed ? 0 : s.live ? s.qPrimary : 1;
  o.qSteam = s.fSteam / FEED0;
  o.qFeed = s.fFeed / FEED0;
  o.qSea = s.nSea * (s.seaOk ? 1 : 0);
  o.qPool = s.qPool || 0;
  o.qDrain = clamp(s.fDrain / DRAIN0, 0, 1.5);
  o.qInject = s.fInject / INJ0;
  o.qRelief = clamp(s.seeRelief / RELIEF0, 0, 1.5);
  const B = s.broken;
  o.qLoss = clamp(s.seeBreak / 500, 0, 1.5); // out of the reactor itself
  o.qSpill = B.drain ? clamp(s.fCrack / 200, 0, 1.5) : 0; // out of the pool
  o.qBreak = clamp(
    Math.max(
      s.seeBreak / 500,
      B.steam ? (s.fSteam / FEED0) * 4 : 0,
      B.feed ? Math.max(s.nFeed, B.feed && s.t - B.feed < 120 ? 0.6 : 0) : 0,
      B.sea ? s.nSea : 0,
      B.drain ? s.fCrack / 200 : 0,
      B.inject ? s.fInject / INJ0 : 0,
    ),
    0,
    1.5,
  );
  o.qAir = P ? clamp(Math.sqrt(Math.max(0, s.tShell - 22) / 80), 0, 1.2) * (s.disabled ? 0.1 : 1) : 0;
  o.qFilm = s.fFilm / FILM0;
  o.qVent = clamp(s.qVentKg / 40, 0, 1.5);
  o.nPrimary = s.nPrimary;
  o.rcp = s.rcpFed ? 1 : 0;
  o.nFeed = s.nFeed;
  o.nSea = s.nSea;
  o.nInject = s.nInject;
  o.nTurbine = s.nTurbine;
  o.mwe = s.live ? s.mwe : MWE * (s.pBase < 1 ? s.fSteam / FEED0 : 1);
  o.sgLevel = s.mG / SGMAX;
  o.pool = P ? Math.min(1, s.mPool / POOL0) : 0;
  o.tPool = P ? s.tPool : 20;
  o.poolBoil = clamp(Math.sqrt(s.seePool / 40));
  o.tank = P ? 0 : s.mTank / TANK0;
  o.roofTank = P ? s.mRoof / ROOF0 : 0;
  o.sump = s.mSu / 1000 / FLOOR;
  o.tCtmt = s.tC;
  o.pCtmt = s.pC;
  o.ctmtSteam = clamp((s.pV - 0.004) / 0.12);
  o.ctmtOpen = s.ctmtOpen;
  o.explosionT = s.explosionT;
  o.vented = s.vented;
  o.grid = s.grid ? 1 : 0;
  o.diesel = s.diesel;
  o.battery = s.battery;
  o.ac = s.ac;
  o.dc = s.dc;
  o.flood = s.flood;
  o.release = s.csRate;
  o.released = s.csOut;
  o.valvePool = s.vPool;
  o.valveRoof = s.vFilm;
  o.valveDrain = s.vDrain;
  o.valveRelief = s.vRelief;
  o.poolCrack = s.poolCrack;
  o.fire = s.fire;
  o.qAux = s.fAux / 60;
  o.nAux = s.nAux;
  o.qSky = s.fSky / FEED0;
  o.qCrack = s.fCrack / 200;
  o.qRain = clamp(s.fGutter / 20, 0, 1.5);
  o.tShell = s.tShell;
  o.pBoiler = psat(s.tG);
  o.cmt = P ? s.mCmt / 140000 : 0;
  o.accum = s.mAcc / 100000;
  // all tanks that push their water in by themselves, drawn as one
  o.press = P ? (s.mAcc + s.mCmt) / 240000 : o.accum;
  o.qPress = (s.fAcc + (P ? s.fCmt : 0)) / 1000;
  o.statusId = statusOf(s, mf, dm, melted);
  return o;
}

function statusOf(s, mf, dm, melted) {
  if (s.destroyed) return 18;
  if (melted) {
    if (s.explosionT >= 0) return 16;
    if (s.ctmtOpen || s.vented) return 23;
    if (s.breach) return 15;
    return s.level > FUEL_TOP || s.tClad < 900 ? 17 : 14;
  }
  if (!s.live) return s.pBase < 1 ? 21 : 0;
  if (!s.scrammed) return s.reactor === 'rbmk' || s.pBase < 1 ? 21 : 0;
  if (s.tClad > 850) return 13;
  if (s.level < FUEL_TOP) return s.fInject + s.fAcc + s.fDrain + s.fCmt > 100 ? 20 : 12;
  if (dm > 0.01) return 19;
  if (s.passive && !s.disabled) {
    if (s.vDrain > 0 && (s.fDrain > 0 || s.fGutter > 0))
      return s.fDrain > 0.5 * s.fGutter && s.mPool > 0.05 * POOL0 && !s.poolCrack ? 4 : 5;
    if (s.qPrhr > 1e6) return s.poolCrack && s.mPool > s.crackAt * POOL0 * 1.05 ? 22 : 3;
    if (s.adsOn || (s.fCmt > 1 && s.level < 0.95)) return 20;
  }
  const t = s.t - s.tScram;
  if (t < 25) return 1;
  if (s.brkArea > 0 && s.level < 0.95 && s.fInject < 1) return 9;
  if (s.fInject > 1 && (s.brkArea > 0 || s.bleed)) return s.level > 0.57 && s.tClad < 400 ? 24 : 20;
  if (s.reliefStuck) return 9;
  const fed = s.fFeed > 0.5 || (s.mG > 0.62 * SGMAX && (!s.passive || s.ac));
  if (fed) return s.ac ? (!s.seaOk ? 8 : s.diesel ? 6 : 2) : 7;
  return s.mG > 0.08 * SGMAX ? (s.passive && !s.disabled ? 25 : 11) : 10;
}

// ---- books, for the tests -------------------------------------------------------------
export function waterIn(s) {
  return s.mW + s.mS + s.mG + s.mPool + s.mTank + s.mRoof + s.mAcc + s.mCmt + s.mSu + s.mV;
}
export function energyIn(s) {
  let e =
    s.eD +
    s.eX +
    CWALL * s.tWall +
    CM * s.tM +
    s.mW * CL * s.tW +
    s.mS * HG +
    (s.mG * CL + 5e7) * s.tG +
    CL * (s.mPool * s.tPool + s.mTank * 30 + s.mRoof * 20 + (s.mAcc + s.mCmt) * 40) +
    s.eSu +
    s.uG +
    C1 * s.tS1 +
    C2 * s.tS2 +
    CSH * s.tShell;
  for (let i = 0; i < N; i++) e += (1 - s.gone[i]) * (CN * s.T[i] + LN * s.lf[i]);
  return e;
}
