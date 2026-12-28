// ---------------------------------------------------------------------------
// audio.js: everything the ear gets. WebAudio only, no dependency.
//
// One recording (the surf, assets/audio/sea-waves.mp3, see CREDITS.md there);
// everything else is synthesised here. Three families:
//
//   layers   voices that live for the session; their level and pitch follow the
//            snapshot, so what is heard is what the two plants are doing
//   music    a slow pad, a "hearth" tone per plant and sparse bells; the
//            harmony is the state of the plants
//   cues     one-shots fired by events: cue('scram', {pan: -0.6})
//
//   const sound = new Sound();
//   button.onclick = () => sound.init();        // needs a user gesture
//   each frame: sound.update(dt, {active, passive, site, speed, focus});
//
// Everything is inert before init() and safe to call in any order. init() may
// be given any BaseAudioContext instead (an OfflineAudioContext in the tests):
// the module then never suspends, resumes or closes it. All timing comes from
// ctx.currentTime, never from timers, which is what makes that possible.
//
// Cost. The audio thread shares the machine with a heavy 3D page, so every
// continuous voice is ONE looped buffer, computed once (texture, filtering and
// width baked in) and played at a level and a speed; slow movement is worked
// out in update() rather than by oscillators; and a silent voice is unplugged.
//
// The active plant is on the left and the passive plant on the right.
// ---------------------------------------------------------------------------

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
const mix = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, v) => {
  const k = clamp((v - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

const MASTER = 0.8;
const TICK = 0.1; // s between two readings of the snapshot

// Level of each voice at full drive. sound.trim[name] multiplies it (0 mutes one).
const LEVEL = {
  sea: 0.42,
  roar: 0.4,
  wind: 0.09,
  birds: 0.05,
  crickets: 0.045,
  turbine: 0.12,
  pump: 0.05,
  inject: 0.07,
  flow: 0.08,
  brook: 0.12,
  boil: 0.2,
  pool: 0.22,
  steam: 0.12,
  diesel: 0.22,
  fire: 0.2,
  alarm: 0.054,
  pad: 0.1,
  hearth: 0.08,
  bells: 0.026,
};

// The key is G major, and the two turbines hum its root and its fifth, so the
// machinery is part of the chord while it runs and slides out of tune with it
// when it dies. MIDI notes, low to high.
const CHORDS = {
  warm: [
    [43, 50, 59, 62, 69],
    [40, 50, 55, 59, 66],
    [48, 55, 59, 62, 64],
    [38, 50, 57, 62, 66],
  ],
  open: [
    [38, 50, 57, 62, 67],
    [48, 55, 62, 67],
    [45, 52, 62, 67],
  ],
  tense: [
    [40, 47, 54, 57],
    [36, 48, 54, 59],
    [42, 48, 52, 57],
    [45, 52, 60, 66],
  ],
  grim: [
    [33, 40],
    [28, 35, 43],
    [35, 42],
  ],
};
// how each mood is played: seconds between chords, attack, release, brightness, level
const MOOD = {
  warm: { every: 10, a: 3.6, r: 2.0, lp: 1150, v: 1 },
  open: { every: 9, a: 3.2, r: 1.8, lp: 950, v: 0.95 },
  tense: { every: 8, a: 2.6, r: 1.6, lp: 760, v: 1.05 },
  grim: { every: 14, a: 4.6, r: 2.4, lp: 420, v: 1.5 },
};
// a pentatonic scale: no order and no overlap of its notes can sound wrong
const BELLS = [62, 64, 67, 69, 71, 74, 76, 79];
const HEARTH = [
  [55, 59, 62],
  [50, 57, 66],
]; // active: G B D, passive: D A F#
const ALARM = [
  [69, 72],
  [64, 67],
]; // two notes a minor third apart, per side
const PAD_REF = 57; // the note the pad voice is recorded at

function mulberry(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- textures ---------------------------------------------------------------
// Each is a loop with no seam by construction: noise is filtered twice round
// the same circle so its end state is its start state, tones are tuned to whole
// turns of the loop, and events that run off the end continue at the start.

class Loop {
  constructor(ctx, seconds, rate = 24000) {
    this.b = ctx.createBuffer(2, Math.round(rate * seconds), rate);
    this.n = this.b.length;
    this.rate = rate;
    this.seconds = this.n / rate;
    this.ch = [this.b.getChannelData(0), this.b.getChannelData(1)];
  }
  // brown noise: weather, not hiss
  brown(rnd, amp = 1) {
    const pole = Math.exp(-2280 / this.rate),
      w = new Float32Array(this.n);
    for (const d of this.ch) {
      for (let i = 0; i < this.n; i++) w[i] = (rnd() * 2 - 1) * amp;
      let y = 0;
      for (let i = this.n >> 1; i < this.n; i++) y = y * pole + w[i];
      for (let i = 0; i < this.n; i++) d[i] += y = y * pole + w[i];
    }
    return this;
  }
  // a biquad (the usual cookbook one) run round the circle
  filter(type, f, q = 0.7) {
    const w = (TAU * f) / this.rate,
      c = Math.cos(w),
      al = Math.sin(w) / (2 * q),
      a0 = 1 + al;
    const [b0, b1, b2] =
      type === 'lowpass'
        ? [(1 - c) / 2, 1 - c, (1 - c) / 2]
        : type === 'highpass'
          ? [(1 + c) / 2, -1 - c, (1 + c) / 2]
          : [al, 0, -al];
    const B0 = b0 / a0,
      B1 = b1 / a0,
      B2 = b2 / a0,
      A1 = (-2 * c) / a0,
      A2 = (1 - al) / a0;
    for (const d of this.ch) {
      let z1 = 0,
        z2 = 0;
      for (let i = this.n - Math.min(this.n, this.rate); i < this.n; i++) {
        const x = d[i],
          y = B0 * x + z1;
        z1 = B1 * x - A1 * y + z2;
        z2 = B2 * x - A2 * y;
      }
      for (let i = 0; i < this.n; i++) {
        const x = d[i],
          y = B0 * x + z1;
        z1 = B1 * x - A1 * y + z2;
        z2 = B2 * x - A2 * y;
        d[i] = y;
      }
    }
    return this;
  }
  // a slow swell, `turns` whole times round the loop
  swell(turns, depth, phase = 0) {
    this.ch.forEach((d, c) => {
      for (let i = 0; i < this.n; i++) d[i] *= 1 - depth * (0.5 + 0.5 * Math.sin((TAU * turns * i) / this.n + phase + c));
    });
    return this;
  }
  // a steady tone, one frequency per ear so that detuning is heard as width and
  // not as a beat that punches holes in the sound
  tone(fl, fr, amp) {
    [fl, fr].forEach((f, c) => {
      const d = this.ch[c],
        w = (TAU * Math.round(f * this.seconds)) / this.n,
        k = 2 * Math.cos(w);
      let y1 = Math.sin(-w + 1.3 * c),
        y2 = Math.sin(-2 * w + 1.3 * c);
      for (let i = 0; i < this.n; i++) {
        const y = k * y1 - y2;
        y2 = y1;
        y1 = y;
        d[i] += amp * y;
      }
    });
    return this;
  }
  // One damped sine whose pitch drifts: a bubble, a spark, a chirp, a firing.
  grain(at, f, decay, amp, pan, rise = 0, attack = 0.001) {
    const n = Math.min(this.n, Math.round(decay * 6 * this.rate)),
      na = Math.max(1, attack * this.rate);
    const l = amp * Math.cos(((pan + 1) * Math.PI) / 4),
      r = amp * Math.sin(((pan + 1) * Math.PI) / 4);
    const damp = Math.exp(-1 / (decay * this.rate)),
      [L, R] = this.ch;
    let re = 1,
      im = 0,
      c = 1,
      q = 0,
      j = Math.floor(at * this.rate) % this.n;
    for (let i = 0; i < n; i++) {
      if (!(i & 31)) {
        const w = (TAU * f * (1 + (rise * i) / this.rate)) / this.rate;
        c = Math.cos(w) * damp;
        q = Math.sin(w) * damp;
      }
      const t = re * c - im * q;
      im = re * q + im * c;
      re = t;
      const y = i < na ? (im * i) / na : im;
      L[j] += y * l;
      R[j] += y * r;
      if (++j === this.n) j = 0;
    }
  }
  // no DC, and a known loudness, so LEVEL means the same thing for every voice
  done(rms = 0.1) {
    for (const d of this.ch) {
      let dc = 0,
        e = 0;
      for (let i = 0; i < this.n; i++) dc += d[i];
      dc /= this.n;
      for (let i = 0; i < this.n; i++) {
        d[i] -= dc;
        e += d[i] * d[i];
      }
      const k = rms / Math.sqrt(e / this.n || 1);
      for (let i = 0; i < this.n; i++) d[i] *= k;
    }
    return this.b;
  }
}

// Water is bubbles: each rings at a pitch set by its size and rises as it
// nears the surface. Big and slow is a rolling boil, small and quick a brook.
function bubbles(ctx, rnd, { seconds, rate, lo, hi, rings, rise, gust }) {
  const s = new Loop(ctx, seconds),
    count = Math.round(seconds * rate);
  const gusts = Array.from({ length: Math.round(seconds * 2) }, () => rnd() * seconds);
  for (let i = 0; i < count; i++) {
    // surfacing comes in gusts, not evenly
    const at = rnd() < gust ? gusts[Math.floor(rnd() * gusts.length)] + rnd() * rnd() * 0.4 : rnd() * seconds;
    const f = lo * (hi / lo) ** (rnd() ** 1.3);
    s.grain(at, f, rings / f, (0.25 + 0.6 * rnd() ** 2) * (lo / f) ** 0.35, rnd() * 1.6 - 0.8, rise * (0.3 + rnd()), 1.2 / f);
  }
  return s.done();
}

const TEXTURES = {
  noise: (c, r) => new Loop(c, 6).brown(r).done(0.25), // the raw material of the cues
  // the turbine: a deep hum with a chord's worth of overtones; played at its speed
  turbine(c) {
    const s = new Loop(c, 8, 12000);
    [1, 0.8, 0.5, 0.34, 0.2, 0.12, 0.06, 0.03].forEach((a, i) =>
      s.tone(49 * (i + 1) - 0.13 * i, 49 * (i + 1) + 0.13 + 0.13 * i, a),
    );
    return s.done();
  },
  // a pump: a soft whirr and a little moving air
  whirr(c, r) {
    const s = new Loop(c, 6, 12000).brown(r).filter('bandpass', 245, 2.5).done(0.035),
      t = new Loop(c, 6, 12000);
    t.b = s;
    t.ch = [s.getChannelData(0), s.getChannelData(1)];
    [
      [1, 0.12],
      [2, 0.055],
      [3, 0.013],
    ].forEach(([k, a]) => t.tone(98 * k - 0.2, 98 * k + 0.3, a));
    return t.done();
  },
  flow: (c, r) => new Loop(c, 6).brown(r).filter('bandpass', 340, 0.6).filter('lowpass', 1000, 0.5).done(),
  pad(c) {
    const s = new Loop(c, 6),
      f = hz(PAD_REF);
    [1, 0.34, 0.2, 0.08, 0.04, 0.02].forEach((a, i) => s.tone(f * (i + 1) * 0.9972, f * (i + 1) * 1.0028, a));
    return s.done();
  },
  hearth0: (c) => hearth(c, 0),
  hearth1: (c) => hearth(c, 1),
  wind: (c, r) => new Loop(c, 9, 12000).brown(r).filter('bandpass', 270, 0.8).swell(1, 0.6).swell(2, 0.3, 2).done(),
  roar: (c, r) => new Loop(c, 7, 12000).brown(r).filter('lowpass', 260, 0.6).swell(1, 0.4).done(),
  // steam through a relief valve: a breath, bounded well below the hiss
  steam: (c, r) =>
    new Loop(c, 5)
      .brown(r)
      .filter('highpass', 520, 0.6)
      .filter('lowpass', 1700, 0.5)
      .filter('lowpass', 2600, 0.5)
      .swell(2, 0.4)
      .done(),
  boil: (c, r) => bubbles(c, r, { seconds: 7, rate: 115, lo: 170, hi: 900, rings: 5, rise: 5, gust: 0.4 }),
  pool: (c, r) => bubbles(c, r, { seconds: 9, rate: 60, lo: 85, hi: 420, rings: 5, rise: 4, gust: 0.6 }),
  brook: (c, r) => bubbles(c, r, { seconds: 8, rate: 120, lo: 380, hi: 1900, rings: 7, rise: 6, gust: 0.25 }),
  fire: (c, r) =>
    crackle(new Loop(c, 7).brown(r, 0.05).filter('lowpass', 330, 0.6).swell(9, 0.4).swell(13, 0.35, 1), r)
      .filter('lowpass', 3600, 0.5)
      .done(0.05),
  // Sixteen firings of a big slow engine, no two alike.
  diesel(c, r) {
    const n = 16,
      gap = 0.086,
      s = new Loop(c, n * gap);
    for (let i = 0; i < n; i++) {
      const at = i * gap + r() * 0.004,
        a = (i % 4 ? 0.75 : 1) * (0.85 + r() * 0.3),
        pan = r() * 0.5 - 0.25;
      s.grain(at, 64, 0.04, a, pan, -3, 0.004);
      s.grain(at, 118, 0.028, a * 0.75, pan, -2, 0.003);
      s.grain(at + 0.003, 236, 0.016, a * 0.55, -pan, 0, 0.002);
      s.grain(at + 0.02, 410 + r() * 90, 0.009, a * 0.26, -pan, 0, 0.002);
      s.grain(at + 0.043, 760 + r() * 240, 0.004, a * 0.06, r() - 0.5, 0, 0.001);
    }
    return s.done();
  },
  // Four crickets at their own tempo and place, low for a cricket, so soft.
  crickets(c, r) {
    const s = new Loop(c, 11);
    [
      [2750, 17, -0.8, 1],
      [3050, 14, 0.7, 0.8],
      [2900, 19, 0.2, 0.45],
      [3250, 12, -0.3, 0.35],
    ].forEach(([f, n, pan, a]) => {
      for (let i = 0; i < n; i++) {
        if (r() < 0.12) continue;
        const at = ((i + r() * 0.12) * 11) / n;
        for (let k = 0; k < 4; k++) s.grain(at + k * 0.034, f, 0.007, a * (0.6 + 0.13 * k), pan, 0, 0.007);
      }
    });
    return s.done();
  },
  // heavy steel landing on steel, dead at once (a one-shot; the loop is unused)
  thunk(c, r) {
    const s = new Loop(c, 0.6),
      [L, R] = s.ch;
    s.brown(r).filter('lowpass', 700, 0.5);
    for (let i = 0; i < s.n; i++) {
      const k = 0.05 * Math.exp(-i / (0.013 * s.rate)) * Math.min(1, i / 40);
      L[i] *= k;
      R[i] *= k;
    }
    for (const [f, d, a, rise] of [
      [128, 0.05, 1, -5],
      [52, 0.07, 0.6, -0.5],
      [187, 0.043, 0.5, 0],
      [313, 0.032, 0.36, 0],
      [482, 0.023, 0.26, 0],
      [771, 0.013, 0.17, 0],
    ])
      s.grain(0, f, d, a * 1.3, 0, rise, 0.002);
    return s.b;
  },
};

function crackle(s, rnd) {
  const spits = Array.from({ length: 13 }, () => rnd() * s.seconds);
  for (let i = 0; i < 260; i++) {
    const at = rnd() < 0.6 ? rnd() * s.seconds : spits[Math.floor(rnd() * 13)] + rnd() * 0.16;
    s.grain(at, 500 * 4.4 ** rnd(), 0.0012 + rnd() * 0.005, 0.12 + 0.55 * rnd() ** 4, rnd() * 1.4 - 0.7, 0, 0.0006);
  }
  return s;
}

// the tone that says "this one is fine"
function hearth(c, side) {
  const s = new Loop(c, 6);
  HEARTH[side].forEach((m, i) =>
    [1, 0.34, 0.16, 0.05].forEach((a, k) => s.tone(hz(m) * (k + 1) * 0.9977, hz(m) * (k + 1) * 1.0023, a * [0.6, 0.45, 0.3][i])),
  );
  return s.done();
}

// a room: two decorrelated tails that lose their treble as they fade
function makeRoom(ctx, rnd, seconds = 1.9) {
  const n = Math.round(ctx.sampleRate * seconds),
    b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    let y = 0,
      z = 0,
      k = 0,
      e = 0;
    for (let i = 0; i < n; i++) {
      if (!(i & 63)) {
        const t = i / n;
        k = 0.32 * (1 - t) ** 2 + 0.03;
        e = (Math.min(1, i / (0.012 * ctx.sampleRate)) * Math.exp(-4 * t) * (1 - t)) / Math.sqrt(k);
      }
      y += k * (rnd() * 2 - 1 - y);
      z += k * (y - z);
      d[i] = z * e;
    }
  }
  return b;
}

// Aim a parameter at a value, and say nothing when it is already going there.
function aim(param, v, t, tau) {
  const last = param.aimed;
  if (last !== undefined && Math.abs(v - last) <= 0.006 * Math.max(Math.abs(v), Math.abs(last))) return;
  param.aimed = v;
  param.setTargetAtTime(v, t, tau);
}

// ---- a continuous voice: one loop, one level, one speed ----------------------
class Layer {
  // breath: [period in seconds, depth] of its slow swell
  constructor(snd, name, out, { tex = name, tau = 0.35, pitch = 1, breath = [0, 0] } = {}) {
    this.snd = snd;
    this.name = name;
    this.out = out;
    this.tau = tau;
    this.pitch = pitch;
    this.breath = breath;
    this.g = snd._gain(0);
    this.src = null;
    if (tex) {
      this.src = snd._loop(tex, pitch);
      this.src.connect(this.g);
    }
    this.on = false;
    this.offAt = 0;
    this.phase = snd._rnd() * TAU;
  }
  set(drive, t, turn) {
    const [period, depth] = this.breath;
    let v = clamp(num(drive), 0, 2) * LEVEL[this.name] * num(this.snd.trim[this.name], 1);
    if (depth)
      v *=
        1 -
        depth *
          (0.5 + 0.3 * Math.sin((TAU * t) / period + this.phase) + 0.2 * Math.sin(((TAU * t) / period) * 2.37 + this.phase));
    if (v > 1e-5) {
      if (!this.on) {
        this.g.connect(this.out);
        this.on = true;
      }
      this.offAt = 0;
    } else if (this.on) {
      // unplugged once it has faded out
      if (!this.offAt) this.offAt = t + this.tau * 9;
      else if (t > this.offAt) {
        this.g.disconnect();
        this.on = false;
      }
    }
    aim(this.g.gain, v, t, this.tau);
    if (turn !== undefined && this.on) aim(this.src.playbackRate, this.pitch * turn, t, 0.25);
  }
}

export class Sound {
  constructor({ seed = (Math.random() * 2 ** 31) | 0, assets = new URL('../assets/audio/', import.meta.url).href } = {}) {
    this.ctx = null;
    this.trim = {};
    this._muted = false;
    this._assets = assets;
    this._rnd = mulberry(seed);
  }

  get muted() {
    return this._muted;
  }

  // Resolves once the surf is loaded; everything else sounds at once.
  init(context) {
    if (this.ctx) {
      this._power();
      return this._loaded;
    }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!context && !AC) return Promise.resolve();
    this._own = !context;
    // an ambience beside a heavy 3D page: a steadier buffer beats a few
    // milliseconds of latency
    const ctx = (this.ctx = context || new AC({ latencyHint: 'balanced' }));
    this._born = performance.now();
    this._woken = false;
    this._build(ctx);
    if (this._own && globalThis.document) {
      this._onVisible = () => this._power();
      document.addEventListener('visibilitychange', this._onVisible);
    }
    this._power();
    return (this._loaded = this._loadSea(ctx));
  }

  setMuted(b) {
    this._muted = !!b;
    this._power();
    return this._muted;
  }

  dispose() {
    const ctx = this.ctx;
    if (!ctx) return;
    clearTimeout(this._sleep);
    if (this._onVisible) document.removeEventListener('visibilitychange', this._onVisible);
    this.master.disconnect();
    for (const s of this._sources) {
      try {
        s.stop();
      } catch {
        /* never started */
      }
    }
    if (this._own) ctx.close().catch(() => {});
    this.ctx = null;
  }

  // Muted, or in a tab nobody is looking at: fade out, then stop the audio
  // thread altogether.
  _power() {
    const ctx = this.ctx;
    if (!ctx) return;
    const run = !this._muted && !(this._own && globalThis.document && document.hidden);
    clearTimeout(this._sleep);
    this.master.gain.setTargetAtTime(run ? MASTER : 0, ctx.currentTime, run ? (this._woken ? 0.12 : 1) : 0.05);
    if (!this._own) return;
    if (run) {
      this._woken = true;
      ctx.resume().catch(() => {});
    } // always: a suspend may still be on its way
    else
      this._sleep = setTimeout(() => {
        if (this.ctx === ctx) ctx.suspend().catch(() => {});
      }, 450);
  }

  // ---- the graph ----------------------------------------------------------
  //   layers, music, birds -> duck --+-> compressor -> soft ceiling -> master -> out
  //      bells, birds, alarm -> echo +
  //   cues --------------------------+
  //      cues -> room ---------------+
  // The room is a convolver, the dearest node here, so only the cues use it and
  // it sleeps between them; the ambience has two crossed echoes instead.
  _build(ctx) {
    this._sources = [];
    this._tex = {};
    this._waiting = Object.fromEntries(Object.keys(TEXTURES).map((k) => [k, []]));

    this.master = this._gain(0);
    const ceiling = ctx.createWaveShaper(),
      curve = new Float32Array(2049);
    for (let i = 0; i < curve.length; i++) {
      // straight to 0.7, then bends to 0.95
      const x = i / 1024 - 1,
        a = Math.abs(x);
      curve[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.25 * Math.tanh((a - 0.7) / 0.25));
    }
    ceiling.curve = curve;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 12;
    comp.ratio.value = 6;
    comp.attack.value = 0.004;
    comp.release.value = 0.3;
    const sub = this._filter('highpass', 26, 0.7); // no DC, no travel the ear cannot use
    const bus = (this._bus = this._gain(0.8));
    bus.connect(sub).connect(comp).connect(ceiling).connect(this.master).connect(ctx.destination);

    this._duck = this._gain(1);
    this._under = this._gain(1); // the ambience sits under the narrator
    this._duck.connect(this._under).connect(bus);
    this._cues = this._gain(1);
    this._cues.connect(bus);
    this._send = this._gain(1);
    const room = ctx.createConvolver();
    room.buffer = makeRoom(ctx, this._rnd);
    this._send.connect(room).connect(this._gain(0.9)).connect(bus);
    this._echo = this._makeEcho(this._duck);

    this._hum = ctx.createPeriodicWave(new Float32Array(9), new Float32Array([0, 1, 0.8, 0.5, 0.34, 0.2, 0.12, 0.06, 0.03]));
    this._soft = ctx.createPeriodicWave(new Float32Array(7), new Float32Array([0, 1, 0.34, 0.2, 0.08, 0.04, 0.02]));
    this._reed = ctx.createPeriodicWave(new Float32Array(6), new Float32Array([0, 1, 0.1, 0.3, 0.04, 0.12]));
    this._swell = Float32Array.from({ length: 65 }, (_, i) => Math.sin((Math.PI * i) / 64) ** 2);

    // outside
    const air = (this._air = this._gain(1));
    air.connect(this._duck);
    this._sea = new Layer(this, 'sea', air, { tex: null, tau: 1.2 });
    this._roar = new Layer(this, 'roar', air, { tau: 0.6 });
    this._wind = new Layer(this, 'wind', air, { tau: 1.5, breath: [19, 0.5] });
    this._crickets = new Layer(this, 'crickets', air, { tau: 1.2 });
    this._birds = this._gain(0);
    this._birds.connect(air);
    this._birds.connect(this._gain(0.5)).connect(this._echo);

    this._plants = [0, 1].map((side) => this._plant(side));

    // music
    this._padPan = this._panner(0);
    this._padTone = this._filter('lowpass', 1000, 0.4);
    this._padTone.connect(this._padPan).connect(this._duck);

    this._at = -1;
    this._mood = this._chord = null;
    this._nextChord = this._nextBell = this._nextBird = this._chordAt = 0;
    this._lastBell = 3;
    this._lastCue = {};
  }

  _gain(v) {
    const g = this.ctx.createGain();
    g.gain.value = v;
    return g;
  }
  _filter(type, f, q = 0.7) {
    const b = this.ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    // new coefficients once a block, not once a sample
    try {
      b.frequency.automationRate = 'k-rate';
    } catch {
      /* older browser: same sound, more work */
    }
    return b;
  }
  _panner(p) {
    const n = this.ctx.createStereoPanner();
    n.pan.value = clamp(p, -1, 1);
    return n;
  }
  _osc(wave, f, detune = 0) {
    const o = this.ctx.createOscillator();
    if (typeof wave === 'string') o.type = wave;
    else o.setPeriodicWave(wave);
    o.frequency.value = f;
    o.detune.value = detune;
    return o;
  }

  // The textures take some milliseconds each to compute, so after the start
  // they are made one per tick; whatever needs one sooner makes it itself.
  _texture(name) {
    if (!this._tex[name]) {
      this._tex[name] = TEXTURES[name](this.ctx, this._rnd);
      for (const s of this._waiting[name]) this._startLoop(s, name);
      delete this._waiting[name];
    }
    return this._tex[name];
  }
  _loop(name, rate = 1) {
    const s = this.ctx.createBufferSource();
    s.loop = true;
    s.playbackRate.value = rate;
    this._sources.push(s);
    if (this._tex[name]) this._startLoop(s, name);
    else this._waiting[name].push(s);
    return s;
  }
  _startLoop(s, name) {
    s.buffer = this._tex[name];
    s.start(0, this._rnd() * s.buffer.duration);
  }

  // two delays that feed each other: distance, for almost nothing
  _makeEcho(out) {
    const ctx = this.ctx,
      into = this._gain(1),
      join = ctx.createChannelMerger(2);
    const [a, b] = [0.31, 0.47].map((s) => {
      const d = ctx.createDelay(1);
      d.delayTime.value = s;
      return d;
    });
    const dull = this._filter('lowpass', 1500, 0.5);
    into.channelCount = 1;
    into.channelCountMode = 'explicit';
    into.connect(a);
    a.connect(dull).connect(b);
    b.connect(this._gain(0.42)).connect(a);
    a.connect(join, 0, 0);
    b.connect(join, 0, 1);
    join.connect(this._gain(0.6)).connect(out);
    return into;
  }

  _plant(side) {
    const p = { side, out: this._gain(1), pan: this._panner(side ? 0.5 : -0.5), badAt: 0, alarmAt: 0, alarmNext: 0, okAt: -9 };
    p.out.connect(p.pan).connect(this._duck);
    const layer = (name, o) => {
      p[name] = new Layer(this, name, p.out, o);
    };
    layer('turbine', { tau: 0.4, pitch: side ? 1.4983 : 1, breath: [11, 0.2] });
    layer('pump', { tex: 'whirr', tau: 0.4, pitch: side ? 1.4983 : 1 });
    layer('inject', { tex: 'whirr', tau: 0.4, pitch: side ? 2.2449 : 2 });
    layer('flow', { tau: 0.5, pitch: side ? 1.04 : 0.96, breath: [6, 0.25] });
    layer('brook', { tau: 0.7, pitch: side ? 0.94 : 1.06, breath: [8, 0.3] });
    layer('boil', { tau: 0.6, pitch: side ? 1 : 0.93, breath: [5, 0.3] });
    layer('pool', { tau: 0.9, pitch: side ? 1 : 0.94, breath: [8.3, 0.35] });
    layer('steam', { tau: 0.5, breath: [3.2, 0.4] });
    layer('diesel', { tau: 0.7 });
    layer('fire', { tau: 0.8 });
    const place = this._panner(side ? 0.6 : -0.6);
    place.connect(this._duck);
    p.hearth = new Layer(this, 'hearth', place, { tex: 'hearth' + side, tau: 1.8, breath: [17 + 3 * side, 0.4] });
    return p;
  }

  // The recording, looped. It ships already softened (see CREDITS.md). Its tail
  // is folded into its head on the decoded samples with an equal-power
  // crossfade (two stretches of surf add in power, not in amplitude), and the
  // loop starts after the head: no seam.
  async _loadSea(ctx) {
    try {
      const res = await fetch(new URL('sea-waves.mp3', this._assets));
      if (!res.ok) return;
      const buf = await ctx.decodeAudioData(await res.arrayBuffer());
      if (this.ctx !== ctx) return;
      const fade = Math.min(Math.round(3 * buf.sampleRate), Math.floor(buf.length / 3)),
        tail = buf.length - fade;
      for (let ch = 0; ch < buf.numberOfChannels; ch++) {
        const d = buf.getChannelData(ch);
        for (let i = 0; i < fade; i++) {
          const k = ((i / fade) * Math.PI) / 2;
          d[tail + i] = d[tail + i] * Math.cos(k) + d[i] * Math.sin(k);
        }
      }
      const s = ctx.createBufferSource();
      s.buffer = buf;
      s.loop = true;
      s.loopStart = fade / buf.sampleRate;
      s.loopEnd = buf.duration;
      s.connect(this._sea.g);
      s.start(ctx.currentTime, s.loopStart);
      this._sources.push(s);
      this._seaOn = true;
    } catch {
      /* no recording, no sea: a synthesiser does not make surf */
    }
  }

  // ---- every frame --------------------------------------------------------
  update(dt, state) {
    const ctx = this.ctx;
    if (!ctx || this._muted) return;
    const t = ctx.currentTime;
    if (t - this._at < TICK * 0.98 && t >= this._at) return;
    this._at = t;
    for (const name in this._waiting) {
      this._texture(name);
      break;
    }
    const s = state || {},
      active = s.active || {},
      passive = s.passive || {},
      site = s.site || {};
    const focus = clamp(num(s.focus), -1, 1),
      near = Math.abs(focus);
    const ill = [illness(active), illness(passive)],
      worst = Math.max(ill[0], ill[1]);

    // ---- outside
    const day = num(site.day, 0.55),
      sun = smooth(-0.2, 0.3, -Math.cos(day * TAU));
    const surge = clamp(num(site.sea) / 10);
    aim(this._air.gain, 1 - 0.4 * near, t, 0.6);
    this._sea.set(this._seaOn ? 0.85 + 1.1 * surge : 0, t);
    this._roar.set(surge ** 0.8, t);
    this._wind.set(0.45 + 0.55 * sun, t);
    this._crickets.set((1 - sun) * (1 - 0.8 * surge), t);
    // birds leave a place that shakes, floods or burns
    const song = sun * (1 - smooth(0.5, 1, worst)) * (1 - surge) * (1 - clamp(num(site.quake) * 3));
    aim(this._birds.gain, LEVEL.birds * num(this.trim.birds, 1), t, 0.5);
    if (t > this._nextBird) {
      if (this._nextBird && song > 0.05 && this._rnd() < song) this._bird(t + 0.05);
      this._nextBird = t + 1.2 + this._rnd() * 4.2;
    }

    // ---- the plants. Paused, the machines step back and the place stays.
    const still = s.speed === 0 ? 0.4 : 1;
    this._plants.forEach((p, i) => {
      const plant = i ? passive : active,
        toward = i ? focus : -focus;
      const hear = (toward >= 0 ? 1 + 0.5 * toward : 1 + 0.72 * toward) * still;
      aim(p.out.gain, hear, t, 0.4);
      aim(p.pan.pan, (i ? 1 : -1) * mix(0.5, toward > 0 ? 0.15 : 0.75, near), t, 0.4);
      this._machines(p, plant, t);
      this._alarm(p, plant, t, hear);
    });

    this._harmony(t, ill, worst);
  }

  _machines(p, s, t) {
    const q = (k) => clamp(num(s[k])),
      n = q('nTurbine'),
      np = q('nPrimary'),
      ni = q('nInject');
    // a machine's pitch IS its speed
    p.turbine.set(n ** 1.2, t, Math.max(0.12, n));
    p.pump.set(np ** 1.3, t, Math.max(0.15, np));
    p.inject.set(ni ** 1.3, t, Math.max(0.15, ni));
    p.flow.set(0.5 * q('qPrimary') + 0.25 * Math.max(q('qFeed'), q('qSea')) + 0.5 * q('qInject') + q('qBreak'), t);
    p.brook.set(Math.max(q('qPool'), q('qDrain'), 0.6 * q('qFilm')) + 0.7 * q('qBreak'), t);
    const b = q('boil'),
      d = q('diesel');
    p.boil.set(b ** 0.8, t, 0.8 + 0.3 * b);
    p.pool.set(q('poolBoil') ** 0.8, t);
    p.steam.set(Math.max(q('qRelief'), 0.7 * q('qVent')), t);
    p.diesel.set(d, t, d > 0.5 ? 1 : 0.45);
    p.fire.set(q('fire') ** 0.7, t);
  }

  // Two soft reed notes. Clear for four seconds, then it has been heard and
  // steps back; it never has to be shouted over. A core that is gone has no
  // alarm left to give.
  _alarm(p, s, t, hear) {
    if (s.tone !== 'bad') {
      if (p.alarmAt) {
        p.okAt = t;
        p.alarmAt = 0;
      }
      p.badAt = 0;
      return;
    }
    if (!p.badAt) p.badAt = t;
    if (!p.alarmAt) {
      if (t - p.badAt < 0.25) return; // a flicker is not an alarm
      p.alarmAt = t - (t - p.okAt < 3 ? 5 : 0); // back within moments: already known
      p.alarmNext = t + 0.05;
    }
    if (t < p.alarmNext) return;
    const age = t - p.alarmAt,
      fresh = age < 4.2,
      late = age > 14;
    const v = LEVEL.alarm * num(this.trim.alarm, 1) * Math.min(1, hear) * (fresh ? 1 : late ? 0.13 : 0.36);
    if (v > 1e-5) {
      const out = this._out(p.side ? 0.6 : -0.6, 1, 0.3, this._duck, this._echo);
      ALARM[p.side].forEach((m, i) =>
        this._tone(out, t + 0.02 + i * 0.3, { wave: this._reed, f: hz(m), v, a: 0.025, hold: 0.2, d: 0.42, lp: 1500 }),
      );
    }
    p.alarmNext = t + (fresh ? 1.35 : late ? 7 : 2.7);
  }

  // ---- the music ----------------------------------------------------------
  _harmony(t, ill, worst) {
    const mood = worst > 0.9 ? 'grim' : worst > 0.6 ? 'tense' : worst > 0.3 ? 'open' : 'warm';
    if (mood !== this._mood) {
      if (this._mood) this._nextChord = Math.min(this._nextChord, Math.max(t + 0.4, this._chordAt + 2.5));
      this._mood = mood;
    }
    // trouble is heard on the side it is on; the side that is fine keeps its tone
    aim(this._padPan.pan, clamp(ill[1] - ill[0], -1, 1) * 0.55, t, 1.2);
    aim(this._padTone.frequency, MOOD[mood].lp, t, 1.5);
    this._plants.forEach((p, i) => p.hearth.set(ill[i] < 0.3 ? 0.35 + 0.75 * smooth(0.3, 0.7, ill[1 - i]) : 0, t));
    if (t >= this._nextChord) this._playChord(t + 0.03, mood);

    if (t >= this._nextBell) {
      const calm = [ill[0] < 0.3, ill[1] < 0.3],
        both = calm[0] && calm[1];
      if (this._nextBell && (calm[0] || calm[1])) {
        this._lastBell = clamp(this._lastBell + Math.round((this._rnd() - 0.5) * 5), 0, BELLS.length - 1);
        const pan = both ? this._rnd() * 0.8 - 0.4 : calm[1] ? 0.55 : -0.55;
        this._bell(
          this._out(pan, LEVEL.bells * num(this.trim.bells, 1) * (both ? 1 : 0.7), 0.7, this._duck, this._echo),
          t + 0.03,
          hz(BELLS[this._lastBell] - (mood === 'grim' ? 12 : 0)),
          5.5,
        );
      }
      this._nextBell = t + (both ? 3.5 : 6) + this._rnd() * (both ? 5 : 8);
    }
  }

  _playChord(t, mood) {
    const m = MOOD[mood],
      set = CHORDS[mood];
    this._step = this._chordMood === mood ? (this._step + (this._rnd() < 0.8 ? 1 : 2)) % set.length : 0;
    this._chordMood = mood;
    this._chordAt = t;
    this._nextChord = t + m.every + this._rnd() * 2;
    if (this._chord) {
      // the last chord leaves as the new one arrives
      this._chord.g.gain.setTargetAtTime(0, t, m.r);
      for (const s of this._chord.notes) s.stop(t + m.r * 7);
    }
    const g = this._gain(0),
      voice = this._texture('pad');
    g.gain.setTargetAtTime(LEVEL.pad * m.v * num(this.trim.pad, 1), t, m.a / 3);
    g.connect(this._padTone);
    const notes = set[this._step].map((n, i) => {
      const s = this.ctx.createBufferSource(),
        rate = hz(n) / hz(PAD_REF);
      s.buffer = voice;
      s.loop = true;
      s.playbackRate.value = rate;
      if (mood === 'grim') {
        // after a meltdown the notes sag as they sound
        s.playbackRate.setValueAtTime(rate, t);
        s.playbackRate.linearRampToValueAtTime(rate * 0.984, t + m.every);
      }
      s.connect(this._gain((i ? 0.62 : 0.9) / (1 + i * 0.16))).connect(g);
      s.start(t, this._rnd() * voice.duration);
      return s;
    });
    this._chord = { g, notes };
  }

  // half a second to arrive and six to leave: nothing to flinch at
  _bell(out, t, f, d) {
    this._tone(out, t, { f, v: 1, a: 0.35, d });
    this._tone(out, t, { f: f * 2.005, v: 0.16, a: 0.2, d: d * 0.6 });
    this._tone(out, t, { f: f * 3.01, v: 0.04, a: 0.1, d: d * 0.35 });
  }

  // A few far-off phrases: a dove, a slow whistler, a two-note call, a warble.
  _bird(t) {
    const r = this._rnd,
      kind = r();
    const pan = this._panner(r() * 1.7 - 0.85),
      g = this._gain(0),
      far = this._gain(0.35 + 0.65 * r());
    const o = this._osc('sine', 1000),
      notes = []; // [from, to, seconds, gap, level]
    if (kind < 0.25) {
      for (const [f, d, gap] of [
        [440, 0.3, 0.12],
        [520, 0.5, 0.1],
        [450, 0.42, 0.3],
        [445, 0.42, 0],
      ])
        notes.push([f * 0.94, f, d, gap, 0.6]);
    } else if (kind < 0.55) {
      const b = 1700 + r() * 500;
      for (let i = 0; i < 3 + r() * 3; i++) {
        const f = b * [1, 1.125, 1.26, 1.5][Math.floor(r() * 4)];
        notes.push([f, f * (0.94 + r() * 0.14), 0.13 + r() * 0.16, 0.05 + r() * 0.12, 0.7]);
      }
    } else if (kind < 0.8) {
      const b = 2300 + r() * 500,
        n = 3 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) notes.push([b * 1.25, b * 1.2, 0.09, 0.02, 0.55], [b, b * 0.96, 0.11, 0.09, 0.6]);
    } else {
      const b = 2100 + r() * 600;
      for (let i = 0; i < 7 + r() * 6; i++)
        notes.push([b * (0.9 + r() * 0.5), b * (0.9 + r() * 0.5), 0.045 + r() * 0.05, 0.015 + r() * 0.03, 0.5]);
    }
    let at = t;
    g.gain.setValueAtTime(0, t);
    for (const [f0, f1, d, gap, v] of notes) {
      o.frequency.setValueAtTime(f0, at);
      o.frequency.exponentialRampToValueAtTime(f1, at + d);
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(v, at + d * 0.35);
      g.gain.linearRampToValueAtTime(0, at + d);
      at += d + gap;
    }
    o.connect(g).connect(far).connect(pan).connect(this._birds);
    o.start(t);
    o.stop(at + 0.05);
  }

  // ---- building blocks of the cues ----------------------------------------
  // where a sound goes: panned, with a share of it sent to the room
  _out(pan = 0, gain = 1, wet = 0.3, bus = this._cues, far = this._send) {
    const g = this._gain(gain),
      p = this._panner(pan);
    g.connect(p).connect(bus);
    if (wet) p.connect(this._gain(wet)).connect(far);
    return g;
  }

  // up in a, held, then an exponential fall that is 60 dB down at d
  _env(param, t, { v, a = 0.004, hold = 0, d }) {
    param.setValueAtTime(0, t);
    param.linearRampToValueAtTime(v, t + a);
    if (hold) param.setValueAtTime(v, t + a + hold);
    param.exponentialRampToValueAtTime(v * 0.001, t + Math.max(d, a + hold + 0.01));
    param.linearRampToValueAtTime(0, t + Math.max(d, a + hold + 0.01) + 0.01);
  }

  _tone(out, t, o) {
    const n = this._osc(o.wave || 'sine', o.f),
      g = this._gain(0),
      end = t + o.d + 0.05;
    if (o.to) {
      n.frequency.setValueAtTime(o.f, t);
      n.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide || o.d));
    }
    this._env(g.gain, t, o);
    let x = n;
    if (o.lp) x = x.connect(this._filter('lowpass', o.lp, 0.5));
    x.connect(g).connect(out);
    n.start(t);
    n.stop(end);
    return n;
  }

  // a texture through a moving filter. `path` is [[seconds, Hz], ...];
  // swell: a rise and fall over d instead of an attack and a decay
  _wash(out, t, { tex = 'noise', type = 'bandpass', path, q = 0.8, v, d, a, hold, swell, rate = 1, lp }) {
    const s = this.ctx.createBufferSource(),
      f = this._filter(type, path[0][1], q),
      g = this._gain(0);
    s.buffer = this._texture(tex);
    s.loop = true;
    s.playbackRate.value = rate;
    f.frequency.setValueAtTime(path[0][1], t);
    for (const [at, hzTo] of path.slice(1)) f.frequency.exponentialRampToValueAtTime(hzTo, t + at);
    if (swell)
      g.gain.setValueCurveAtTime(
        this._swell.map((x) => x * v),
        t,
        d,
      );
    else this._env(g.gain, t, { v, d, a, hold });
    let x = s.connect(f);
    if (lp) x = x.connect(this._filter('lowpass', lp, 0.5));
    x.connect(g).connect(out);
    s.start(t, this._rnd() * (s.buffer.duration - 0.1));
    s.stop(t + d + 0.05);
    return g;
  }

  // struck metal: partials [Hz, seconds, level]
  _strike(out, t, v, partials, a = 0.002) {
    for (const [f, d, k] of partials) this._tone(out, t, { f, d, v: v * k, a });
  }

  // size 1 is a control rod bank landing; larger is lower and longer
  _thunk(out, t, v, size = 1) {
    const s = this.ctx.createBufferSource(),
      g = this._gain(v);
    s.buffer = this._texture('thunk');
    s.playbackRate.value = 1 / size;
    s.connect(g).connect(out);
    s.start(t);
  }

  /** Someone is speaking: everything else steps back. */
  talk(b) {
    if (!this.ctx || b === this._talks) return;
    this._talks = b;
    const t = this.ctx.currentTime;
    this._under.gain.setTargetAtTime(b ? 0.4 : 1, t, b ? 0.18 : 0.7);
    this._cues.gain.setTargetAtTime(b ? 0.6 : 1, t, b ? 0.18 : 0.7);
  }

  // the ambience makes room for something large
  _hush(t, to, hold, back) {
    this._duck.gain.setTargetAtTime(to, t, 0.06);
    this._duck.gain.setTargetAtTime(1, t + hold, back);
  }

  cue(name, options) {
    const make = Object.hasOwn(CUES, name) && CUES[name],
      ctx = this.ctx,
      { pan, gain } = options || {};
    if (!ctx || this._muted || !make) return;
    // a stopped clock would save every cue up and play them all at once
    if (this._own && ctx.state !== 'running' && performance.now() - this._born > 1500) return;
    const t = ctx.currentTime + 0.01;
    if (t - (this._lastCue[name] ?? -9) < 0.08) return; // the same thing twice in one frame
    this._lastCue[name] = t;
    make(this, t, clamp(num(pan), -1, 1), clamp(num(gain, 1), 0, 2));
  }
}

