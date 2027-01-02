// Pictures beside the story, for what the cut cannot show: the loop on its bench, the atoms in the fuel, what the lamp
// said, the button, how the heat fades, how far the dust goes. And the two plates under a moment that stands still.
import { tr } from '../i18n.js';
import { FUEL_TOP } from '../sim/run.js';
import { temp } from './labels.js';
import { chain, draw } from '../story/atoms.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** Which card belongs to this page of this story, and on which side of the picture it hangs. */
export function which(p, c, side) {
  if (side === 'none' || (p.changed && c.t < p.end - 1)) return null;
  const v = p.run.verdict,
    out = v.active.releasedPBq > 0.01 || v.passive.releasedPBq > 0.01;
  if (p.id === 'normal')
    return (
      { bench: { name: 'bench', at: 'm' }, heat: { name: 'atoms', at: 'a' }, decay: { name: 'stop', at: 'a' } }[c.look] || null
    );
  if (!p.changed && p.id === 'stuckvalve' && c.look === 'valve' && side !== 'passive') return { name: 'lamp', at: 'a' };
  if (!p.changed && p.id === 'runaway' && c.n === 2 && side !== 'passive') return { name: 'button', at: 'a' };
  if (!p.changed && p.id === 'runaway' && c.n === 5) return { name: 'map', at: side === 'both' ? 'm' : side[0], one: side };
  if (c.t >= p.end - 1 && out) return { name: 'map', at: 'm' };
  return null;
}

// the country round one station, 90 km wide; the villages stand where they stand in both
let seed = 5;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
  KM = 2.9,
  W = 262,
  H = 176,
  X0 = 44, // the station stands on the coast
  Y0 = 88;
const HOMES = [];
while (HOMES.length < 46) {
  const x = X0 + 10 + rnd() * (W - X0 - 18),
    y = 8 + rnd() * (H - 16);
  if (HOMES.every((h) => Math.hypot(h[0] - x, h[1] - y) > 15)) HOMES.push([x, y, 1.5 + 1.6 * rnd()]);
}
const coast = 'M0 0H' + (X0 + 8) + 'C30 22 52 40 41 62S46 96 38 112 50 146 34 176H0Z';
function map(unit, v, end = '') {
  const km2 = v.landKm2,
    far = Math.sqrt(km2 / 0.275) * KM,
    r = v.evacuated ? 20 * Math.sqrt(v.evacuated / 154000) * KM : 0,
    flip = unit === 'active' ? `translate(${W} 0) scale(-1 1)` : '';
  const gone = (h) =>
    r && (Math.hypot(h[0] - X0, h[1] - Y0) < r || (h[0] > X0 && h[0] < X0 + far && Math.abs(h[1] - Y0) < far * 0.17));
  return `<figure class="map ${r ? 'bad' : 'good'}"><figcaption>${tr(unit === 'active' ? 'Active' : 'Passive')}</figcaption><svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><g transform="${flip}"><rect width="${W}" height="${H}" fill="#3a4a34"/><path d="${coast}" fill="#214b63"/>${
    r
      ? `<path class="dust" style="transform-origin:${X0}px ${Y0}px" d="M${X0} ${Y0}C${X0 + far * 0.25} ${Y0 - far * 0.2} ${X0 + far * 0.7} ${Y0 - far * 0.24} ${X0 + far} ${Y0 - far * 0.06}S${X0 + far * 0.45} ${Y0 + far * 0.24} ${X0} ${Y0}Z"/><circle class="zone" style="transform-origin:${X0}px ${Y0}px" cx="${X0}" cy="${Y0}" r="${r.toFixed(1)}"/>`
      : ''
  }${HOMES.map((h) => `<circle class="${gone(h) ? 'left' : 'home'}" cx="${h[0].toFixed(1)}" cy="${h[1].toFixed(1)}" r="${h[2].toFixed(1)}"/>`).join('')}<path d="M${X0 - 5} ${Y0 + 5}v-6a5 5 0 0 1 10 0v6z" fill="#fff"/></g></svg><p>${
    v.evacuated ? esc(tr(count2(v.evacuated) + ' people must leave' + end)) : tr('Everyone stays at home')
  }</p></figure>`;
}
const count2 = (n) => n.toLocaleString('en');

