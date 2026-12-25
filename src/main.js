// Puts the page together: the world, the player, the words and the controls.
import { World } from './render/world.js';
import { Rig, VIEWS } from './view/rig.js';
import { Player, SCENARIOS } from './player.js';
import { Labels } from './ui/labels.js';
import { Tape } from './ui/tape.js';
import { Panels, ICON, PIPE } from './ui/panels.js';
import { Controls } from './ui/controls.js';
import { Director, need } from './ui/director.js';
import { Sound } from './audio.js';
import { Quality } from './quality.js';
import { Voice } from './voice.js';

const $ = (s, r = document) => r.querySelector(s),
  body = document.body,
  Q = new URLSearchParams(location.search);
const canvas = $('#view'),
  quality = new Quality(Q),
  world = new World(canvas, quality),
  rig = new Rig(),
  player = new Player(),
  sound = new Sound({ assets: new URL('assets/audio/', document.baseURI).href });
const voice = new Voice(new URL('assets/audio/voice/', document.baseURI).href);
player.guided = Q.get('guided') !== '0';
const labels = new Labels($('#labels'), $('#lines'));
const app = (window.app = {
  world,
  rig,
  player,
  sound,
  voice,
  labels,
  quality,
  ready: false,
  started: false,
  auto: true,
  want: 'both',
  $,
  body,
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
});
const tape = new Tape($('#tape'), app),
  director = (app.director = new Director(app)),
  panels = (app.panels = new Panels(app));
labels.lit = (kind, u, y) => director.lit(kind, u, y);
app.controls = new Controls(app, canvas);

// ---- the story picks the view, until the visitor takes the camera -----------------------------
/** Point the cameras at what the chapter talks about. */
const aim = () => {
  const l = director.look,
    v = app.air || l.v,
    one = l.f && !app.air ? l.f : 'both';
  if (player.guided) rig.go(v, /^(active|passive)$/.test(player.beat.side) ? player.beat.side : one);
  else rig.go(v, app.want === 'both' ? one : app.want);
  $('#tip').hidden = true;
  panels.drop();
  panels.sync();
};
app.aim = aim;
/** The visitor takes the camera. A film waits meanwhile; play or "Follow the story" goes on with it. */
app.own = () => {
  app.auto = false;
  if (player.guided) player.playing = false;
  panels.sync();
};
app.go = (view, focus) => {
  app.own();
  if (focus) app.want = focus;
  rig.go(view, focus || (player.guided ? rig.focus : app.want));
  $('#tip').hidden = true;
  panels.sync();
};
/** Free mode: which station is in the picture. The camera stays with whoever has it. */
app.look = (focus) => {
  app.want = focus;
  if (app.auto) aim();
  else rig.go(rig.view, focus);
  panels.sync();
};
/** The guided film, or both clocks running side by side with one or two stations in the picture. */
app.lead = (on, focus = 'both') => {
  app.want = focus;
  app.auto = true;
  app.air = '';
  rig.reset();
  player.guide(on, rig.focus);
  if (!on) {
    director.chapter(player.chapters[player.ci], true);
    aim();
  }
  player.playing = true;
  panels.sync();
};
/** Back to the story. broke: go straight to what has just been broken. */
app.follow = (broke) => {
  app.auto = true;
  app.air = '';
  rig.reset();
  rig.view = '';
  if (broke === true && !player.guided) director.see(player.chapters.find((c) => c.t >= player.t - 0.01));
  aim();
};

// ---- what happens is heard and seen ------------------------------------------------------------
const CUE = [
  [/^gridLost/, 'powerdown'],
  [/^scram|^rods/, 'scram'],
  [/^dieselStart/, 'dieselstart'],
  [/^(poolOpen|drainOpen|reliefOpen|relief|stuck|bleed|vent)/, 'valve'],
  [/^quake/, 'quake'],
  [/^flood/, 'wave'],
  [/^break-/, 'steamburst'],
  [/^(uncover|melt)/, 'metalstress'],
  [/^breach/, 'breach'],
  [/^explosion/, 'explosion'],
  [/^burn/, 'explosion'],
  [/^(covered|refill|improvise|fireOut|valveShut)/, 'success'],
  [/^rain/, 'drip'],
];
player.on.event = (e) => {
  const pan = e.unit === 'both' ? 0 : e.unit === 'active' ? -0.6 : 0.6;
  for (const [r, c] of CUE)
    if (r.test(e.id)) {
      sound.cue(c, { pan, gain: /^burn/.test(e.id) ? 0.45 : 1 });
      break;
    }
  world.event(e);
};
player.on.chapter = (c, i, first) => {
  if (player.guided) {
    if (app.started && !first) sound.cue('chapter');
    return;
  }
  director.chapter(c, first || player.jumped);
  panels.story(c, i);
  if (app.started && app.auto && !app.air) aim();
  if (app.started && !first) sound.cue('chapter');
};
player.on.beat = (b) => {
  director.chapter(player.chapters[b.c], true);
  panels.beat(b);
  app.air = b.air || '';
  if (app.started && app.auto) aim();
};
player.on.load = () => {
  panels.timeline();
  labels.broke(player.breaks, (k) => PIPE[k][0], player.run.events.find((e) => e.id === 'poolSnap')?.t);
  world.restart(player.run, player.t);
};
player.on.seek = (was) => world.seek(player.run, player.t, was);
player.on.play = () => panels.sync();
player.on.end = () => {
  panels.sync();
  const tour = player.loop;
  setTimeout(
    () => {
      if (!player.done) return;
      // the tour ends with the power being taken away
      if (tour) {
        player.load('blackout');
        player.playing = true;
        app.follow();
        return;
      }
      sound.cue('success');
      panels.verdict(player.guided);
    },
    1000 * (player.guided ? 0.9 : Math.max(3, need(player.chapters[player.ci]))),
  );
};
player.on.load();
director.chapter(player.chapters[0]);

