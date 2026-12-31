// The melted fuel as a liquid: some thousand drops on a grid (FLIP), in the cut of the reactor. The model says how much
// of the fuel has melted, how much of it lies in the bottom of the vessel and how much on the floor; this says how it runs.
// x is metres from the axis of the core, y the height. No drawing here: melt.js does that.
export const G = {
  x0: -4.48,
  y0: -7.04,
  dx: 0.08,
  nx: 112,
  ny: 240, // up to 12.16
  bottom: 4.6, // of the rods, seven metres long
  long: 7,
  r: 2.72,
  basket: 2.92, // the barrel holds what lies on the plate
  plate: [4.16, 4.48],
  pitch: 0.7, // of the holes in it
  hole: 0.23,
  bowl: [4.2, 4.9, 3.4], // half width, height of its axis, depth
  wall: 0.55,
  pit: 3, // half width of the space under the vessel
  floor: -4,
};
const { x0, y0, dx, nx, ny } = G,
  N = nx * ny,
  RAD = 0.3 * dx,
  GRAV = 7,
  ORDER = [-1, 2, -3, 1, 0, 3, -2], // the holes in the order in which they let something through
  clamp = (x, a, b) => (x < a ? a : x > b ? b : x),
  ss = (a, b, x) => ((x = clamp((x - a) / (b - a), 0, 1)), x * x * (3 - 2 * x)),
  hash = (i, k) => {
    const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
    return v - Math.floor(v);
  };
/** How much of a rod is gone when the share m of all the fuel has melted: the middle of the core is the hottest. The rod shader has the same line. */
export const lost = (x, s, m) => clamp(m * 1.55 - 0.42 * (Math.abs(x) / 2.75) ** 2 - s * 0.13, 0, 1);

