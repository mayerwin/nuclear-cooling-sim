// The words under the picture while the narrator says them. What has been said is bright, what is still to come
// waits in grey, and the light runs through the word that is being said. The words stand still: only their light
// changes, so nothing is laid out again. Without a voice they are all bright, and only read.
const EARLY = 0.05; // s: the eye wants to be there just before the ear

/** When each word begins and ends, in seconds, from what tools/narrate.mjs wrote: hundredths, each from the last. */
export function clock(w) {
  let t = 0;
  return w ? w.split(' ').map((d) => (t += +d) / 100) : null;
}

export class Spoken {
  constructor(el) {
    this.el = el;
    this.list = [];
  }
  /** at: a pair of seconds for each word, or nothing. */
  put(text, at) {
    const words = text.split(' ');
    this.at = at && at.length === words.length * 2 ? at : null;
    this.list = [];
    this.n = -1;
    this.lit = null;
    if (!this.at) {
      this.el.textContent = text;
      this.el.classList.remove('told');
      return;
    }
    this.list = words.map((w) => {
      const e = document.createElement('span');
      e.textContent = e.dataset.w = w;
      return e;
    });
    this.el.replaceChildren(...this.list.flatMap((e, i) => (i ? [' ', e] : [e])));
  }
  /** s: how far the voice is, in seconds; null when nobody speaks. */
  tick(s) {
    const { at, list } = this;
    if (!at) return;
    const on = s !== null;
    if (on !== this.on || this.n < 0) this.el.classList.toggle('told', (this.on = on));
    if (!on) return;
    s += EARLY;
    let n = Math.max(0, this.n);
    while (n < list.length && at[2 * n + 1] <= s) n++;
    while (n > 0 && at[2 * n - 1] > s) n--;
    if (n !== this.n) {
      for (let i = 0; i < list.length; i++) list[i].classList.toggle('said', i < n);
      this.n = n;
    }
    const e = n < list.length && at[2 * n] < s ? list[n] : null;
    if (e !== this.lit) {
      if (this.lit) this.lit.classList.remove('now');
      if (e) e.classList.add('now');
      this.lit = e;
    }
    if (e) e.style.setProperty('--p', ((s - at[2 * n]) / (at[2 * n + 1] - at[2 * n])).toFixed(3));
  }
}
