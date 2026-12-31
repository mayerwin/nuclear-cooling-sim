// The hammer. Point at a part and all of it lights up, with a mark where it gives way; hit it, and it does, in both
// stations or only in this one. The story waits while the hammer is in the hand, and goes on with what was broken.
import { BREAKS, SPOTS, pipeAt, walls } from '../render/breaks.js';
import { wires } from '../render/power.js';
import { PART } from './things.js';
import { PIPE, ONLY, ICON, about } from './panels.js';
import { tr, localize } from '../i18n.js';
import { track } from '../track.js';

const NS = 'http://www.w3.org/2000/svg',
  UNITS = ['active', 'passive'],
  other = (u) => UNITS[+(u === 'active')],
  has = (unit, part) => !ONLY[part] || ONLY[part] === unit;
// what the drawing calls the pipes of a part
const LINES = { sea: ['intake', 'outfall'], pool: ['poolup', 'pooldown'] };
// the machines, as boxes on the cut
const BOX = { diesel: [32.9, -8.1, 44.7, -3.3], battery: [29.2, -8.1, 32.4, -4.3] };
// what the diary says once a part is gone, whoever broke it
const GONE = {
  grid: /^(gridLost|break-grid)$/,
  diesel: /^(dieselFail|dieselDrown|break-diesel)$/,
  battery: /^(batteryDrown|batteryDead|batteryFire|break-battery)$/,
  containment: /^(explosion|ctmtFail|break-containment)$/,
  pool: /^(poolSnap|break-pool)$/,
};
// the picture of the hammer on the screen: where its handle is held, and how far it leans, in degrees
const GRIP = [120.7, 42.8],
  LEAN = { rest: 18, ready: -8, back: -46, hit: 58 };

/** A pipe as an outline: its middle line made as wide as the pipe is. */
function band(L, h) {
  const P = L.filter((p, i) => !i || Math.hypot(p[0] - L[i - 1][0], p[1] - L[i - 1][1]) > 1e-3),
    dir = (a, b) => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    },
    A = [],
    B = [];
  P.forEach((p, i) => {
    const a = i ? dir(P[i - 1], p) : dir(p, P[1]),
      b = i < P.length - 1 ? dir(p, P[i + 1]) : a,
      m = [a[0] + b[0], a[1] + b[1]],
      l = Math.hypot(...m) || 1,
      k = h / Math.max(0.5, (m[0] * a[0] + m[1] * a[1]) / l),
      n = [(-m[1] / l) * k, (m[0] / l) * k];
    A.push([p[0] + n[0], p[1] + n[1]]);
    B.push([p[0] - n[0], p[1] - n[1]]);
  });
  return [...A, ...B.reverse()];
}
/** The piece of a pipe that will be gone, with torn edges. */
function gap(D, unit, part) {
  const [u, y, half] = BREAKS[part],
    { dir, r, t } = pipeAt(D, unit, part),
    h = r + t,
    edge = (end) =>
      [-1, -0.5, 0, 0.5, 1].map((n, i) => {
        const s = end * half * (i % 2 ? 0.62 : 1.18);
        return [u + dir[0] * s - dir[1] * n * h, y + dir[1] * s + dir[0] * n * h];
      });
  return [...edge(-1), ...edge(1).reverse()];
}

