/* Takes the pictures that docs/requirements.json points at, from this build.
 *   node tools/proof.mjs [name ...]      default: all of them, about two minutes
 * Then read each one against its line, and run node tools/reqpage.mjs.
 *
 * load   an accident and the second to start from
 * go     a view and which station; without it the story picks the view
 * story  an accident and one of its chapters: the story picks the view
 * film   an accident, a beat of its guided film (its number, or what it is: 'b.look === "same"'), and how many
 *        seconds before the end of that beat
 * fr     in French
 * near   [u, y, zoom, pitch, yaw]: a close look at a point of the drawing, after go
 * js     anything else, run in the page
 * wait   how long to let it play before the picture, in ms
 */
import { launch, URL } from './pw.mjs';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new globalThis.URL('..', import.meta.url)));
const OUT = 'docs/proof';
const SHOTS = {
  start: { fresh: true, wait: 1500 },
  day: { load: ['normal', 4], go: ['station', 'both'] },
  loop: { load: ['normal', 34], go: ['reactor', 'active'] },
  core: { load: ['normal', 38], go: ['core', 'passive'] },
  turbine: { load: ['normal', 34], go: ['power', 'active'] },
  sea: { load: ['normal', 36], go: ['backup', 'both'] },
  site: { load: ['normal', 36], go: ['site', 'both'] },
  roof: { load: ['blackout', 40000], go: ['roof', 'passive'], wait: 4000 },
  stopped: { load: ['blackout', 3000], go: ['reactor', 'both'], wait: 4000 },
  wave: { load: ['tsunami', 2980], js: 'app.follow()', wait: 8000 },
  flood: { load: ['tsunami', 3060], go: ['backup', 'both'], wait: 3500 },
  dry: { load: ['tsunami', 9000], go: ['station', 'both'], wait: 3500 },
  blast: { load: ['tsunami', 86156.5], js: 'app.go("blast", "both")', wait: 1900 },
  broken: { load: ['tsunami', 100000], go: ['station', 'both'], wait: 3500 },
  rubble: { load: ['tsunami', 100000], go: ['blast', 'active'], wait: 3500 },
  // the story leads: where to look, one thing at a time
  bench: { film: ['normal', 'b.c === 1', 24], wait: 19000 },
  loopdrop: { film: ['normal', 'b.c === 3', 12], wait: 6500 },
  bath: { film: ['normal', 'b.c === 7', 25], wait: 21500 },
  heat: { film: ['normal', 'b.c === 2', 17], wait: 7600 },
  many: { film: ['normal', 'b.c === 2', 17], wait: 15000 },
  line: { story: ['normal', 5], wait: 6000 },
  rodsfall: { film: ['normal', 'b.c === 7', 25], wait: 7800 },
  stop: { film: ['normal', 'b.c === 7', 25], wait: 17300 },
  needs: { film: ['normal', 'b.c === 8', 9], wait: 5000 },
  gravity: { story: ['normal', 9], wait: 7500 },
  drop: { story: ['normal', 10], wait: 7000 },
  shell: { story: ['normal', 11], wait: 6500 },
  dark: { load: ['blackout', 28000], go: ['station', 'both'], wait: 3000 },
  engines: { story: ['tsunami', 3], wait: 5000 },
  chain: { story: ['blackout', 5], wait: 5000 },
  valve: { story: ['stuckvalve', 3], wait: 4500 },
  // the water has a top and goes back into the picture
  tops: {
    load: ['blackout', 11000],
    go: ['reactor', 'passive'],
    js: 'app.rig.user.pitch = 0.6',
    wait: 2500,
    after: 'app.rig.user.pitch = 0',
  },
  tank: {
    load: ['normal', 34],
    go: ['reactor', 'active'],
    js: 'app.rig.user.pitch = 0.6',
    wait: 2500,
    after: 'app.rig.user.pitch = 0',
  },
  standby: { load: ['normal', 34], go: ['reactor', 'passive'], wait: 3000 },
  card: {
    load: ['normal', 34],
    go: ['reactor', 'both'],
    js: 'setTimeout(() => app.panels.ask({ unit: "active", pipe: "coldleg" }, 560, 470), 1500)',
    wait: 2600,
    after: 'app.panels.drop()',
  },
  melt: { load: ['tsunami', 40000], go: ['core', 'both'], wait: 3000 },
  heap: { load: ['stuckvalve', 12500], go: ['reactor', 'active'], near: [74.5, 8, 0.2], wait: 3000 },
  break: {
    load: ['normal', 5],
    go: ['reactor', 'active'],
    js: 'app.player.break("active", "coldleg"); app.go("reactor", "active")',
    wait: 3500,
  },
  // the hammer: what it points at, on a desk and on a phone, and what the three new blows leave
  hammer: { load: ['normal', 4], js: 'app.follow(); app.hammer.take({ unit: "active", part: "steam" })', wait: 1800 },
  'hammer-line': { load: ['normal', 4], js: 'app.player.break("both", "grid", true); app.go("line", "both")', wait: 5000 },
  'hammer-engines': { load: ['normal', 4], js: 'app.player.break("both", "diesel", true); app.go("backup", "both")', wait: 4000 },
  'hammer-cells': { load: ['normal', 4], js: 'app.player.break("both", "battery", true); app.go("backup", "both")', wait: 4000 },
  'hammer-phone': {
    phone: [390, 844],
    load: ['normal', 4],
    js: 'app.follow(); app.hammer.take({ unit: "passive", part: "pool" })',
    wait: 1800,
  },
  'hammer-fr': {
    fr: true,
    load: ['normal', 4],
    js: 'app.follow(); app.hammer.take({ unit: "active", part: "diesel" })',
    wait: 1800,
  },
  hole: {
    load: ['blackout', 90000],
    js: 'app.player.break("active", "containment"); app.go("roof", "active")',
    wait: 5000,
  },
  crack: { load: ['quake', 700], go: ['reactor', 'passive'], wait: 3500 },
  rain: { load: ['pipebreak', 150000], go: ['reactor', 'passive'], wait: 3500 },
  runaway: { load: ['runaway', 90000], go: ['station', 'both'], wait: 4500 },
  fire: { load: ['fire', 1500], go: ['backup', 'both'], wait: 4500 },
  off: {
    load: ['blackout', 0],
    js: 'app.player.off = true; app.player.load("blackout", { t: 70000 }); app.go("station", "both")',
    wait: 3500,
    after: 'app.player.off = false',
  },
  verdict: { load: ['tsunami', 250000], js: 'app.panels.verdict()', wait: 900, after: 'app.panels.close()' },
  'verdict-off': {
    load: ['tsunami', 0],
    js: 'app.player.off = true; app.player.load("tsunami", { t: 250000 }); setTimeout(() => app.panels.verdict(), 700)',
    wait: 1800,
    after: 'app.panels.close(); app.player.off = false',
  },
  pick: { load: ['normal', 4], js: 'app.panels.pick()', wait: 900, after: 'app.panels.close()' },
  settings: { load: ['normal', 4], js: 'app.panels.settings()', wait: 900, after: 'app.panels.close()' },
  help: { load: ['normal', 4], js: 'app.panels.help()', wait: 900, after: 'app.panels.close()' },
  'phone-tall': { phone: [390, 844], load: ['blackout', 60000], go: ['station', 'both'], wait: 3500 },
  'phone-wide': { phone: [844, 390], load: ['blackout', 60000], go: ['reactor', 'both'] },
  'phone-story': { phone: [390, 844], story: ['blackout', 2], wait: 4500 },
  // the guided film
  // the words while the narrator says them, and the longest card in French
  spoken: { film: ['tsunami', 2, 3.4], js: 'setTimeout(() => (app.player.playing = false), 1700)', wait: 1800 },
  'spoken-fr': {
    fr: true,
    phone: [390, 844],
    film: ['normal', 'b.c === 10', 8],
    js: 'setTimeout(() => (app.player.playing = false), 2500)',
    wait: 2700,
  },
  'card-fr': {
    fr: true,
    load: ['normal', 34],
    go: ['roof', 'both'],
    js: 'setTimeout(() => app.panels.ask({ unit: "active", pipe: "containment" }, 560, 400), 1500)',
    wait: 2600,
    after: 'app.panels.drop()',
  },
  'film-active': { film: ['tsunami', 1, 3] },
  'film-passive': { film: ['tsunami', 2, 3] },
  'film-back': { film: ['tsunami', 2, 99], wait: 900 },
  'film-wave': { film: ['tsunami', 3, 7] },
  'film-drown': { film: ['tsunami', 4, 3] },
  'film-burn': { film: ['everything', 1, 3] },
  'film-out': { film: ['everything', 4, 3] },
  'film-night': { film: ['runaway', 0, 3] },
  'film-end': { film: ['tsunami', 17, 0.3], wait: 4500, after: 'app.panels.close()' },
  // what the cut cannot show, and what comes after
  same: { film: ['blackout', 'b.look === "same"', 4], wait: 2500 },
  later: { film: ['blackout', 'b.look === "later"', 6], wait: 4000 },
  map: { film: ['tsunami', 'b.c === 9', 8], wait: 6500 },
  lamp: { film: ['stuckvalve', 'b.c === 1 && b.side === "active"', 7], wait: 3500 },
  button: { film: ['runaway', 'b.c === 2 && b.side === "active"', 5], wait: 2500 },
  thump: { film: ['stuckvalve', 'b.c === 7 && b.side === "active"', 99], wait: 1500 },
  wreck: { load: ['quake', 300], go: ['backup', 'active'], js: 'app.rig.user.zoom = 0.5', wait: 3500, after: 'app.rig.reset()' },
  drift: { load: ['tsunami', 87500], go: ['station', 'active'], js: 'app.player.playing = false', wait: 4500 },
  tanks: { load: ['pipebreak', 26], go: ['reactor', 'both'], wait: 2500 },
  // what the owner and the reviewer of 2026-12-27 stumbled over
  steam: { load: ['blackout', 60000], go: ['reactor', 'passive'], near: [71, 56, 1, 0.6], wait: 3000 },
  roofpipes: { load: ['blackout', 60000], go: ['reactor', 'passive'], near: [71, 50, 0.42], wait: 3000 },
  gutter: { load: ['blackout', 60000], go: ['reactor', 'passive'], near: [86, 35, 0.32], wait: 3000 },
  gap: { load: ['blackout', 60000], go: ['reactor', 'passive'], near: [91, 2, 0.24], wait: 2500 },
  inlet: { load: ['blackout', 60000], go: ['reactor', 'passive'], near: [91, 40, 0.24], wait: 2500 },
  cables: { load: ['normal', 34], go: ['reactor', 'passive'], near: [52, 0, 0.7], wait: 2000 },
  pumpcut: { load: ['blackout', 3000], go: ['reactor', 'active'], near: [45, 15.2, 0.2], wait: 4000 },
  pumpstill: { load: ['blackout', 31000], go: ['reactor', 'active'], near: [45, 15.2, 0.2], wait: 4000 },
  shellwater: { load: ['blackout', 7000], go: ['roof', 'passive'], wait: 4000 },
  steampump: { film: ['blackout', 'b.c === 2 && b.side === "active"', 4], wait: 2500 },
  drain: { film: ['pipebreak', 'b.c === 3 && b.side === "active"', 4], wait: 2500 },
  clog: { film: ['pipebreak', 'b.c === 4 && b.side === "active"', 3.4], wait: 2500 },
  hose: { film: ['heatsink', 'b.c === 5 && b.side === "active"', 3.4], wait: 2500 },
  pours: { load: ['tsunami', 3024], go: ['reactor', 'active'], near: [32, 0, 0.42, 0.1], js: 'app.player.rate = 1', wait: 1500 },
  weeds: { load: ['heatsink', 60], go: ['reactor', 'active'], near: [8, -5, 0.4], wait: 2500 },
  lid: { load: ['runaway', 900], go: ['reactor', 'active'], near: [72, 18, 0.7], wait: 2500 },
  vents: { load: ['heatsink', 3000], go: ['reactor', 'active'], near: [46, 28, 0.4], wait: 2500 },
  // in French
  // small things that were wrong until someone looked closely
  coast: { load: ['blackout', 11], go: ['reactor', 'active'], near: [62, 3, 0.45], wait: 1500 },
  dryleg: { load: ['pipebreak', 14000], go: ['reactor', 'active'], near: [66, 6, 0.4], wait: 2500 },
  torndrain: {
    load: ['blackout', 3000],
    go: ['reactor', 'passive'],
    near: [84, 17, 0.5],
    js: 'app.player.break("passive", "drain", true)',
    wait: 2500,
  },
  dryroof: { load: ['blackout', 3], go: ['roof', 'passive'], wait: 2500 },
  roofless: {
    load: ['tsunami', 87500],
    go: ['reactor', 'active'],
    near: [66, 38, 0.8],
    js: 'app.player.playing = false',
    wait: 3000,
  },
  // the first minutes of the melting: the bars of the control rods have melted where they were, the last water is still orange
  firstmelt: {
    load: ['blackout', 52040],
    go: ['reactor', 'active'],
    near: [73, 9, 0.42],
    js: 'app.player.playing = false',
    wait: 3000,
  },
  // two minutes earlier: the control rods melt too, each at its own time, and glow as the fuel round them does
  rodsmelt: {
    load: ['blackout', 51936],
    go: ['reactor', 'active'],
    near: [73, 10, 0.24],
    js: 'app.player.playing = false',
    wait: 3000,
  },
  // the emergency pump turns, but the crew has turned it down: hardly any water goes in, and no arrow says otherwise
  throttled: {
    load: ['stuckvalve', 9640],
    go: ['reactor', 'active'],
    near: [76, 6, 0.6],
    js: 'app.player.playing = false',
    wait: 3000,
  },
  // melt drips through the plate under the fuel into the bottom of the vessel; two hours later the steel under it glows
  drips: {
    load: ['blackout', 52900],
    go: ['reactor', 'active'],
    near: [73, 4.5, 0.26],
    js: 'app.player.playing = false',
    wait: 3000,
  },
  hotpot: {
    load: ['blackout', 57700],
    go: ['reactor', 'active'],
    near: [73, 4.5, 0.26],
    js: 'app.player.playing = false',
    wait: 3000,
  },
  // the vessel gives way at 57866 s: the picture is taken while the stream falls
  pouring: {
    load: ['blackout', 57864],
    go: ['reactor', 'active'],
    near: [71, -1, 0.42],
    js: 'app.player.rate = 1; app.player.playing = true',
    wait: 3300,
  },
  // a minute later the pressurised tank has run in over the melt
  quench: {
    load: ['blackout', 57932],
    go: ['reactor', 'active'],
    near: [73, 4, 0.36],
    js: 'app.player.playing = false',
    wait: 3000,
  },
  // what has run out after the melt boils on it in the pit; two days on it is gone, and the concrete is being eaten
  pitwater: {
    load: ['blackout', 61500],
    go: ['reactor', 'active'],
    near: [73, 0, 0.3],
    js: 'app.player.playing = false',
    wait: 3000,
  },
  // the pieces of the dome on the floor behind the pipes: each one lies on something
  floorpieces: {
    load: ['blackout', 180000],
    go: ['reactor', 'active'],
    near: [69, 0, 0.42],
    js: 'app.player.playing = false',
    wait: 3500,
  },
  // its valves opened six seconds ago: the water is on its way down
  roofstart: { load: ['blackout', 16], go: ['roof', 'passive'], js: 'app.player.playing = false', wait: 2500 },
  coolroof: { load: ['blackout', 25], go: ['roof', 'passive'], wait: 3500 },
  venting: { load: ['blackout', 16], go: ['steamline', 'active'], wait: 2000 },
  coil: { load: ['blackout', 900], go: ['reactor', 'passive'], near: [84.5, 27, 0.25], wait: 3000 },
  hotcore: { load: ['blackout', 43200], go: ['reactor', 'active'], near: [70, 11, 0.6], wait: 3000 },
  plates: { load: ['blackout', 60], go: ['reactor', 'passive'], near: [84.5, 14.8, 0.25], wait: 3000 },
  // the plate is still in the pipe: nothing has to move yet
  halfway: {
    load: ['blackout', 14],
    go: ['reactor', 'passive'],
    near: [85, 13.4, 0.2],
    js: 'app.player.playing = false',
    wait: 1500,
  },
  uprightpump: { load: ['blackout', 3000], go: ['reactor', 'active'], near: [47.5, 14, 0.2], wait: 3000 },
  drytubes: { load: ['blackout', 42500], go: ['reactor', 'active'], near: [60, 22, 0.45], wait: 3000 },
  halfdry: {
    load: ['blackout', 34000],
    go: ['reactor', 'active'],
    near: [60, 22, 0.45],
    js: 'app.player.rate = 0.02', // the night runs half an hour a second here
    wait: 3000,
    after: 'app.player.rate = 1',
  },
  boilbubbles: { load: ['normal', 34], go: ['reactor', 'active'], near: [60, 20.5, 0.28], wait: 3000 },
  steelrain: { load: ['blackout', 20000], go: ['reactor', 'passive'], near: [82, 41, 0.3], wait: 3000 },
  poolboil: { load: ['blackout', 15000], go: ['reactor', 'passive'], near: [84.5, 29, 0.25], wait: 3000 },
  // no sun, no hard shadow
  nightwall: { load: ['blackout', 30000], go: ['reactor', 'active'], wait: 3000 },
  settled: { load: ['blackout', 61000], go: ['reactor', 'active'], near: [73, 1, 0.42], wait: 3000 },
  trickle: {
    load: ['blackout', 40400],
    go: ['reactor', 'passive'],
    near: [84, 17, 0.5],
    js: 'app.player.load("blackout", { t: 1200 }); app.player.break("passive", "drain", true); app.player.load("blackout", { t: 40400, keep: true })',
    wait: 2500,
  },
  bay: { load: ['normal', 34], go: ['station', 'both'], near: [72, 2, 0.35], wait: 2500 },
  baynight: { load: ['pipebreak', 17000], go: ['station', 'both'], near: [72, 2, 0.35], wait: 2500 },
  racks: { load: ['normal', 34], go: ['reactor', 'active'], near: [36, -4, 0.45], wait: 2500 },
  'fr-film': { fr: true, film: ['tsunami', 'b.c === 3 && b.side === "active"', 3] },
  'fr-same': { fr: true, film: ['blackout', 'b.look === "same"', 4], wait: 2500 },
  'fr-settings': { fr: true, film: ['normal', 1, 3], js: 'app.panels.settings()', wait: 900, after: 'app.panels.close()' },
  'fr-verdict': { fr: true, load: ['tsunami', 250000], js: 'app.panels.verdict()', wait: 900, after: 'app.panels.close()' },
  'fr-phone': { fr: true, phone: [390, 844], film: ['blackout', 'b.c === 5 && b.side === "active"', 3] },
  'phone-film': { phone: [390, 844], film: ['tsunami', 4, 3] },
  'phone-film-wide': { phone: [844, 390], film: ['tsunami', 10, 3] },
};
const want = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SHOTS);
mkdirSync(OUT, { recursive: true });
const browser = await launch(),
  home = URL.replace(/index\.html$|$/, 'index.html');
