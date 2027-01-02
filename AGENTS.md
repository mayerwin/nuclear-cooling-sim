# Agents

This is `nuclear-cooling-sim`: a static, no-build browser page (three.js, WebGL
2) that shows two nuclear stations side by side, one cooled by pumps and one
cooled passively, through the same accidents. It is deployed by GitHub Pages from
`main` at https://mayerwin.github.io/nuclear-cooling-sim/. The owner is
mayerwin.

Read `HANDOFF.md` next: where the work stands and what to do first.

## The owner's rules

- Fix what is asked. Do not add work that was not asked for: no extra
  branches, no pull requests, no more trackers (the owner asked for Tidesight,
  put into the page by `pages.yml`; events go through `src/track.js`), no documents beyond the ones below.
- Verify by rendering and reading the picture, never by reading code. A claim
  about the picture comes with the screenshot that shows it.
- Every review point is a numbered line in `docs/requirements.json` with a
  proof screenshot captured from the shipped build (`node tools/proof.mjs`)
  and read against its caption. DONE only then; WATCH when met but fragile or
  below the bar; OPEN when not met.
- The model has no holes and no blocks: every vessel is a wall with a bore for
  each line, every pipe passes its wall and ends buried in the water it
  serves; no glass, no collars, rings or unexplained objects; nothing hollow
  that should read solid.
- Colours never change abruptly: every change is a gradient along a run, and a
  colour is only ever made from a temperature.
- No em dashes in any copy.
- Work on `main`, commit with the owner's git identity, and run the gate
  (`node tools/check.mjs`) before every push.
- The owner's library `../3d-fluid-simulator` is local-only until the owner
  says; never create a remote for it, and do not edit its tree. This page does
  not use it any more.

## Documents

- `AGENTS.md` (this file): standing instructions. Change it only when a rule
  or a tool changes.
- `HANDOFF.md`: the takeover document, rewritten from scratch when it changes.
  Never append a round to it: history is in git, evidence is in the register.
- `docs/requirements.json`: the register, rendered by `node tools/reqpage.mjs`
  to `docs/requirements.html` and linked from the help sheet. `SPECS.md` is the
  owner's specification; `README.md` is for visitors.
- `.claude/skills/cutaway-simulation`: how to make another simulation like this.
- Agents coordinate by messages, never through files in the tree.

## How to work

Node 22, no build step:

```
node tools/serve.mjs . 8099     static server; the tools expect 8099
node tools/stamp.mjs            after any edit under src/ or assets/: writes the hash of every
                                module and of the data into index.html (--check fails if stale)
node tools/look.mjs "<query>" <outdir> '<steps>'     open the page, do things, save pictures
node tools/check.mjs [paper] [start] [runs] [views] [phone] [films] [small] [hands] [hammer] [words] [french]     THE GATE, a minute or two a part
node tools/proof.mjs [name ...]     the pictures of the register, into docs/proof
node tools/reqpage.mjs          rebuild docs/requirements.html
node src/sim/test.mjs           the physics checks alone, 20 s
node src/sim/audit.mjs          looks for things that cannot be true together, in every accident
node tools/narrate.mjs          records the lines of src/story/narration.js that changed (--check: all there?)
prettier --write "src/**/*.{js,mjs,css}" "tools/*.mjs"     the format of the source
```

The page's query: `quick` (no start screen), `scenario=`, `t=` seconds,
`view=`, `focus=active|both|passive`, `quality=high|medium|low`, `lang=en|fr`,
`guided=0` (both clocks run side by side, no narrator; the default is the guided film).
In the console `app` holds everything: `app.player.load('tsunami', { t: 3000 })`,
`app.go('core', 'passive')`, `app.rig.snap = true` (no camera travel).

The loop for a change: edit, stamp, look at what changed and read the picture,
check, proof, read the new proofs, update the register line, reqpage, commit on
main, push.

### Where things are

```
src/sim/       model.js the physics, scenarios.js what goes wrong, run.js plays and keeps a run
src/story/     narration.js what the narrator says, film.js the beats: one station, then the same moment again
               narration.fr.js the same lines in French, by the name of the recording
               atoms.js the chain reaction, worked out and drawn: the same for any moment asked
src/i18n.js    the languages: English is the key, everything on its way to the screen goes through tr()
src/lang/      fr.js the French of everything that is not spoken
src/track.js   tells the owner's analytics what visitors do; silent without the tag
src/voice.js   plays the recordings and keeps film and voice together
src/player.js  time: which run, where in it, how fast; free, or along the film
src/render/    world.js reads the model and sets everything drawn; surface.js solids, fluid.js the
               section, tops.js the water behind it, sea.js, fx.js smoke, fire and pieces, breaks.js where
               pipes tear, machines.js tubes and fuel, flip.js the melted fuel
               as a liquid and melt.js its picture, shore.js the far land, power.js the current and
               the line, extras.js the wrecked engines and the drop, falls.js water that falls through
               the air and the steam in the chimney, arrows.js the way of the heat,
               stage.js the camera's eye and the light on one thing
src/view/      rig.js camera and views
src/ui/        tape.js the chain, director.js where to look, things.js what things are, card.js pictures,
               atoms and maps beside the story, kept above the words, panels.js words and sheets, labels.js, controls.js hands,
               hammer.js what can be broken by hand, and where
tools/world/   layout.py THE drawing, fields.py the flow, textures and light packing
tools/blender/ the steel (kit, nuclear, shell, hall, coast), bake.py the light, fx_*.py the effects,
               stills.py the lamp and the button (assets/img)
```

