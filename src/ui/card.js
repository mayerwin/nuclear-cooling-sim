// Pictures beside the story, for what the cut cannot show: what the lamp said, the button, how the heat fades,
// how far the dust goes. And the two plates under a moment that stands still.
import { tr } from '../i18n.js';
import { FUEL_TOP } from '../sim/run.js';
import { temp } from './labels.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** Which card belongs to this page of this story, and on which side of the picture it hangs. */
export function which(p, c, side) {
  if (side === 'none' || (p.changed && c.t < p.end - 1)) return null;
  const v = p.run.verdict,
    out = v.active.releasedPBq > 0.01 || v.passive.releasedPBq > 0.01;
  if (p.id === 'normal') return c.look === 'decay' ? { name: 'heat', at: 'a' } : null;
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

const DRAW = {
  heat: () =>
    `<h3>${tr('Heat left in the fuel')}</h3><div class="bars">${[
      ['At full power', 100],
      ['Right after the stop', 6],
      ['One hour later', 1.5],
      ['Three days later', 0.4],
    ]
      .map(
        ([n, q], i) =>
          `<span>${tr(n)}</span><i><b style="width:${q}%;transition-delay:${0.9 + i * 0.9}s"></b></i><em>${tr(q + '%')}</em>`,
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
    void this.e.offsetWidth;
    this.e.classList.add('go');
  }
  again() {
    this.key = '-';
  }
  /** The plates say what the model says. */
  tick(snap, rig, top) {
    const quiet = document.body.classList.contains('cine') || !this.app.labels.on;
    this.e.classList.toggle('off', quiet);
    if (!this.e.hidden && top !== this.top) this.e.style.setProperty('--top', (this.top = top) + 'px');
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
