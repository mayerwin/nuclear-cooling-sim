// Time: which run is playing, where in it we are, and how fast it goes.
import { simulate, SCENARIOS } from './sim/run.js';
export { SCENARIOS };
const KIND = { warn: 1, crit: 1, good: 1 };

export class Player {
  constructor() {
    this.on = {};
    this.rate = 1;
    this.playing = true;
    this.off = false;
    this.breaks = [];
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
    this.end = this.loop ? 66 : r.duration;
    this.chapters = r.chapters.filter((c) => c.t <= this.end);
    this.events = r.events.filter((e) => e.t <= this.end && KIND[e.kind]);
    // the bar's own scale: even steps of watching time
    const boom = (this.boom = (r.events.find((e) => /^explosion/.test(e.id)) || { t: 1e12 }).t);
    const wave = (this.wave = this.sc.site && this.sc.site.wave ? this.sc.site.wave.arrive : -1);
    this.pace = (x) => {
      let p = r.pace(x);
      if (wave > 0 && x > wave - 26 && x < wave + 46) p = Math.min(p, x < wave + 30 ? 4 : 12);
      if (x > boom - 30 && x < boom + 420) p = Math.min(p, x < boom ? 15 : 60);
      return p;
    };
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
    this.done = false;
    this.ci = this.at(this.t);
    this.ei = this.next(this.t);
    this.emit('load');
    this.emit('chapter', this.chapters[this.ci], this.ci, true);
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
    const was = this.t;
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
    const i =
      d < 0 && this.t - this.chapters[this.ci].t > this.pace(this.t) * 2.5
        ? this.ci
        : Math.max(0, Math.min(this.chapters.length - 1, this.ci + d));
    this.seek(this.chapters[i].t);
  }
  step(dt) {
    if (!this.playing || this.done) return;
    this.speed = this.pace(this.t) * this.rate;
    this.t += this.speed * dt;
    const E = this.run.events;
    while (this.ei < E.length && E[this.ei].t <= this.t) this.emit('event', E[this.ei++]);
    if (this.t >= this.end) {
      if (this.loop) {
        this.t = 60;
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
  break(unit, pipe) {
    const t = this.id === 'normal' ? 10 : Math.max(this.t, 1);
    this.breaks.push({ t: this.id === 'normal' ? 10 : t, unit, pipe });
    this.load(this.id, { t: this.id === 'normal' ? 9 : t - Math.min(1, this.pace(t)), keep: true });
    this.playing = true;
    this.emit('play');
  }
  sample() {
    const s = this.run.sample(this.t);
    if (this.id === 'runaway' && s.active.explosionT >= 0) s.active.fire = 0.9;
    return s;
  } // the graphite burns for days
}
