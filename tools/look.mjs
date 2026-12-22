/* Look at the page: the one tool for reading a picture while working.
 *
 *   node tools/look.mjs "<query>" <outdir> '<steps>'
 *
 * query   the page's own: quick, scenario=, t=, view=, focus=, quality=
 * steps   a JSON list of { js, wait, n, w, h, touch, dpr }: run js in the page,
 *         wait (ms), then save <outdir>/<n>.jpg. The first step may set the
 *         window: w, h, touch (a phone), dpr.
 *
 *   node tools/look.mjs "quick&scenario=tsunami&t=3000" out '[{"wait":3000,"n":"wave"}]'
 *   node tools/look.mjs "quick" out '[{"js":"app.go(\"core\",\"passive\")","wait":3000,"n":"core"}]'
 */
import { launch, URL } from './pw.mjs';
import { mkdirSync } from 'node:fs';

const [query = 'quick', out = 'build/look', list = '[{"wait":2500,"n":"look"}]'] = process.argv.slice(2);
const steps = JSON.parse(list),
  first = steps[0] || {},
  t0 = Date.now();
mkdirSync(out, { recursive: true });
const browser = await launch();
const page = await (
  await browser.newContext({
    viewport: { width: first.w || 1600, height: first.h || 900 },
    hasTouch: !!first.touch,
    isMobile: !!first.touch,
    deviceScaleFactor: first.dpr || 1,
  })
).newPage();
let said = 0;
page.on('console', (m) => {
  if (/error|warning/.test(m.type()) && !/AudioContext/.test(m.text()) && said++ < 12)
    console.log(m.type(), m.text().slice(0, 1500));
});
page.on('pageerror', (e) => console.log('page error', String(e.stack || e).slice(0, 900)));
page.on('response', (r) => {
  if (r.status() >= 400) console.log(r.status(), r.url());
});
await page.goto(URL.replace(/index\.html$|$/, 'index.html') + '?' + query);
if (/quick/.test(query)) await page.waitForFunction(() => window.app && app.started && app.frames > 30, null, { timeout: 60000 });
console.log('ready in', Date.now() - t0, 'ms');
for (const s of steps) {
  if (s.w && s !== first) await page.setViewportSize({ width: s.w, height: s.h });
  if (s.js) {
    const r = await page.evaluate(s.js);
    if (r !== undefined && r !== null && typeof r !== 'object') console.log(s.n || 'js', '=>', r);
  }
  await page.waitForTimeout(s.wait ?? 1500);
  if (s.n) await page.screenshot({ path: `${out}/${s.n}.jpg`, type: 'jpeg', quality: 88 });
}
console.log(
  await page.evaluate(
    () => window.app && `${app.quality.fps.toFixed(0)} pictures a second at scale ${app.quality.scale.toFixed(2)}`,
  ),
);
await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 2500))]);
process.exit(0);
