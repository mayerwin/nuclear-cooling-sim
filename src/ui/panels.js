// The words and the buttons.
import { VIEWS } from '../view/rig.js';
import { SCENARIOS } from '../player.js';
import { pipeNow, thingOf, PART } from './things.js';
import { Spoken } from './spoken.js';
import { links, linkIcon, linkName } from './tape.js';
import { tr, localize, lang, LANGS } from '../i18n.js';
import { track } from '../track.js';
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
export const ICON = {
  play: svg('<path d="M8 5l11 7-11 7z" fill="currentColor"/>'),
  pause: svg('<path d="M8 5v14M16 5v14" stroke-width="3.4"/>'),
  again: svg('<path d="M5 12a7 7 0 1 1 2.2 5.1M5 18.5v-5h5"/>'),
  sound: svg('<path d="M4 9.5v5h3.5L12 18.5v-13L7.500 9.500zM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>'),
  mute: svg('<path d="M4 9.5v5h3.5L12 18.5v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5"/>'),
  tag: svg('<path d="M4 12V5a1 1 0 0 1 1-1h7l8 8-8 8z"/><circle cx="8.500" cy="8.500" r="1.200"/>'),
  gear: svg('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'),
  help: svg(
    '<circle cx="12" cy="12" r="8.500"/><path d="M9.800 9.700a2.300 2.300 0 1 1 3.300 2.100c-.7.4-1.100.8-1.100 1.700M12 16.600v.1"/>',
  ),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  home: svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  film: svg('<path d="M4 6h16v12H4zM10 9.500l5 2.500-5 2.500z"/>'),
  hammer: svg('<path d="M4.500 5h11.500a4 4 0 0 1 4 4v1.500H4.500zM10.500 10.500V20.500h3.500V10.500"/>'),
  voice: svg('<path d="M9 5.500a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM6 10.500a6 6 0 0 0 12 0M12 16.500V20M9 20h6"/>'),
};
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const people = (n) => (n >= 1000 ? tr((Math.round(n / 1000) * 1000).toLocaleString('en')) : n > 0 ? 'some' : 'nobody');
export const ONLY = { pool: 'passive', drain: 'passive', inject: 'active' };
// how fast time runs, in a few round steps
const PACES = [2, 5, 10, 20, 30, 60, 120, 300, 600, 1200, 1800, 3600, 7200, 14400];
const pace = (v) => {
  let b = PACES[0];
  for (const p of PACES) if (Math.abs(Math.log(p / v)) < Math.abs(Math.log(b / v))) b = p;
  return b < 60
    ? b + ' seconds'
    : b < 3600
      ? b === 60
        ? '1 minute'
        : b / 60 + ' minutes'
      : b === 3600
        ? '1 hour'
        : b / 3600 + ' hours';
};
const hrs = (t) =>
  t < 100
    ? Math.max(2, Math.round(t)) + ' seconds'
    : t < 5400
      ? Math.round(t / 60) + ' minutes'
      : (t < 36000 ? (t / 3600).toFixed(1).replace('.0', '') : Math.round(t / 3600)) + ' hours';
export const PIPE = {
  hotleg: ['Hot pipe', 'Carries hot water from the reactor to the boiler.'],
  coldleg: ['Cold pipe', 'Brings cooled water back to the reactor.'],
  steam: ['Steam pipe', 'Carries steam from the boiler to the turbine.'],
  feed: ['Boiler water pipe', 'Brings water back to the boiler.'],
  sea: ['Sea water pipe', 'Brings cold sea water in and takes the waste heat out.'],
  pool: ['Pool pipe', 'Part of the standby circuit. Hot reactor water rises to the pool, cools and sinks back, with no pump.'],
  drain: ['Pool drain', 'Part of the standby circuit. Lets the pool fall into the reactor by its own weight.'],
  inject: ['Emergency pipe', 'Carries spare water to the reactor, if the pump runs.'],
  containment: ['Reactor building', 'The last wall between the fuel and the outside.'],
  grid: ['Power line', 'Takes electricity to the homes, and brings some in when the station makes none itself.'],
  diesel: ['Diesel engines', ''],
  battery: ['Batteries', ''],
};
const SHELL =
  'Two walls. Steam inside turns back to water on the inner one, which is steel. Roof water and outside air run through the gap and take the heat away.';
/** What a part that can break is for, in this station. */
export const about = (unit, part) =>
  part === 'containment' && unit === 'passive' ? SHELL : PIPE[part][1] || thingOf(unit, part)[3];