// ---- the loop ---------------------------------------------------------------------------------------
let last = 0;
app.frames = 0;
const size = () => {
  world.stage.size(innerWidth, innerHeight, quality.dpr());
};
function frame(now) {
  requestAnimationFrame(frame);
  if (!app.ready || document.hidden) {
    last = now;
    return;
  }
  const real = Math.max(0, (now - last) / 1000),
    dt = Math.min(real, 0.1);
  last = now;
  const live = app.freeze ? 0 : dt;
  size();
  if (app.started) {
    voice.muted = sound.muted;
    voice.tick(live, player, live > 0 && player.playing && !player.done);
    sound.talk(voice.talking);
    player.step(live);
  }
  const snap = player.sample();
  if (app.poke) app.poke(snap);
  if (app.auto && app.started) {
    const w = snap.site.waveT,
      x = player.t - player.boom,
      b = player.guided && player.beat,
      // from the air while the wave comes in, then down to the engines; the blast is seen from afar
      air = b
        ? b.air === 'blast' && x > 420
          ? ''
          : b.air || ''
        : w > 9 && w < 68
          ? 'site'
          : x > (player.sc.reactor ? -1.4 : -28) && x < 420
            ? 'blast'
            : '';
    if (air !== app.air) {
      app.air = air;
      aim();
    }
  }
  panels.pads(rig);
  const moving = player.playing || !app.started;
  rig.shake = app.reduced || !quality.on.shake ? 0 : world.shake;
  const views = rig.update(dt, innerWidth, innerHeight, now / 1000);
  director.update(dt, views);
  world.frame(moving ? live : 0, snap, views, { t: player.t, speed: player.speed || 1, run: player.run });
  const cut = $('#cut'),
    k = rig.split ? Math.min(1, rig.k) * (1 - Math.abs(rig.f)) : 0;
  cut.hidden = k < 0.02;
  if (k >= 0.02) {
    const q = rig.views[1].px;
    cut.className = rig.tall ? 'h' : '';
    cut.style.cssText = rig.tall
      ? `left:0;right:0;height:64px;top:${q[1] - 32}px;opacity:${k}`
      : `top:0;bottom:0;width:124px;left:${q[0] - 62}px;opacity:${k};--b:${Math.round((panels.pb || 0) + 14)}px`;
  }
  const talk = app.started && !body.classList.contains('cine');
  labels.t = player.t;
  labels.update(dt, rig, world, snap, talk);
  if (talk) tape.update(dt, snap, player.off);
  panels.tick(dt);
  body.dataset.only = app.auto && rig.focus !== 'both' ? rig.focus[0] : '';
  sound.update(dt, {
    active: snap.active,
    passive: snap.passive,
    site: snap.site,
    speed: moving ? player.speed || 1 : 0,
    focus: rig.f,
  });
  quality.tick(real, world);
  app.frames++;
}
requestAnimationFrame(frame);

// ---- the way in ---------------------------------------------------------------------------------------
const wait = (s) => new Promise((r) => setTimeout(r, s * 1000));
async function begin() {
  $('#go').hidden = true;
  $('#load').hidden = false;
  try {
    voice.unlock();
    sound.init();
  } catch {
    /* no audio here */
  }
  const takes = voice.takes();
  try {
    await world.load('assets/', (p) => {
      $('#load i').style.transform = `scaleX(${p.toFixed(3)})`;
    });
  } catch (e) {
    $('#load').innerHTML =
      '<span>This page needs a browser with WebGL 2. ' + (e && e.message ? String(e.message).slice(0, 120) : '') + '</span>';
    throw e;
  }
  player.takes = await takes;
  player.load(player.id);
  app.ready = true;
  panels.pads(rig);
  const quick = Q.has('quick');
  if (!quick) {
    world.reveal = 0;
    world.fill = 0;
  }
  await wait(quick ? 0.1 : 0.45);
  // the stations are already rising when the picture of the start clears
  const up = quick ? null : world.animate('reveal', 1, 5);
  if (!quick) await wait(0.9);
  $('#start').classList.add('go');
  setTimeout(() => $('#start').remove(), 1100);
  if (!quick) {
    sound.cue('cut');
    await up;
    await world.animate('fill', 1, 2.2);
  }
  const id = Q.get('scenario');
  if (id && SCENARIOS.some((s) => s.id === id)) player.load(id, { t: +Q.get('t') || 0 });
  app.started = true;
  if (Q.get('view')) app.go(Q.get('view'), Q.get('focus') || 'both');
  body.classList.remove('cine');
  panels.sync();
  if (!player.guided) {
    director.chapter(player.chapters[player.ci]);
    panels.story(player.chapters[player.ci], player.ci);
  }
  if (app.auto) aim();
}
$('#go').addEventListener('click', begin, { once: true });
$('#go').focus({ preventScroll: true });
if (Q.has('quick')) begin();
export { ICON };
