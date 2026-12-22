/* Downloads the CC0 maps and the sky from Poly Haven, for tools/world/textures.py and sky.py.
 *   node tools/world/fetch.mjs <empty folder>
 * About 65 MB of pictures and a 75 MB sky. Only the build needs them, the page does not. */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
const out = process.argv[2];
if (!out) throw new Error('say where to put them');
mkdirSync(out, { recursive: true });
const MAPS = {
  concrete_layers_02: '2k',
  concrete_wall_008: '1k',
  gravel_embedded_concrete: '1k',
  concrete_floor_worn_001: '1k',
  corrugated_iron_02: '1k',
  cliff_side: '2k',
  excavated_soil_wall: '1k',
  rocky_terrain_02: '2k',
  aerial_rocks_02: '2k',
  clean_asphalt: '1k',
  damp_beach_sand: '1k',
  metal_plate: '1k',
};
const SKY = 'kloofendal_48d_partly_cloudy_puresky';
const list = async (n) => (await fetch('https://api.polyhaven.com/files/' + n)).json();
const jobs = [];
for (const [name, size] of Object.entries(MAPS)) {
  const f = await list(name);
  for (const [k, to] of [
    ['Diffuse', 'diff'],
    ['nor_gl', 'nor'],
    ['arm', 'arm'],
  ])
    jobs.push([f[k][size].jpg.url, `${name}_${to}.jpg`]);
}
jobs.push([(await list(SKY)).hdri['8k'].hdr.url, 'sky_8k.hdr']);
let i = 0;
await Promise.all(
  Array.from({ length: 6 }, async () => {
    while (i < jobs.length) {
      const [url, name] = jobs[i++],
        to = `${out}/${name}`;
      if (existsSync(to)) continue;
      const r = await fetch(url);
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      writeFileSync(to, Buffer.from(await r.arrayBuffer()));
    }
  }),
);
console.log(jobs.length, 'files in', out);