// ---- the atoms: how the card's own seconds run through the chain reaction, and how near one stands: [s, second of it, nearness]
const NEAR = [
    [0, 0.15, 3.6],
    [3.5, 0.3, 3.6],
    [6, 1, 3.4],
    [7.5, 1.35, 3.2],
    [10.5, 2.1, 2.2],
    [14, 4.6, 1],
    [38, 28, 1],
  ],
  FAR = [
    [0, 9, 1],
    [60, 69, 1],
  ],
  FALL = 7, // s into the page, when the words cut the current of the magnets
  BATH = 17.5, // and when the bath is seen that the heat boils dry
  RUNS = {};
const run = (name) => (RUNS[name] ||= chain(name === 'stop' ? { drop: 9 + FALL } : { drop: 99, end: 30 }));
const path = (L, t) => {
  let i = 0;
  while (i < L.length - 2 && t > L[i + 1][0]) i++;
  const [a, b] = [L[i], L[i + 1]],
    u = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))),
    e = u * u * (3 - 2 * u);
  return [a[1] + (b[1] - a[1]) * u, a[2] * (b[2] / a[2]) ** e];
};
const dot = (c, r = 5) => `<svg viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="${r}" fill="${c}"/></svg>`,
  key = (rod) =>
    `<p class="key"><span>${dot('#fff', 3)}${tr('Neutron')}</span><span>${dot('#8fa3b1')}${tr('Uranium atom')}</span><span>${dot('#f0802a', 4)}${tr('Its pieces')}</span>${
      rod
        ? `<span><svg viewBox="0 0 12 12" aria-hidden="true"><rect x="3" width="6" height="12" rx="2" fill="#5d6870"/></svg>${tr('Control rod')}</span>`
        : ''
    }</p>`;

const DRAW = {
  bench: () =>
    `<video src="assets/img/bench.mp4" poster="assets/img/bench.webp" width="960" height="540" muted loop playsinline></video><h3>${tr('Warm water climbs, cool water sinks')}</h3>`,
  atoms: () =>
    `<canvas width="720" height="460"></canvas><h3>${tr('The chain reaction')}</h3>${key()}<p>${tr('Of the two or three neutrons from each split, one splits the next atom. The others are lost on the way.')}</p>`,
  stop: () =>
    `<div class="two" data-bath="${tr('One hour later')}"><canvas width="720" height="330"></canvas><video src="assets/img/bath.mp4" width="720" height="330" muted loop playsinline preload="auto"></video></div>${key(true)}<h3>${tr('Heat left in the fuel')}</h3><div class="bars">${[
      ['At full power', 100],
      ['Right after the stop', 6],
      ['One hour later', 1.5],
      ['Three days later', 0.4],
    ]
      .map(
        ([n, q], i) =>
          `<span>${tr(n)}</span><i><b style="width:${q}%;transition-delay:${FALL + 6.5 + i * 1.2}s"></b></i><em>${tr(q + '%')}</em>`,
      )
      .join(
        '',
      )}</div><p>${tr('Little, but it never stops. After an hour it still boils away a full bathtub in under ten seconds.')}</p>`,
  lamp: () =>
    `<img src="assets/img/lamp.webp" alt="" width="640" height="420"><h3>${tr('What the lamp said')}</h3><p>${tr('It went out when the order to close was sent. Nobody saw that the valve had not obeyed.')}</p>`,
  button: () =>
    `<img src="assets/img/button.webp" alt="" width="640" height="420"><h3>${tr('The emergency button')}</h3><p>${tr('AZ-5 sends every control rod into the core. In this reactor that takes 18 seconds.')}</p>`,
  map: (p, k) =>
    `<div class="maps">${(k.one && k.one !== 'both' ? [k.one] : ['active', 'passive']).map((u) => map(u, p.run.verdict[u], k.one ? ' in the end' : '')).join('')}</div>`,
};