// 0 fine, 0.4 being watched, 0.75 in trouble, 1 lost
function illness(s) {
  if (s.tone === 'dead' || num(s.melt) > 0.4 || num(s.breach) > 0.5) return 1;
  return s.tone === 'bad' ? 0.75 : s.tone === 'watch' ? 0.4 : 0;
}

// ---- the cues ---------------------------------------------------------------
// (s, t, pan, gain): s is the Sound, t the start time
const CUES = {
  // the world sliced open: a blade of air crossing, then the cut face ringing
  cut(s, t, pan, gain) {
    const o = s._out(pan, gain, 0.5);
    s._wash(o, t, {
      path: [
        [0, 90],
        [0.55, 620],
        [1.25, 110],
      ],
      q: 0.9,
      v: 1.1,
      d: 1.25,
      swell: true,
    });
    s._wash(o, t + 0.12, {
      path: [
        [0, 700],
        [0.5, 2300],
        [0.8, 1500],
      ],
      q: 2.2,
      v: 0.36,
      d: 0.8,
      swell: true,
    });
    s._tone(o, t, { f: 44, to: 74, glide: 0.55, d: 1.7, v: 0.2, a: 0.45 });
    s._strike(
      o,
      t + 0.56,
      0.2,
      [
        [587, 4.2, 1],
        [884, 3.4, 0.7],
        [1318, 2.5, 0.5],
        [1893, 1.7, 0.3],
        [2637, 1, 0.16],
      ],
      0.012,
    );
    s._strike(
      o,
      t + 0.56,
      0.09,
      [
        [590.5, 4, 1],
        [889, 3.2, 0.7],
      ],
      0.012,
    );
  },
  // the rods let go, slide, and land one bank after another
  scram(s, t, pan, gain) {
    const o = s._out(pan, gain, 0.4);
    s._strike(o, t, 0.12, [
      [640, 0.08, 1],
      [1130, 0.05, 0.6],
    ]);
    s._wash(o, t + 0.03, {
      path: [
        [0, 900],
        [0.42, 260],
      ],
      q: 1.2,
      v: 0.42,
      d: 0.5,
      swell: true,
    });
    [
      [0.3, 0.34, 0.8],
      [0.39, 0.42, 0.9],
      [0.46, 0.36, 0.85],
      [0.58, 0.72, 1.15],
    ].forEach(([at, v, size]) => s._thunk(o, t + at, v, size));
    s._tone(o, t + 0.58, { f: 58, to: 40, d: 1.5, v: 0.3, a: 0.01 });
  },
  // the lights go out bank by bank while everything that turned runs down
  powerdown(s, t, pan, gain) {
    const o = s._out(pan, gain, 0.45),
      lp = s._filter('lowpass', 1100, 0.6);
    lp.frequency.setValueAtTime(1100, t);
    lp.frequency.exponentialRampToValueAtTime(90, t + 4);
    lp.connect(o);
    for (const [f, v] of [
      [196, 0.17],
      [197.4, 0.17],
      [98, 0.24],
      [293.7, 0.08],
    ])
      s._tone(lp, t, { wave: s._hum, f, to: f * 0.13, glide: 4.4, d: 6.6, v: v * 0.45, a: 0.05, hold: 1.6 });
    s._wash(o, t, {
      path: [
        [0, 520],
        [4, 90],
      ],
      q: 0.8,
      v: 0.18,
      d: 4.2,
      a: 0.1,
      hold: 0.8,
    });
    [0, 0.42, 0.78, 1.3].forEach((at, i) =>
      s._thunk(s._out(pan + [-0.3, 0.3, -0.1, 0.1][i], gain, 0.6), t + at, 0.24 - i * 0.03, 0.7 + i * 0.1),
    );
  },
  // the starter labours, one cylinder catches, then all of them
  dieselstart(s, t, pan, gain) {
    const o = s._out(pan, gain * 0.62, 0.25),
      src = s.ctx.createBufferSource(),
      g = s._gain(0),
      r = src.playbackRate;
    src.buffer = s._texture('diesel');
    src.loop = true;
    r.setValueAtTime(0.28, t);
    r.linearRampToValueAtTime(0.42, t + 1.1);
    r.linearRampToValueAtTime(1.12, t + 2.2);
    r.linearRampToValueAtTime(1, t + 3);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.3, t + 0.05);
    g.gain.setValueAtTime(0.3, t + 1.1);
    g.gain.linearRampToValueAtTime(0.62, t + 1.8);
    g.gain.setValueAtTime(0.62, t + 2.6);
    g.gain.linearRampToValueAtTime(0, t + 5);
    src
      .connect(s._filter('lowpass', 1100, 0.5))
      .connect(g)
      .connect(o);
    src.start(t);
    src.stop(t + 5.1);
    s._tone(o, t, { wave: s._reed, f: 88, to: 128, glide: 1.1, d: 1.35, v: 0.06, a: 0.05, hold: 1, lp: 700 });
    s._wash(o, t + 1.15, {
      path: [
        [0, 180],
        [0.7, 520],
        [2, 240],
      ],
      q: 0.8,
      v: 0.5,
      d: 2.2,
      swell: true,
    });
    s._thunk(o, t, 0.2, 0.7);
  },
  // a solid click, then water that was waiting
  valve(s, t, pan, gain) {
    const o = s._out(pan, gain, 0.3);
    s._thunk(o, t, 0.3, 0.62);
    s._strike(o, t + 0.07, 0.16, [
      [420, 0.16, 1],
      [905, 0.1, 0.6],
      [1480, 0.06, 0.35],
    ]);
    s._wash(o, t + 0.1, {
      path: [
        [0, 240],
        [0.5, 640],
        [2.4, 330],
      ],
      q: 0.7,
      v: 0.75,
      d: 2.6,
      a: 0.28,
      lp: 1800,
    });
    s._wash(o, t + 0.16, {
      tex: 'brook',
      type: 'lowpass',
      path: [
        [0, 1400],
        [2.6, 900],
      ],
      v: 0.42,
      d: 3,
      a: 0.4,
    });
  },
  // the ground, then everything standing on it
  quake(s, t, pan, gain) {
    const o = s._out(pan, gain, 0.2),
      r = s._rnd,
      d = 7;
    const shake = s._gain(0.75);
    shake.connect(o);
    for (const [f, v] of [
      [5.3, 0.16],
      [8.1, 0.12],
    ]) {
      const l = s._osc('sine', f);
      l.connect(s._gain(v)).connect(shake.gain);
      l.start(t);
      l.stop(t + d + 0.1);
    }
    s._wash(shake, t, {
      type: 'lowpass',
      path: [
        [0, 80],
        [1.6, 220],
        [d, 60],
      ],
      v: 0.95,
      d,
      a: 1.1,
      hold: 2.6,
    });
    s._wash(shake, t + 0.3, {
      path: [
        [0, 180],
        [1.5, 380],
        [d - 1, 170],
      ],
      q: 0.8,
      v: 0.8,
      d: d - 0.5,
      a: 1.1,
      hold: 2,
    });
    s._tone(shake, t, { f: 34, to: 41, glide: 2, d, v: 0.14, a: 0.9, hold: 2.6 });
    for (let i = 0; i < 14; i++) {
      const at = 0.7 + r() * 3.9,
        k = s._out(pan + r() * 1.2 - 0.6, gain, 0.4);
      s._strike(k, t + at, 0.03 + 0.04 * r(), [
        [210 + r() * 260, 0.14, 1],
        [560 + r() * 380, 0.09, 0.5],
      ]);
    }
    s._hush(t, 0.7, 4, 1.2);
  },
  // the horizon starts to roar
  wavefar(s, t, pan, gain) {
    const o = s._out(pan, gain, 0.5);
    s._wash(o, t, {
      type: 'lowpass',
      path: [
        [0, 90],
        [5.5, 460],
        [7.5, 300],
      ],
      v: 0.38,
      d: 7.5,
      swell: true,
    });
    s._wash(o, t + 1.5, {
      path: [
        [0, 220],
        [4, 620],
        [6, 400],
      ],
      q: 0.7,
      v: 0.4,
      d: 6,
      swell: true,
      rate: 0.8,
    });
    s._tone(o, t, { wave: s._soft, f: 55, to: 61.7, glide: 6, d: 7.5, v: 0.13, a: 3.5, hold: 1.2, lp: 300 });
  },
  // a wall of water arrives: the blow, the crash, the water falling back
  wave(s, t, pan, gain) {
    const o = s._out(pan, gain, 0.4);
    s._hush(t, 0.5, 1.8, 1.3);
    s._tone(o, t, { f: 92, to: 34, glide: 0.5, d: 1.7, v: 0.6, a: 0.012 });
    s._wash(o, t, {
      type: 'lowpass',
      path: [
        [0, 1700],
        [0.7, 1200],
        [5.5, 240],
      ],
      v: 1.15,
      d: 6,
      a: 0.05,
      hold: 0.45,
    });
    s._wash(s._out(pan - 0.4, gain, 0.4), t + 0.55, {
      path: [
        [0, 500],
        [2.6, 260],
      ],
      q: 0.6,
      v: 0.75,
      d: 3,
      a: 0.12,
    });
    s._wash(s._out(pan + 0.4, gain, 0.4), t + 1.15, {
      path: [
        [0, 640],
        [3, 300],
      ],
      q: 0.6,
      v: 0.6,
      d: 3.4,
      a: 0.2,
    });
    s._wash(o, t + 0.9, {
      tex: 'brook',
      type: 'lowpass',
      path: [
        [0, 1700],
        [4.5, 700],
      ],
      v: 0.4,
      d: 5,
      a: 0.8,
      rate: 0.8,
    });
    s._wash(o, t + 0.5, {
      tex: 'pool',
      type: 'lowpass',
      path: [
        [0, 700],
        [4, 400],
      ],
      v: 0.55,
      d: 4.5,
      a: 0.5,
    });
  },
  steamburst(s, t, pan, gain) {
    const o = s._out(pan, gain, 0.4);
    s._thunk(o, t, 0.3, 1.1);
    s._wash(o, t, {
      path: [
        [0, 1300],
        [0.3, 1000],
        [2.6, 380],
      ],
      q: 0.6,
      v: 1.15,
      d: 2.8,
      a: 0.03,
      hold: 0.25,
      lp: 2300,
    });
    s._wash(o, t, {
      type: 'lowpass',
      path: [
        [0, 420],
        [2, 130],
      ],
      v: 0.55,
      d: 2.2,
      a: 0.02,
    });
  },
  // the hammer: steel on steel, short and dry
  hammer(s, t, pan, gain) {
    const o = s._out(pan, gain, 0.3);
    s._thunk(o, t, 0.42, 0.8);
    s._strike(
      o,
      t,
      0.2,
      [
        [412, 0.55, 1],
        [1130, 0.4, 0.55],
        [2240, 0.22, 0.32],
        [3710, 0.12, 0.16],
      ],
      0.001,
    );
  },
  // and on what will not give way
  clang(s, t, pan, gain) {
    const o = s._out(pan, gain, 0.35);
    s._thunk(o, t, 0.16, 0.55);
    s._strike(
      o,
      t,
      0.1,
      [
        [655, 1.1, 1],
        [1571, 0.8, 0.6],
        [2890, 0.5, 0.3],
      ],
      0.001,
    );
  },
  // concrete comes down: one slab, then the pieces, then the dust
  rubble(s, t, pan, gain) {
    const o = s._out(pan, gain, 0.4);
    [
      [0, 0.5, 1.7],
      [0.13, 0.34, 1.25],
      [0.31, 0.3, 1.5],
      [0.52, 0.2, 0.95],
      [0.78, 0.13, 0.8],
      [1.12, 0.08, 0.7],
    ].forEach(([at, v, size]) => s._thunk(o, t + at, v, size));
    s._wash(o, t, {
      type: 'lowpass',
      path: [
        [0, 900],
        [0.4, 520],
        [2.4, 140],
      ],
      v: 0.8,
      d: 2.6,
      a: 0.02,
      hold: 0.3,
    });
  },
  // batteries that short out: a hum torn to pieces, and a bang
  arc(s, t, pan, gain) {
    const o = s._out(pan, gain, 0.3);
    s._thunk(o, t, 0.4, 0.9);
    for (const [at, d] of [
      [0, 0.16],
      [0.22, 0.09],
      [0.37, 0.3],
      [0.75, 0.07],
      [0.9, 0.2],
    ]) {
      s._tone(o, t + at, { wave: s._reed, f: 100, d, v: 0.12, a: 0.002, hold: d * 0.7, lp: 5200 });
      s._wash(o, t + at, { path: [[0, 4200]], q: 0.7, v: 0.22, d, a: 0.002, hold: d * 0.7 });
    }
    s._wash(o, t + 0.1, {
      path: [
        [0, 900],
        [1.6, 260],
      ],
      v: 0.5,
      d: 1.9,
      a: 0.05,
    });
  },
  // thick steel under more load than it likes: slow stick and slip
  metalstress(s, t, pan, gain) {
    const o = s._out(pan, gain, 0.4),
      r = s._rnd;
    [
      [0, 1.5, 62, 74],
      [1.35, 1.9, 70, 53],
    ].forEach(([at, d, f0, f1], i) => {
      const g = s._gain(0),
        rub = s._osc(s._hum, f0);
      rub.frequency.setValueAtTime(f0, t + at);
      for (let k = 1; k <= 6; k++)
        rub.frequency.linearRampToValueAtTime(mix(f0, f1, k / 6) * (0.95 + r() * 0.1), t + at + (d * k) / 6);
      g.gain.setValueCurveAtTime(
        s._swell.map((x) => x * (i ? 0.8 : 0.6)),
        t + at,
        d,
      );
      for (const [f, q, v] of [
        [232, 14, 0.9],
        [371, 18, 0.7],
        [598, 22, 0.42],
        [905, 24, 0.16],
      ])
        rub
          .connect(s._filter('bandpass', f * (i ? 0.93 : 1), q))
          .connect(s._gain(v))
          .connect(g);
      g.connect(o);
      rub.start(t + at);
      rub.stop(t + at + d + 0.05);
    });
    s._strike(
      o,
      t + 2.75,
      0.08,
      [
        [174, 1.6, 1],
        [291, 1.3, 0.7],
        [463, 0.9, 0.4],
        [742, 0.5, 0.2],
      ],
      0.004,
    );
  },
  // the vessel gives way: a tear, a deep drop, something heavy and hot falling
  breach(s, t, pan, gain) {
    const o = s._out(pan, gain, 0.6);
    s._hush(t, 0.35, 2.4, 1.6);
    s._strike(
      o,
      t,
      0.2,
      [
        [146, 1.9, 1],
        [233, 1.5, 0.8],
        [389, 1.1, 0.5],
        [617, 0.6, 0.3],
      ],
      0.004,
    );
    s._wash(o, t, {
      path: [
        [0, 1100],
        [0.5, 320],
      ],
      q: 1.4,
      v: 0.8,
      d: 0.75,
      a: 0.01,
    });
    s._tone(o, t + 0.32, { f: 84, to: 30, glide: 1.1, d: 2.8, v: 0.7, a: 0.02 });
    s._wash(o, t + 0.3, {
      type: 'lowpass',
      path: [
        [0, 520],
        [3.4, 80],
      ],
      v: 1.2,
      d: 3.8,
      a: 0.03,
    });
    [0.62, 0.95, 1.5].forEach((at, i) => s._thunk(o, t + at, 0.4 - i * 0.1, 1.5));
    s._wash(o, t + 0.8, {
      tex: 'fire',
      type: 'lowpass',
      path: [
        [0, 2200],
        [3, 900],
      ],
      v: 0.8,
      d: 3.6,
      a: 0.4,
    });
  },
  // a blow, then the sky rolling it around
  explosion(s, t, pan, gain) {
    const o = s._out(pan, gain, 0.7),
      push = s.ctx.createWaveShaper(),
      r = s._rnd;
    push.curve = Float32Array.from({ length: 513 }, (_, i) => Math.tanh((i / 256 - 1) * 2.4) * 0.8);
    push.connect(o);
    s._hush(t, 0.12, 3.4, 2.2);
    s._wash(push, t, {
      type: 'lowpass',
      path: [
        [0, 3000],
        [0.15, 1300],
        [1.6, 380],
        [7, 70],
      ],
      v: 1.3,
      d: 8,
      a: 0.004,
      hold: 0.12,
    });
    s._tone(push, t, { f: 105, to: 27, glide: 0.8, d: 3.6, v: 0.6, a: 0.004 });
    s._tone(push, t, { f: 61, to: 33, glide: 2.5, d: 5, v: 0.3, a: 0.02 });
    [
      [0.38, 0.6, -0.5, 620],
      [0.86, 0.5, 0.55, 480],
      [1.55, 0.42, -0.3, 360],
      [2.5, 0.34, 0.4, 260],
    ].forEach(([at, v, p, f]) =>
      s._wash(s._out(pan + p, gain, 0.6), t + at, {
        type: 'lowpass',
        path: [
          [0, f],
          [3, 65],
        ],
        v,
        d: 3.6,
        a: 0.14,
      }),
    );
    for (let i = 0; i < 16; i++) {
      // what went up comes down
      const at = 1.3 + r() * 3.6;
      s._thunk(s._out(pan + r() * 1.6 - 0.8, gain, 0.5), t + at, 0.035 + 0.07 * r(), 0.6 + r());
    }
  },
  drip(s, t, pan, gain) {
    const o = s._out(pan, gain, 1.3);
    s._tone(o, t, { f: 620, to: 1240, glide: 0.07, d: 0.16, v: 0.16, a: 0.004 });
    s._tone(o, t + 0.13, { f: 880, to: 1500, glide: 0.05, d: 0.1, v: 0.05, a: 0.004 });
  },
  // the suspended note comes home, one voice at a time
  success(s, t, pan, gain) {
    const o = s._out(pan, gain, 0.5);
    [
      [0, 43, 0.12],
      [0, 50, 0.11],
      [0.05, 57, 0.08],
      [0.55, 59, 0.1],
      [0.75, 62, 0.09],
      [0.95, 67, 0.08],
      [1.15, 71, 0.06],
    ].forEach(([at, m, v]) => {
      const short = m === 57; // A over G and D: the question, let go early
      for (const d of [-4, 4])
        s._tone(o, t + at, {
          wave: s._soft,
          f: hz(m) * 2 ** (d / 1200),
          v: v * 0.4,
          a: 0.12,
          hold: short ? 0.1 : 0.8,
          d: short ? 1.1 : 5,
          lp: 1400,
        });
    });
    s._bell(s._out(pan, gain * 0.09, 1), t + 1.2, hz(79), 4);
  },
  ui(s, t, pan, gain) {
    s._tone(s._out(pan, gain, 0.1), t, { f: 980, to: 720, glide: 0.02, d: 0.045, v: 0.07, a: 0.002 });
  },
  chapter(s, t, pan, gain) {
    const o = s._out(pan, gain, 0.4);
    [
      [0, 62],
      [0.16, 69],
    ].forEach(([at, m]) => {
      s._tone(o, t + at, { f: hz(m), v: 0.11, a: 0.008, d: 1.7 });
      s._tone(o, t + at, { f: hz(m) * 3.98, v: 0.012, a: 0.004, d: 0.25 });
    });
  },
};

export const CUE_NAMES = Object.keys(CUES);
