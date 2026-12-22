// Puts the page together: the world, the player, the words and the controls.
import { World } from './render/world.js';
import { Rig, VIEWS } from './view/rig.js';
import { Player, SCENARIOS } from './player.js';
import { Labels } from './ui/labels.js';
import { Tape } from './ui/tape.js';
import { Panels, ICON } from './ui/panels.js';
import { Controls } from './ui/controls.js';
import { Sound } from './audio.js';
import { Quality } from './quality.js';

const $ = (s, r = document) => r.querySelector(s),
  body = document.body,
  Q = new URLSearchParams(location.search);
const canvas = $('#view'),
  quality = new Quality(Q),
  world = new World(canvas, quality),
  rig = new Rig(),
  player = new Player(),
  sound = new Sound({ assets: new URL('assets/audio/', document.baseURI).href });
const labels = new Labels($('#labels'), $('#lines')),
  tape = new Tape($('#tape'));
const app = (window.app = {
  world,
  rig,
  player,
  sound,
  labels,
  quality,
  ready: false,
  started: false,
  auto: true,
  $,
  body,
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
});
const panels = (app.panels = new Panels(app));
app.controls = new Controls(app, canvas);

// ---- the story picks the view, until the visitor takes the camera -----------------------------
const LOOK = [
  [/steam pipe/i, 'station'],
  [/building tears|roof blows/i, 'roof'],
  [/pipe (bursts|tears|snaps|gives)/i, 'reactor'],
  [/becomes electricity/, 'power'],
  [/sea takes the rest/, 'backup'],
  [/cannot stop/, 'core'],
  [/What if power/, 'reactor'],
  [/lights go out|sea is gone|candle|controls burn|Engines|engines arrive/i, 'power'],
  [/bare|melt|bottom|Water at last|Water covers|wins the race|emergency button|pumps slow/i, 'core'],
  [
    /boiler|boilers|pump|pool|valve|resort|drains|Drinking|honest|Counting|Batteries|Boiling|by hand|relief|night test/i,
    'reactor',
  ],
  [/wave/i, 'station'],
];
app.viewFor = (c) => {
  for (const [r, v] of LOOK) if (r.test(c.title)) return v;
  return 'station';
};
app.go = (view, focus, own = true) => {
  if (own) app.auto = false;
  rig.go(view, focus);
  panels.sync();
};
app.follow = () => {
  app.auto = true;
  app.air = null;
  rig.reset();
  rig.view = '';
  rig.go(app.viewFor(player.chapters[player.ci]), rig.focus);
  panels.sync();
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
  panels.story(c, first);
  if (app.started && app.auto && !app.air) {
    rig.go(app.viewFor(c), rig.focus);
    panels.sync();
  }
  if (app.started && !first) sound.cue('chapter');
};
player.on.load = () => {
  panels.timeline();
  world.restart(player.run, player.t);
};
player.on.seek = (was) => world.seek(player.run, player.t, was);
player.on.play = () => panels.sync();
player.on.end = () => {
  panels.sync();
  setTimeout(() => {
    if (player.done) {
      sound.cue('success');
      panels.verdict();
    }
  }, 2600);
};
player.on.load();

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
  if (app.started) player.step(live);
  const snap = player.sample();
  if (app.poke) app.poke(snap);
  if (app.auto && app.started) {
    const w = snap.site.waveT,
      x = player.t - player.boom,
      air = w > 9 && w < 170 ? 'site' : x > -28 && x < 420 ? 'blast' : '';
    if (air !== app.air) {
      app.air = air;
      rig.go(air || app.viewFor(player.chapters[player.ci]), rig.focus);
      panels.sync();
    }
  }
  panels.pads(rig);
  const moving = player.playing || !app.started;
  rig.shake = app.reduced || !quality.on.shake ? 0 : world.shake;
  const views = rig.update(dt, innerWidth, innerHeight, now / 1000);
  world.frame(moving ? live : 0, snap, views, { t: player.t, speed: player.speed || 1, run: player.run });
  const cut = $('#cut'),
    k = rig.split ? Math.min(1, rig.k) * (1 - Math.abs(rig.f)) : 0;
  cut.hidden = k < 0.02;
  if (k >= 0.02) {
    const q = rig.views[1].px;
    cut.className = rig.tall ? 'h' : '';
    cut.style.cssText = rig.tall
      ? `left:0;right:0;height:50px;top:${q[1] - 25}px;opacity:${k}`
      : `top:0;bottom:0;width:70px;left:${q[0] - 35}px;opacity:${k}`;
  }
  const talk = app.started && !body.classList.contains('cine');
  labels.update(dt, rig, world, snap, talk);
  if (talk) tape.update(dt, snap, player.off);
  panels.tick(dt);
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
    sound.init();
  } catch {
    /* no audio here */
  }
  try {
    await world.load('assets/', (p) => {
      $('#load i').style.transform = `scaleX(${p.toFixed(3)})`;
    });
  } catch (e) {
    $('#load').innerHTML =
      '<span>This page needs a browser with WebGL 2. ' + (e && e.message ? String(e.message).slice(0, 120) : '') + '</span>';
    throw e;
  }
  world.restart(player.run, 0);
  app.ready = true;
  panels.pads(rig);
  const quick = Q.has('quick');
  if (!quick) {
    world.reveal = 0;
    world.fill = 0;
  }
  await wait(quick ? 0.1 : 0.45);
  $('#start').classList.add('go');
  setTimeout(() => $('#start').remove(), 1100);
  if (!quick) {
    await wait(0.4);
    sound.cue('cut');
    await world.animate('reveal', 1, 4.6);
    await world.animate('fill', 1, 2.2);
  }
  const id = Q.get('scenario');
  if (id && SCENARIOS.some((s) => s.id === id)) player.load(id, { t: +Q.get('t') || 0 });
  app.started = true;
  if (Q.get('view')) app.go(Q.get('view'), Q.get('focus') || 'both');
  body.classList.remove('cine');
  panels.sync();
  panels.story(player.chapters[player.ci], true);
}
$('#go').addEventListener('click', begin, { once: true });
$('#go').focus({ preventScroll: true });
if (Q.has('quick')) begin();
export { ICON };