export class Flip {
  constructor(max = 4600) {
    this.max = max;
    this.n = 0;
    this.p = new Float32Array(max * 2);
    this.v = new Float32Array(max * 2);
    this.t = new Float32Array(max); // how hot, 0 to 1
    this.u = new Float32Array(N);
    this.w = new Float32Array(N);
    this.pu = new Float32Array(N);
    this.pw = new Float32Array(N);
    this.du = new Float32Array(N);
    this.dw = new Float32Array(N);
    this.solid = new Uint8Array(N);
    this.fluid = new Uint8Array(N);
    this.dens = new Float32Array(N);
    this.first = new Int32Array(N + 1);
    this.ids = new Int32Array(max);
    this.cells = new Int32Array(N);
    this.eaten = 0; // of the thickness of the steel, 0 to 1
    this.sag = 0;
    this.gap = 0; // half width of the hole in the vessel
    this.pit = 0; // metres of concrete that are gone
    this.open = new Uint8Array(7);
    this.key = '';
    this.seed = 1;
    this.clock = 0;
  }
  rnd() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }
  /** The inside of the vessel's bottom at x, lower where the steel is eaten. */
  bowlY(x) {
    const [a, c, d] = G.bowl,
      q = Math.min(1, Math.abs(x) / a);
    return (
      c -
      d * Math.sqrt(1 - q * q) -
      this.eaten * G.wall * 0.92 * Math.exp(-((x / 1.15) ** 2)) -
      this.sag * Math.exp(-((x / 2.8) ** 4))
    );
  }
  floorY(x) {
    return G.floor - this.pit * (1 - 0.75 * (x / G.pit) ** 4);
  }
  blocked(x, y) {
    if (y > G.plate[1]) return Math.abs(x) > G.basket;
    if (y > G.plate[0]) {
      const i = Math.round(x / G.pitch);
      if (Math.abs(x) > 2.4) return Math.abs(x) < 3.2 || Math.abs(x) > 4.15;
      return Math.abs(x - i * G.pitch) > G.hole || (!this.open[i + 3] && y > G.plate[1] - 1.5 * dx);
    }
    const b = this.bowlY(x),
      under = 1.5 - G.wall - this.sag; // the outside of the vessel, at its lowest place
    if (y > b) return Math.abs(x) > G.bowl[0];
    if (y > under) return Math.abs(x) > this.gap;
    return Math.abs(x) > G.pit || y < this.floorY(x);
  }
  shape(eaten, sag, gap, pit) {
    const key = [eaten.toFixed(2), sag.toFixed(2), gap.toFixed(2), pit.toFixed(2), this.open.join('')].join();
    if (key === this.key) return;
    this.key = key;
    Object.assign(this, { eaten, sag, gap, pit });
    for (let j = 0, k = 0; j < ny; j++)
      for (let i = 0; i < nx; i++, k++)
        this.solid[k] =
          i < 1 || j < 1 || i > nx - 2 || j > ny - 2 || this.blocked(x0 + (i + 0.5) * dx, y0 + (j + 0.5) * dx) ? 1 : 0;
  }
  add(x, y, vx, vy, t) {
    if (this.n >= this.max) return;
    const i = this.n++;
    this.p[2 * i] = x;
    this.p[2 * i + 1] = y;
    this.v[2 * i] = vx;
    this.v[2 * i + 1] = vy;
    this.t[i] = t;
  }
  /** Where the drops are: on the plate, in the vessel, under it. */
  count() {
    let bed = 0,
      low = 0,
      out = 0;
    for (let i = 0; i < this.n; i++) {
      const y = this.p[2 * i + 1];
      if (y > G.plate[1] - 0.1) bed++;
      else if (y > 1.5 - G.wall - this.sag) low++;
      else out++;
    }
    return { bed, low, out };
  }
  /** Straight to a state, without the way there: each place is filled from below. */
  jump(want, hot) {
    this.n = 0;
    const d = 2.05 * RAD,
      fill = (n, a, b, from, to, bowl) => {
        for (let y = from, row = 0; n > 0 && y < to; y += d * 0.88, row++)
          for (let x = a + (row & 1 ? d / 2 : 0); x < b && n > 0; x += d) {
            const k = (((y - y0) / dx) | 0) * nx + (((x - x0) / dx) | 0);
            if (this.solid[k] || (bowl && y < this.bowlY(x))) continue;
            this.add(x + (this.rnd() - 0.5) * 0.01, y, 0, 0, hot * (0.72 + 0.28 * this.rnd()));
            n--;
          }
      };
    fill(want.out, -G.pit, G.pit, y0 + dx, 0.4);
    fill(want.low, -4.2, 4.2, Math.max(0.6, 1.5 - G.wall - this.sag), G.plate[0], true);
    fill(want.bed, -G.basket, G.basket, G.plate[1] + 0.02, 11);
    for (let i = 0; i < 40; i++) this.step(1 / 60, () => hot);
  }
  step(dt, heat) {
    const { p, v, t, n, solid, u, w, pu, pw, du, dw, fluid, dens, first, ids, cells } = this;
    this.clock += dt;
    if (!n) return;
    // fall, and stay out of what is solid
    for (let i = 0; i < n; i++) {
      v[2 * i + 1] -= GRAV * dt;
      const sp = Math.max(Math.abs(v[2 * i]), Math.abs(v[2 * i + 1])) * dt,
        m = Math.min(6, 1 + ((sp / (dx * 0.5)) | 0));
      for (let k = 0; k < m; k++) {
        const x = p[2 * i],
          y = p[2 * i + 1],
          a = clamp(x + (v[2 * i] * dt) / m, x0 + 1.5 * dx, x0 + (nx - 1.5) * dx),
          b = clamp(y + (v[2 * i + 1] * dt) / m, y0 + 1.5 * dx, y0 + (ny - 1.5) * dx),
          at = (x, y) => solid[(((y - y0) / dx) | 0) * nx + (((x - x0) / dx) | 0)];
        if (!at(a, b)) ((p[2 * i] = a), (p[2 * i + 1] = b));
        else if (!at(a, y)) ((p[2 * i] = a), (v[2 * i + 1] *= 0), (v[2 * i] *= 0.9));
        else if (!at(x, b)) ((p[2 * i + 1] = b), (v[2 * i] *= 0), (v[2 * i + 1] *= 0.94));
        else {
          v[2 * i] = v[2 * i + 1] = 0;
          if (at(x, y)) p[2 * i + 1] += 0.5 * dx; // a wall that has moved over it
          break;
        }
      }
    }
    // no two drops in one place
    const cell = (i) => (((p[2 * i + 1] - y0) / dx) | 0) * nx + (((p[2 * i] - x0) / dx) | 0);
    first.fill(0);
    for (let i = 0; i < n; i++) first[cell(i)]++;
    for (let k = 0, s = 0; k < N; k++) ((s += first[k]), (first[k] = s));
    first[N] = n;
    for (let i = 0; i < n; i++) ids[--first[cell(i)]] = i;
    const D = 2 * RAD;
    for (let c = nx + 1; c < N - nx - 1; c++) {
      const c0 = first[c],
        c1 = first[c + 1];
      if (c0 === c1) continue;
      for (let e = c0; e < c1; e++) {
        const i = ids[e],
          i2 = 2 * i;
        let px = p[i2],
          py = p[i2 + 1];
        // the rest of its own cell and the one beside it, then the three above
        for (let part = 0; part < 2; part++) {
          const from = part ? first[c + nx - 1] : e + 1,
            to = part ? first[c + nx + 2] : first[c + 2];
          for (let q = from; q < to; q++) {
            const j = ids[q],
              j2 = 2 * j;
            let ex = p[j2] - px,
              ey = p[j2 + 1] - py;
            const d2 = ex * ex + ey * ey;
            if (d2 > D * D) continue;
            if (d2 < 1e-10) {
              ex = 1e-4 * (1 + (i & 3));
              ey = 1e-4;
            }
            const d = Math.sqrt(ex * ex + ey * ey),
              h = (0.6 * (D - d)) / d;
            ex *= h;
            ey *= h;
            const ax = px - ex,
              ay = py - ey,
              bx = p[j2] + ex,
              by = p[j2 + 1] + ey;
            if (!solid[(((ay - y0) / dx) | 0) * nx + (((ax - x0) / dx) | 0)]) {
              px = ax;
              py = ay;
            }
            if (!solid[(((by - y0) / dx) | 0) * nx + (((bx - x0) / dx) | 0)]) {
              p[j2] = bx;
              p[j2 + 1] = by;
            }
            // and they share their heat
            const m = (t[j] - t[i]) * 0.02;
            t[i] += m;
            t[j] -= m;
          }
        }
        p[i2] = px;
        p[i2 + 1] = py;
      }
    }
    // to the grid
    u.fill(0);
    w.fill(0);
    du.fill(0);
    dw.fill(0);
    fluid.fill(0);
    dens.fill(0);
    let nc = 0;
    for (let i = 0; i < n; i++) {
      const c = cell(i);
      if (!fluid[c] && !solid[c]) ((fluid[c] = 1), (cells[nc++] = c));
    }
    const put = (X, Y, val, F, W) => {
        const i = X | 0,
          j = Y | 0,
          a = X - i,
          b = Y - j,
          k = j * nx + i,
          k00 = (1 - a) * (1 - b),
          k10 = a * (1 - b),
          k01 = (1 - a) * b,
          k11 = a * b;
        F[k] += val * k00;
        F[k + 1] += val * k10;
        F[k + nx] += val * k01;
        F[k + nx + 1] += val * k11;
        W[k] += k00;
        W[k + 1] += k10;
        W[k + nx] += k01;
        W[k + nx + 1] += k11;
      },
      none = this.none || (this.none = new Float32Array(N));
    for (let i = 0; i < n; i++) {
      const X = (p[2 * i] - x0) / dx,
        Y = (p[2 * i + 1] - y0) / dx;
      put(X, Y - 0.5, v[2 * i], u, du);
      put(X - 0.5, Y, v[2 * i + 1], w, dw);
      put(X - 0.5, Y - 0.5, 1, dens, none);
    }
    none.fill(0);
    for (let k = 0; k < N; k++) {
      if (du[k] > 0) u[k] /= du[k];
      if (dw[k] > 0) w[k] /= dw[k];
      // inside a wall there is no flow to ask for, or a drop beside it would hang there
      if (solid[k]) (solid[k - 1] && (du[k] = 0), solid[k - nx] && (dw[k] = 0), (u[k] = w[k] = 0));
      else {
        if (solid[k - 1]) u[k] = 0;
        if (solid[k - nx]) w[k] = 0;
      }
    }
    pu.set(u);
    pw.set(w);
    // it cannot be pressed together
    const REST = 3.1;
    for (let it = 0; it < 32; it++)
      for (let q = 0; q < nc; q++) {
        const k = cells[q],
          l = 1 - solid[k - 1],
          r = 1 - solid[k + 1],
          b = 1 - solid[k - nx],
          a = 1 - solid[k + nx],
          s = l + r + a + b;
        if (!s) continue;
        let div = u[k + 1] - u[k] + w[k + nx] - w[k];
        if (dens[k] > REST) div -= 1.1 * (dens[k] - REST);
        const q2 = (-div / s) * 1.85;
        u[k] -= l * q2;
        u[k + 1] += r * q2;
        w[k] -= b * q2;
        w[k + nx] += a * q2;
      }
    // and back to the drops: thick, not like water, and thicker where it is cooler
    const get = (X, Y, F, W) => {
      const i = X | 0,
        j = Y | 0,
        a = X - i,
        b = Y - j,
        k = j * nx + i,
        k00 = (1 - a) * (1 - b) * (W[k] > 0),
        k10 = a * (1 - b) * (W[k + 1] > 0),
        k01 = (1 - a) * b * (W[k + nx] > 0),
        k11 = a * b * (W[k + nx + 1] > 0),
        s = k00 + k10 + k01 + k11;
      return s > 0 ? (F[k] * k00 + F[k + 1] * k10 + F[k + nx] * k01 + F[k + nx + 1] * k11) / s : 0;
    };
    let moved = 0;
    for (let i = 0; i < n; i++) {
      const X = (p[2 * i] - x0) / dx,
        Y = (p[2 * i + 1] - y0) / dx,
        c = cell(i),
        full = dens[c] > 1.6,
        flip = full ? 0.55 + 0.35 * t[i] : 0.97,
        a = get(X, Y - 0.5, u, du),
        b = get(X - 0.5, Y, w, dw),
        a0 = get(X, Y - 0.5, pu, du),
        b0 = get(X - 0.5, Y, pw, dw),
        slow = full ? 1 - dt * (3.5 - 2.6 * t[i]) : 1;
      v[2 * i] = (flip * (v[2 * i] + a - a0) + (1 - flip) * a) * slow;
      v[2 * i + 1] = (flip * (v[2 * i + 1] + b - b0) + (1 - flip) * b) * slow;
      // its own heat keeps it hot inside; the skin, where it touches the air, cools to a crust
      const top = !fluid[c + nx] || !fluid[c + 2 * nx],
        side = !fluid[c - 1] || !fluid[c + 1],
        still = Math.abs(v[2 * i]) + Math.abs(v[2 * i + 1]) < 0.5,
        h = heat(p[2 * i], p[2 * i + 1]),
        to = h * (full ? (top && still ? 0.42 : side && still ? 0.62 : 1) : 0.92);
      t[i] += (to - t[i]) * Math.min(1, dt * (to < t[i] ? 0.55 : 0.8));
      moved += Math.abs(v[2 * i]) + Math.abs(v[2 * i + 1]);
    }
    this.fast = moved / n;
  }
  /**
   * One frame. m: share of the fuel that has melted, low: share of all the fuel in the bottom of the vessel, out: on the floor.
   * heat(x, y): how hot it is kept there. The holes let through what the model wants below, and no more.
   */
  run(dt, { m, low, out, breach, eaten, sag, pit }, heat, force = false) {
    const K = this.max,
      want = { bed: Math.max(0, m - low - out) * K, low: low * K, out: out * K },
      have = this.count(),
      gone = force || m * K < this.n - 60 || Math.abs(m * K - this.n) > 0.5 * K;
    this.since = breach ? (gone || this.since === undefined ? 9 : this.since + dt) : undefined;
    // the hole tears open, and grows while the melt runs through it
    const full = 0.36,
      gap = breach ? full * (0.4 + 0.6 * ss(0, 6, this.since)) : 0,
      wide = Math.round(gap / 0.04) * 0.04;
    if (gone) {
      this.open.fill(0);
      this.shape(eaten, sag, 0, pit);
      this.jump({ bed: Math.round(want.bed), low: Math.round(want.low), out: Math.round(want.out) }, heat(0, 3) || 0.5);
    }
    const lack = want.low + want.out - have.low - have.out,
      holes = lack > 6 && !gone ? clamp(1 + lack / 90, 1, 6) | 0 : 0;
    for (let i = 0; i < 7; i++) this.open[ORDER[i] + 3] = i < holes || (lack > 0 && this.open[ORDER[i] + 3]) ? 1 : 0;
    this.shape(eaten, sag, wide, pit);
    this.edge = gap;
    // fresh melt runs off the ends of the rods
    let fresh = gone ? 0 : Math.min(m * K - this.n, 900 * dt + (m * K - this.n) * 0.12);
    this.owed = (this.owed || 0) + Math.max(0, fresh);
    for (; this.owed >= 1; this.owed--) {
      const i = Math.floor(this.rnd() * 17) - 8,
        x = i * 0.32,
        s = hash(i + 20, 1),
        L = lost(x, s, m);
      if (L <= 0.002) continue;
      const tip = G.bottom + G.long * (1 - L);
      this.add(
        x + (this.rnd() - 0.5) * 0.2,
        Math.max(G.plate[1] + 0.1, tip - 0.1 - 0.5 * this.rnd() * this.rnd()),
        (this.rnd() - 0.5) * 0.3,
        -0.4 * this.rnd(),
        (heat(x, tip) || 0.6) * (0.85 + 0.15 * this.rnd()),
      );
    }
    const k = Math.max(1, Math.ceil(dt * 45 - 0.01));
    this.calm = this.fast > 0.12 || fresh > 0.01 || lack > 6 || this.key !== this.was ? 0 : (this.calm || 0) + 1;
    this.was = this.key;
    if (this.calm > 90 && this.calm % 6) return have;
    for (let i = 0; i < k; i++) this.step(dt / k, heat);
    return have;
  }
}
