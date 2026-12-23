/* The gate. Run it before every push; it fails loudly.
 *
 *   node tools/check.mjs [paper] [start] [runs] [views] [phone]      (default: all)
 *
 * paper   no browser: the stamp, the physics tests, no em dash in any copy
 * start   nothing heavy before the button; the way in works; the size of the page
 * runs    every accident, sampled along its three days, with the passive safety on and off
 * views   every view and focus: no caption on another, on the words or off the screen
 * phone   the same, upright and on its side
 * Any console error, page error or failed request fails the run. Pictures go to build/check.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const all = ['paper', 'start', 'runs', 'views', 'phone'],
  parts = process.argv.slice(2).filter((a) => all.includes(a));
if (!parts.length) parts.push(...all);
const OUT = 'build/check',
  bad = [];
mkdirSync(OUT, { recursive: true });
const fail = (s) => {
    bad.push(s);
    console.log('  FAIL', s);
  },
  say = (s) => console.log(s);

if (parts.includes('paper')) {
  say('paper');
  for (const [name, args] of [
    ['stamp', ['tools/stamp.mjs', '--check']],
    ['physics', ['src/sim/test.mjs']],
  ])
    try {
      const o = execFileSync(process.execPath, args, { encoding: 'utf8' });
      say('  ' + name + ': ' + o.trim().split('\n').pop());
    } catch (e) {
      fail(
        name +
          ': ' +
          String(e.stdout || e)
            .trim()
            .split('\n')
            .slice(-4)
            .join(' / '),
      );
    }
  const copy = [
    'index.html',
    'README.md',
    'src/main.js',
    'src/sim/scenarios.js',
    'src/sim/run.js',
    ...readdirSync('src/ui').map((f) => 'src/ui/' + f),
  ].filter(existsSync);
  for (const f of copy)
    readFileSync(f, 'utf8')
      .split('\n')
      .forEach((l, i) => {
        if (/\u2014|&mdash;|&#8212;/.test(l)) fail(`em dash in ${f}:${i + 1}`);
      });
}

if (parts.some((p) => p !== 'paper')) {
  const { launch, URL } = await import('./pw.mjs'),
    browser = await launch(),
    page0 = URL.replace(/index\.html$|$/, 'index.html');
  const open = async (query, o = {}) => {
    const c = await browser.newContext({
        viewport: { width: o.w || 1600, height: o.h || 900 },
        hasTouch: !!o.touch,
        isMobile: !!o.touch,
        deviceScaleFactor: o.dpr || 1,
      }),
      p = await c.newPage();
    p.asked = [];
    p.bytes = 0;
    p.on('console', (m) => {
      if (m.type() === 'error' || (m.type() === 'warning' && /THREE|WebGL|effects/.test(m.text())))
        fail(`${o.name}: console: ${m.text().slice(0, 300)}`);
    });
    p.on('pageerror', (e) => fail(`${o.name}: ${String(e.stack || e).slice(0, 300)}`));
    p.on('response', (r) => {
      p.asked.push(r.url());
      p.bytes += +(r.headers()['content-length'] || 0);
      if (r.status() >= 400) fail(`${o.name}: ${r.status()} ${r.url()}`);
    });
    await p.goto(page0 + '?' + query);
    if (/quick/.test(query))
      await p.waitForFunction(() => window.app && app.started && app.frames > 20, null, { timeout: 60000 });
    return p;
  };
  const shot = (p, n) => p.screenshot({ path: `${OUT}/${n}.jpg`, type: 'jpeg', quality: 85 });
  /** Captions that sit on each other, on the words or off the screen. */
  const crowd = (p) =>
    p.evaluate(() => {
      const R = (e) => {
          const r = e.getBoundingClientRect();
          return { n: e.textContent.trim().slice(0, 40), l: r.left, r: r.right, t: r.top, b: r.bottom };
        },
        hit = (a, b) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > 3 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 3;
      const L = [...document.querySelectorAll('.lab.on')].map(R),
        W = ['#story .a', '#story .p', '#story h2', '#story .clock', '#foot']
          .map((q) => document.querySelector(q))
          .filter((e) => e && e.textContent.trim() && e.offsetWidth)
          .map(R),
        o = [];
      L.forEach((a, i) => {
        for (const b of L.slice(i + 1)) if (hit(a, b)) o.push(`"${a.n}" on "${b.n}"`);
        for (const b of W) if (hit(a, b)) o.push(`"${a.n}" on the words "${b.n}"`);
        if (a.l < -1 || a.r > innerWidth + 1) o.push(`"${a.n}" off the screen`);
      });
      W.forEach((a, i) => {
        for (const b of W.slice(i + 1)) if (hit(a, b)) o.push(`words "${a.n}" on "${b.n}"`);
        if (a.l < -1 || (a.r > innerWidth + 1 && !a.n.includes('Break'))) o.push(`words "${a.n}" off the screen`);
      });
      if (document.documentElement.scrollWidth > innerWidth + 1) o.push('the page is wider than the screen');
      const bar = document.querySelector('#foot');
      if (innerWidth > 1200 && bar.scrollWidth > bar.clientWidth + 1)
        o.push(`the bar is ${bar.scrollWidth - bar.clientWidth} px too wide`);
      return o;
    });
  const settle = (p, ms) => p.waitForTimeout(ms);

  if (parts.includes('start')) {
    say('start');
    const p = await open('', { name: 'start' });
    await settle(p, 1200);
    const early = p.asked.filter((u) => /assets\/(world|tex|fx|audio)/.test(u));
    if (early.length) fail('loaded before the button: ' + early.join(' '));
    say(`  before the button: ${p.asked.length} files, ${(p.bytes / 1e6).toFixed(1)} MB`);
    await shot(p, 'start');
    const t = Date.now();
    await p.click('#go');
    await p.waitForFunction(() => app.started, null, { timeout: 60000 });
    await settle(p, 900);
    await shot(p, 'day');
    say(
      `  running ${((Date.now() - t) / 1000).toFixed(0)} s after the click; ${(p.bytes / 1e6).toFixed(1)} MB in all; ${await p.evaluate(() => app.quality.fps.toFixed(0))} pictures a second`,
    );
    if (await p.$('#start')) fail('the start screen is still there');
    // the hands: keys, a pipe, the sheets
    const at = await p.evaluate(() => {
      app.go('reactor');
      return 0;
    });
    await settle(p, 1800 + at);
    const hole = await p.evaluate(() => {
      const o = {};
      app.rig.project(app.rig.views[1], 65, 6.5, 0, o);
      return [o.x, o.y];
    });
    await p.mouse.click(...hole);
    await settle(p, 300);
    if (await p.evaluate(() => document.querySelector('#pop').hidden)) fail('a click on a pipe asks nothing');
    else {
      await p.click('#pop [data-b="one"]');
      await settle(p, 2600);
      if ((await p.evaluate(() => app.player.breaks.length)) !== 1) fail('the pipe did not break');
      await shot(p, 'break');
    }
    await p.evaluate(() => {
      app.panels.act('again');
    });
    if (await p.evaluate(() => app.player.breaks.length)) fail('starting again does not heal the pipe');
    await p.keyboard.press(' ');
    if (await p.evaluate(() => app.player.playing)) fail('space does not pause');
    for (const s of ['pick', 'settings', 'help', 'verdict']) {
      await p.evaluate((n) => app.panels[n](), s);
      await settle(p, 350);
      const w = await p.evaluate(() => {
        const b = document.querySelector('.sheet .box');
        return b ? b.getBoundingClientRect().width : 0;
      });
      if (!w) fail(s + ' does not open');
      await shot(p, s);
      await p.keyboard.press('Escape');
      if (await p.$('.sheet')) fail(s + ' does not close');
    }
    await p.context().close();
  }
  if (parts.includes('runs')) {
    say('runs');
    const p = await open('quick', { name: 'runs' });
    const ids = await p.evaluate(() => import('./src/sim/run.js').then((m) => m.SCENARIOS.map((s) => s.id)));
    for (const off of [false, true])
      for (const id of ids) {
        if (off && !['blackout', 'tsunami', 'pipebreak'].includes(id)) continue;
        const r = await p.evaluate(
          async ([i, o]) => {
            const P = app.player;
            P.off = o;
            P.load(i);
            P.playing = true;
            app.follow();
            const f0 = app.frames,
              odd = [];
            for (const f of [0.1, 0.3, 0.5, 0.7, 0.9, 1]) {
              P.seek(P.time(f));
              await new Promise((q) => setTimeout(q, 320));
              const s = P.sample();
              for (const u of ['active', 'passive'])
                for (const [k, v] of Object.entries(s[u]))
                  if (typeof v === 'number' && !Number.isFinite(v)) odd.push(u + '.' + k);
            }
            P.seek(P.time(0.72));
            await new Promise((q) => setTimeout(q, 1100));
            const v = P.run.verdict;
            return { odd, frames: app.frames - f0, len: P.len, a: v.active.headline, p: v.passive.headline };
          },
          [id, off],
        );
        if (r.odd.length) fail(`${id}: not a number: ${[...new Set(r.odd)].join(' ')}`);
        if (r.frames < 10) fail(`${id}: ${r.frames} frames drawn`);
        say(`  ${id}${off ? ' (passive off)' : ''}: ${r.len.toFixed(0)} s to watch | ${r.a} | ${r.p}`);
        await shot(p, 'run-' + id + (off ? '-off' : ''));
      }
    // the wave on a slow machine: ten pictures a second must not blow the sea up
    const top = await p.evaluate(() => {
      const sea = app.world.sea,
        a = new Float32Array(400 * 108 * 4);
      sea.reset();
      for (let t = 0; t < 25; t += 0.1) sea.step(0.1, t, 14);
      app.world.stage.r.readRenderTargetPixels(sea.s[sea.k], 0, 0, 400, 108, a);
      let m = 0;
      for (let i = 0; i < a.length; i += 4) m = a[i] < 1e9 ? Math.max(m, a[i]) : Infinity;
      return m;
    });
    if (!(top < 70)) fail(`the sea at 10 pictures a second: ${top} m high`);
    await p.context().close();
  }
  const VIEWS = ['station', 'reactor', 'core', 'power', 'backup', 'roof', 'site'];
  if (parts.includes('views')) {
    say('views');
    for (const [w, h] of [
      [1600, 900],
      [1280, 720],
    ]) {
      const p = await open('quick&scenario=tsunami&t=30000', { name: `${w}x${h}`, w, h });
      await p.evaluate(() => {
        app.player.playing = false;
      });
      for (const v of VIEWS)
        for (const f of ['both', 'active', 'passive']) {
          await p.evaluate(
            ([a, b]) => {
              app.go(a, b);
              app.rig.snap = true;
            },
            [v, f],
          );
          await settle(p, 420);
          for (const c of await crowd(p)) fail(`${w}x${h} ${v} ${f}: ${c}`);
          if (w === 1600) await shot(p, `view-${v}-${f}`);
        }
      await p.context().close();
    }
  }
  if (parts.includes('phone')) {
    say('phone');
    for (const [w, h] of [
      [390, 844],
      [844, 390],
    ]) {
      const p = await open('quick&scenario=blackout&t=60000', { name: `phone ${w}x${h}`, w, h, touch: true, dpr: 2 });
      await p.evaluate(() => {
        app.player.playing = false;
      });
      for (const v of VIEWS)
        for (const f of v === 'station' || v === 'reactor' ? ['both', 'active', 'passive'] : ['both']) {
          await p.evaluate(
            ([a, b]) => {
              app.go(a, b);
              app.rig.snap = true;
            },
            [v, f],
          );
          await settle(p, 420);
          for (const c of await crowd(p)) fail(`phone ${w}x${h} ${v} ${f}: ${c}`);
          await shot(p, `phone-${w}-${v}-${f}`);
        }
      await p.context().close();
    }
  }
  await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 2500))]);
}
console.log(bad.length ? `\n${bad.length} failures` : '\ngate ok: ' + parts.join(', '));
process.exit(bad.length ? 1 : 0);