let bad = 0;
const open = async (query, w, h, phone) => {
  const c = await browser.newContext({
      viewport: { width: w, height: h },
      deviceScaleFactor: phone ? 2 : 1,
      hasTouch: !!phone,
      isMobile: !!phone,
    }),
    p = await c.newPage();
  const cry = (s) => {
    bad++;
    console.log('  FAIL', s.slice(0, 300));
  };
  p.on('pageerror', (e) => cry(String(e)));
  p.on('console', (m) => m.type() === 'error' && cry(m.text()));
  await p.goto(home + query);
  if (query) await p.waitForFunction(() => window.app && app.started && app.frames > 30, null, { timeout: 60000 });
  return p;
};
// one page at a time: beside two others, a third page dies nearly every time (see the traps in AGENTS.md)
let desk = null,
  kind = '';
const clear = async () => {
  if (desk) await desk.context().close();
  desk = null;
};
for (const n of want) {
  const s = SHOTS[n];
  if (!s) {
    console.log('no such picture:', n);
    bad++;
    continue;
  }
  let p;
  const query = (s.film ? '?quick' : '?quick&guided=0') + (s.fr ? '&lang=fr' : '');
  if (s.fresh || s.phone || kind !== query) await clear();
  kind = query;
  if (s.fresh) p = await open('', 1600, 900);
  else if (s.phone) p = await open(query, ...s.phone, true);
  else p = desk ??= await open(query, 1600, 900);
  if (s.load)
    await p.evaluate(
      ([l, g]) => {
        app.player.load(l[0], { t: l[1] });
        app.player.playing = true;
        app.world.warm = 40;
        if (g) app.go(...g);
        app.rig.snap = true;
      },
      [s.load, s.go],
    );
  if (s.story)
    await p.evaluate(([id, n]) => {
      app.want = 'both'; // not the station of the picture before
      app.player.load(id, { t: 0 });
      app.player.playing = true;
      app.follow();
      app.player.seek(app.player.chapters[n].t + 0.01);
    }, s.story);
  if (s.film)
    await p.evaluate(([id, k, back]) => {
      const P = app.player;
      P.load(id);
      P.playing = true;
      app.follow();
      const b = typeof k === 'string' ? P.film.B.find(new Function('b', 'return ' + k)) : P.film.B[k];
      app.world.warm = 40;
      P.put(Math.max(b.x0 + 0.01, b.x1 - back));
      app.rig.snap = back < 90;
    }, s.film);
  if (s.near)
    await p.evaluate(
      ([[u, y, zoom, pitch = 0, yaw = 0], side]) =>
        Object.assign(app.rig.user, { x: (side === 'active' ? -1 : 1) * (u - 72), y: y - 17, zoom, pitch, yaw }),
      [s.near, s.go[1]],
    );
  if (s.js) await p.evaluate(s.js);
  await p.waitForTimeout(s.wait ?? 2200);
  await p.screenshot({ path: `${OUT}/${n}.jpg`, type: 'jpeg', quality: 84 });
  if (s.near) await p.evaluate(() => app.rig.reset());
  if (s.after) await p.evaluate(s.after);
  if (p !== desk) await p.context().close();
  console.log(' ', n);
}
await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 2500))]);
console.log(bad ? `${bad} failures` : `proof ok: ${want.length} pictures`);
process.exit(bad ? 1 : 0);
