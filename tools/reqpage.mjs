/* Renders docs/requirements.json to docs/requirements.html.
 *   node tools/reqpage.mjs
 * Fails when a line points at a picture that is not there. */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const R = JSON.parse(readFileSync('docs/requirements.json', 'utf8'));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const lost = R.flatMap((r) => r.proof).filter((p) => !existsSync(`docs/proof/${p}.jpg`));
if (lost.length) {
  console.error('no such picture:', [...new Set(lost)].join(' '));
  process.exit(1);
}
const count = (s) => R.filter((r) => r.status === s).length;
const line = (r) => `<article class="${r.status}" id="${r.id}">
<div><b>${r.id}</b><i>${r.status}</i></div>
<div><h3>${esc(r.req)}</h3><p>${esc(r.check)}</p><small>checked ${r.verified}${r.was.length ? ' | before: ' + r.was.map(esc).join(' ') : ''}</small></div>
<div class="pics">${r.proof.map((p) => `<a href="proof/${p}.jpg"><img loading="lazy" src="proof/${p}.jpg" alt="${esc(p)}"></a>`).join('')}</div>
</article>`;
const areas = [...new Set(R.map((r) => r.area))];
writeFileSync(
  'docs/requirements.html',
  `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>What was asked, and the proof</title><link rel="icon" href="../assets/icon.svg" type="image/svg+xml">
<style>
body { margin: 0; background: #0a0f13; color: #e4e8ea; font: 16px/1.45 Barlow, system-ui, sans-serif; }
main { max-width: 1180px; margin: 0 auto; padding: 32px 20px 80px; }
h1 { font-size: 34px; margin: 0 0 4px; } h2 { margin: 40px 0 6px; font-size: 22px; } a { color: #7cc4f0; }
article { display: grid; grid-template-columns: 74px 1fr 350px; gap: 18px; padding: 16px 0; border-top: 1px solid #1f2a32; }
b { display: block; } i { font-style: normal; font-size: 13px; font-weight: 600; color: #79d6a0; } .WATCH i { color: #f0bf5e; } .OPEN i { color: #ff8a66; }
h3 { margin: 0 0 4px; font-size: 17px; font-weight: 600; } p { margin: 0 0 4px; color: #b3bfc7; } small { color: #7d8b94; }
.pics { display: flex; flex-wrap: wrap; gap: 8px; } img { height: 92px; border-radius: 4px; display: block; }
@media (max-width: 860px) { article { grid-template-columns: 56px 1fr; } .pics { grid-column: 2; } }
</style></head><body><main>
<h1>What was asked, and the proof</h1>
<p>${R.length} lines: ${count('DONE')} done, ${count('WATCH')} to watch, ${count('OPEN')} open. Pictures come from the shipped page. <a href="../">Back to the stations</a></p>
${areas
  .map(
    (a) =>
      `<h2>${esc(a)}</h2>\n${R.filter((r) => r.area === a)
        .map(line)
        .join('\n')}`,
  )
  .join('\n')}
</main></body></html>
`,
);
console.log(`${R.length} lines, ${count('DONE')} done, ${count('WATCH')} watch, ${count('OPEN')} open`);
