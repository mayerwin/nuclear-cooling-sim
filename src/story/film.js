// The guided story as a film. Every chapter becomes one or more beats: the active station alone, then the
// same moment again in the passive one. A beat knows which seconds of the accident it shows and which words
// go with it; the film knows, for each of its own seconds, which second of the accident that is. That map runs
// back when a moment is shown again.
import { SAY } from './narration.js';
import { reading } from '../ui/director.js';
import { say as spoken, tr } from '../i18n.js';
import { clock } from '../ui/spoken.js';

const H = 1 / 20; // s, the step of the map
const IN = 1.1, // the picture stands still while the camera arrives
  BACK = 1.5, // or while the clock runs back
  OUT = 0.8, // a breath after the last word
  LONG = 28800; // s, the most of an accident that one station goes through in one beat
const ease = (u) => u * u * (3 - 2 * u);

/** p: the player, with its run, chapters, base pace and moments. takes: the recordings, by id. */
export function shoot(p, takes) {
  const own = p.changed ? null : SAY[p.id],
    C = p.chapters,
    B = [];
  const add = (c, side, t0, t1, words, id, most = 0, air = null, title = '', look = '') => {
    const take = own && takes && takes[id],
      say = own && own[C[c].n] ? spoken(id, words) : tr(words);
    // what is told of a day does not run on for two: the next beat goes there, in sight
    const end = t1;
    if (side === 'active' || side === 'passive') t1 = Math.min(t1, t0 + LONG);
    B.push({
      c,
      side,
      t0,
      t1,
      end,
      say,
      title,
      look,
      clip: take ? take.f : null,
      at: take ? clock(take.w) : null, // when each word is said
      words: take ? take.s : reading(say) * 0.92,
      most,
      air,
    });
  };
  C.forEach((c, i) => {
    const t0 = c.t,
      t1 = i + 1 < C.length ? C[i + 1].t : p.end,
      w = own && own[c.n],
      id = `${p.id}.${c.n}`,
      boom = p.boom >= t0 - 1 && p.boom < t0 + 1;
    if (c.one) return add(i, 'one', t0, t1, w || c.one, id);
    const wave = p.wave > 0 && p.wave - 51 >= t0 - 1 && p.wave - 51 < t1;
    if (typeof w === 'string') return add(i, 'both', t0, t1, w, id, wave ? 16 : 9, wave ? 'site' : null);
    if (w && w.all) {
      add(i, 'both', t0, t1, w.all, id + '.all', 9);
      return add(i, 'passive', t1, t1, w.later, id + '.later', 0, null, w.title, 'later');
    }
    let from = t0;
    const drown = p.wave > 0 && Math.abs(t0 - p.wave) < 60; // the basements fill: worth watching
    if (w && w.wave) {
      from = p.wave + 8;
      add(i, 'both', t0, from, w.wave, id + '.wave', 16, 'site');
    }
    // an explosion is seen coming, from afar; the other station does not take it back
    const A = () =>
        add(
          i,
          'active',
          boom ? p.boom - (p.sc.reactor ? 1.4 : 24) : from,
          t1,
          w ? w.a || w[0] : c.active,
          id + '.a',
          boom || drown ? 15 : 8,
          boom ? 'blast' : null,
          w && w[3],
        ),
      P = () =>
        add(
          i,
          'passive',
          boom ? Math.min(t1, p.boom + 2) : from,
          t1,
          w ? w.p || w[1] : c.passive,
          id + '.p',
          0,
          null,
          w && (w.title || w[2]),
        );
    if (c.first === 'p') (P(), A());
    else (A(), P());
    // one moment of it, in both, while the clock stands still
    if (w && w.same)
      add(i, 'both', Math.min(t1, t0 + 30), Math.min(t1, t0 + 30), w.same, id + '.same', 0, null, 'The same moment', 'same');
  });
  // ---- the map from the film's seconds to the accident's ----
  const T = [];
  let last = B[0].t0;
  for (const b of B) {
    b.x0 = T.length * H;
    b.back = last - b.t0 > 1;
    const far = b.t0 - last > 1; // hours that no words were spent on
    b.lead = b.x0 === 0 ? 0.6 : b.back ? BACK : IN;
    b.vx = b.x0 + b.lead - 0.35; // the voice comes in just before the clock starts
    const hold = b.t0 > 0 ? b.t0 - 0.02 : 0,
      n = Math.round(b.lead / H);
    for (let i = 0; i < n; i++) {
      const u = ease(Math.min(1, i / n / 0.7));
      T.push(b.back || far ? last + (hold - last) * u : hold);
    }
    // the natural pace of these seconds, squeezed or stretched to the length of the words
    const Q = [b.t0];
    let q = b.t0;
    while (q < b.t1 && Q.length < 2400) Q.push((q = Math.min(b.t1, q + p.base(q) * H)));
    const long = Q.length * H,
      run = Math.max(b.words + OUT - 0.35, Math.min(long, b.most)),
      m = Math.round(run / H);
    for (let i = 1; i <= m; i++) {
      const x = (i / m) * (Q.length - 1),
        k = Math.min(Q.length - 2, Math.floor(x));
      T.push(Q.length < 2 ? b.t1 : Q[k] + (Q[k + 1] - Q[k]) * (x - k));
    }
    b.x1 = T.length * H;
    last = b.t1;
  }
  return new Film(B, T);
}

class Film {
  constructor(B, T) {
    this.B = B;
    this.T = T;
    this.len = T.length * H;
  }
  /** The second of the accident at a second of the film. */
  time(x) {
    const T = this.T,
      i = Math.max(0, Math.min(T.length - 1, x / H)),
      k = Math.min(T.length - 2, Math.floor(i));
    return T[k] + (T[k + 1] - T[k]) * (i - k);
  }
  at(x) {
    let i = 0;
    while (i + 1 < this.B.length && this.B[i + 1].x0 <= x + 1e-6) i++;
    return i;
  }
  /** Where a second of the accident is seen, in this station if there is a choice. */
  find(t, side) {
    const all = this.B.filter((b) => t >= b.t0 - 0.03 && (t < b.end || b === this.B[this.B.length - 1])),
      b = all.find((q) => q.side === side) || all.find((q) => q.side === 'both') || all[0] || this.B[0];
    let i = Math.round((b.x0 + b.lead) / H),
      j = Math.max(i, Math.round(b.x1 / H) - 1);
    if (t <= b.t0) return b.x0 + b.lead;
    while (j - i > 1) {
      const m = (i + j) >> 1;
      if (this.T[m] <= t) i = m;
      else j = m;
    }
    return i * H;
  }
}
