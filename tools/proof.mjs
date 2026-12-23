/* Takes the pictures that docs/requirements.json points at, from this build.
 *   node tools/proof.mjs [name ...]      default: all of them, about two minutes
 * Then read each one against its line, and run node tools/reqpage.mjs.
 *
 * load   an accident and the second to start from
 * go     a view and which station; without it the story picks the view
 * story  an accident and one of its chapters: the story picks the view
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
  loop: { load: ['normal', 14], go: ['reactor', 'active'] },
  core: { load: ['normal', 38], go: ['core', 'passive'] },
  turbine: { load: ['normal', 14], go: ['power', 'active'] },
  sea: { load: ['normal', 26], go: ['backup', 'both'] },
  site: { load: ['normal', 26], go: ['site', 'both'] },
  roof: { load: ['blackout', 40000], go: ['roof', 'passive'], wait: 4000 },
  stopped: { load: ['blackout', 3000], go: ['reactor', 'both'], wait: 4000 },
  wave: { load: ['tsunami', 2980], js: 'app.follow()', wait: 8000 },
  flood: { load: ['tsunami', 3060], go: ['backup', 'both'], wait: 3500 },
  dry: { load: ['tsunami', 9000], go: ['station', 'both'], wait: 3500 },
  blast: { load: ['tsunami', 85990], js: 'app.go("blast", "both")', wait: 1900 },
  broken: { load: ['tsunami', 100000], go: ['station', 'both'], wait: 3500 },
  rubble: { load: ['tsunami', 100000], go: ['blast', 'active'], wait: 3500 },
  // the story leads: where to look, one thing at a time
  heat: { story: ['normal', 1], wait: 4500 },
  city: { story: ['normal', 4], wait: 6000 },
  stop: { story: ['normal', 6], wait: 6500 },
  needs: { story: ['normal', 7], wait: 9000 },
  gravity: { story: ['normal', 8], wait: 7500 },
  shell: { story: ['normal', 9], wait: 6500 },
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
    load: ['normal', 14],
    go: ['reactor', 'active'],
    js: 'app.rig.user.pitch = 0.6',
    wait: 2500,
    after: 'app.rig.user.pitch = 0',
  },
  standby: { load: ['normal', 14], go: ['reactor', 'passive'], wait: 3000 },
  card: {
    load: ['normal', 14],
    go: ['reactor', 'both'],
    js: 'setTimeout(() => app.panels.ask({ unit: "active", pipe: "coldleg" }, 560, 470), 1500)',
    wait: 2600,
    after: 'app.panels.drop()',
  },
  melt: { load: ['tsunami', 40000], go: ['core', 'both'], wait: 3000 },
  break: {
    load: ['normal', 5],
    go: ['reactor', 'active'],
    js: 'app.player.break("active", "coldleg"); app.go("reactor", "active")',
    wait: 3500,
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
let desk = null;
for (const n of want) {
  const s = SHOTS[n];
  if (!s) {
    console.log('no such picture:', n);
    bad++;
    continue;
  }
  let p;
  if (s.fresh) p = await open('', 1600, 900);
  else if (s.phone) p = await open('?quick', ...s.phone, true);
  else p = desk ??= await open('?quick', 1600, 900);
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
      app.player.load(id, { t: 0 });
      app.player.playing = true;
      app.follow();
      app.player.seek(app.player.chapters[n].t + 0.01);
    }, s.story);
  if (s.js) await p.evaluate(s.js);
  await p.waitForTimeout(s.wait ?? 2200);
  await p.screenshot({ path: `${OUT}/${n}.jpg`, type: 'jpeg', quality: 84 });
  if (s.after) await p.evaluate(s.after);
  if (p !== desk) await p.context().close();
  console.log(' ', n);
}
await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 2500))]);
console.log(bad ? `${bad} failures` : `proof ok: ${want.length} pictures`);
process.exit(bad ? 1 : 0);
