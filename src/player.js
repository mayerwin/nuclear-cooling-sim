// Time: which run is playing, where in it we are, and how fast it goes.
import { simulate, SCENARIOS } from './sim/run.js';
import { need } from './ui/director.js';
import { shoot } from './story/film.js';
export { SCENARIOS };
const KIND = { warn: 1, crit: 1, good: 1 };

export class Player {
  constructor() {
    this.on = {};
    this.rate = 1;
    this.playing = true;
    this.brake = 0;
    this.lent = {};
    this.off = false;
    this.breaks = [];
    // guided: the story is a film, one station after the other; otherwise the clock just runs
    this.guided = true;
    this.takes = null; // the narrator's recordings
    this.x = 0; // where in the film, in seconds
    this.bi = 0; // which beat of it
    this.load('normal');
  }
  emit(n, ...a) {
    if (this.on[n]) this.on[n](...a);
  }
  get sc() {
    return SCENARIOS.find((s) => s.id === this.id);
  }
  load(id, { t = 0, keep = false } = {}) {
    if (!keep) this.breaks = [];
    this.id = id;
    const r = (this.run = simulate(id, { disablePassive: this.off, breaks: this.breaks }));
    this.changed = this.off || this.breaks.length > 0;
    this.loop = id === 'normal' && !this.breaks.length;
    this.end = this.loop ? r.chapters[r.chapters.length - 1].t + 9 : r.duration;
    this.chapters = r.chapters.filter((c) => c.t <= this.end);
    this.events = r.events.filter((e) => e.t <= this.end && KIND[e.kind]);
    // the bar's own scale: even steps of watching time
    const boom = (this.boom = (r.events.find((e) => /^explosion/.test(e.id)) || { t: 1e12 }).t);
    const wave = (this.wave = this.sc.site && this.sc.site.wave ? this.sc.site.wave.arrive : -1);
    // the first thing that goes wrong
    this.first = Math.min(
      this.sc.timeline.length ? this.sc.timeline[0].t : 1e12,
      ...r.events.filter((e) => /^break-/.test(e.id)).map((e) => e.t),
    );
    // the page turns at the moment of the first failure, and the picture waits there for a breath
    for (const c of this.chapters) c.hold = !this.loop && !this.breaks.length && c.t > 0 && Math.abs(c.t - this.first) < 1;
    // the wave is watched as it comes in, and then while it drowns the engines, if there is anything left to drown
    const drown = wave > 0 && r.events.some((e) => e.id === 'dieselDrown') ? 66 : 26,
      quick = this.sc.reactor; // the runaway is over in two seconds
    const base = (x) => {
      let p = r.pace(x);
      if (wave > 0 && x > wave - 52 && x < wave + drown + 12) p = Math.min(p, x < wave + drown ? 4 : 10);
      if (x > boom - (quick ? 2 : 30) && x < boom + 420) p = Math.min(p, x < boom ? (quick ? 0.8 : 15) : 60);
      return p;
    };
    // a chapter lasts at least as long as it takes to read it and to find what it talks about
    const C = this.chapters,
      slow = C.map((c, i) => {
        const b = C[i + 1] ? C[i + 1].t : c.t;
        let s = 0;
        for (let q = c.t; q < b && s < 40; s += 0.1) q += base(q) * 0.1;
        // the wave and the explosion are watched first and read afterwards
        const show = [wave, boom].some((q) => q > 0 && q >= c.t - 30 && q < b) ? 7 : 0;
        return b > c.t ? Math.min(1, s / (need(c) + show)) : 1;
      });
    this.base = base;
    this.pace = (x) => base(x) * slow[this.at(x)];
    const X = [0],
      T = [0];
    let x = 0,
      q = 0;
    const h = 1 / 20;
    while (q < this.end && T.length < 9000) {
      q = Math.min(this.end, q + this.pace(q) * h);
      x += h;
      T.push(q);
      X.push(x);
    }
    this.T = T;
    this.X = X;
    this.len = x;
    this.t = Math.min(t, this.end);
    this.sought = performance.now();
    this.done = false;
    this.brake = 0;
    this.lent = {};
    this.wait = false;
    this.film = shoot(this, this.takes);
    if (this.guided) this.frame(this.t > 0 ? this.film.find(this.t) : 0);
    else this.ci = this.at(this.t);
    this.ei = this.next(this.t);
    this.emit('load');
    this.emit('chapter', this.chapters[this.ci], this.ci, true);
    if (this.guided) this.emit('beat', this.beat, true);
  }
  // ---- the film -------------------------------------------------------------------------------
  get beat() {
    return this.film.B[this.bi];
  }
  frame(x) {
    this.x = Math.max(0, Math.min(this.film.len - 1e-6, x));
    this.bi = this.film.at(this.x);
    this.t = this.film.time(this.x);
    this.ci = this.beat.c;
  }
  /** Jump to a second of the film. */
  put(x) {
    const was = this.t,
      c = this.ci;
    this.sought = performance.now();
    this.frame(x);
    this.done = this.x >= this.film.len - 0.02;
    this.wait = false;
    this.ei = this.next(this.t);
    this.emit('seek', was);
    if (c !== this.ci) this.emit('chapter', this.chapters[this.ci], this.ci, false);
    this.emit('beat', this.beat, true);
  }
  /** Lead the visitor through, or let the clock run. The moment stays the same. */
  guide(on, side) {
    if (on === this.guided) return;
    this.guided = on;
    this.wait = false;
    if (on) this.frame(this.film.find(this.t, side));
    else {
      this.ci = this.at(this.t);
      this.done = this.t >= this.end && !this.loop;
    }
    this.emit('load');
    this.emit('chapter', this.chapters[this.ci], this.ci, true);
    if (on) this.emit('beat', this.beat, true);
  }
  /** The same moment in the other station. */
  side(s) {
    const b = this.film.B.find((q) => q.c === this.ci && q.side === s);
    if (b) this.put(b.x0 + b.lead * 0.5);
  }
  // the bar, in whichever clock runs: places from 0 to 1
  get pos() {
    return this.guided ? this.x / this.film.len : this.frac(this.t);
  }
  go(f) {
    if (this.guided) this.put(Math.max(0, Math.min(1, f)) * this.film.len);
    else this.seek(this.time(f));
  }
  mark(i) {
    return this.guided ? this.film.B.find((b) => b.c === i).x0 / this.film.len : this.frac(this.chapters[i].t);
  }
  spot(e) {
    return this.guided ? this.film.find(e.t, e.unit) / this.film.len : this.frac(e.t);
  }
  to(i) {
    if (this.guided) this.put(this.film.B.find((b) => b.c === i).x0 + 0.01);
    else this.seek(this.chapters[i].t);
  }
  roll(dt) {
    if (this.wait) return;
    this.x += dt * this.rate;
    const { film } = this,
      was = this.t,
      i = film.at(Math.min(this.x, film.len - 1e-6));
    if (this.x >= film.len) {
      this.x = film.len - 1e-6;
      this.done = true;
    }
    if (i !== this.bi) {
      this.bi = i;
      const c = this.beat.c;
      this.ei = this.next(this.beat.t0 - 0.03);
      if (c !== this.ci) {
        this.ci = c;
        this.emit('chapter', this.chapters[c], c, false);
      }
      this.emit('beat', this.beat, false);
    }
    const b = this.beat,
      E = this.run.events;
    this.t = film.time(this.x);
    if (this.x > b.x0 + b.lead) {
      this.speed = Math.max(0, (this.t - was) / dt) || 1;
      // what happens in the station that is not on the screen has had its turn, or will have it
      for (; this.ei < E.length && E[this.ei].t <= this.t; this.ei++) {
        const u = E[this.ei].unit;
        if (u === 'both' || u === b.side || b.side === 'both' || b.side === 'one') this.emit('event', E[this.ei]);
      }
    } else this.speed = 1;
    if (this.done) this.emit('end');
  }
  /** Was the last change of time a jump by the visitor? */
  get jumped() {
    return performance.now() - this.sought < 500;
  }
  at(t) {
    let i = 0;
    while (i + 1 < this.chapters.length && this.chapters[i + 1].t <= t + 1e-6) i++;
    return i;
  }
  next(t) {
    let i = 0;
    const E = this.run.events;
    while (i < E.length && E[i].t <= t) i++;
    return i;
  }
  frac(t) {
    const T = this.T;
    let a = 0,
      b = T.length - 1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (T[m] <= t) a = m;
      else b = m;
    }
    return (a + (t - T[a]) / Math.max(1e-9, T[b] - T[a])) / (T.length - 1);
  }
  time(f) {
    const x = Math.max(0, Math.min(1, f)) * (this.T.length - 1),
      i = Math.min(this.T.length - 2, Math.floor(x));
    return this.T[i] + (this.T[i + 1] - this.T[i]) * (x - i);
  }
  seek(t) {
    if (this.guided) return this.put(this.film.find(t, this.beat.side));
    const was = this.t;
    this.sought = performance.now();
    this.t = Math.max(0, Math.min(this.end, t));
    this.done = this.t >= this.end && !this.loop;
    this.ei = this.next(this.t);
    const c = this.at(this.t);
    this.emit('seek', was);
    if (c !== this.ci) {
      this.ci = c;
      this.emit('chapter', this.chapters[c], c, false);
    }
  }
  chapter(d) {
    if (this.guided) {
      const b = this.beat,
        k = d < 0 && this.x - b.x0 > b.lead + 2 ? this.bi : Math.max(0, Math.min(this.film.B.length - 1, this.bi + d));
      return this.put(this.film.B[k].x0 + 0.01);
    }
    const i =
      d < 0 && this.t - this.chapters[this.ci].t > this.pace(this.t) * 2.5
        ? this.ci
        : Math.max(0, Math.min(this.chapters.length - 1, this.ci + d));
    this.seek(this.chapters[i].t);
  }
  step(dt) {
    if (!this.playing || this.done) return;
    if (this.guided) return this.roll(dt);
    // when a link of the chain falls, time nearly stands still for two seconds
    this.brake = Math.max(0, this.brake - dt);
    this.speed = this.pace(this.t) * this.rate * (1 - 0.88 * Math.min(1, this.brake / 0.6));
    this.t += this.speed * dt;
    const E = this.run.events;
    while (this.ei < E.length && E[this.ei].t <= this.t) this.emit('event', E[this.ei++]);
    if (this.t >= this.end) {
      if (this.loop) {
        this.t = this.end - 6;
        this.ei = E.length;
      } else {
        this.t = this.end;
        this.done = true;
      }
    }
    const c = this.at(this.t);
    if (c !== this.ci) {
      this.ci = c;
      this.emit('chapter', this.chapters[c], c, false);
    }
    if (this.done) this.emit('end');
  }
  /** unit: active, passive or both. now: the blow has been seen, so it shows at once. */
  break(unit, pipe, now = false) {
    // the tour has no clock of its own, and a story that is over leaves some hours to see what comes of it
    let t = this.id === 'normal' && !this.breaks.length ? 10 : Math.max(1, Math.min(this.t, this.run.duration * 0.8));
    // every blow gets its own page
    for (const b of [...this.breaks].sort((a, c) => a.t - c.t)) if (Math.abs(t - b.t) < 9) t = b.t + 9;
    for (const u of unit === 'both' ? ['active', 'passive'] : [unit]) this.breaks.push({ t, unit: u, pipe });
    this.load(this.id, { t: t - (now ? 0.02 : Math.min(0.4, 0.4 * this.pace(t))), keep: true });
    if (this.guided) {
      // the film goes straight to what has just been broken, in the station where it broke
      const { B } = this.film,
        near = B.filter((b) => Math.abs(b.t0 - t) < 1);
      const b = near.find((q) => q.side === unit) || near[0];
      if (b) this.put(b.x0 + (now ? b.lead - 0.04 : 0.01));
    }
    this.playing = true;
    this.emit('play');
  }
  sample() {
    const s = this.run.sample(this.t),
      c = this.loop && this.chapters[this.ci];
    // a step of the tour acts out what it says, with a small run of its own
    if (c && c.play) {
      const { run, at, rate } = c.play,
        q = (this.lent[run] ??= simulate(run, { disablePassive: this.off })).sample(at + (this.t - c.t) * rate);
      // only the station it talks about; the other one has a normal day
      this.mix ??= {};
      this.mix.active = c.play.who === 'passive' ? s.active : q.active;
      this.mix.passive = c.play.who === 'active' ? s.passive : q.passive;
      this.mix.site = s.site;
      return this.mix;
    }
    if (this.id === 'runaway' && s.active.explosionT >= 0) s.active.fire = 0.9;
    return s;
  } // the graphite burns for days
}
