// The languages. The page is written in English, and every word on its way to the screen passes through tr():
// the English is the key. Numbers and durations are taken out first, so "lost after 8 hours" needs one entry,
// 'lost after ~', whatever the number: # stands for a number, ~ for a length of time.
export const LANGS = [
  ['en', 'English'],
  ['fr', 'Français'],
];
export let lang = 'en';
/** What had no translation; the gate wants this empty. */
export const missing = new Set();
let words = null,
  spoken = null,
  unit = null,
  dress = null; // spaces and quotes the way this language prints them
const TIME = /(\d+(?:[.,]\d+)?) (second|minute|hour|day)s?\b/g,
  NUM = /\d+(?:[.,]\d+)*/g,
  here = new WeakMap(); // the English of what stands on the page

const num = (s) => s.replace(/(\d),(\d{3})/g, '$1\u00a0$2').replace(/(\d)\.(\d)/g, '$1,$2');
const look = (s) => (Object.hasOwn(words, s) ? words[s] : undefined);

export function tr(s) {
  if (!words || !s) return s;
  const own = look(s);
  if (own !== undefined) return own;
  const T = [],
    N = [],
    key = s
      .replace(TIME, (_, n, u) => {
        T.push(num(n) + '\u00a0' + unit(+n.replace(',', ''), u));
        return '~';
      })
      .replace(NUM, (n) => {
        N.push(num(n));
        return '#';
      }),
    form = look(key);
  if (form !== undefined) return form.replace(/~/g, () => T.shift()).replace(/#/g, () => N.shift());
  if (!/[A-Za-z]{2}/.test(s)) return num(s);
  const parts = s.split(/(?<=[.!?]) (?=\S)/);
  if (parts.length > 1) return parts.map(tr).join(' ');
  missing.add(s);
  return s;
}
/** The words of the narrator, by the name of the recording. */
export const say = (id, english) => (spoken && spoken[id] ? dress(spoken[id]) : english);

/** Every word that stands in a piece of the page, once in English and from then on in any language.
 *  What says other things as time goes by is marked data-own: that goes through tr() where it is said. */
export function localize(root) {
  const put = (o, key, now, set) => {
    let m = here.get(o);
    if (!m) here.set(o, (m = {}));
    const en = (m[key] ??= now),
      t = en.trim();
    if (t) set(en.replace(t, () => tr(t.replace(/\s+/g, ' '))));
  };
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const n = w.currentNode;
    if (/[A-Za-z]{2}/.test(n.data) && !n.parentNode.closest('[data-own]'))
      put(n, 'data', n.data, (v) => {
        n.data = v;
      });
  }
  for (const e of [root, ...root.querySelectorAll('[title],[aria-label]')])
    for (const a of ['title', 'aria-label'])
      if (e.hasAttribute(a) && !e.closest('[data-own]')) put(e, a, e.getAttribute(a), (v) => e.setAttribute(a, v));
}

/** What the browser asks for, unless the visitor has chosen, or the address says so. */
export function wish() {
  const ok = (l) => LANGS.some(([k]) => k === l);
  const q = new URLSearchParams(location.search).get('lang');
  if (ok(q)) return q;
  let kept = null;
  try {
    kept = localStorage.getItem('lang');
  } catch {
    /* no storage here */
  }
  if (ok(kept)) return kept;
  return (navigator.languages || [navigator.language || 'en']).map((l) => l.slice(0, 2).toLowerCase()).find(ok) || 'en';
}
export async function speak(l) {
  if (l === 'fr') {
    const [a, b] = await Promise.all([import('./lang/fr.js'), import('./story/narration.fr.js')]);
    [words, spoken, unit, dress] = [a.FR, b.SAY_FR, a.unit, a.set];
  } else words = spoken = null;
  lang = l;
  if (globalThis.document) document.documentElement.lang = l;
}