export class Hammer {
  constructor(app) {
    this.app = app;
    this.on = false;
    this.both = true;
    this.sel = null; // {unit, part}, or {unit, no: a name} for what cannot be broken
    this.px = {}; // where every mark is on the screen
    const s = (this.svg = document.createElementNS(NS, 'svg'));
    s.id = 'hit';
    s.setAttribute('aria-hidden', 'true');
    s.style.display = 'none';
    // each station draws only inside its own part of the picture
    this.half = UNITS.map(() => {
      const o = { svg: document.createElementNS(NS, 'svg'), dots: {} };
      for (const k of ['whole', 'gap', 'ring']) {
        o[k] = document.createElementNS(NS, k === 'ring' ? 'circle' : 'path');
        o[k].setAttribute('class', k);
        o.svg.append(o[k]);
      }
      s.append(o.svg);
      return o;
    });
    document.querySelector('#lines').after(s);
    const p = (this.box = document.createElement('section'));
    p.id = 'ham';
    p.hidden = true;
    p.setAttribute('aria-live', 'polite');
    p.innerHTML = `<h2></h2><p></p><div class="row"><span class="seg" role="group" aria-label="Where it breaks"><button class="btn" data-w="both">Both stations</button><button class="btn" data-w="one">Only this one</button></span><button class="btn hot" data-hit hidden>Hit it</button><button class="btn" data-away>Put it down</button></div><button class="btn ico" data-away aria-label="Put it down">${ICON.close}</button>`;
    document.querySelector('#bar').before(p);
    p.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.w) {
        this.both = b.dataset.w === 'both';
        app.sound.cue('ui');
        this.words();
      } else if (b.hasAttribute('data-hit')) this.hit();
      else this.away();
    });
  }
  /** Take it up. sel: a part to begin with. */
  take(sel = null) {
    const { app } = this,
      p = app.player;
    if (this.on || !app.started) return;
    app.panels.close();
    if (!this.tool) {
      const t = (this.tool = document.createElement('div'));
      t.id = 'hammer';
      t.innerHTML = '<i><img src="assets/img/hammer.webp" alt="" width="159" height="420" draggable="false"></i>';
      document.body.append(t);
    }
    this.on = true;
    this.was = p.playing && !p.done;
    p.playing = false;
    this.key = '';
    this.sel = null;
    document.body.classList.add('ham');
    this.box.hidden = false;
    this.svg.style.display = '';
    app.panels.el.tip.hidden = true;
    this.measure();
    // everything that can break is in sight, unless the visitor has already chosen where to look
    if (!sel && (app.auto || !this.seen())) {
      if (p.guided || !this.seen()) app.want = 'both';
      app.go('station', app.want);
      p.playing = false;
    }
    this.pick(sel);
    if (sel) this.stand();
    app.panels.sync();
  }
  /** Put it down. The story goes on if it was running. */
  away(go = this.was) {
    if (!this.on) return;
    this.on = false;
    this.sel = null;
    document.body.classList.remove('ham');
    this.box.hidden = true;
    this.svg.style.display = 'none';
    if (!this.busy) this.show(false);
    this.app.panels.el.tip.hidden = true;
    if (go) this.app.player.playing = true;
    this.app.panels.sync();
  }
  gone(unit, part) {
    const { run, t } = this.app.player,
      id = GONE[part];
    return run.events.some(
      (e) =>
        e.t <= t &&
        (e.unit === unit || e.unit === 'both') &&
        ((id ? id.test(e.id) : e.id === 'break-' + part) || (part === 'sea' && /sea water pipe are wrecked/.test(e.text))),
    );
  }
  /** The stations a blow would land in. */
  who() {
    const { unit, part } = this.sel || {};
    return part ? (this.both ? [unit, other(unit)] : [unit]).filter((u) => has(u, part) && !this.gone(u, part)) : [];
  }
  /** What stands under a point of the screen. */
  find(x, y, touch) {
    let best = null,
      bd = touch ? 28 : 14;
    // the marks first: they are small, and whoever is on one means it
    for (const k in this.px) {
      const q = this.px[k],
        d = Math.hypot(q.x - x, q.y - y);
      if (q.on && d < bd) {
        bd = d;
        best = q;
      }
    }
    if (best) return { unit: best.unit, part: best.part };
    const h = this.app.controls.find(x, y, touch ? 14 : 5);
    if (!h) return null;
    const part = h.pipe || PART[h.thing[0]];
    return part ? { unit: h.unit, part } : { unit: h.unit, no: h.name };
  }
  /** The mouse moves, or a finger touches. */
  aim(x, y, touch = false) {
    if (this.busy) return;
    this.at = [x, y];
    const h = this.find(x, y, touch),
      tip = this.app.panels.el.tip;
    this.pick(h);
    if (touch) return this.stand();
    this.show(true, x, y, LEAN[h && h.part ? 'ready' : 'rest']);
    tip.hidden = !h;
    if (h) {
      tip.textContent = tr(h.part ? PIPE[h.part][0] : h.no);
      tip.style.left = Math.max(6, x - tip.offsetWidth - 14) + 'px';
      tip.style.top = y + 16 + 'px';
    }
  }
  /** Without a mouse the hammer waits beside the mark. */
  stand() {
    const q = this.sel && this.sel.part && this.px[this.sel.unit + this.sel.part];
    if (q && q.on) this.show(true, q.x, q.y, LEAN.ready);
    else this.show(false);
  }
  click(x, y, touch) {
    if (this.busy) return;
    const was = this.sel;
    this.aim(x, y, touch);
    const s = this.sel;
    // a finger has shown nothing yet: the first touch does, the second one hits
    if (s && (!touch || (was && was.unit === s.unit && was.part === s.part))) this.hit();
  }
  /** The part before or after this one, for the keys. */
  step(d) {
    const L = Object.values(this.px).filter((q) => q.on),
      s = this.sel,
      i = L.findIndex((q) => s && q.unit === s.unit && q.part === s.part);
    if (!L.length) return;
    const q = L[(i + d + L.length + (i < 0 && d < 0 ? 1 : 0)) % L.length];
    this.keyed = true;
    this.pick({ unit: q.unit, part: q.part });
    this.stand();
  }
  pick(s) {
    const k = (q) => (q ? q.unit + (q.part || '!' + q.no) : '');
    if (k(s) === k(this.sel) && this.said) return;
    this.sel = s;
    this.said = true;
    this.key = '';
    this.words();
  }
  words() {
    const s = this.sel,
      b = this.box,
      touch = matchMedia('(pointer: coarse)').matches,
      who = this.who(),
      gone = s && s.part && !who.length,
      lone = s && s.part && ONLY[s.part];
    b.querySelector('h2').textContent = tr(!s ? 'What do you want to break?' : s.part ? PIPE[s.part][0] : s.no);
    b.querySelector('p').textContent = !s
      ? tr(
          touch
            ? 'Tap a pipe, a wall, the engines, the batteries or the power line. Tap it again to hit it.'
            : 'Point at a pipe, a wall, the engines, the batteries or the power line. The mark shows where it gives way.',
        )
      : !s.part
        ? tr('The hammer does nothing here: what would follow is not calculated. Try a part with a mark.')
        : gone
          ? tr('It is broken already.')
          : [
              lone && tr(`Only the ${lone} station has this pipe.`),
              touch ? tr('Tap it again to hit it.') : tr(about(s.unit, s.part)),
            ]
              .filter(Boolean)
              .join(' ');
    for (const e of b.querySelectorAll('[data-w]')) e.setAttribute('aria-pressed', (e.dataset.w === 'both') === this.both);
    b.querySelector('[data-hit]').hidden = !(who.length && (touch || this.keyed));
    localize(b.querySelector('.row'));
    localize(b.querySelector('.ico'));
    this.key = '';
  }
  /** Where the hammer is held: it leans to the other side at the edge of the screen. */
  show(on, x = 0, y = 0, lean = LEAN.rest, quick = false) {
    const t = this.tool;
    if (!t) return;
    t.classList.toggle('on', on);
    if (!on) return;
    const k = Math.min(innerWidth, innerHeight) < 520 ? 0.6 : 1,
      flip = x + 165 * k > innerWidth ? -1 : 1;
    t.style.transition = quick ? 'transform 0.13s ease-out, opacity 0.2s' : '';
    t.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${k * flip},${k})`;
    t.firstChild.style.transform = `rotate(${-lean}deg)`;
    this.lean = lean;
  }
  async hit() {
    const { app, sel } = this;
    if (!sel || this.busy) return;
    const who = this.who(),
      q = sel.part && this.px[sel.unit + sel.part],
      seen = q && q.on,
      [x, y] = seen ? [q.x, q.y] : this.at || [innerWidth / 2, innerHeight / 2],
      img = this.tool.firstChild,
      turn = (list, duration, easing) => {
        const a = img.animate(
          list.map((d) => ({ transform: `rotate(${-d}deg)` })),
          { duration, easing, fill: 'forwards' },
        );
        // a page in the background draws nothing, and nothing would end there
        return Promise.race([a.finished, new Promise((r) => setTimeout(r, duration + 120))]).then(() => a);
      },
      pan = UNITS.length === who.length ? 0 : sel.unit === 'active' ? -0.5 : 0.5;
    this.busy = true;
    app.panels.el.tip.hidden = true;
    const [px, py] = who.length ? [x, y] : this.at || [x, y],
      from = this.lean ?? LEAN.ready;
    this.show(true, px, py, from, true);
    const up = await turn([from, LEAN.back], 150, 'cubic-bezier(.3,0,.4,1)'),
      down = await turn([LEAN.back, LEAN.hit], 95, 'cubic-bezier(.6,0,1,.8)');
    if (!who.length) {
      // steel that will not give: it rings, and the hammer jumps back
      app.sound.cue('clang', { pan });
      const back = await turn([LEAN.hit, 20, 34, LEAN.rest], 420, 'ease-out');
      for (const a of [up, down, back]) a.cancel();
      this.busy = false;
      return;
    }
    app.sound.cue('hammer', { pan });
    for (const u of who) {
      const s = this.px[u + sel.part];
      if (s && s.on) this.sparks(s.x, s.y);
    }
    // the blow is on the screen before the three days are worked out again
    await new Promise((r) => {
      const t = setTimeout(r, 120);
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          clearTimeout(t);
          r();
        }),
      );
    });
    this.away(false);
    app.auto = false; // the camera stays for a moment on what gives way
    app.want = who.length > 1 || app.want !== sel.unit ? 'both' : sel.unit;
    app.player.break(who.length > 1 ? 'both' : who[0], sel.part, true);
    track('part_broken', { part: sel.part, station: who.length > 1 ? 'both' : who[0] });
    setTimeout(() => {
      if (!this.on) app.follow(true);
    }, 650);
    const back = await turn([LEAN.hit, 30], 260, 'ease-out');
    this.show(false);
    setTimeout(() => {
      for (const a of [up, down, back]) a.cancel();
      this.busy = false;
    }, 220);
  }
  sparks(x, y) {
    if (this.app.reduced) return;
    const b = document.createElement('div');
    b.className = 'burst';
    b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    b.innerHTML = '<b></b>' + '<i></i>'.repeat(16);
    document.body.append(b);
    b.firstChild.animate(
      [
        { transform: 'scale(0.2)', opacity: 1 },
        { transform: 'scale(1)', opacity: 0 },
      ],
      { duration: 280, easing: 'ease-out', fill: 'forwards' },
    );
    [...b.querySelectorAll('i')].forEach((e, i) => {
      const a = (i / 16) * 6.283 + Math.random() * 0.5,
        d = 34 + 74 * Math.random(),
        [u, v] = [Math.cos(a) * d, Math.sin(a) * d - 16],
        at = (k, drop) => `translate(${(u * k).toFixed(1)}px,${(v * k + drop).toFixed(1)}px) rotate(${a.toFixed(2)}rad)`;
      e.animate(
        [
          { transform: at(0.08, 0) + ' scaleX(1.6)', opacity: 1 },
          { transform: at(0.75, 8) + ' scaleX(1.1)', opacity: 1, offset: 0.55 },
          { transform: at(1, 34) + ' scaleX(0.4)', opacity: 0 },
        ],
        { duration: 380 + 260 * Math.random(), easing: 'cubic-bezier(.1,.7,.4,1)', fill: 'forwards' },
      );
    });
    setTimeout(() => b.remove(), 760);
  }
  // ---- the marks ----------------------------------------------------------------------------------
  /** The view that shows a station, or nothing when it is not in the picture. */
  view(i) {
    const { rig } = this.app;
    return rig.focus !== 'both' && rig.focus !== UNITS[i] ? null : rig.split ? rig.views[i] : rig.one[0];
  }
  /** Where every mark stands on the screen. */
  measure() {
    const { app } = this,
      { rig } = app,
      top = (app.panels.pt || 0) * (rig.tall ? 1 : 0.8),
      foot = this.box.hidden ? rig.foot : this.box.getBoundingClientRect().top;
    this.px = {};
    UNITS.forEach((unit, i) => {
      const v = this.view(i);
      for (const part of Object.keys(PIPE)) {
        if (!has(unit, part)) continue;
        const [u, y, z = 0.2] = SPOTS[part],
          o = { unit, part, on: false };
        this.px[unit + part] = o;
        if (!v || !rig.project(v, i ? u : -u, y, z, o)) continue;
        const [a, b, w, h] = v.px;
        o.on = o.x > a + 4 && o.x < a + w - 4 && o.y > Math.max(b, top) && o.y < Math.min(b + h, foot);
      }
    });
  }
  seen() {
    return Object.values(this.px).filter((q) => q.on).length;
  }
  /** What lights up: outlines that close, and wires that do not. */
  shape(unit, part) {
    const D = this.app.world.D,
      Z = 0.12;
    if (part === 'grid') return { open: wires() };
    if (BOX[part]) {
      const [a, b, c, d] = BOX[part];
      return {
        shut: [
          [
            [a, b, Z],
            [c, b, Z],
            [c, d, Z],
            [a, d, Z],
          ],
        ],
      };
    }
    const flat = (L) => L.map((p) => [p[0], p[1], Z]);
    if (part === 'containment') return { shut: walls(D, unit).map(flat) };
    const P = (LINES[part] || [part]).map((n) => D[unit].pipes.find((p) => p.name === n)).filter(Boolean);
    return { shut: P.map((p) => flat(band(p.line, p.r + p.t))), gap: flat(gap(D, unit, part)) };
  }
  /** Every frame while the hammer is in the hand; it draws only when something moved. */
  draw() {
    if (!this.on || !this.app.world.D) return;
    const { rig, player } = this.app,
      V = [this.view(0), this.view(1)],
      key =
        V.map((v) =>
          v
            ? v.px.map(Math.round).join() +
              v.cam.position.toArray().map((q) => q.toFixed(2)) +
              v.cam.view.offsetX.toFixed(1) +
              v.cam.view.offsetY.toFixed(1)
            : '',
        ).join('|') +
        (this.sel ? this.sel.unit + (this.sel.part || '') : '') +
        this.both +
        Math.round(player.t);
    if (key === this.key) return;
    this.key = key;
    this.measure();
    const who = this.who(),
      s = this.sel,
      q = { x: 0, y: 0 };
    UNITS.forEach((unit, i) => {
      const o = this.half[i],
        v = V[i],
        lit = s && s.part && who.includes(unit);
      o.svg.style.display = v ? '' : 'none';
      if (!v) return;
      const [a, b, w, h] = v.px.map((n) => +n.toFixed(1));
      for (const [k, n] of Object.entries({ x: a, y: b, width: w, height: h, viewBox: [a, b, w, h].join(' ') }))
        o.svg.setAttribute(k, n);
      for (const part of Object.keys(PIPE)) {
        const p = this.px[unit + part];
        if (!p) continue;
        const c = (o.dots[part] ||= o.svg.insertBefore(document.createElementNS(NS, 'circle'), o.ring));
        c.setAttribute('class', 'dot');
        c.setAttribute('r', 4.5);
        c.style.display = p.on && !(lit && s.part === part) && !this.gone(unit, part) ? '' : 'none';
        if (p.on) {
          c.setAttribute('cx', p.x.toFixed(1));
          c.setAttribute('cy', p.y.toFixed(1));
        }
      }
      for (const e of [o.whole, o.gap, o.ring]) e.style.display = lit ? '' : 'none';
      if (!lit) return;
      const S = this.shape(unit, s.part),
        line = (L) =>
          L.map((p) => (rig.project(v, i ? p[0] : -p[0], p[1], p[2], q) ? q.x.toFixed(1) + ' ' + q.y.toFixed(1) : ''))
            .filter(Boolean)
            .join('L');
      o.whole.setAttribute('class', S.open ? 'whole open' : 'whole');
      o.whole.setAttribute('d', (S.shut || S.open).map((L) => 'M' + line(L) + (S.open ? '' : 'Z')).join(''));
      const m = this.px[unit + s.part];
      // a pipe shows the piece it will lose; anything else, and a pipe seen from afar, a star
      const [u, y, half] = BREAKS[s.part] || [0, 0, 0],
        wide = S.gap && m.x !== undefined && rig.project(v, (i ? 1 : -1) * (u + half), y, 0.12, q) ? Math.abs(q.x - m.x) : 0;
      const star = Array.from({ length: 16 }, (_, k) => {
        const r = k % 2 ? 5.5 : k % 4 ? 11 : 15,
          t = (k / 16) * 6.283 + 0.2;
        return (m.x + Math.cos(t) * r).toFixed(1) + ' ' + (m.y + Math.sin(t) * r).toFixed(1);
      }).join('L');
      o.gap.setAttribute('d', m.x === undefined ? '' : 'M' + (wide > 9 ? line(S.gap) : star) + 'Z');
      const r = Math.max(18, wide * 1.9);
      o.ring.style.display = m.on ? '' : 'none';
      if (m.on) {
        o.ring.setAttribute('cx', m.x.toFixed(1));
        o.ring.setAttribute('cy', m.y.toFixed(1));
        o.ring.setAttribute('r', r.toFixed(1));
      }
    });
    if (this.keyed || matchMedia('(pointer: coarse)').matches) if (!this.busy) this.stand();
  }
}