The narrator is Google Cloud text to speech, voices `en-GB-Chirp3-HD-Zephyr` and
`fr-FR-Chirp3-HD-Zephyr`. Recording needs gcloud signed in and `GCP_PROJECT`; only changed lines are sent. Listen, or have a
speech recogniser read them back, before you ship. Then `tools/align.py` finds when each word is said (Python with
faster-whisper, no network, some six seconds a line): the light in the words, `src/ui/spoken.js`, follows it.

`World.apply` in `src/render/world.js` is the only bridge from the model to the
picture.

### Changing the stations

Sizes live in `tools/world/layout.py`, in metres, as cavities. Steel and flow are
both made from it. Never edit the files in `assets/world` by hand.

```
node tools/world/fetch.mjs <folder>            once: the CC0 maps and the sky
py -3 tools/world/sky.py <folder>/sky_8k.hdr   once: writes build/sky_bake.hdr
py -3 tools/world/textures.py <folder>         only when a texture changes
node tools/build.mjs draft                     everything with quick light, about 4 minutes
node tools/build.mjs final bake                the light at full quality, about 12 minutes
node tools/build.mjs draft parts --part hall   one part only
```

`build/` is scratch and not in git. The effects are made one by one, see the
heads of `tools/blender/fx_gas.py`, `fx_pack.py` and `fx_dome.py`; run them with
`--work` outside the repository.

Python needs numpy, scipy, shapely, opencv-python and Pillow. Blender 5.3 is
expected at `C:/Program Files/Blender Foundation/Blender 5.3/blender.exe`, or set
`BLENDER`.

## The owner's laptop

Windows 11. Git Bash runs the tools; PowerShell does process and registry
work. `py -3` is Python. Playwright is not global: set
`PW_MODULE=<path to playwright/index.mjs> PW_CHROME=chrome PW_GPU=1 PW_HEADED=1`
and `PW_URL=http://<lan ip>:8099/`, because a VPN kills loopback. One headed
GPU browser at a time: `tools/pw.mjs` takes an advisory lock
(`fluidsim-browser.lock` in the temp directory, shared with the library's
tools; the `.log` beside it says who held it and when; read it before killing
anything). The browser draws on the Intel GPU, Blender on the NVIDIA one. The
owner's trading workstation runs an embedded Chromium: quote frame costs only
against a run taken under the same load.

## Traps

- Write patch scripts with a file-writing tool and run them with node.
  Heredocs and `node -e` strings eat backslashes here.
- The tree is CRLF. A patch matches on LF and writes CRLF back; `stamp.mjs`
  hashes over LF.
- Do not edit modules while a gate or proof run is loading pages. Commit only on
  a "proof ok" and a "gate ok" you have read.
- A label or a word that is only right most of the time flickers: lean on the
  model's `status`, which has hysteresis.
- Sampling a height or a level across a wall with a linear filter draws
  curtains. `texelFetch` the wet neighbours.
- The words of a story live twice: `scenarios.js` (free mode, read) and
  `narration.js` (guided, spoken), and each again in French: `lang/fr.js` and
  `narration.fr.js`. Change all, record, and run `check.mjs words`, which names what
  has no French. A sheet is translated as a whole (`localize`): no `tr()` inside its HTML.
- Under the tools (frame limiter off, a busy laptop) Chrome 159 now and then ends a page
  itself: "Target crashed", 0xc0000005, always at the same instruction, a deliberate write to
  zero. Three pages at once do it nearly every time, one page rarely; the page of
  2026-12-22 did it too. Not seen with the frame limiter on, so set `PW_LIMIT=1` unless you
  measure speed. The cause is not known.
- An effect must be right when someone jumps into the middle of it: test it one
  second, one minute and one day after its event.
- Light layers are stored as sqrt(x / 3). Two bakes on one GPU take longer than
  one after the other.
- Mantaflow writes `waveletNoiseTile.bin` (25 MB) into the current folder.
