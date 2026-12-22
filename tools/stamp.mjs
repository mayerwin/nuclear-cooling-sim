/* Cache busting for a site with no build step.
 *
 * GitHub Pages lets a browser keep files for a while, so a returning visitor
 * could run last week's module against this week's page. Every module gets
 * ?v=<hash of its own text> through the import map in index.html, so the
 * sources themselves stay clean, and the data files get one hash of their own
 * that src/render/load.js adds to every request.
 *
 *   node tools/stamp.mjs            write index.html
 *   node tools/stamp.mjs --check    exit 1 if that would change anything
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const check = process.argv.includes('--check');
const walk = (d) => readdirSync(d).flatMap((n) => (statSync(`${d}/${n}`).isDirectory() ? walk(`${d}/${n}`) : [`${d}/${n}`]));
const lf = (b) => b.toString('utf8').replace(/\r\n/g, '\n');
const hash = (...parts) => {
  const h = createHash('sha256');
  for (const p of parts) h.update(p);
  return h.digest('hex').slice(0, 8);
};

const modules = walk('src')
  .filter((f) => f.endsWith('.js'))
  .sort();
const imports = { three: './vendor/three/three.module.min.js' };
for (const f of modules) if (f !== 'src/main.js') imports['./' + f] = `./${f}?v=${hash(lf(readFileSync(f)))}`;
const data = hash(
  ...walk('assets')
    .filter((f) => /\.(gz|json|webp|png|mp3)$/.test(f))
    .sort()
    .flatMap((f) => [f, readFileSync(f)]),
);

const was = readFileSync('index.html', 'utf8'),
  crlf = was.includes('\r\n');
let html = lf(Buffer.from(was));
const put = (re, to) => {
  if (!re.test(html)) throw new Error('index.html has no ' + re);
  html = html.replace(re, to);
};
put(/<script type="importmap">[\s\S]*?<\/script>/, () => `<script type="importmap">${JSON.stringify({ imports })}</script>`);
put(/(<meta name="data-version" content=")[^"]*/, `$1${data}`);
put(/(href="src\/ui\/style\.css)[^"]*/, `$1?v=${hash(lf(readFileSync('src/ui/style.css')))}`);
put(/(src="src\/main\.js)[^"]*/, `$1?v=${hash(lf(readFileSync('src/main.js')), JSON.stringify(imports))}`);
if (crlf) html = html.replace(/\n/g, '\r\n');

if (html === was) console.log('stamp ok');
else if (check) {
  console.error('stamp out of date: run node tools/stamp.mjs');
  process.exit(1);
} else {
  writeFileSync('index.html', html);
  console.log('stamped');
}
