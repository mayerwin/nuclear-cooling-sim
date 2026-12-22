// How much the machine is asked for. Starts from what the device looks like, then listens to the frame time.
const TIERS = {
  high: { msaa: 4, bloom: 6, fluid: 1, cap: 2, px: 4.6e6 },
  medium: { msaa: 4, bloom: 5, fluid: 1, cap: 1.25, px: 2.4e6 },
  low: { msaa: 0, bloom: 4, fluid: 0.5, cap: 1.5, px: 1.25e6 },
};
export class Quality {
  constructor(q) {
    this.phone = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900;
    this.auto = !q.get('quality');
    this.on = { water: true, sea: true, glow: true, smoke: true, shake: true };
    this.fps = 60;
    this.scale = 1;
    this.bad = 0;
    this.good = 0;
    this.n = 0;
    this.acc = 0;
    this.set(q.get('quality') || (this.phone ? 'low' : 'high'));
  }
  set(t) {
    this.tier = TIERS[t] ? t : 'high';
    Object.assign(this, TIERS[this.tier]);
  }
  dpr() {
    const d = Math.min(devicePixelRatio || 1, this.cap),
      p = innerWidth * innerHeight * d * d;
    return Math.max(0.5, d * Math.min(1, Math.sqrt(this.px / p)) * this.scale);
  }
  /** Half a second at a time: too slow, draw fewer pixels; easy again, give some back. */
  tick(dt) {
    if (!(dt > 0) || dt > 0.5) return;
    this.acc += dt;
    this.n++;
    if (this.acc < 0.5) return;
    this.fps = this.n / this.acc;
    this.acc = this.n = 0;
    if (!this.auto) return;
    if (this.fps < 38) {
      this.good = 0;
      if (++this.bad >= 3 && this.scale > 0.5) {
        this.scale = Math.max(0.5, this.scale * 0.85);
        this.bad = 0;
      }
    } else if (this.fps > 56) {
      this.bad = 0;
      if (++this.good >= 16 && this.scale < 1) {
        this.scale = Math.min(1, this.scale * 1.08);
        this.good = 0;
      }
    } else this.bad = this.good = 0;
  }
}