export class Card {
  constructor(app) {
    this.app = app;
    const e = (this.e = document.createElement('aside'));
    e.id = 'card';
    e.hidden = true;
    const s = (this.s = document.createElement('div'));
    s.id = 'same';
    s.hidden = true;
    s.innerHTML = '<p><b></b><span></span></p><p><b></b><span></span></p>';
    document.body.append(e, s);
    this.key = '';
  }
  /** After a change of page. still: the clock stands still and both are compared. */
  show(c, side, still) {
    const p = this.app.player,
      k = still ? null : which(p, c, side),
      key = k ? k.name + k.at + (k.one || '') + p.id + p.off : '';
    this.s.hidden = !still;
    if (key === this.key) return;
    this.key = key;
    this.e.hidden = !k;
    if (!k) return;
    this.e.className = k.name + ' at-' + k.at;
    this.e.innerHTML = DRAW[k.name](p, k);
    this.e.style.width = this.room = '';
    this.e.dataset.less = 0;
    void this.e.offsetWidth;
    this.e.classList.add('go');
    this.t = 0;
    this.at = performance.now();
    this.cv = this.e.querySelector('canvas');
    this.film = this.e.querySelector(':scope > video');
    this.bath = this.e.querySelector('.two video');
  }
  /** What moves in a card stands still when the story does. */
  move() {
    const now = performance.now(),
      on = this.app.player.playing && !document.hidden;
    if (on) this.t += Math.min(0.1, (now - this.at) / 1000);
    this.at = now;
    if (this.film) {
      if (on && !this.app.reduced) this.film.paused && this.film.play().catch(() => {});
      else if (!this.film.paused) this.film.pause();
    }
    if (this.bath) {
      const now = this.t > BATH || this.app.reduced;
      this.bath.classList.toggle('on', now);
      if (now && on && !this.app.reduced) this.bath.paused && this.bath.play().catch(() => {});
      else if (!this.bath.paused) this.bath.pause();
    }
    if (!this.cv) return;
    const name = this.e.classList.contains('stop') ? 'stop' : 'atoms',
      q = run(name),
      far = name === 'stop',
      s = this.app.reduced ? (far ? 30 : 12) : far ? this.t : this.t < 38 ? this.t : 14 + ((this.t - 14) % 24),
      [t, z] = path(far ? FAR : NEAR, s),
      near = (z - 1) / 2.6;
    draw(this.cv.getContext('2d'), q, t, this.cv.width, this.cv.height, { cam: { x: q.first.x * near, y: q.first.y * near, z } });
  }
  again() {
    this.key = '-';
  }
  /** A moving picture stays above the words: what matters least in its card goes first, then the card gets smaller. */
  fit(rig) {
    const e = this.e,
      words = rig.words || [];
    if (!(this.cv || this.film) || (this.seen === words && this.fitted === this.key)) return;
    this.seen = words;
    const top = e.offsetTop,
      l = e.offsetLeft,
      r = l + (e.classList.contains('at-m') ? e.offsetWidth / 2 : e.offsetWidth),
      x = e.classList.contains('at-m') ? l - e.offsetWidth / 2 : l,
      room = Math.round(
        Math.min(
          innerHeight,
          ...words.filter((b) => b.fixed < 0 && b.w && b.y > top + 40 && b.x < r + 8 && b.x + b.w > x - 8).map((b) => b.y),
        ) -
          top -
          8,
      ),
      k = [this.key, room, innerWidth].join();
    if (k === this.room) return;
    this.room = k;
    this.fitted = this.key;
    for (let n = 0; n < 4; n++) {
      e.dataset.less = n;
      e.style.width = '';
      let h = e.offsetHeight;
      for (let i = 0; i < 3 && h > room && (n === 3 || room / h > 0.84); i++) {
        e.style.width = Math.floor((e.offsetWidth * room) / h) - 1 + 'px';
        h = e.offsetHeight;
      }
      if (h <= room) break;
    }
  }
  /** The plates say what the model says. */
  tick(snap, rig, top) {
    // the large one in the middle gives way to whoever looks around by hand
    const quiet = document.body.classList.contains('cine') || !this.app.labels.on || (!this.app.auto && !!this.film);
    this.e.classList.toggle('off', quiet);
    if (!this.e.hidden && !quiet) this.move();
    else for (const v of [this.film, this.bath]) if (v && !v.paused) v.pause();
    if (!this.e.hidden && top !== this.top) this.e.style.setProperty('--top', (this.top = top) + 'px');
    if (!this.e.hidden) this.fit(rig);
    if (this.s.hidden) return;
    [snap.active, snap.passive].forEach((s, i) => {
      const [x, y, w, h] = rig.views[i].px,
        q = this.s.children[i],
        bare = s.level < FUEL_TOP,
        a = bare ? (s.melt > 0.01 ? 'Bare fuel, melting' : 'Bare fuel') : 'Fuel under water',
        b = s.tClad > 2000 ? 'over 2,000 °C' : temp(s.tClad),
        at = `translate(${(x + w / 2).toFixed(0)}px,${(rig.tall ? Math.min(y + h, innerHeight - this.app.panels.pb) - 10 : innerHeight - this.app.panels.pb - 14).toFixed(0)}px) translate(-50%,-100%)`;
      if (q.at !== at) q.style.transform = q.at = at;
      const t = a + b;
      if (q.t === t) return;
      q.t = t;
      q.className = bare ? 'bad' : 'good';
      q.firstChild.textContent = tr(a);
      q.lastChild.textContent = tr(b);
    });
  }
}
