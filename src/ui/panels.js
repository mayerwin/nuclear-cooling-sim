// The words and the buttons.
import { VIEWS } from '../view/rig.js';
import { SCENARIOS } from '../player.js';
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
};
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const people = (n) => (n >= 1000 ? (Math.round(n / 1000) * 1000).toLocaleString('en') : n > 0 ? 'some' : 'nobody');
export const PIPE = {
  hotleg: ['Hot pipe', 'Carries hot water from the reactor to the boiler.'],
  coldleg: ['Cold pipe', 'Brings cooled water back to the reactor.'],
  steam: ['Steam pipe', 'Carries steam from the boiler to the turbine.'],
  feed: ['Boiler water pipe', 'Brings water back to the boiler.'],
  sea: ['Sea water pipe', 'Brings cold sea water in and takes the waste heat out.'],
  pool: ['Pool pipe', 'Lets hot reactor water rise to the pool and sink back, with no pump.'],
  drain: ['Pool drain', 'Lets the pool fall into the reactor.'],
  inject: ['Emergency pipe', 'Carries spare water to the reactor, if the pump runs.'],
  containment: ['Reactor building', 'The last wall between the fuel and the outside.'],
};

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
      h: $('#story h2'),
      clock: $('#story .clock'),
      pop: $('#pop'),
      tip: $('#tip'),
      bar: $('#bar'),
      tape: $('#tape'),
    };
    this.foot.innerHTML = `<button class="btn ico" data-a="play" aria-label="Pause">${ICON.pause}</button><button class="btn ico" data-a="again" aria-label="Start this story again" title="Start again">${ICON.again}</button><button class="btn narrow" data-a="rate" title="Speed">1x</button><button class="btn hot" data-a="pick">Break something</button><span class="grow"></span>
<span class="seg narrow" role="group" aria-label="Station">${[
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
    this.b = {};
    for (const e of this.foot.querySelectorAll('[data-a]')) this.b[e.dataset.a] = e;
    this.foot.addEventListener('click', (e) => {
      const t = e.target.closest('button');
      if (!t) return;
      if (t.dataset.v) app.go(t.dataset.v);
      else if (t.dataset.f) app.go(app.rig.view, t.dataset.f, false);
      else this.act(t.dataset.a);
    });
    const at = (e) => {
      const r = this.time.getBoundingClientRect();
      return (e.clientX - r.left) / r.width;
    };
    this.time.addEventListener('pointerdown', (e) => {
      const d = e.target.closest('.dot');
      if (d) {
        app.player.seek(app.player.chapters[+d.dataset.i].t);
        this.sync();
        return;
      }
      this.time.setPointerCapture(e.pointerId);
      this.drag = true;
      app.player.seek(app.player.time(at(e)));
    });
    this.time.addEventListener('pointermove', (e) => {
      if (this.drag) app.player.seek(app.player.time(at(e)));
    });
    for (const n of ['pointerup', 'pointercancel'])
      this.time.addEventListener(n, () => {
        this.drag = false;
      });
    this.time.addEventListener('keydown', (e) => {
      const p = app.player;
      if (e.target.closest('.dot') && (e.key === 'Enter' || e.key === ' ')) {
        p.seek(p.chapters[+e.target.dataset.i].t);
        e.preventDefault();
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        p.seek(p.time(p.frac(p.t) + (e.key === 'ArrowRight' ? 0.01 : -0.01)));
        e.preventDefault();
        e.stopPropagation();
      }
    });
  }
  act(a) {
    const { player: p, sound, rig, labels } = this.app;
    if (a !== 'mute') sound.cue('ui');
    if (a === 'play') {
      if (p.done) p.load(p.id, { keep: true });
      else p.playing = !p.playing;
    } else if (a === 'again') {
      p.load(p.id, {});
      p.playing = true;
      this.app.follow();
    } else if (a === 'rate') p.rate = p.rate === 1 ? 2 : p.rate === 2 ? 0.5 : 1;
    else if (a === 'pick') this.pick();
    else if (a === 'follow') this.app.follow();
    else if (a === 'labels') labels.on = !labels.on;
    else if (a === 'mute') sound.setMuted(!sound.muted);
    else if (a === 'set') this.settings();
    else if (a === 'help') this.help();
    this.sync();
  }
  sync() {
    const { player: p, sound, rig, labels, auto } = this.app;
    const b = this.b;
    b.play.innerHTML = p.playing && !p.done ? ICON.pause : ICON.play;
    b.play.setAttribute('aria-label', p.playing && !p.done ? 'Pause' : 'Play');
    b.rate.textContent = p.rate === 0.5 ? '½x' : p.rate + 'x';
    b.mute.innerHTML = sound.muted ? ICON.mute : ICON.sound;
    b.labels.setAttribute('aria-pressed', labels.on);
    b.follow.hidden = !!auto;
    b.pick.textContent = p.id === 'normal' ? 'Break something' : p.sc.title;
    for (const e of this.foot.querySelectorAll('[data-v]')) e.setAttribute('aria-pressed', e.dataset.v === rig.view);
    for (const e of this.foot.querySelectorAll('[data-f]')) e.setAttribute('aria-pressed', e.dataset.f === rig.focus);
  }
  timeline() {
    const p = this.app.player;
    this.time.innerHTML =
      '<div class="rail"></div><div class="fill"></div>' +
      p.events
        .filter((e) => e.kind === 'crit')
        .map((e) => `<i class="ev crit" style="left:${(p.frac(e.t) * 100).toFixed(2)}%"></i>`)
        .join('') +
      p.chapters
        .map(
          (c, i) =>
            `<button class="dot" tabindex="0" data-i="${i}" data-t="${esc(c.title)}" aria-label="${esc(c.title)}" style="left:${(p.frac(c.t) * 100).toFixed(2)}%"></button>`,
        )
        .join('') +
      '<div class="head"></div>';
    this.fill = this.time.querySelector('.fill');
    this.head = this.time.querySelector('.head');
    this.dots = [...this.time.querySelectorAll('.dot')];
    this.close();
    this.sync && this.b && this.sync();
  }
  story(c, first) {
    const e = this.el;
    if (!c) return;
    e.h.textContent = c.title;
    e.a.textContent = c.active;
    e.p.textContent = c.passive;
    e.story.classList.remove('swap');
    void e.story.offsetWidth;
    e.story.classList.add('swap');
    this.b.pick.classList.toggle('call', this.app.player.id === 'normal' && /What if power/.test(c.title));
  }
  tick() {
    const p = this.app.player;
    if (!this.fill || document.body.classList.contains('cine')) return;
    const f = p.frac(p.t);
    this.fill.style.transform = `scaleX(${f.toFixed(4)})`;
    this.head.style.left = (f * 100).toFixed(2) + '%';
    const t = p.t,
      el = t - 10,
      day = 0.55 + t / 86400,
      m = Math.floor((day % 1) * 1440),
      hh = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
    const since =
      p.id === 'normal' && !p.breaks.length
        ? ''
        : el < 1
          ? 'before'
          : el < 100
            ? Math.round(el) + ' seconds in'
            : el < 5400
              ? Math.round(el / 60) + ' minutes in'
              : el < 172000
                ? Math.round(el / 3600) + ' hours in'
                : (el / 86400).toFixed(1).replace('.0', '') + ' days in';
    const txt = `Day ${Math.floor(day) + 1}, ${hh}` + (since ? `, ${since}` : '');
    if (txt !== this.txt) this.el.clock.textContent = this.txt = txt;
    const ci = p.ci;
    if (ci !== this.ci || this.dots !== this.dd) {
      this.dots.forEach((d, i) => d.classList.toggle('done', i <= ci));
      this.ci = ci;
      this.dd = this.dots;
    }
    this.time.setAttribute('aria-valuenow', Math.round(f * 100));
    this.time.setAttribute('aria-valuetext', txt);
  }
  /** Tells the cameras how much of the picture the words cover. */
  pads(rig) {
    const c = document.body.classList.contains('cine');
    const H = innerHeight,
      key = innerWidth + 'x' + H;
    if (!c && (key !== this.pk || --this.pn < 0)) {
      this.pk = key;
      this.pn = 30;
      const t = this.el.tape.offsetHeight,
        s = this.el.story.getBoundingClientRect();
      this.pt = t;
      this.pb = H - s.top;
      const box = (e, fixed) => {
        const r = e.getBoundingClientRect();
        return { x: r.left, y: r.top, w: r.width, h: r.height, fixed };
      };
      const W = document.createRange();
      rig.words = [
        box(this.el.tape, 1),
        ...[this.el.a, this.el.p, this.el.h, this.el.clock]
          .filter((e) => e.textContent)
          .map((e) => {
            W.selectNodeContents(e);
            return box(W, -1);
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
          ? H * 0.07
          : Math.min(this.pt || 0, H * 0.24) * (rig.focus === 'both' ? 0.86 : 0.5);
    rig.pad.bottom = c ? H * 0.1 : tall ? this.pb : Math.min(this.pb || 0, H * 0.3) * (rig.view === 'station' ? 0.62 : 0.98);
  }
  sheet(html, cls = '') {
    this.close();
    const e = document.createElement('div');
    e.className = 'sheet ' + cls;
    e.setAttribute('role', 'dialog');
    e.setAttribute('aria-modal', 'true');
    e.innerHTML = html;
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
  close() {
    this.el.pop.hidden = true;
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
<button class="card opt" role="switch" aria-checked="${p.off}" data-off><span><b>Switch off the passive safety</b><small>No pool, no falling water, no air draught on the right. See how much they matter.</small></span><i class="tog"></i></button></div><p style="color:var(--dim);font-size:15px;margin:14px 2px 0">Or click any pipe in the picture, or the dome, to break it yourself.</p></div>`);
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
        p.playing = true;
        this.app.follow();
      }
    });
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
  verdict() {
    const p = this.app.player,
      v = p.run.verdict,
      i = SCENARIOS.findIndex((s) => s.id === p.id),
      nx = SCENARIOS[i + 1] || SCENARIOS[1];
    const hrs = (t) =>
      t === null || t === undefined
        ? 'never'
        : t < 100
          ? Math.max(1, Math.round(t)) + ' seconds'
          : t < 5400
            ? Math.round(t / 60) + ' minutes'
            : Math.round(t / 3600) + ' hours';
    const col = (x, n) =>
      `<div class="col ${x.outcome === 'safe' ? 'ok' : x.outcome === 'damaged' ? 'warn' : 'crit'}"><h3>${n}</h3><div class="big">${esc(x.headline)}</div><dl><dt>Fuel out of the water</dt><dd>${x.tUncovered === null ? 'never' : 'after ' + hrs(x.tUncovered)}</dd><dt>Fuel melted</dt><dd>${x.tMelt === null ? 'never' : 'after ' + hrs(x.tMelt)}</dd><dt>Radiation released</dt><dd>${x.releasedPBq < 1e-3 ? 'none' : x.releasedPBq < 0.5 ? 'a little' : x.releasedPBq.toFixed(x.releasedPBq < 10 ? 1 : 0) + ' PBq'}</dd><dt>People who must leave</dt><dd>${people(x.evacuated)}</dd>${x.like ? `<dt>Comparable to</dt><dd>${esc(x.like)}</dd>` : ''}</dl></div>`;
    const e = this.sheet(
      `<div class="box"><header><h2>Three days later</h2><button class="btn ico" data-close aria-label="Close">${ICON.close}</button></header><div class="cols">${col(v.active, 'Active, cooled by pumps')}${col(v.passive, 'Passive, cooled by gravity and air')}</div><p class="lesson">${esc(p.sc.lesson)}</p><div class="row" style="flex-wrap:wrap"><button class="btn hot" data-n>Next: ${esc(nx.title)}</button><button class="btn" data-o>Choose another</button><button class="btn" data-r>Watch again</button></div></div>`,
      'end',
    );
    e.id = 'end';
    e.querySelector('[data-n]').onclick = () => {
      this.was = true;
      this.close();
      p.load(nx.id);
      p.playing = true;
      this.app.follow();
    };
    e.querySelector('[data-o]').onclick = () => {
      this.close();
      this.pick();
    };
    e.querySelector('[data-r]').onclick = () => {
      this.was = true;
      this.close();
      p.load(p.id, { keep: true });
      p.playing = true;
      this.app.follow();
    };
    e.querySelector('[data-n]').focus({ preventScroll: true });
  }
  settings() {
    const q = this.app.quality,
      w = this.app.world,
      S = [
        ['sea', 'Moving sea', 'Waves, and the great wave itself'],
        ['water', 'Flowing water', 'Currents and bubbles inside the machines'],
        ['smoke', 'Steam and smoke', 'Clouds, fire and explosions'],
        ['glow', 'Glow', 'Light that spills from bright things'],
        ['shake', 'Camera shake', 'When the ground moves'],
      ];
    const e = this.sheet(
      `<div class="box s set"><header><h2>Settings</h2><button class="btn ico" data-close aria-label="Close">${ICON.close}</button></header><div class="row" style="flex-wrap:wrap"><span class="seg" role="group" aria-label="Quality">${[
        ['auto', 'Automatic'],
        ['high', 'High'],
        ['medium', 'Medium'],
        ['low', 'Low'],
      ]
        .map(([k, n]) => `<button class="btn" data-q="${k}">${n}</button>`)
        .join(
          '',
        )}</span><span class="fps" style="color:var(--dim)"></span></div>${S.map(([k, n, d]) => `<button class="opt" role="switch" data-k="${k}" aria-checked="${q.on[k]}"><span><b>${n}</b><small>${d}</small></span><i class="tog"></i></button>`).join('')}</div>`,
    );
    const mark = () =>
      e.querySelectorAll('[data-q]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.q === (q.auto ? 'auto' : q.tier)));
    mark();
    const id = setInterval(() => {
      if (!e.isConnected) return clearInterval(id);
      e.querySelector('.fps').textContent = Math.round(q.fps) + ' pictures a second';
    }, 400);
    e.addEventListener('click', (x) => {
      const a = x.target.closest('[data-q]'),
        k = x.target.closest('[data-k]');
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
<section><h3>Move</h3><p>Drag to turn, scroll or pinch to zoom, right drag or two fingers to move sideways. W A S D also moves. R puts the camera back.</p></section>
<section><h3>Play</h3><p>Space pauses. Left and right arrows jump between chapters. Drag along the time line to go anywhere in the three days.</p></section>
<section><h3>Break</h3><p>Click a pipe or the dome to break it. Everything after that moment is worked out again.</p></section>
<section><h3>Colours</h3><p>Water is blue when cool and turns orange as it gets hot. Violet light is the chain reaction. A red glow is fuel above 550 °C.</p></section>
<section><h3>What is calculated</h3><p>Heat, water, steam, pressure, burning fuel cladding and hydrogen are worked out for both stations over three days, with real heat figures. Water in the picture follows a computed flow field scaled by those numbers. The great wave is a real shallow water calculation.</p></section>
<section><h3>What is simplified</h3><p>One loop stands for several. Machines are arranged on one plane and pipes are drawn wide so you can see inside. The size of a release is an estimate, set against Fukushima and Chernobyl. No real station looks exactly like these two.</p></section>
<section><h3>Fair play</h3><p>The left station resembles most reactors running today. The right one resembles the newest designs, such as the AP1000. Modern pump cooled stations have more backups than this one. Passive safety is not magic either: crack the building or switch it off, and it can fail too.</p></section>
<section><h3>Sources and credits</h3><p>Accident figures follow the public IAEA, UNSCEAR and NRC reports on Three Mile Island, Chernobyl and Fukushima. Surface scans and sky by Poly Haven (CC0). Type is Barlow (OFL). Surf recording: see <a href="assets/audio/CREDITS.md" target="_blank" rel="noopener">credits</a>. Drawn with three.js, modelled and lit in Blender. <a href="https://github.com/mayerwin/nuclear-cooling-sim" target="_blank" rel="noopener">Source code</a>. <a href="docs/requirements.html" target="_blank" rel="noopener">What was asked, and the proof</a>.</p></section></div></div>`);
  }
  /** The little card beside a pipe. */
  ask(unit, pipe, x, y) {
    const [n, d] = PIPE[pipe],
      e = this.el.pop;
    e.innerHTML = `<h3>${n}</h3><p>${d}</p><button class="btn hot">Break it</button>`;
    e.hidden = false;
    const w = 264,
      h = e.offsetHeight;
    e.style.left = Math.max(8, Math.min(innerWidth - w - 8, x + 14)) + 'px';
    e.style.top = Math.max(8, Math.min(innerHeight - h - 8, y - h / 2)) + 'px';
    const b = e.querySelector('button');
    b.focus({ preventScroll: true });
    b.onclick = () => {
      e.hidden = true;
      const p = this.app.player;
      p.break(unit, pipe);
      this.app.follow();
      if (this.app.rig.focus !== 'both' && this.app.rig.focus !== unit) this.app.go(this.app.rig.view, unit, false);
    };
  }
}
