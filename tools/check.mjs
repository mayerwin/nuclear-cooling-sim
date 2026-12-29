/* The gate. Run it before every push; it fails loudly.
 *
 *   node tools/check.mjs [paper] [start] [runs] [views] [phone] [films] [small] [hands] [hammer] [words] [french]      (default: all)
 *
 * paper   no browser: the stamp, the physics tests, nothing impossible, every line recorded, no em dash
 * start   nothing heavy before the button; the way in works; the size of the page
 * runs    every accident, sampled along its three days, with the passive safety on and off
 * views   every view and focus: no caption on another, on the words or off the screen
 * phone   the same, upright and on its side
 * films   every beat of every guided film: the captions, the words, the right station in the picture
 * small   the same for a few films on a small screen and on a phone
 * hands   the guided film with the sound on: the voice keeps time, the light in the words keeps to the voice, and
 *         every way out of it and back works
 * hammer  every part that can break, hit with a mouse and with a finger where its mark is: it breaks, in both or in one,
 *         and the picture never stands still
 * words   everything the page can say has its French; every card and sheet holds its words, in both languages
 * french  the films in French, on a desk and on a phone: longer words, the same room
 * Any console error, page error or failed request fails the run. Pictures go to build/check.
 */
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdirSync, readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const run = promisify(execFile);
process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const all = ['paper', 'start', 'runs', 'views', 'phone', 'films', 'small', 'hands', 'hammer', 'words', 'french'],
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
  const papers = [];
  for (const [name, args] of [
    ['stamp', ['tools/stamp.mjs', '--check']],
    ['physics', ['src/sim/test.mjs']],
    ['nothing impossible', ['src/sim/audit.mjs']],
    ['narrator', ['tools/narrate.mjs', '--check']],
  ])
    papers.push(
      run(process.execPath, args).then(
        (o) => say('  ' + name + ': ' + o.stdout.trim().split('\n').pop()),
        (e) =>
          fail(
            name +
              ': ' +
              String(e.stdout || e)
                .trim()
                .split('\n')
                .slice(-4)
                .join(' / '),
          ),
      ),
    );
  await Promise.all(papers);
  const copy = [
    'index.html',
    'README.md',
    'src/main.js',
    'src/sim/scenarios.js',
    'src/sim/run.js',
    'src/story/narration.js',
    'src/story/narration.fr.js',
    'src/lang/fr.js',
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
        // of words what counts is the text, not the empty rest of its box
        T = (e) => {
          const g = document.createRange();
          g.selectNodeContents(e);
          return { ...R(e), ...(({ left: l, right: r, top: t, bottom: b }) => ({ l, r, t, b }))(g.getBoundingClientRect()) };
        },
        hit = (a, b) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > 3 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 3;
      const L = [...document.querySelectorAll('.lab.on')].map(R),
        W = [
          '#story .a',
          '#story .p',
          '#story h2',
          '#story .clock',
          '#story .one',
          '#story .sides',
          '#foot',
          '#card',
          '#same p',
          '#same p + p',
        ]
          .map((q) => document.querySelector(q))
          .filter((e) => e && e.textContent.trim() && e.offsetWidth && !e.classList.contains('off'))
          .map((e) =>
            /^(p|h2|span)$/i.test(e.tagName) && !e.classList.contains('sides') && e.parentNode.id !== 'same' ? T(e) : R(e),
          ),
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
  // so long, and at least a dozen pictures: on a busy computer half a second can hold only two
  const settle = async (p, ms) => {
    const from = await p.evaluate(() => (window.app && app.started ? app.frames : -1));
    await p.waitForTimeout(ms);
    if (from >= 0)
      await p
        .waitForFunction((n) => app.frames >= n, from + Math.min(12, Math.round(ms / 30)), { timeout: 5000 })
        .catch(() => {});
  };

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
    const hole = () =>
      p.evaluate(() => {
        const o = {};
        app.rig.project(app.rig.views[1], 65, 6.5, 0, o);
        return [o.x, o.y];
      });
    await p.mouse.click(...(await hole()));
    await settle(p, 300);
    if (await p.evaluate(() => document.querySelector('#pop').hidden)) fail('a click on a pipe asks nothing');
    else {
      await p.click('#pop [data-h]');
      await settle(p, 1500); // the picture makes room for the words
      await p.click('#ham [data-w="one"]');
      await p.mouse.click(...(await hole()));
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
    const p = await open('quick&guided=0', { name: 'runs' });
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
              // nor may the picture be handed one: what is drawn from it is then simply not there
              for (const scene of [app.world.stage.opaque, app.world.stage.glass])
                scene.traverse((o) => {
                  for (const [k, { value: v }] of Object.entries(o.material?.uniforms || {}))
                    for (const n of [v].flat().flatMap((q) => (q?.toArray ? q.toArray() : q))) if (Number.isNaN(n)) odd.push(k);
                });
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
    // the wave on a slow machine: ten pictures a second must not blow the sea up, nor show another sea
    const sea = await p.evaluate(() => {
      const sea = app.world.sea,
        at25 = (dt) => {
          const a = new Float32Array(400 * 108 * 4);
          for (const t of sea.kept) if (t) t.dispose();
          sea.kept = [];
          sea.reset();
          for (let w = 9; w < 109; w += dt * 4) sea.follow(dt, w);
          sea.follow(dt, 109);
          app.world.stage.r.readRenderTargetPixels(sea.s[sea.k], 0, 0, 400, 108, a);
          return a;
        },
        a = at25(0.1),
        b = at25(1 / 60);
      let top = 0,
        apart = 0;
      for (let i = 0; i < a.length; i += 4) {
        top = a[i] < 1e9 ? Math.max(top, a[i]) : Infinity;
        apart += Math.abs(a[i] - b[i]) / (400 * 108);
      }
      return { top, apart };
    });
    say(`  the wave at 10 pictures a second: ${sea.top.toFixed(1)} m at most, ${sea.apart.toFixed(3)} m from the one at 60`);
    if (!(sea.top < 70 && sea.apart < 0.1)) fail('the sea depends on the pace: ' + JSON.stringify(sea));
    await p.context().close();
  }
  const VIEWS = ['station', 'reactor', 'core', 'power', 'backup', 'roof', 'site'];
  if (parts.includes('views')) {
    say('views');
    for (const [w, h] of [
      [1600, 900],
      [1280, 720],
    ]) {
      const p = await open('quick&guided=0&scenario=tsunami&t=30000', { name: `${w}x${h}`, w, h });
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
      const p = await open('quick&guided=0&scenario=blackout&t=60000', { name: `phone ${w}x${h}`, w, h, touch: true, dpr: 2 });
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
  for (const part of ['films', 'small', 'french']) {
    if (!parts.includes(part)) continue;
    say(part);
    for (const [w, h, touch, some, fr] of [
      [1600, 900],
      [1280, 720, false, ['tsunami', 'pipebreak', 'everything']],
      [390, 844, true, ['normal', 'tsunami', 'everything']],
      [844, 390, true, ['normal', 'tsunami', 'everything']],
      [1440, 810, false, ['normal', 'blackout', 'stuckvalve', 'runaway'], 'fr'],
      [390, 844, true, ['normal', 'blackout'], 'fr'],
    ]) {
      if (part !== (fr ? 'french' : some ? 'small' : 'films')) continue;
      const name = `film ${w}x${h}${fr ? ' ' + fr : ''}`,
        p = await open('quick' + (fr ? '&lang=' + fr : ''), { name, w, h, touch, dpr: touch ? 2 : 1 });
      const ids = some || (await p.evaluate(() => import('./src/sim/run.js').then((m) => m.SCENARIOS.map((s) => s.id))));
      for (const id of ids) {
        const n = await p.evaluate((i) => {
          app.player.load(i);
          app.follow();
          return app.player.film.B.length;
        }, id);
        for (let i = 0; i < n; i++) {
          await p.evaluate((k) => {
            const P = app.player,
              b = P.film.B[k];
            P.playing = true;
            P.put(Math.max(b.x0, b.x1 - 1.6));
            app.rig.snap = true;
          }, i);
          await settle(p, 480);
          const s = await p.evaluate(() => {
            const P = app.player;
            P.playing = false;
            return { i: P.bi, side: P.beat.side, f: app.rig.focus };
          });
          if (s.i !== i) fail(`${name} ${id} beat ${i}: the film stands at beat ${s.i}`);
          if (/active|passive/.test(s.side) && s.f !== s.side) fail(`${name} ${id} beat ${i}: shows ${s.f}, speaks of ${s.side}`);
          for (const c of await crowd(p)) fail(`${name} ${id} beat ${i}: ${c}`);
        }
        await shot(p, `film-${w}${fr || ''}-${id}`);
        say(`  ${w}x${h} ${id}: ${n} beats`);
      }
      await p.context().close();
    }
  }
  if (parts.includes('hammer')) {
    say('hammer');
    for (const [w, h, touch] of [
      [1440, 810, false],
      [390, 844, true],
      [844, 390, true],
    ]) {
      const name = `hammer ${w}x${h}`,
        p = await open('quick', { name, w, h, touch, dpr: touch ? 2 : 1 });
      const mark = (unit, part) =>
        p.evaluate(
          ([u, q]) => {
            app.hammer.measure();
            const m = app.hammer.px[u + q];
            return m && m.on ? [m.x, m.y] : null;
          },
          [unit, part],
        );
      const go = (x, y) => (touch ? p.touchscreen.tap(x, y) : p.mouse.move(x, y, { steps: 2 }).then(() => p.mouse.click(x, y)));
      const list = await p.evaluate(() => {
        // the longest time without a picture
        app.worst = 0;
        let last = performance.now();
        (function f() {
          const n = performance.now();
          app.worst = Math.max(app.worst, n - last);
          last = n;
          requestAnimationFrame(f);
        })();
        app.hammer.measure();
        return Object.values(app.hammer.px).map((q) => [q.unit, q.part]);
      });
      if (list.length !== 21) fail(`${name}: ${list.length} marks`);
      let slow = 0;
      for (const [i, [unit, part]] of list.entries()) {
        const one = i % 3 === 0;
        await p.evaluate(() => {
          app.player.load('normal');
          app.follow();
          app.rig.snap = true;
        });
        await p[touch ? 'tap' : 'click']('[data-a="hammer"]');
        await p.evaluate(() => {
          app.rig.snap = true;
        });
        await settle(p, 250);
        await p[touch ? 'tap' : 'click'](`#ham [data-w="${one ? 'one' : 'both'}"]`);
        const at = await mark(unit, part);
        if (!at) {
          fail(`${name} ${unit} ${part}: the mark is not in the picture`);
          await p.evaluate(() => app.hammer.away());
          continue;
        }
        await p.evaluate(() => {
          app.worst = 0;
        });
        await go(...at);
        if (touch) {
          await settle(p, 120);
          const s = await p.evaluate(() => [app.hammer.sel?.unit, app.hammer.sel?.part, app.player.breaks.length].join());
          if (s !== [unit, part, 0].join()) fail(`${name} ${unit} ${part}: the first touch shows ${s}`);
          // on a phone every mark is touched, and one in four is hit: what follows is the same as on a desk
          if (i % 4) {
            await p.evaluate(() => app.hammer.away());
            continue;
          }
          await go(...at);
        }
        await p
          .waitForFunction(() => app.player.breaks.length && !app.hammer.on && !app.hammer.busy, null, { timeout: 9000 })
          .catch(() => {});
        await settle(p, 1100);
        const r = await p.evaluate(() => ({
            hit: app.player.breaks.map((b) => b.unit + ' ' + b.pipe).join(),
            told: app.player.run.events.some((e) => /^break-/.test(e.id)),
            plays: app.player.playing,
            worst: app.worst,
          })),
          lone = part === 'pool' || part === 'drain' || part === 'inject',
          want = (one || lone ? [unit] : ['active', 'passive']).map((u) => u + ' ' + part);
        slow = Math.max(slow, r.worst);
        if (r.hit.split(',').sort().join() !== want.join()) fail(`${name} ${unit} ${part}: broken is "${r.hit}"`);
        if (!r.told || !r.plays) fail(`${name} ${unit} ${part}: no story follows`);
        if (r.worst > 1500) fail(`${name} ${unit} ${part}: the picture stood still for ${Math.round(r.worst)} ms`);
        for (const c of await crowd(p)) fail(`${name} ${unit} ${part}: ${c}`);
        await shot(p, `hammer-${w}-${unit}-${part}`);
      }
      say(`  ${w}x${h}: ${list.length} marks, the longest wait for a picture ${Math.round(slow)} ms`);
      // what cannot break stays whole, what is broken does not break again, and the way out goes on with the story
      await p.evaluate(() => {
        app.player.load('normal');
        app.follow();
        app.hammer.take();
        app.rig.snap = true;
      });
      await settle(p, 300);
      // the turbine; a finger is wide and finds the marks around it, so there the part is named
      if (touch) await p.evaluate(() => (app.hammer.pick({ unit: 'active', no: 'Turbine' }), app.hammer.hit()));
      else
        await go(
          ...(await p.evaluate(() => {
            const o = {};
            app.rig.project(app.hammer.view(0), -35, 16, 0, o);
            return [o.x, o.y];
          })),
        );
      await settle(p, 1200);
      if (await p.evaluate(() => app.player.breaks.length || !app.hammer.on)) fail(name + ': something broke that cannot');
      await p.keyboard.press('Escape');
      await settle(p, 200);
      if (await p.evaluate(() => app.hammer.on || !app.player.playing))
        fail(name + ': the way out does not go on with the story');
      await p.evaluate(() => {
        app.player.break('both', 'sea', true);
        app.player.t += 1;
        app.hammer.take({ unit: 'active', part: 'sea' });
      });
      if (await p.evaluate(() => app.hammer.who().length)) fail(name + ': what is broken can break again');
      await p.context().close();
    }
  }
  if (parts.includes('words')) {
    say('words');
    // every card and every sheet: nothing sticks out of its box, whatever the language and the screen
    for (const l of ['en', 'fr'])
      for (const [w, h] of [
        [1440, 810],
        [844, 390],
        [360, 740],
      ]) {
        const p = await open('quick&guided=0&lang=' + l, { name: 'cards', w, h, touch: w < 900 });
        const { out, n } = await p.evaluate(async () => {
          const file = (f) =>
              document.querySelector('script[type=importmap]').textContent.match(new RegExp('"(\\./' + f + '\\?v=[^"]+)"'))[1],
            [T, P] = await Promise.all(['src/ui/things.js', 'src/ui/panels.js'].map((f) => import(file(f)))),
            out = [],
            look = (box, name) => {
              const b = box.getBoundingClientRect();
              if (b.left < -1 || b.right > innerWidth + 1) out.push(name + ': off the screen');
              for (const e of box.querySelectorAll('*')) {
                const r = e.getBoundingClientRect();
                if (
                  r.width &&
                  (r.right > b.right + 1 || r.left < b.left - 1 || (e.matches('.btn') && e.scrollWidth > e.clientWidth + 1))
                )
                  out.push(`${name}: "${e.textContent.trim().slice(0, 40)}" sticks out`);
              }
            };
          let n = 0;
          app.player.playing = false;
          const card = (q, name) => {
            app.panels.ask(q, innerWidth / 2, innerHeight / 2);
            look(app.panels.el.pop, name);
            app.panels.drop();
            n++;
          };
          for (const unit of ['active', 'passive']) {
            for (const pipe of Object.keys(P.PIPE)) card({ unit, pipe }, pipe);
            for (const thing of T.THINGS) if (thing[1].includes(unit[0])) card({ unit, thing }, thing[0]);
          }
          // the words beside the hammer
          app.hammer.take();
          for (const unit of ['active', 'passive'])
            for (const part of [null, 'x', ...Object.keys(P.PIPE)]) {
              app.hammer.pick(part && (part === 'x' ? { unit, no: 'Pressurised water tank' } : { unit, part }));
              look(app.hammer.box, 'hammer ' + part);
              const b = app.hammer.box.getBoundingClientRect();
              if (b.bottom > app.panels.el.bar.getBoundingClientRect().top + 1) out.push('hammer ' + part + ': on the bar');
              n++;
            }
          app.hammer.away();
          for (const s of ['pick', 'settings', 'help', 'verdict']) {
            app.panels[s]();
            const box = [...document.querySelectorAll('.box')].find((e) => e.offsetWidth);
            if (box) look(box, s);
            else out.push(s + ': no sheet');
            app.panels.close();
            n++;
          }
          return { out: [...new Set(out)], n };
        });
        for (const o of out) fail(`${l} ${w}x${h} ${o}`);
        say(`  ${l} ${w}x${h}: ${n} cards and sheets`);
        await p.context().close();
      }
    const p = await open('quick&guided=0&lang=fr', { name: 'words' });
    const r = await p.evaluate(async () => {
      const at = (f) =>
          import(
            document.querySelector('script[type=importmap]').textContent.match(new RegExp('"(\\./' + f + '\\?v=[^"]+)"'))[1]
          ),
        [I, R, N, T, G, P] = await Promise.all(
          [
            'src/i18n.js',
            'src/sim/run.js',
            'src/story/narration.js',
            'src/ui/things.js',
            'src/ui/tape.js',
            'src/ui/panels.js',
          ].map(at),
        ),
        { tr } = I,
        texts = (x) => (typeof x === 'string' ? tr(x) : x && Object.values(x).forEach(texts));
      app.player.playing = false;
      for (const s of R.SCENARIOS) {
        for (const c of s.chapters) for (const k of ['title', 'one', 'off', 'active', 'passive']) texts(c[k]);
        for (const a of s.timeline) texts(a.text);
      }
      for (const l of Object.values(N.SAY)) for (const e of l) texts(Array.isArray(e) ? e.slice(2).filter(Boolean) : e.title);
      for (const t of T.THINGS) texts([t[0], t[3]]);
      texts(P.PIPE);
      // the sentences of the model that no run may reach
      for (const f of [
        'src/sim/model.js',
        'src/sim/run.js',
        'src/ui/panels.js',
        'src/ui/things.js',
        'src/ui/card.js',
        'src/ui/hammer.js',
      ])
        for (const m of (await (await fetch(f)).text()).replace(/\/\/.*/g, '').matchAll(/'([A-Z0-9][^'\n]* [^'\n]*[.?])'/g))
          tr(m[1]);
      // everything a state can be called, along every run
      const every = (o) => {
        const { run, off, id } = app.player;
        for (const e of run.events) tr(e.text);
        for (const c of run.chapters) texts([c.title, c.one, c.active, c.passive]);
        for (let i = 0; i <= 160; i++) {
          const t = run.duration * Math.pow(i / 160, 3),
            s = run.sample(t);
          app.labels.t = t;
          for (const l of app.labels.list) {
            if (l.name === 'One drop of water') continue;
            tr(l.name);
            texts((l.state(s[l.kind], l.kind) || [''])[0]);
          }
          for (const [u, x] of Object.entries({ active: s.active, passive: s.passive })) {
            const own = u === 'passive';
            texts(G.links(x, own, off).map((q) => q[0]));
            tr(G.sink(x, own, off)[0]);
            tr(G.left(x, run.bare[u], t, own, off)[0]);
            for (const c of G.causes(run, u, t, own && !off)) c && tr(c[0]);
            for (const q of T.THINGS) if (q[1].includes(u[0])) tr(q[4](x));
            for (const q of Object.values(T.pipeNow)) tr(q(x));
          }
        }
        if (!o) for (const s of ['pick', 'settings', 'help']) (app.panels[s](), app.panels.close());
        app.panels.verdict();
        app.panels.close();
      };
      for (const off of [false, true])
        for (const s of R.SCENARIOS) {
          app.player.off = off;
          app.player.load(s.id);
          every(off);
        }
      app.player.off = false;
      for (const pipe of Object.keys(P.PIPE)) {
        app.player.load('normal');
        app.player.break('both', pipe);
        every(1);
        for (const unit of ['active', 'passive']) app.panels.ask({ unit, pipe }, 300, 300);
        app.panels.drop();
      }
      return [...I.missing];
    });
    for (const m of r) fail('no French for: ' + m);
    say(r.length ? '  ' + r.length + ' missing' : '  all of it');
    // every button of the bar is on the screen, beside the film and without it
    for (const l of ['fr', 'en'])
      for (const free of [false, true])
        for (const w of [1280, 1600, 1720]) {
          await p.setViewportSize({ width: w, height: 800 });
          await p.evaluate(
            ([l, free]) => {
              app.tongue(l);
              app.player.load('normal');
              app.lead(!free);
              if (free) app.go('reactor', 'both');
              else app.follow();
            },
            [l, free],
          );
          await settle(p, 200);
          const over = await p.evaluate(() =>
            Math.max(...[...document.querySelectorAll('#bar button')].map((e) => e.getBoundingClientRect().right - innerWidth)),
          );
          if (over > 0) fail(`the bar is ${Math.round(over)} px too long: ${l}, ${w} wide, ${free ? 'free' : 'guided'}`);
        }
    await p.evaluate(() => app.tongue('fr'));
    // the visitor changes the language in the settings, and the film goes on where it was
    await p.evaluate(() => {
      app.lead(true);
      app.player.load('tsunami');
      app.follow();
      app.player.put(40);
      app.panels.settings();
    });
    const x = await p.evaluate(() => app.player.beat.c);
    await p.click('[data-l="en"]');
    await settle(p, 1500);
    const q = await p.evaluate(() => [
      document.documentElement.lang,
      app.player.beat.c,
      document.querySelector('.sheet h2').textContent,
      app.player.beat.say,
    ]);
    if (q[0] !== 'en' || q[1] !== x || q[2] !== 'Settings' || !/[Tt]he /.test(q[3]))
      fail('the language does not change: ' + q.join(' | '));
    await p.context().close();
  }
  if (parts.includes('hands')) {
    say('hands');
    const p = await open('scenario=tsunami', { name: 'hands' });
    await p.click('#go');
    await p.waitForFunction(() => app.started, null, { timeout: 60000 });
    const is = async (what, f, arg) => {
      if (!(await p.evaluate(f, arg))) fail('hands: ' + what);
    };
    await settle(p, 4000);
    // the voice speaks, and keeps the time of the film
    await is('the voice does not speak', () => app.voice.talking && !app.voice.el.paused && app.voice.el.currentTime > 1);
    await is('the voice is not in time', () => Math.abs(app.voice.el.currentTime - (app.player.x - app.player.beat.vx)) < 0.35);
    await is('the plant is not quieter under the voice', () => app.sound._under.gain.value < 0.9);
    // a computer that is busy: the page stands still for most of a second, twice; no word is said again
    const hitch = await p.evaluate(async () => {
      const { el } = app.voice,
        nap = (ms) => new Promise((r) => setTimeout(r, ms)),
        clip = app.voice.id;
      let wound = 0;
      const seek = () => wound++;
      el.addEventListener('seeking', seek);
      for (let k = 0; k < 2; k++) {
        const t = performance.now();
        while (performance.now() - t < 1100);
        await nap(900);
      }
      el.removeEventListener('seeking', seek);
      return { wound, same: clip === app.voice.id, off: el.currentTime - (app.player.x - app.player.beat.vx) };
    });
    if (hitch.wound) fail('hands: after a hitch the voice is wound back, and says something twice');
    if (!hitch.same || Math.abs(hitch.off) > 0.4) fail('hands: after a hitch film and voice are apart: ' + JSON.stringify(hitch));
    // the light runs through the words with the voice, and the words stand still
    await p.evaluate(() => app.player.put(app.player.film.B[1].x0 + 0.01));
    await settle(p, 1900);
    const light = await p.evaluate(async () => {
      const W = app.panels.words,
        box = () => JSON.stringify(W.el.getBoundingClientRect()),
        o = { apart: 0, seen: new Set(), moved: false },
        was = box(),
        beat = app.player.beat;
      for (let i = 0; i < 40; i++) {
        await new Promise((r) => setTimeout(r, 50));
        if (app.player.beat !== beat) break;
        const s = app.voice.el.currentTime,
          n = W.n;
        o.seen.add(n);
        o.moved ||= box() !== was;
        // how far the voice is outside the time of the word that is lit
        o.apart = Math.max(o.apart, n ? W.at[2 * n - 1] - s : 0, n < W.list.length ? s - W.at[2 * n + 1] : 0);
      }
      return { ...o, seen: o.seen.size, told: W.el.classList.contains('told') };
    });
    say(`  the light went through ${light.seen} words in two seconds, ${light.apart.toFixed(2)} s from the voice at most`);
    if (!light.told || light.seen < 3 || light.apart > 0.12 || light.moved)
      fail('hands: the light in the words is not with the voice: ' + JSON.stringify(light));
    // it goes back in time for the other station
    const turn = await p.evaluate(() => app.player.film.B.findIndex((b) => b.side === 'passive'));
    await p.evaluate((i) => app.player.put(app.player.film.B[i].x0 - 0.5), turn);
    const t0 = await p.evaluate(() => app.player.t);
    await settle(p, 3500);
    await is(
      'the clock does not run back for the other station',
      (t) => app.player.beat.side === 'passive' && app.player.t < t,
      t0,
    );
    await is('the passive station is not in the picture', () => app.rig.focus === 'passive');
    // pause and go on
    await p.keyboard.press(' ');
    await settle(p, 400);
    await is('the voice speaks on while paused', () => !app.player.playing && app.voice.el.paused);
    const x0 = await p.evaluate(() => app.player.x);
    await settle(p, 500);
    await is('the film runs on while paused', (x) => app.player.x === x, x0);
    await p.keyboard.press(' ');
    await settle(p, 900);
    await is('the film does not go on', (x) => app.player.x > x + 0.3, x0);
    // take the camera, and give it back
    await p.mouse.move(800, 400);
    await p.mouse.down();
    await p.mouse.move(900, 420, { steps: 6 });
    await p.mouse.up();
    await settle(p, 300);
    await is('the film does not wait for a visitor who looks around', () => !app.auto && !app.player.playing);
    await shot(p, 'hands-own');
    await p.keyboard.press('r');
    await settle(p, 300);
    await is('R does not give the camera back', () => app.auto);
    // the switch between the stations
    await p.evaluate(() => (app.player.playing = true));
    await p.click('#story .sides button:first-child');
    await settle(p, 500);
    await is(
      'the switch does not show the active station',
      () => app.player.beat.side === 'active' && app.rig.focus === 'active',
    );
    await p.keyboard.press('ArrowRight');
    await settle(p, 200);
    await is('the right arrow does not go to the next beat', () => app.player.beat.side === 'passive');
    // out of the film and back
    const t1 = await p.evaluate(() => app.player.t);
    await p.keyboard.press('g');
    await settle(p, 1200);
    await is('G does not leave the film', () => !app.player.guided && app.rig.focus === 'both' && app.voice.el.paused);
    await is('the moment is lost on the way out', (t) => Math.abs(app.player.t - t) < 3600, t1);
    await shot(p, 'hands-both');
    await p.click('#foot [data-g]');
    await settle(p, 500);
    await is('the button does not lead back', () => app.player.guided && app.auto);
    // a broken pipe makes a film of its own, without the voice
    await p.evaluate(() => app.player.break('active', 'coldleg'));
    await settle(p, 1500);
    await is('a broken pipe makes no film', () => app.player.changed && app.player.film.B.length > 2 && !app.voice.talking);
    await is(
      'the film does not go to the break',
      () => app.player.beat.side === 'active' && /^break-/.test(app.player.chapters[app.player.ci].id || 'break-'),
    );
    await shot(p, 'hands-break');
    // the end, the countdown, and the next story
    await p.evaluate(() => {
      app.player.load('blackout');
      app.follow();
      app.player.put(app.player.film.len - 0.6);
    });
    await p.waitForSelector('#end', { timeout: 6000 }).catch(() => fail('hands: no sheet at the end'));
    await settle(p, 2300);
    await is('no countdown to the next story', () => /1[0-9]/.test(document.querySelector('#end .cd').textContent));
    await shot(p, 'hands-end');
    await p.mouse.move(300, 300);
    await p.mouse.wheel(0, 40);
    await settle(p, 300);
    await is('the countdown does not stop for a visitor', () => !document.querySelector('#end .cd').textContent);
    await p.click('#end [data-n]');
    await settle(p, 900);
    await is('the next story does not start', () => app.player.id !== 'blackout' && app.player.playing && app.player.guided);
    // the tour ends in the blackout
    await p.evaluate(() => {
      app.player.load('normal');
      app.follow();
      app.player.put(app.player.film.len - 0.5);
    });
    await settle(p, 2600);
    await is('the tour does not lead into the blackout', () => app.player.id === 'blackout' && app.player.playing);
    // the narrator can be switched off
    await p.evaluate(() => app.panels.settings());
    await p.click('[data-voice]');
    await p.keyboard.press('Escape');
    await settle(p, 1200);
    await is('the narrator cannot be switched off', () => app.voice.el.paused && app.player.playing);
    await is('without the voice the words are still half dark', () => !app.panels.words.el.classList.contains('told'));
    await p.context().close();
  }
  await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 2500))]);
}
console.log(bad.length ? `\n${bad.length} failures` : '\ngate ok: ' + parts.join(', '));
process.exit(bad.length ? 1 : 0);
