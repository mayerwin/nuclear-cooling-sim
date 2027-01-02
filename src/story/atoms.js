// The chain reaction, small enough to watch: a few fuel rods in their water, seen so near that the atoms in them are
// as big as marbles. A neutron hits an atom of uranium, which breaks in two and lets two or three neutrons go. In a
// reactor one of them, on average, breaks the next atom, and the rest are lost on the way. Then control rods come
// down between the fuel rods, swallow what flies there, and it is over. The pieces stay, and stay hot.
//
// What happens is worked out once, from a seed, as a list of flights and splits. Any second of it can then be drawn by
// itself, in the card beside the story and, at any size, in a film.
const TAU = Math.PI * 2,
  mix = (a, b, t) => a + (b - a) * t,
  clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  soft = (a, b, x) => {
    const t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
export const FUEL = [-6, -3, 0, 3, 6], // the fuel rods, along the picture: it is 16 wide and 9 high, its middle at 0, 0
  HALF = 0.68, // half as wide
  RODS = [-4.5, -1.5, 1.5, 4.5], // and between them the ways of the control rods
  ROD = 0.36,
  R = 0.3; // an atom
const UP = 3.75, // where the tips of the control rods wait
  DOWN = -5.2;

const BEND = 0.14; // s: an atom that is hit stretches first, and then it breaks
/** keep: how many splits go on side by side once it runs; first: when the first neutron hits; grow: for so long after
 *  that one split makes one more, and then two, until they are enough; drop: when the rods fall. */
export function chain({ keep = 4, first = 1, grow = 4, drop = 16, fall = 1.1, speed = 3.3, end = 40, seed = 7 } = {}) {
  let n = seed;
  const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647,
    atoms = [],
    flights = [],
    splits = [];
  for (const [i, x] of FUEL.entries())
    for (let k = 0; k < 18; k++)
      atoms.push({
        x: x + (k % 2 ? 0.3 : -0.3) + (rnd() - 0.5) * 0.1,
        y: -4.25 + k * 0.5 + (rnd() - 0.5) * 0.08,
        i,
        t: Infinity,
        turn: rnd() * TAU,
      });
  /** Where the tips of the control rods are. */
  const tip = (t) => (t <= drop ? UP : Math.max(DOWN, UP - (UP - DOWN) * ((t - drop) / fall) ** 2));
  const fly = (a, t, x, y, go, how) => {
    const l = Math.hypot(x - a.x, y - a.y) || 1e-6,
      f = { x0: a.x, y0: a.y, x1: x, y1: y, t0: t, t1: t + l / speed, go, how };
    // a control rod in the way?
    let s = 1;
    for (const c of RODS)
      for (const e of [-ROD, ROD]) {
        const q = (c + e - a.x) / (x - a.x);
        if (q > 0 && q < s && a.y + (y - a.y) * q > tip(f.t0 + q * (f.t1 - f.t0))) {
          s = q;
          f.how = 'rod';
          f.go = false;
        }
      }
    if (s < 1) Object.assign(f, { x1: mix(a.x, x, s), y1: mix(a.y, y, s), t1: mix(t, f.t1, s) });
    flights.push(f);
    return f;
  };
  const hit = (a, t) => {
    a.t = t;
    a.way = rnd() * TAU;
    splits.push(a);
    queue.push({ t: t + BEND, a });
  };
  const queue = [],
    a0 = atoms.reduce((b, q) => (Math.hypot(q.x, q.y) < Math.hypot(b.x, b.y) ? q : b));
  flights.push({
    x0: a0.x - first * speed,
    y0: a0.y - 0.9 * first,
    x1: a0.x,
    y1: a0.y,
    t0: 0,
    t1: first,
    go: true,
    how: 'split',
  });
  hit(a0, first);
  while (queue.length) {
    queue.sort((p, q) => p.t - q.t);
    const { t, a } = queue.shift();
    if (t > end) break;
    const on = queue.length, // what will split without this one
      want = on < keep - 1 && t > first + grow ? 2 : on < keep ? 1 : 0,
      all = want === 2 ? 3 : 2 + (rnd() < 0.5 ? 1 : 0);
    for (let k = 0; k < all; k++) {
      if (k < want) {
        // the next one is looked for in another fuel rod: on the way there the neutron has become slow enough to be caught
        const free = atoms.filter(
          (q) => q.t === Infinity && Math.abs(q.i - a.i) === 1 && Math.abs(q.y) < 3.3 && Math.abs(q.y - a.y) < 2.4,
        );
        if (free.length) {
          const q = free[Math.floor(rnd() * free.length)],
            f = fly(a, t, q.x, q.y, true, 'split');
          if (f.go) hit(q, f.t1);
          continue;
        }
      }
      // lost: in the water, or in the metal
      const side = (k + (a.turn > Math.PI ? 1 : 0)) % 2 ? -1 : 1,
        x = clamp(a.i * 3 - 6 + side * (0.95 + rnd() * 1.1), -7.9, 7.9);
      fly(a, t, x, clamp(a.y + (rnd() - 0.5) * 4, -4.4, 4.4), false, 'lost');
    }
  }
  return {
    atoms,
    flights,
    splits,
    tip,
    drop,
    first: a0,
    over: Math.max(...splits.map((a) => a.t), ...flights.map((f) => f.t1)),
    /** How many atoms have split in the second before t. */
    rate: (t) => splits.filter((a) => a.t <= t && a.t > t - 1).length,
  };
}

// ---- the picture ------------------------------------------------------------------------------------------------------
const made = new Map();
/** A handful of small balls: the atom's core, or one of its two pieces. Drawn once for each size. */
function ball(kind, px) {
  const size = Math.max(8, Math.ceil(px / 6) * 6),
    key = kind + size;
  if (made.has(key)) return made.get(key);
  const c = document.createElement('canvas'),
    w = (c.width = c.height = size * 2 + 4),
    g = c.getContext('2d');
  let n = 11;
  const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647,
    N = kind === 'atom' ? 46 : 26,
    r = size * (kind === 'atom' ? 0.27 : 0.33),
    L = Array.from({ length: N }, (_, i) => {
      const z = 1 - (2 * (i + 0.5)) / N,
        a = i * 2.39996,
        s = Math.sqrt(1 - z * z);
      return [Math.cos(a) * s, Math.sin(a) * s, z, rnd()];
    })
      .filter((p) => p[2] > -0.25)
      .sort((p, q) => p[2] - q[2]);
  g.translate(w / 2, w / 2);
  for (const [x, y, z, k] of L) {
    const X = x * (size - r),
      Y = y * (size - r),
      d = 0.5 + 0.5 * clamp(z + 0.3),
      light = g.createRadialGradient(X - r * 0.35, Y - r * 0.45, r * 0.05, X, Y, r),
      [a, b, e] =
        kind === 'atom'
          ? k < 0.42
            ? ['#e9eef2', '#8fa3b1', '#2c3d4a']
            : ['#b9cbd8', '#5b7688', '#1d2d39']
          : k < 0.42
            ? ['#fff0cf', '#ffb04d', '#8a2f08']
            : ['#ffd99a', '#f0802a', '#6c2206'];
    light.addColorStop(0, a);
    light.addColorStop(0.45, b);
    light.addColorStop(1, e);
    g.globalAlpha = 1;
    g.fillStyle = light;
    g.beginPath();
    g.arc(X, Y, r, 0, TAU);
    g.fill();
    g.fillStyle = `rgba(6,12,18,${(1 - d) * 0.75})`;
    g.fill();
  }
  made.set(key, c);
  return c;
}
/** A soft light, in one colour. */
function glow(rgb) {
  if (made.has(rgb)) return made.get(rgb);
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d'),
    q = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [s, a] of [
    [0, 1],
    [0.12, 0.72],
    [0.3, 0.3],
    [0.6, 0.07],
    [1, 0],
  ])
    q.addColorStop(s, `rgba(${rgb},${a})`);
  g.fillStyle = q;
  g.fillRect(0, 0, 256, 256);
  made.set(rgb, c);
  return c;
}