export class Panels {
  constructor(app) {
    this.app = app;
    const $ = app.$;
    this.time = $('#time');
    this.foot = $('#foot');
    this.el = {
      story: $('#story'),
      a: $('#story .a'),
      p: $('#story .p'),
      one: $('#story .one'),
      h: $('#story h2'),
      clock: $('#story .clock'),
      fast: $('#story .fast'),
      ember: $('#story .ember'),
      pop: $('#pop'),
      tip: $('#tip'),
      bar: $('#bar'),
      tape: $('#tape'),
    };
    this.words = new Spoken(this.el.one);
    this.foot.innerHTML = `<button class="btn ico" data-a="play" data-own aria-label="Pause">${ICON.pause}</button><button class="btn ico" data-a="again" aria-label="Start this story again" title="Start again">${ICON.again}</button><button class="btn narrow" data-a="rate" title="Speed">1x</button><button class="btn hot" data-a="hammer" title="Break something" aria-label="Break something">${ICON.hammer}<span>Break something</span></button><button class="btn" data-a="pick" data-own>Accidents</button><span class="grow"></span>
<span class="seg narrow" role="group" aria-label="How to watch"><button class="btn" data-g title="A narrator shows one station after the other">${ICON.film}Guided</button>${[
      ['active', 'Active'],
      ['both', 'Both'],
      ['passive', 'Passive'],
    ]
      .map(([k, n]) => `<button class="btn" data-f="${k}">${n}</button>`)
      .join('')}</span><span class="seg" role="group" aria-label="View">${Object.entries(VIEWS)
      .filter(([, v]) => v.name)
      .map(([k, v]) => `<button class="btn" data-v="${k}">${v.name}</button>`)
      .join(
        '',
      )}</span><button class="btn" data-a="follow" title="Let the story choose the view"><span>Follow<span class="more"> the story</span></span></button><span class="grow"></span>
<button class="btn ico" data-a="labels" aria-label="Labels" title="Labels">${ICON.tag}</button><button class="btn ico" data-a="mute" aria-label="Sound" title="Sound">${ICON.sound}</button><button class="btn ico" data-a="set" aria-label="Settings" title="Settings">${ICON.gear}</button><button class="btn ico" data-a="help" aria-label="Help" title="Help">${ICON.help}</button>`;
    // which station is on the screen, and a way to see the same moment in the other one
    const sides = document.createElement('span');
    sides.className = 'sides';
    sides.hidden = true;
    sides.innerHTML = [
      ['active', 'Active station', 0],
      ['passive', 'Passive station', 1],
    ]
      .map(([k, n, own]) => `<button data-s="${k}"><i>${linkIcon(1, own)}</i>${n}</button>`)
      .join('');
    sides.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      app.sound.cue('ui');
      app.player.side(b.dataset.s);
      if (!app.auto) app.follow();
      app.player.playing = true;
      this.sync();
    };
    this.el.story.querySelector('.m').prepend(sides);
    this.el.sides = sides;
    this.b = {};
    for (const e of this.foot.querySelectorAll('[data-a]')) this.b[e.dataset.a] = e;
    for (const b of this.el.story.querySelectorAll('.nav'))
      b.onclick = () => {
        app.player.chapter(+b.dataset.d);
        app.sound.cue('ui');
      };
    this.foot.addEventListener('click', (e) => {
      const t = e.target.closest('button');
      if (!t) return;
      if (t.dataset.v) app.go(t.dataset.v);
      else if (t.hasAttribute('data-g')) app.lead(true);
      else if (t.dataset.f && app.player.guided) app.lead(false, t.dataset.f);
      else if (t.dataset.f) app.look(t.dataset.f);
      else this.act(t.dataset.a);
    });
    const at = (e) => {
      const r = this.time.getBoundingClientRect();
      return (e.clientX - r.left) / r.width;
    };
    this.time.addEventListener('pointerdown', (e) => {
      const d = e.target.closest('.dot');
      if (d) {
        app.player.to(+d.dataset.i);
        this.sync();
        return;
      }
      this.time.setPointerCapture(e.pointerId);
      this.drag = true;
      app.player.go(at(e));
    });
    this.time.addEventListener('pointermove', (e) => {
      if (this.drag) app.player.go(at(e));
    });
    for (const n of ['pointerup', 'pointercancel'])
      this.time.addEventListener(n, () => {
        this.drag = false;
      });
    this.time.addEventListener('keydown', (e) => {
      const p = app.player;
      if (e.target.closest('.dot') && (e.key === 'Enter' || e.key === ' ')) {
        p.to(+e.target.dataset.i);
        e.preventDefault();
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        p.go(p.pos + (e.key === 'ArrowRight' ? 0.01 : -0.01));
        e.preventDefault();
        e.stopPropagation();
      }
    });
  }
  /** All that is only said once, in the language of the moment. */
  relang() {
    this.pk = '';
    this.txt = this.say = this.hot = this.told = null;
    const p = this.app.player;
    this.time.setAttribute('aria-label', tr('Time'));
    this.timeline();
    if (p.guided) this.beat(p.beat);
    else this.story(p.chapters[p.ci], p.ci);
  }
  act(a) {
    const { player: p, sound, rig, labels } = this.app;
    if (a !== 'mute') sound.cue('ui');
    if (a !== 'mute' && a !== 'labels' && a !== 'hammer') this.app.hammer.away(a === 'play' ? false : undefined);
    if (a === 'play') {
      if (p.done) p.load(p.id, { keep: true });
      else p.playing = !p.playing;
      // the film goes on where it was, with its own camera
      if (p.guided && p.playing && !this.app.auto) this.app.follow();
    } else if (a === 'again') {
      p.load(p.id, {});
      p.playing = true;
      this.app.follow();
    } else if (a === 'rate') p.rate = p.rate === 1 ? 2 : p.rate === 2 ? 0.5 : 1;
    else if (a === 'pick') this.pick();
    else if (a === 'hammer') this.app.hammer[this.app.hammer.on ? 'away' : 'take']();
    else if (a === 'follow') {
      this.app.follow();
      if (p.guided) p.playing = true;
    } else if (a === 'labels') labels.on = !labels.on;
    else if (a === 'mute') sound.setMuted(!sound.muted);
    else if (a === 'set') this.settings();
    else if (a === 'help') this.help();
    this.sync();
  }
  sync() {
    const { player: p, sound, rig, labels, auto } = this.app;
    const b = this.b;
    b.play.innerHTML = p.playing && !p.done ? ICON.pause : ICON.play;
    b.play.setAttribute('aria-label', tr(p.playing && !p.done ? 'Pause' : 'Play'));
    b.rate.textContent = p.rate === 0.5 ? '½x' : p.rate + 'x';
    b.mute.innerHTML = sound.muted ? ICON.mute : ICON.sound;
    b.labels.setAttribute('aria-pressed', labels.on);
    b.follow.hidden = !!auto;
    document.body.classList.toggle('own', !auto);
    b.pick.textContent = tr(p.id === 'normal' ? 'Accidents' : p.sc.title);
    b.hammer.setAttribute('aria-pressed', this.app.hammer.on);
    for (const e of this.foot.querySelectorAll('[data-v]')) e.setAttribute('aria-pressed', !auto && e.dataset.v === rig.view);
    // the story may show one station for a while: the switch says what is on the screen
    for (const e of this.foot.querySelectorAll('[data-f]'))
      e.setAttribute('aria-pressed', !p.guided && e.dataset.f === (auto ? rig.focus : this.app.want));
    this.foot.querySelector('[data-g]').setAttribute('aria-pressed', p.guided);
  }
  timeline() {
    const p = this.app.player;
    this.time.innerHTML =
      '<div class="rail"></div>' +
      // where the film shows the passive station
      (p.guided ? p.film.B : [])
        .filter((b) => b.side === 'passive')
        .map(
          (b) =>
            `<i class="pas" style="left:${((b.x0 / p.film.len) * 100).toFixed(2)}%;width:${(((b.x1 - b.x0) / p.film.len) * 100).toFixed(2)}%"></i>`,
        )
        .join('') +
      '<div class="fill"></div>' +
      p.events
        .filter((e) => e.kind === 'crit')
        .map((e) => `<i class="ev crit" style="left:${(p.spot(e) * 100).toFixed(2)}%"></i>`)
        .join('') +
      p.chapters
        .map(
          (c, i) =>
            `<button class="dot" tabindex="0" data-i="${i}" data-t="${esc(tr(c.title))}" aria-label="${esc(tr(c.title))}" style="left:${(p.mark(i) * 100).toFixed(2)}%"></button>`,
        )
        .join('') +
      '<div class="head"></div>';
    this.fill = this.time.querySelector('.fill');
    this.head = this.time.querySelector('.head');
    this.dots = [...this.time.querySelectorAll('.dot')];
    this.wide = this.time.clientWidth;
    this.close();
    this.sync && this.b && this.sync();
  }
  story(c, i = 0) {
    const e = this.el;
    if (!c) return;
    e.h.textContent = tr(c.title);
    e.a.textContent = tr(c.active);
    e.p.textContent = tr(c.passive);
    this.words.put(tr(c.one || ''));
    this.still = false;
    e.story.classList.toggle('solo', !!c.one);
    e.sides.hidden = true;
    this.page(c, i, i === 0, i === this.app.player.chapters.length - 1);
  }
  /** One beat of the film: one station, one sentence, and the same words the narrator says. */
  beat(b) {
    const e = this.el,
      p = this.app.player,
      c = p.chapters[b.c],
      two = b.side === 'active' || b.side === 'passive';
    e.a.textContent = e.p.textContent = '';
    e.h.textContent = tr(b.title || c.title);
    this.still = b.look === 'same';
    this.words.put(b.say, b.at);
    e.story.classList.add('solo');
    e.sides.hidden = !two;
    for (const s of e.sides.children) s.setAttribute('aria-pressed', s.dataset.s === b.side);
    this.again = b.back && b.side !== 'both' ? b.x0 + b.lead + 1.6 : 0;
    this.page(c, b.c, p.bi === 0, p.bi === p.film.B.length - 1);
  }
  page(c, i, first, last) {
    const e = this.el,
      n = this.app.player.chapters.length;
    this.pn = 0; // the captions make room for these words at once, and while they slide in
    this.slide = performance.now() + 900;
    this.step = c.one && i > 0 && i < n - 1 ? tr(`Step ${i} of ${n - 2}`) : '';
    this.txt = '';
    e.nav = e.nav || [...e.story.querySelectorAll('.nav')];
    e.nav[0].disabled = first;
    e.nav[1].disabled = last;
    e.story.classList.remove('swap');
    void e.story.offsetWidth;
    e.story.classList.add('swap');
    this.b.hammer.classList.toggle('call', c.look === 'yours');
  }
  tick(dt = 0) {
    const p = this.app.player;
    if (!this.fill || document.body.classList.contains('cine')) return;
    this.words.tick(p.guided ? this.app.voice.s : null);
    const f = p.pos;
    this.fill.style.transform = `scaleX(${f.toFixed(4)})`;
    // moved, not laid out again: this happens in every frame
    this.head.style.transform = `translateX(${(f * this.wide).toFixed(1)}px)`;
    const t = p.t,
      el = t - 10,
      day = (p.sc.site.clock ?? 0.55) + t / 86400,
      m = Math.floor((day % 1) * 1440),
      hh = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
    const since =
      p.id === 'normal' && !p.breaks.length
        ? ''
        : el < 1
          ? 'before'
          : el < 1.5
            ? '1 second in'
            : el < 172000
              ? hrs(el) + ' in'
              : (el / 86400).toFixed(1).replace('.0', '') + ' days in';
    const txt = this.step || `Day ${Math.floor(day) + 1}, ${hh}` + (since ? `, ${since}` : '');
    if (txt !== this.txt) this.el.clock.textContent = tr((this.txt = txt));
    this.heat(p);
    // how fast the three days go by; it may change once a second at most
    this.paced = (this.paced || 0) - dt;
    if (this.paced < 0) {
      const re = this.still || (p.guided && p.x < this.again),
        v = p.playing && !p.done && !this.step && t > 1 ? p.speed || 0 : 0,
        say = re
          ? this.still
            ? 'The clock stands still'
            : 'The same moment again'
          : v < 1.45
            ? ''
            : v < 42
              ? 'Real speed × ' + parseInt(pace(v))
              : '1 second = ' + pace(v);
      if (say !== this.say) {
        this.el.fast.textContent = tr((this.say = say));
        this.pn = 0; // this line comes and goes, and moves the title
        this.el.fast.classList.toggle('ff', !re && v > 420);
        this.el.fast.classList.toggle('re', re);
        this.paced = re ? 0 : 1;
      }
    }
    const ci = p.ci;
    if (ci !== this.ci || this.dots !== this.dd) {
      this.dots.forEach((d, i) => d.classList.toggle('done', i <= ci));
      this.ci = ci;
      this.dd = this.dots;
    }
    if (this.now && !this.el.pop.hidden) this.now();
    const now = Math.round(f * 100) + '|' + txt;
    if (now === this.told) return;
    this.told = now;
    this.time.setAttribute('aria-valuenow', Math.round(f * 100));
    this.time.setAttribute('aria-valuetext', tr(txt));
  }
  /** What the fuel still gives off, once the chain reaction has stopped: a bar that shrinks. */
  heat(p) {
    const s = p.sample()[p.guided && p.beat.side === 'passive' ? 'passive' : 'active'],
      x = (s.heatMW / 3400) * 100,
      on = s.fission < 0.03 && x < 6.4 && s.status !== 'Reactor destroyed' && !(p.sc.reactor && x < 0.6 && s.fission > 0.01),
      txt = on ? (x >= 1 ? (Math.round(x * 2) / 2).toFixed(1).replace('.0', '') : x.toFixed(1)) + '%' : '';
    if (txt === this.hot) return;
    this.hot = txt;
    const e = this.el.ember;
    e.hidden = !on;
    if (!on) return;
    e.lastElementChild.textContent = tr(txt);
    e.querySelector('b').style.width = Math.min(100, (x / 7) * 100).toFixed(1) + '%';
  }
  /** Tells the cameras how much of the picture the words cover. */
  pads(rig) {
    const c = document.body.classList.contains('cine');
    const H = innerHeight,
      key = innerWidth + 'x' + H,
      now = performance.now();
    if (!c && (key !== this.pk || now > this.pn)) {
      this.pk = key;
      this.pn = now + (now < this.slide ? 40 : 450);
      const t = this.el.tape.offsetHeight,
        s = (this.app.hammer?.on ? this.app.hammer.box : this.el.story).getBoundingClientRect();
      this.pt = t;
      this.pb = H - s.top;
      this.wide = this.time.clientWidth;
      const box = (e, fixed) => {
        const r = e.getBoundingClientRect();
        return { x: r.left, y: r.top, w: r.width, h: r.height, fixed };
      };
      const W = document.createRange();
      rig.foot = this.el.bar.getBoundingClientRect().top;
      rig.words = [
        box(this.el.tape, 1),
        ...(this.el.sides.hidden ? [] : [box(this.el.sides, -1)]),
        ...(this.el.nav || []).filter((e) => !e.disabled).map((e) => box(e, -1)),
        ...[...this.el.tape.querySelectorAll('.tag')].filter((e) => e.textContent && e.offsetWidth).map((e) => box(e, 1)),
        ...(this.app.card.e.hidden ? [] : [box(this.app.card.e, 1)]),
        ...(this.app.card.s.hidden ? [] : [...this.app.card.s.children].map((e) => box(e, -1))),
        ...(this.el.ember.hidden ? [] : [box(this.el.ember, -1)]),
        ...[this.el.a, this.el.p, this.el.one, this.el.h, this.el.clock, this.el.fast]
          .filter((e) => e.textContent)
          .map((e) => {
            // words that still slide in count where they will stand, or the captions would chase them
            const up = new DOMMatrix(getComputedStyle(e).transform).m42;
            W.selectNodeContents(e);
            const b = box(W, -1);
            b.y -= up;
            return b;
          }),
        box(this.el.bar, -1),
      ];
    }
    const small = H < 560;
    const tall = innerHeight > innerWidth * 1.02;
    rig.pad.top = c
      ? H * 0.06
      : tall
        ? this.pt + 4
        : rig.focus === 'both' && rig.view === 'station'
          ? this.pt * 0.95
          : rig.view === 'site'
            ? this.pt * 0.92
            : Math.min(this.pt || 0, H * 0.24) * 0.86;
    rig.pad.bottom = c
      ? H * 0.1
      : tall
        ? this.pb
        : Math.min(this.pb || 0, H * (small ? 0.36 : 0.3)) * (rig.view === 'station' ? (small ? 0.8 : 0.62) : 0.98);
  }
  sheet(html, cls = '') {
    this.close();
    const e = document.createElement('div');
    e.className = 'sheet ' + cls;
    e.setAttribute('role', 'dialog');
    e.setAttribute('aria-modal', 'true');
    e.innerHTML = html;
    localize(e);
    const back = document.activeElement;
    e.addEventListener('click', (x) => {
      if (x.target === e || x.target.closest('[data-close]')) this.close();
    });
    document.body.append(e);
    this.open = e;
    this.back = back;
    this.was = this.app.player.playing;
    this.app.player.playing = false;
    const f = e.querySelector('button');
    if (f) f.focus({ preventScroll: true });
    e.addEventListener('keydown', (k) => {
      if (k.key === 'Tab') {
        const q = [...e.querySelectorAll('button,a')],
          i = q.indexOf(document.activeElement);
        if (k.shiftKey ? i <= 0 : i === q.length - 1) {
          k.preventDefault();
          q[k.shiftKey ? q.length - 1 : 0].focus();
        }
      }
    });
    return e;
  }
  /** Put the little card away; the story goes on if the card had stopped it. */
  drop() {
    if (this.el.pop.hidden) return;
    this.el.pop.hidden = true;
    if (this.held) this.app.player.playing = true;
    this.held = false;
    this.sync();
  }
  close() {
    this.drop();
    if (!this.open) return;
    this.open.remove();
    this.open = null;
    this.app.player.playing = this.was;
    if (this.back && this.back.isConnected) this.back.focus({ preventScroll: true });
    if (this.b) this.sync();
  }
  pick() {
    const p = this.app.player;
    const e = this
      .sheet(`<div class="box"><header><h2>What goes wrong?</h2><button class="btn ico" data-close aria-label="Close">${ICON.close}</button></header><div class="cards">${SCENARIOS.map((s) => `<button class="card" data-s="${s.id}" ${s.id === p.id ? 'aria-current="true"' : ''}><h3>${esc(s.title)}</h3><span class="w">${esc((s.year ? s.year + ', ' : '') + s.place)}</span><p>${esc(s.hook)}</p></button>`).join('')}
<button class="card opt" role="switch" aria-checked="${p.off}" data-off><span><b>Switch off the passive safety</b><small>No pool, no falling water, no air draught in the passive station. See how much they matter.</small></span><i class="tog"></i></button></div><p style="color:var(--dim);font-size:15px;margin:14px 2px 0">Or take the hammer, and hit whatever you want to break yourself.</p></div>`);
    e.addEventListener('click', (x) => {
      const c = x.target.closest('[data-s]'),
        o = x.target.closest('[data-off]');
      if (o) {
        p.off = !p.off;
        o.setAttribute('aria-checked', p.off);
        this.dirty = true;
        this.app.sound.cue('ui');
      }
      if (c) {
        this.was = true;
        this.close();
        p.load(c.dataset.s);
        track('accident_chosen', { accident: p.id, passive: p.off ? 'off' : 'on' });
        p.playing = true;
        this.app.follow();
      }
    });
    if (p.off) e.querySelector('[data-off]').classList.add('on');
    const old = this.close.bind(this);
    this.close = () => {
      this.close = old;
      old();
      if (this.dirty) {
        this.dirty = false;
        p.load(p.id, { keep: true });
        p.playing = true;
        this.app.follow();
      }
    };
  }
  /** The five links of one station with what became of each: [words, tone, when]. */
  fate(unit) {
    const { player: p } = this.app,
      { run, off } = p,
      passive = unit === 'passive',
      own = passive && !off,
      v = run.verdict[unit],
      seen = (id) => run.events.find((e) => e.id === id && (e.unit === unit || e.unit === 'both')),
      from = p.first,
      after = (t) => (t - from < 5 ? 'at once' : 'after ' + hrs(t - from)),
      bad = [[], []]; // when the first two links were down
    let mains = true;
    for (let i = 0; i < p.T.length; i += 4) {
      const s = run.sample(p.T[i])[unit],
        L = links(s, passive, off);
      if (!s.grid) mains = false;
      for (const k of [0, 1])
        if (L[k][1] === 'crit') {
          const b = bad[k][bad[k].length - 1];
          if (b && b[2] === i - 4) {
            b[1] = p.T[i];
            b[2] = i;
          } else bad[k].push([p.T[i], p.T[i], i]);
        }
    }
    const power = bad[0][0]
        ? bad[0].every((b) => b[1] < run.duration - 60)
          ? ['lines lost, engines ran', 'warn']
          : ['lost ' + after(bad[0][0][0]), 'crit']
        : mains
          ? ['stayed on', 'ok']
          : ['engines ran', 'warn'],
      gaps = bad[1].filter((b) => b[1] - b[0] > 150),
      stop = gaps[gaps.length - 1],
      over = stop && stop[1] < run.duration - 60,
      open = seen('poolOpen');
    const move =
      v.outcome !== 'safe' && run.scenario.reactor && !passive
        ? ['slowed down for the test', 'warn']
        : stop
          ? over
            ? [`stopped for ${hrs(stop[1] - stop[0])}, then ${own ? 'worked again' : 'restarted'}`, 'warn']
            : ['the last one stopped ' + after(stop[0]), 'crit']
          : own
            ? seen('drainOpen')
              ? ['the pool fell in by itself', 'ok']
              : open
                ? ['a valve opened by itself', 'ok']
                : ['was not needed', 'ok']
            : ['never stopped', 'ok'];
    const bare = run.bare[unit].filter((b) => b[1] - b[0] > 5),
      long = bare.find((b) => b[1] - b[0] > 600);
    const water =
      v.tUncovered !== null && long
        ? ['fuel bare ' + after(long[0]), 'crit']
        : bare.length
          ? [`fuel bare for ${hrs(bare[0][1] - bare[0][0])}`, 'warn']
          : own && seen('poolBoil') && v.minLevel > 0.9
            ? ['the pool boiled, this stayed', 'ok']
            : v.minLevel > 0.9
              ? ['stayed full', 'ok']
              : [`never below ${Math.round(v.minLevel * 100)}%`, v.minLevel > 0.62 ? 'ok' : 'warn'];
    const fuel =
      v.tMelt !== null
        ? ['melted ' + after(v.tMelt), 'crit']
        : v.outcome === 'damaged'
          ? ['damaged', 'warn']
          : v.tUncovered === null
            ? ['never bare, never melted', 'ok']
            : ['did not melt', 'ok'];
    const burst = v.tExplosion !== null ? v.tExplosion : null,
      split = seen('ctmtFail') || seen('break-containment');
    const walls =
      burst !== null
        ? ['blown open ' + after(burst), 'crit']
        : split
          ? ['torn open ' + after(split.t), 'crit']
          : v.releasedPBq > 0.01
            ? ['let radiation out', 'crit']
            : ['stayed closed', 'ok'];
    return [power, move, water, fuel, walls];
  }
  /** on: the next story starts by itself after a while, unless the visitor does something. */
  verdict(on = false) {
    const p = this.app.player,
      v = p.run.verdict,
      i = SCENARIOS.findIndex((s) => s.id === p.id),
      nx = SCENARIOS[i + 1] || SCENARIOS[1];
    // a number nobody knows is worth nothing: set it against one that people have heard of
    const share = (q) => {
      const x = q / 15;
      return q < 1e-3
        ? 'none'
        : x < 0.01
          ? 'very little'
          : x < 1.5
            ? `${x < 0.1 ? Math.round(x * 100) : Math.round(x * 10) * 10}% of Fukushima`
            : `${Math.round(x)} times Fukushima`;
    };
    const col = (unit, n) => {
      const x = v[unit],
        own = unit === 'passive' && !p.off,
        F = this.fate(unit),
        held = own && F[0][1] === 'crit' && F[1][1] !== 'crit' && F[3][1] === 'ok';
      return `<div class="col ${x.outcome === 'safe' ? 'ok' : x.outcome === 'damaged' ? 'warn' : 'crit'}"><h3>${n}</h3><div class="big">${esc(x.headline)}</div><ol class="fate">${F.map(
        ([t, c], k) =>
          (k === 1 && held ? '<li class="held"><em>The chain stops here</em></li>' : '') +
          `<li class="${c}"><i>${linkIcon(k, own)}</i><span>${linkName(k, own)}</span><b>${t}</b></li>`,
      ).join(
        '',
      )}</ol><dl><dt>Radiation let out</dt><dd>${share(x.releasedPBq)}</dd><dt>People who must leave</dt><dd>${people(x.evacuated)}</dd>${x.like ? `<dt>Comparable to</dt><dd>${esc(x.like)}</dd>` : ''}</dl></div>`;
    };
    const lesson = p.off
      ? v.passive.outcome === 'safe'
        ? 'This time pumps were enough for both. Without power they would not have been.'
        : 'Take away the pool, the roof water and the air draught, and this core melts like any other.'
      : p.breaks.length && v.passive.outcome !== 'safe'
        ? 'Passive is strong, not magic. Break the right thing, and it fails too.'
        : p.breaks.length && p.id === 'normal'
          ? 'As long as new water can come in, a reactor can lose almost any other part. Without it, it can lose nothing more.'
          : p.sc.lesson;
    const e = this.sheet(
      `<div class="box"><header><h2>Three days later</h2><button class="btn ico" data-close aria-label="Close">${ICON.close}</button></header><div class="cols">${col('active', 'Active, cooled by pumps')}${col('passive', p.off ? 'Passive safety switched off' : 'Passive, cooled by gravity and air')}</div><p class="lesson">${esc(lesson)}</p><div class="row" style="flex-wrap:wrap"><button class="btn hot" data-n>Next: <span>${esc(nx.title)}</span><span class="cd"></span></button>${p.id === 'normal' ? '' : `<button class="btn" data-t>Same accident, passive safety ${p.off ? 'on' : 'off'}</button>`}<button class="btn" data-o>Choose another</button><button class="btn" data-r>Watch again</button></div></div>`,
      'end',
    );
    e.id = 'end';
    const play = (id, keep) => {
      this.was = true;
      this.close();
      p.load(id, { keep });
      p.playing = true;
      this.app.follow();
    };
    e.querySelector('[data-n]').onclick = () => {
      p.off = false;
      play(nx.id, false);
    };
    if (p.id !== 'normal')
      e.querySelector('[data-t]').onclick = () => {
        p.off = !p.off;
        play(p.id, true);
      };
    e.querySelector('[data-o]').onclick = () => {
      this.close();
      this.pick();
    };
    e.querySelector('[data-r]').onclick = () => play(p.id, true);
    e.querySelector('[data-n]').focus({ preventScroll: true });
    if (!on) return;
    let n = 20;
    const cd = e.querySelector('.cd'),
      stop = () => {
        clearInterval(id);
        cd.textContent = '';
      },
      id = setInterval(() => {
        if (!e.isConnected) return clearInterval(id);
        if (document.hidden) return;
        cd.textContent = --n > 0 ? n : '';
        if (n <= 0) {
          stop();
          e.querySelector('[data-n]').click();
        }
      }, 1000);
    for (const k of ['pointerdown', 'keydown', 'wheel']) e.addEventListener(k, stop, { passive: true });
  }
  settings() {
    const q = this.app.quality,
      voice = this.app.voice,
      w = this.app.world,
      S = [
        ['sea', 'Moving sea', 'Waves, and the great wave itself'],
        ['water', 'Flowing water', 'Currents and bubbles inside the machines'],
        ['smoke', 'Steam and smoke', 'Clouds, fire and explosions'],
        ['glow', 'Glow', 'Light that spills from bright things'],
        ['shake', 'Camera shake', 'When the ground moves'],
      ];
    const e = this.sheet(
      `<div class="box s set"><header><h2>Settings</h2><button class="btn ico" data-close aria-label="Close">${ICON.close}</button></header><div class="opt pick"><span><b>Language</b><small>Words and narrator</small></span><span class="seg" role="group" aria-label="Language">${LANGS.map(([k, n]) => `<button class="btn" data-l="${k}" lang="${k}" aria-pressed="${k === lang}">${n}</button>`).join('')}</span></div>
<div class="opt pick"><span><b>Picture quality</b><small>Automatic draws less detail when the page runs slowly</small><small class="fps"></small></span><span class="seg" role="group" aria-label="Picture quality">${[
        ['auto', 'Automatic'],
        ['high', 'High'],
        ['medium', 'Medium'],
        ['low', 'Low'],
      ]
        .map(([k, n]) => `<button class="btn" data-q="${k}">${n}</button>`)
        .join(
          '',
        )}</span></div><button class="opt" role="switch" data-voice aria-checked="${voice.on}"><span><b>Narrator</b><small>A voice reads the words of the guided story</small></span><i class="tog"></i></button>${S.map(([k, n, d]) => `<button class="opt" role="switch" data-k="${k}" aria-checked="${q.on[k]}"><span><b>${n}</b><small>${d}</small></span><i class="tog"></i></button>`).join('')}</div>`,
    );
    const mark = () =>
      e.querySelectorAll('[data-q]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.q === (q.auto ? 'auto' : q.tier)));
    mark();
    const id = setInterval(() => {
      if (!e.isConnected) return clearInterval(id);
      e.querySelector('.fps').textContent = tr('Now ' + Math.round(q.fps) + ' pictures a second');
    }, 400);
    e.addEventListener('click', (x) => {
      const a = x.target.closest('[data-q]'),
        k = x.target.closest('[data-k]'),
        o = x.target.closest('[data-voice]'),
        l = x.target.closest('[data-l]');
      if (l && l.dataset.l !== lang)
        this.app.tongue(l.dataset.l).then(() => {
          const was = this.was;
          this.settings();
          this.was = was;
        });
      if (o) o.setAttribute('aria-checked', (voice.on = !voice.on));
      if (a) {
        q.auto = a.dataset.q === 'auto';
        q.set(q.auto ? (q.phone ? 'low' : 'high') : a.dataset.q);
        q.scale = 1;
        w.requality();
        mark();
      }
      if (k) {
        const n = k.dataset.k;
        q.on[n] = !q.on[n];
        k.setAttribute('aria-checked', q.on[n]);
      }
    });
  }
  help() {
    this
      .sheet(`<div class="box"><header><h2>How to look around</h2><button class="btn ico" data-close aria-label="Close">${ICON.close}</button></header><div class="help">
<section><h3>Move</h3><p>The guided story waits while you look around; play goes on with it. Drag to turn, scroll or pinch to zoom, right drag or two fingers to move sideways. W A S D also moves. R puts the camera back.</p></section>
<section><h3>Play</h3><p>Guided is a film: a narrator shows what happens in the active station, then goes back and shows the same moment in the passive one. Active, Both and Passive let the clock run and leave the comparing to you. G switches. Space pauses, left and right arrows go one step back or on. Drag along the time line to go anywhere in the three days.</p></section>
<section><h3>Ask and break</h3><p>Click any part to read what it is and what it does right now. To break one, take the hammer (or press H), point at a part and hit it. The mark shows where it gives way. Everything after that moment is worked out again. The big pipes, the reactor buildings, the engines, the batteries and the power line can break.</p></section>
<section><h3>The chain at the top</h3><p>Electricity turns pumps, pumps move water, water cools the fuel, and the walls hold everything in. When one link falls it takes the next with it. A tag says what knocked it over. In the passive station gravity does the work of the pumps, so the first link may break. Click a link to go there.</p></section>
<section><h3>Does the water run out?</h3><p>The pool inside refills itself: its steam turns to water on the steel shell, runs down it into a gutter, and from there back into the pool. The roof tank does not. It empties slowly on purpose, because the leftover heat is small, and lasts three days. Then a fire hose refills it, or air alone carries what is left.</p></section>
<section><h3>What stops the reaction?</h3><p>Not water. Control rods stop the chain reaction in about two seconds. Water is there for the heat that is left in the fuel: 6% of full power at first, 1.5% after an hour, 0.4% after three days.</p></section>
<section><h3>Colours</h3><p>Water is blue when cool and turns orange as it gets hot. Yellow sparks are electricity. Small arrows show which way things flow. Violet light is the chain reaction. A red glow is fuel above 550 °C.</p></section>
<section><h3>What is calculated</h3><p>Heat, water, steam, pressure, burning fuel cladding and hydrogen are worked out for both stations over three days, with real heat figures. Water in the picture follows a computed flow field scaled by those numbers. The great wave is a real shallow water calculation.</p></section>
<section><h3>What is simplified</h3><p>One loop stands for several. Machines are arranged on one plane and pipes are drawn wide so you can see inside. The size of a release is an estimate, set against Fukushima and Chernobyl. How far the radioactive cloud spreads is drawn from that size: wind and weather are not calculated. The valves of the passive station open without any power; in a real AP1000 the last and largest ones need a pulse from its batteries. No real station looks exactly like these two.</p></section>
<section><h3>Fair play</h3><p>The active station resembles most reactors running today. The passive one resembles the newest designs, such as the AP1000. Modern pump cooled stations have more backups than this one. Passive safety is not magic either: crack the building or switch it off, and it can fail too.</p></section>
<section><h3>Sources and credits</h3><p>Accident figures follow the public IAEA, UNSCEAR and NRC reports on Three Mile Island, Chernobyl and Fukushima. Surface scans and sky by Poly Haven (CC0). Type is Barlow (OFL). The narrator is a computer voice, Google Chirp 3 HD. Surf recording: see <a href="assets/audio/CREDITS.md" target="_blank" rel="noopener">credits</a>. Drawn with three.js, modelled and lit in Blender. <a href="https://github.com/mayerwin/nuclear-cooling-sim" target="_blank" rel="noopener">Source code</a>. <a href="docs/requirements.html" target="_blank" rel="noopener">What was asked, and the proof</a>.</p></section></div></div>`);
  }
  /** The little card beside whatever was clicked: what it is, what it does now, and what to do with it.
   *  The story waits while it is read. */
  ask({ unit, pipe, thing }, x, y) {
    this.drop();
    thing ||= PIPE[pipe] && thingOf(unit, pipe);
    const { app } = this,
      p = app.player,
      e = this.el.pop,
      n = thing ? thing[0] : PIPE[pipe][0],
      say = thing ? thing[4] : pipeNow[pipe],
      part = thing ? PART[n] : pipe,
      what = thing ? thing[3] : about(unit, pipe),
      only = ONLY[pipe];
    e.innerHTML = `<button class="x" data-x aria-label="Close">${ICON.close}</button><h3>${n}</h3><p>${what}</p><p class="now"></p>${only ? `<p class="only">Only the ${only} station has this pipe.</p>` : ''}<div class="row">${part ? `<button class="btn hot" data-h>${ICON.hammer}Take the hammer</button>` : ''}${
      thing ? '<button class="btn" data-l>Look closer</button>' : ''
    }</div>`;
    const now = e.querySelector('.now');
    localize(e);
    this.now = () => {
      const t = tr('Now:') + ' ' + tr(say(p.sample()[unit], unit));
      if (now.textContent !== t) now.textContent = t;
    };
    this.now();
    e.hidden = false;
    this.held = p.playing && !p.done;
    p.playing = false;
    this.sync();
    // beside the thing, not on it
    const w = e.offsetWidth,
      h = e.offsetHeight,
      gap = innerWidth < 700 ? 14 : 46;
    e.style.left = Math.max(8, x + gap + w < innerWidth - 8 ? x + gap : x - gap - w) + 'px';
    e.style.top = Math.max(8, Math.min(innerHeight - h - 8, y - h / 2)) + 'px';
    e.querySelector('.row button').focus({ preventScroll: true });
    e.onclick = (q) => {
      const b = q.target.closest('button');
      if (!b) return;
      this.drop();
      if (b.hasAttribute('data-l')) app.go(thing[5], unit);
      else if (b.hasAttribute('data-h')) app.hammer.take({ unit, part });
    };
  }
}
