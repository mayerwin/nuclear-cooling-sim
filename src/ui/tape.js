// The tale of the tape: the same five lines for both stations, one glance to compare.
import { temp } from './labels.js';
const HTML = (n) =>
  `<div class="l"><div class="who">Active</div><div class="by">cooled by pumps</div></div><div class="k"></div><div class="r"><div class="who">Passive</div><div class="by">cooled by gravity and air</div></div>
<div class="l"><span class="st" data-s="a"></span></div><div class="k">Right now</div><div class="r"><span class="st" data-s="p"></span></div>` +
  n
    .map(
      ([id, name, bar]) =>
        `<div class="v l" data-v="${id}a"><b></b>${bar ? '<span class="bar l"><i></i>' + bar + '</span>' : ''}</div><div class="k">${name}</div><div class="v r" data-v="${id}p">${bar ? '<span class="bar"><i></i>' + bar.replace('right', 'left') + '</span>' : ''}<b></b></div>`,
    )
    .join('');

/** What carries the heat away, in the visitor's words. It leans on the status, which does not flicker
 *  while a pump goes on and off; a line that is alive but turns no pump cools nothing. */
export function source(s, passive, off) {
  if (/^(Nothing|Boiler running|Reactor destroyed)/.test(s.status)) return ['nothing', 'crit'];
  if (passive && !off) {
    if (s.qPool > 0.015 || s.qDrain > 0.02) return ['gravity', 'ok'];
    if (!s.grid && !s.diesel) return s.level > 0.53 ? ['steam and rain', 'ok'] : ['nothing', 'crit'];
  }
  if (/^Living on/.test(s.status)) return ['a steam pump', 'warn'];
  const turns =
    /normally|by the pumps|Refilling|spare water|diesels/.test(s.status) || Math.max(s.nPrimary, s.nInject, s.nFeed) > 0.05;
  if (s.grid && turns) return ['power lines', ''];
  if (s.diesel && turns) return ['diesel engines', 'warn'];
  return s.nAux > 0.05 ? ['a steam pump', 'warn'] : ['nothing', 'crit'];
}
export function escaped(p) {
  return p < 1e-3
    ? ['none', '', 0]
    : p < 0.5
      ? ['a little', 'warn', 0.12 + p * 0.2]
      : p < 40
        ? [p.toFixed(p < 10 ? 1 : 0) + ' PBq', 'crit', 0.35 + Math.log10(p) * 0.25]
        : [Math.round(p) + ' PBq', 'crit', 1];
}

export class Tape {
  constructor(root) {
    root.innerHTML = HTML([
      ['f', 'Fuel', ' '],
      ['w', 'Water inside', '<u style="right:51.8%"></u>'],
      ['c', 'Cooling runs on', ''],
      ['r', 'Radiation out', ''],
    ]);
    this.q = {};
    for (const e of root.querySelectorAll('[data-v]'))
      this.q[e.dataset.v] = { e, b: e.querySelector('b'), i: e.querySelector('i'), t: '' };
    this.st = { a: root.querySelector('[data-s=a]'), p: root.querySelector('[data-s=p]') };
    this.clock = 0;
  }
  set(id, [text, tone = '', bar]) {
    const q = this.q[id];
    if (q.t !== text + tone) {
      q.t = text + tone;
      q.b.textContent = text;
      q.e.classList.remove('ok', 'warn', 'crit');
      if (tone) q.e.classList.add(tone);
    }
    if (q.i && bar !== undefined) q.i.style.transform = `scaleX(${Math.max(0.012, Math.min(1, bar)).toFixed(3)})`;
  }
  update(dt, snap, off) {
    this.clock -= dt;
    if (this.clock > 0) return;
    this.clock = 0.12;
    for (const [k, s] of [
      ['a', snap.active],
      ['p', snap.passive],
    ]) {
      this.set('f' + k, [
        temp(s.tClad),
        s.tClad > 1000 ? 'crit' : s.tClad > 420 ? 'warn' : 'ok',
        Math.pow(Math.min(1, s.tClad / 2800), 0.7),
      ]);
      this.set('w' + k, [Math.round(s.level * 100) + '%', s.level < 0.518 ? 'crit' : s.level < 0.9 ? 'warn' : 'ok', s.level]);
      this.set('c' + k, source(s, k === 'p', off));
      this.set('r' + k, escaped(s.released));
      const e = this.st[k];
      if (e.textContent !== s.status) e.textContent = s.status;
      const c = 'st ' + ({ watch: 'warn', bad: 'crit', dead: 'crit' }[s.tone] || 'ok');
      if (e.className !== c) e.className = c;
    }
  }
}
