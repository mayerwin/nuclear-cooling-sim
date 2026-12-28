// The narrator: one recording for each beat of the film. The voice sets the pace: the film waits for a recording
// that is still on its way, and catches up with the voice after a hitch. A sentence is never wound back, unless
// the visitor goes back in time.
const SILENCE = 'data:audio/wav;base64,UklGRjQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YRAAAACAgICAgICAgICAgICAgICA';

export class Voice {
  constructor(base) {
    this.base = base;
    this.on = true;
    this.muted = false;
    this.kept = new Map();
    this.id = null;
    this.ready = false;
    this.talking = false;
    this.s = null; // how far the voice is in this recording, in seconds; null: nobody speaks
    this.el = new Audio();
    this.el.preload = 'auto';
    if (globalThis.document)
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) this.el.pause();
      });
  }
  /** Another language has recordings of its own. */
  from(base) {
    this.base = base;
    // nothing may still be reading a recording that is thrown away
    if (this.el.src) this.el.src = SILENCE;
    for (const q of this.kept.values()) q.then((u) => u && URL.revokeObjectURL(u));
    this.kept.clear();
    this.id = null;
    this.ready = false;
    this.el.pause();
  }
  /** What has been recorded; null without it, and then the words are only read. */
  async takes(base = this.base) {
    try {
      const r = await fetch(base + 'index.json', { cache: 'no-cache' });
      return r.ok ? await r.json() : null;
    } catch {
      return null;
    }
  }
  /** Inside a click: a browser lets a page speak only after that. */
  unlock() {
    this.el.src = SILENCE;
    this.el.play().catch(() => {});
  }
  get(f) {
    let q = this.kept.get(f);
    if (!q) {
      q = fetch(this.base + f)
        .then((r) => (r.ok ? r.blob() : null))
        .then((b) => b && URL.createObjectURL(b))
        .catch(() => null);
      this.kept.set(f, q);
      if (this.kept.size > 40) {
        const [k, old] = this.kept.entries().next().value;
        this.kept.delete(k);
        old.then((u) => u && URL.revokeObjectURL(u));
      }
    } else {
      // used again, so not the next one to go
      this.kept.delete(f);
      this.kept.set(f, q);
    }
    return q;
  }
  /** Called every frame. live: the film runs. */
  tick(dt, p, live) {
    const { el } = this,
      b = p.film && p.guided && p.beat,
      f = b && this.on ? b.clip : null;
    if (f !== this.id) {
      this.id = f;
      this.ready = false;
      this.late = 0;
      el.pause();
      if (f) {
        const q = this.get(f);
        q.then((u) => {
          if (this.id !== f || this.kept.get(f) !== q) return; // too late: another moment, or thrown away
          if (!u) {
            this.id = 'none';
            this.lost = f;
          } else {
            el.src = u;
            this.ready = true;
          }
        });
        // the next two are fetched while this one speaks
        const B = p.film.B,
          i = B.indexOf(b);
        for (const n of B.slice(i + 1, i + 3)) if (n.clip) this.get(n.clip);
      }
    }
    p.wait = false;
    const off = b ? p.x - b.vx : -1,
      say = live && f && off >= 0 && off < b.words;
    if (say && !this.ready && this.late < 4) {
      this.late += dt;
      p.wait = true;
    }
    const go = say && this.ready && !document.hidden;
    if (go) {
      el.muted = this.muted;
      if (el.playbackRate !== p.rate) el.playbackRate = p.rate;
      const d = el.currentTime - off,
        jump = this.sought !== p.sought;
      this.sought = p.sought;
      if (el.paused) {
        if (!el.ended && !this.asked) {
          if (Math.abs(d) > 0.12) el.currentTime = off;
          this.asked = true;
          const done = () => {
            this.asked = false;
          };
          el.play().then(done, done);
        }
      } else if (jump && Math.abs(d) > 0.12) el.currentTime = off;
      else if (d < -0.6)
        p.wait = true; // the voice is late: the film stands still until it has caught up
      else p.x = Math.max(b.x0, Math.min(b.x1 - 0.05, p.x + (d > 0.6 ? d : d * Math.min(1, dt * 2))));
    } else if (!el.paused && this.id && this.ready) el.pause();
    this.talking = !!(go && !this.muted);
    // the recording itself says where it is; before it begins, and after a leap, the film does
    const here = this.ready && off >= 0 && this.sought === p.sought && (!el.paused || el.ended || !live);
    this.s = !f || this.lost === f ? null : here ? (el.ended ? b.words : el.currentTime) : off;
  }
}
