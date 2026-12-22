/* Builds the world: layout -> flow fields + Blender parts -> light -> meshes -> textures.
 *   node tools/build.mjs [draft|final] [from] [--part coast] [--kind passive]
 * from = layout | parts | ready | bake | pack (default layout). CPU stages run in
 * parallel; the GPU bakes run one after another, because two at once only take turns. */
import { spawn } from 'node:child_process';
import { mkdirSync, openSync, readFileSync, copyFileSync } from 'node:fs';
const arg = process.argv.slice(2);
const opt = (n) => {
  const i = arg.indexOf('--' + n);
  return i < 0 ? null : arg[i + 1];
};
const final = arg[0] === 'final';
const stages = ['layout', 'parts', 'ready', 'bake', 'pack'];
const from = Math.max(0, stages.indexOf(arg[1] && !arg[1].startsWith('--') ? arg[1] : 'layout'));
const BL = process.env.BLENDER || 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe';
const kinds = opt('kind') ? [opt('kind')] : ['active', 'passive'];
const parts = opt('part') ? opt('part').split(',') : ['nuclear', 'shell', 'hall', 'coast'];
mkdirSync('build/log', { recursive: true });
const t0 = Date.now();
const say = (m) => console.log(((Date.now() - t0) / 1000).toFixed(0).padStart(4) + 's  ' + m);
function run(name, cmd, args) {
  return new Promise((ok, no) => {
    const log = `build/log/${name}.log`,
      fd = openSync(log, 'w');
    const p = spawn(cmd, args, { stdio: ['ignore', fd, fd], env: { ...process.env, OMP_NUM_THREADS: '3' } });
    p.on('exit', (c) => {
      const txt = readFileSync(log, 'utf8');
      const bad = c !== 0 || /Traceback|^Error: (?!Not freed)/m.test(txt);
      if (bad) {
        console.error(txt.split('\n').slice(-14).join('\n'));
        no(new Error(name + ' failed, see ' + log));
      } else {
        say(name);
        ok(txt);
      }
    });
  });
}
const py = (n, ...a) => run(n, 'py', ['-3', ...a]);
const bl = (n, ...a) => run(n, BL, ['-b', '--factory-startup', '-P', ...a]);
async function pool(jobs, n) {
  let i = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (i < jobs.length) await jobs[i++]();
    }),
  );
}
try {
  if (from <= 0) {
    await py('layout', 'tools/world/layout.py');
    copyFileSync('build/layout.json', 'assets/world/layout.json');
  }
  const J = [];
  if (from <= 0) for (const k of kinds) J.push(() => py('field_' + k, 'tools/world/fields.py', k));
  if (from <= 1)
    for (const k of kinds) for (const p of parts) J.push(() => bl(`${k}_${p}`, 'tools/blender/build.py', '--', k, p));
  await pool(J, 5);
  if (from <= 2) await Promise.all(kinds.map((k) => bl('ready_' + k, 'tools/blender/bake.py', '--', 'ready', k)));
  const L =
    opt('layers') ||
    (final ? 'day:2048:96,lamps:2048:128,glow:1024:128,fire:1024:128' : 'day:1024:24,lamps:1024:24,glow:512:24,fire:512:24');
  if (from <= 3) for (const k of kinds) await bl('bake_' + k, 'tools/blender/bake.py', '--', 'all', k, L);
  await Promise.all([
    ...kinds.map((k) => bl('mesh_' + k, 'tools/blender/bake.py', '--', 'mesh', k)),
    ...kinds.map((k) => py('light_' + k, 'tools/world/lightmaps.py', k)),
  ]);
  say('done');
} catch (e) {
  console.error(String(e.message || e));
  process.exit(1);
}
