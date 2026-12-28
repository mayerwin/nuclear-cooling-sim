/* Records the narrator: Google Cloud Text-to-Speech, voice Chirp 3 HD "Zephyr", British English and French.
 *
 *   node tools/narrate.mjs            both languages: only the lines whose words changed, or that have no recording yet
 *   node tools/narrate.mjs --all      everything again
 *   node tools/narrate.mjs --check    exit 1 if a line has no recording of exactly these words, or no time for each of them
 *
 * The words are in src/story/narration.js and narration.fr.js. Nothing else is sent. Needs the gcloud CLI signed in, ffmpeg, and a
 * Google Cloud project with the Text-to-Speech API on, named in GCP_PROJECT. These voices are free up to a
 * million characters a month; all the lines together are about 31,000.
 * The hash in a file's name is made of the voice and the words, so a change can never play old words.
 * Then tools/align.py finds when each word is said, for the light that runs through the words on the screen
 * (src/ui/spoken.js). That needs Python with faster-whisper, no network, and two seconds a line.
 */
import { execSync, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, unlinkSync, readdirSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { lines } from '../src/story/narration.js';
import { SAY_FR } from '../src/story/narration.fr.js';
import { set } from '../src/lang/fr.js';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const all = process.argv.includes('--all'),
  check = process.argv.includes('--check'),
  english = lines();
// [voice, language, where the recordings go, the lines]
const TONGUES = [
  ['en-GB-Chirp3-HD-Zephyr', 'en-GB', 'assets/audio/voice', english],
  ['fr-FR-Chirp3-HD-Zephyr', 'fr-FR', 'assets/audio/voice/fr', english.map(([id]) => [id, SAY_FR[id] || ''])],
];
const project = process.env.GCP_PROJECT;
let token = '',
  bad = 0;
const signIn = () => {
  if (!project) throw new Error('set GCP_PROJECT');
  token = execSync(process.platform === 'win32' ? 'gcloud.cmd auth print-access-token' : 'gcloud auth print-access-token', {
    encoding: 'utf8',
    timeout: 60000,
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim();
};
for (const [VOICE, languageCode, DIR, L] of TONGUES) {
  const INDEX = DIR + '/index.json',
    hash = (t) =>
      createHash('sha1')
        .update(VOICE + '|' + t)
        .digest('hex')
        .slice(0, 10),
    old = existsSync(INDEX) ? JSON.parse(readFileSync(INDEX, 'utf8')) : {},
    name = (id, t) => `${id}.${hash(t)}.mp3`,
    has = (id, t) => t && old[id] && old[id].f === name(id, t) && existsSync(`${DIR}/${old[id].f}`),
    // the words as the page shows them: in French some of them hang together
    split = (t) => (languageCode === 'fr-FR' ? set(t) : t).split(' '),
    timed = (x, t) => x.w && x.w.split(' ').length === split(t).length * 2;
  if (check) {
    const miss = L.filter(([id, t]) => !has(id, t)).map(([id]) => id);
    console.log(
      languageCode + ': ' + (miss.length ? 'no recording of these words: ' + miss.join(' ') : `${L.length} lines recorded`),
    );
    const late = L.filter(([id, t]) => has(id, t) && !timed(old[id], t)).map(([id]) => id);
    if (late.length) console.log(languageCode + ': no time for each word: ' + late.join(' '));
    if (miss.length || late.length) bad++;
    continue;
  }
  mkdirSync(DIR, { recursive: true });
  const index = {},
    todo = [];
  for (const [id, t] of L)
    if (!all && has(id, t)) index[id] = old[id];
    else todo.push([id, t]);
  let chars = 0;
  if (todo.length && !token) signIn();
  const one = async ([id, t]) => {
    for (let go = 0; go < 4; go++) {
      const r = await fetch('https://texttospeech.googleapis.com/v1/text:synthesize', {
          method: 'POST',
          headers: { authorization: 'Bearer ' + token, 'x-goog-user-project': project, 'content-type': 'application/json' },
          body: JSON.stringify({
            input: { text: t },
            voice: { languageCode, name: VOICE },
            audioConfig: { audioEncoding: 'MP3' },
          }),
        }),
        j = await r.json();
      if (r.ok) {
        const f = name(id, t);
        writeFileSync(`${DIR}/${f}`, Buffer.from(j.audioContent, 'base64'));
        const s = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', `${DIR}/${f}`], {
          encoding: 'utf8',
        });
        index[id] = { f, s: Math.round(s * 100) / 100 };
        chars += t.length;
        return;
      }
      if (r.status !== 429 && r.status < 500) {
        console.error(id, r.status, j.error && j.error.message);
        break;
      }
      await new Promise((q) => setTimeout(q, 4000 * (go + 1)));
    }
    bad++;
  };
  await Promise.all(
    [0, 1, 2, 3].map(async () => {
      while (todo.length) await one(todo.shift());
    }),
  );
  const sorted = {};
  for (const [id] of L) if (index[id]) sorted[id] = index[id];
  // when each word is said: hundredths of a second, each counted from the last
  const jobs = L.filter(([id, t]) => sorted[id] && !timed(sorted[id], t)).map(([id, t]) => [
    id,
    `${DIR}/${sorted[id].f}`,
    split(t),
  ]);
  if (jobs.length) {
    const [py, ...first] = process.platform === 'win32' ? ['py', '-3'] : ['python3'],
      r = execFileSync(py, [...first, 'tools/align.py', languageCode.slice(0, 2)], {
        input: JSON.stringify(jobs),
        maxBuffer: 1e8,
        stdio: ['pipe', 'pipe', 'inherit'],
      });
    for (const [id, T] of Object.entries(JSON.parse(r))) sorted[id].w = T.map((t, i) => t - (i ? T[i - 1] : 0)).join(' ');
  }
  writeFileSync(INDEX, JSON.stringify(sorted, null, 1) + '\n');
  const used = new Set(Object.values(sorted).map((x) => x.f));
  for (const f of readdirSync(DIR)) if (f.endsWith('.mp3') && !used.has(f)) unlinkSync(`${DIR}/${f}`);
  const sum = Object.values(sorted).reduce((a, x) => a + x.s, 0);
  console.log(
    `${languageCode}: ${chars} characters recorded, ${bad} failed; ${Object.keys(sorted).length} lines, ${Math.round(sum / 60)} minutes in all`,
  );
}
process.exit(bad ? 1 : 0);