/** Draws second t of the run into the box w, h of g. cam: what is in the middle, and how many times nearer.
 *  Returns the way from a place in the picture to a place on the canvas. */
export function draw(g, run, t, w, h, { cam = { x: 0, y: 0, z: 1 }, heat = 1 } = {}) {
  const k = Math.max(w / 16, h / 9) * cam.z,
    X = (x) => w / 2 + (x - cam.x) * k,
    Y = (y) => h / 2 - (y - cam.y) * k,
    spot = (c, x, y, r, a) => {
      if (a < 0.004) return;
      g.globalAlpha = Math.min(1, a);
      g.drawImage(c, X(x) - r * k, Y(y) - r * k, 2 * r * k, 2 * r * k);
    };
  g.save();
  g.beginPath();
  g.rect(0, 0, w, h);
  g.clip();
  // the water
  const sea = g.createLinearGradient(0, 0, 0, h);
  sea.addColorStop(0, '#0e4a72');
  sea.addColorStop(1, '#082c4b');
  g.fillStyle = sea;
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#9fd8ff';
  for (let i = 0; i < 46; i++) {
    // it rises between the rods, and carries the heat away
    const u = (i * 0.618034) % 1,
      x = -7.6 + 15.2 * u,
      y = ((i * 1.93 + t * (0.5 + 0.35 * ((i * 0.37) % 1))) % 10.4) - 5.2;
    if (FUEL.some((f) => Math.abs(f - x) < HALF + 0.12)) continue;
    g.globalAlpha = 0.09;
    g.beginPath();
    g.ellipse(X(x), Y(y), 0.022 * k, 0.34 * k, 0, 0, TAU);
    g.fill();
  }
  // the fuel in its thin metal
  const warm = FUEL.map((_, i) =>
    run.splits.reduce((s, a) => s + (a.i === i && a.t < t ? Math.exp(-(t - a.t) / 1.6) + 0.1 : 0), 0),
  );
  FUEL.forEach((x, i) => {
    g.globalAlpha = 1;
    const x0 = X(x - HALF),
      x1 = X(x + HALF),
      q = clamp(warm[i] / 3.2) * heat,
      f = g.createLinearGradient(x0, 0, x1, 0),
      c = (a, b) => `rgb(${a.map((v, j) => Math.round(mix(v, b[j], q))).join()})`;
    f.addColorStop(0, c([38, 34, 33], [96, 40, 18]));
    f.addColorStop(0.5, c([62, 56, 53], [158, 66, 24]));
    f.addColorStop(1, c([34, 30, 30], [88, 36, 17]));
    g.fillStyle = f;
    g.fillRect(x0, 0, x1 - x0, h);
    for (const s of [-1, 1]) {
      const m = g.createLinearGradient(X(x + s * HALF - 0.075), 0, X(x + s * HALF + 0.075), 0);
      m.addColorStop(0, '#7e8c96');
      m.addColorStop(0.35, '#e3eaee');
      m.addColorStop(1, '#5f6d77');
      g.fillStyle = m;
      g.fillRect(X(x + s * HALF - 0.075), 0, 0.15 * k, h);
    }
  });
  // the control rods
  const low = run.tip(t);
  for (const x of RODS) {
    const y = Y(low),
      m = g.createLinearGradient(X(x - ROD), 0, X(x + ROD), 0);
    m.addColorStop(0, '#20262b');
    m.addColorStop(0.28, '#737f88');
    m.addColorStop(0.5, '#3c454c');
    m.addColorStop(1, '#14191d');
    g.fillStyle = m;
    g.globalAlpha = 1;
    g.beginPath();
    g.roundRect(X(x - ROD), -k, 2 * ROD * k, y + k, [0, 0, 0.3 * k, 0.3 * k]);
    g.fill();
  }
  // the atoms, and the pieces of those that have split
  const off = clamp((DOWN + 0.6 - low) / 0.6);
  const add = glow('255,138,44'),
    white = glow('255,236,200'),
    blue = glow('150,214,255');
  for (const a of run.atoms) {
    if (Math.abs(X(a.x) - w / 2) > w / 2 + 2 * k || Math.abs(Y(a.y) - h / 2) > h / 2 + 2 * k) continue;
    const s = t - a.t - BEND;
    if (s < 0) {
      // it swallows the neutron and stretches, a moment before it breaks
      const q = 0.3 * soft(-BEND, 0, s),
        c = ball('atom', R * k);
      g.globalAlpha = 1;
      g.save();
      g.translate(X(a.x), Y(a.y));
      g.rotate(-(a.way || 0));
      g.scale(1 + q, 1 - q * 0.6);
      g.rotate((a.way || 0) + a.turn);
      g.drawImage(c, -R * k, -R * k, 2 * R * k, 2 * R * k);
      g.restore();
      continue;
    }
    const part = 0.14 + 0.19 * (1 - Math.exp(-s * 9)),
      dx = Math.cos(a.way) * part,
      dy = Math.sin(a.way) * part,
      hot = Math.exp(-s / 0.9),
      // what is left never goes out: it flickers on
      rest = 0.2 + 0.07 * Math.sin(t * 2.1 + a.turn * 9);
    g.globalCompositeOperation = 'lighter';
    spot(add, a.x, a.y, 1.25, (0.75 * hot + rest * 0.55) * heat);
    g.globalCompositeOperation = 'source-over';
    for (const e of [-1, 1]) {
      const c = ball('piece', R * 0.76 * k),
        r = R * 0.76 * k,
        mid = a.i * 3 - 6,
        room = HALF - 0.1 - R * 0.76; // the metal holds them
      g.globalAlpha = 1;
      g.save();
      g.translate(X(clamp(a.x + e * dx, mid - room, mid + room)), Y(a.y + e * dy));
      g.rotate(a.turn + e * s * 2 * Math.exp(-s));
      g.drawImage(c, -r, -r, 2 * r, 2 * r);
      g.restore();
    }
    g.globalCompositeOperation = 'lighter';
    if (off > 0) {
      // once it is over one sees that they are not stable: now this one gives off a little heat, now that one
      const n = t * 0.62 + a.turn * 5.3,
        u = (n % 1) / 0.45,
        z = Math.sin((Math.floor(n) + a.turn * 91.7) * 127.1) * 43758.5;
      if (u < 1 && z - Math.floor(z) < 0.45) {
        const on = off * heat * Math.sin(Math.PI * Math.min(1, u * 1.6 + 0.12)) * (1 - u);
        spot(add, a.x, a.y, 1.1 + 0.5 * u, 1.3 * on);
        spot(white, a.x, a.y, 0.55, 0.95 * on);
      }
    }
    spot(white, a.x, a.y, 0.35 + 1.5 * soft(0, 0.3, s), 1.1 * Math.exp(-s * 6));
    if (s < 0.55) {
      g.globalAlpha = 0.8 * (1 - s / 0.55);
      g.strokeStyle = '#ffd9a0';
      g.lineWidth = 0.05 * k * (1 - s / 0.55);
      g.beginPath();
      g.arc(X(a.x), Y(a.y), (0.3 + 1.5 * s) * k, 0, TAU);
      g.stroke();
    }
    g.globalCompositeOperation = 'source-over';
  }
  // the neutrons
  for (const f of run.flights) {
    const s = t - f.t0,
      l = f.t1 - f.t0;
    if (s < 0 || s > l + 0.45) continue;
    const q = Math.min(1, s / l),
      x = mix(f.x0, f.x1, q),
      y = mix(f.y0, f.y1, q),
      back = Math.min(q, (f.go ? 1.15 : 0.55) / (Math.hypot(f.x1 - f.x0, f.y1 - f.y0) || 1)),
      gone = s > l ? 1 - (s - l) / 0.45 : 1,
      a = f.go ? (s > l ? 0 : 1) : gone * (f.how === 'lost' ? 1 - 0.75 * soft(0.45, 1, q) : 1);
    if (a <= 0) continue;
    const tail = g.createLinearGradient(X(mix(f.x0, f.x1, q - back)), Y(mix(f.y0, f.y1, q - back)), X(x), Y(y));
    tail.addColorStop(0, 'rgba(190,228,255,0)');
    tail.addColorStop(1, f.go ? 'rgba(235,247,255,.95)' : 'rgba(150,205,240,.6)');
    g.globalAlpha = a * gone;
    g.strokeStyle = tail;
    g.lineCap = 'round';
    g.lineWidth = (f.go ? 0.075 : 0.05) * k;
    g.beginPath();
    g.moveTo(X(mix(f.x0, f.x1, q - back)), Y(mix(f.y0, f.y1, q - back)));
    g.lineTo(X(x), Y(y));
    if (s <= l) g.stroke();
    g.globalCompositeOperation = 'lighter';
    spot(blue, x, y, f.go ? 0.42 : 0.28, a * 0.8);
    if (f.how === 'rod' && s > l) spot(blue, f.x1, f.y1, 0.25 + 0.5 * (1 - gone), gone * 0.9); // swallowed
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = a;
    g.fillStyle = f.go ? '#ffffff' : '#cfe8f8';
    g.beginPath();
    g.arc(X(x), Y(y), 0.095 * k, 0, TAU);
    if (s <= l || f.how !== 'rod') g.fill();
  }
  g.restore();
  return [X, Y];
}
