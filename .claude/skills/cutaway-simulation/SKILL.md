---
name: cutaway-simulation
description: Build a photoreal, easily understood 3-D cutaway simulation of a machine, building or process that runs in a browser with no build step - Blender models and bakes everything that stands still, a real model computes the story, and one solved flow field moves water, steam and air through the cut. Use when the user wants a "hyper realistic but simple" explainer, "show how X works inside", a cutaway of a plant, engine, ship, dam, brewery, volcano, heart, house or data centre, two designs compared side by side through the same event, or a simulation people enjoy watching. SKIP for charts and dashboards, flat or isometric 2-D explainers (use isometric-explainer), games with a goal, and models a user must orbit freely from every side.
---

# Cutaway simulation

The nuclear station in this repository is the worked example and the template.
Every file named here is in it; copy, then change the layout, the model and the
words.

## The idea in six lines

1. **Cut the subject on one flat plane.** Everything that matters touches that
   plane. The viewer looks at the cut from the front, a little from above and
   the sides, never from behind.
2. **Blender makes everything that stands still**, including its light. The
   browser never computes a shadow.
3. **Everything that flows lives in one 2-D field on the cut**, solved offline,
   scaled live by the model's own flow rates.
4. **The model runs the whole story up front** in under a tenth of a second,
   so time can be dragged like a video.
5. **The picture is a function of the model's numbers.** No animation is
   scripted; a changed number changes the picture.
6. **Two subjects, mirrored, same event.** A comparison explains more than a
   description, and costs one more bake.

## What makes it look real

In order of what it gave for the work put in:

| | why it works | where |
|---|---|---|
| Light baked with Cycles, in separate layers | soft light in deep rooms is what the eye reads as real; layers let the lamps fail and the fire glow | `references/world.md` |
| Real thickness and true joints | a wall with a bore, a pipe that opens into a vessel; no rings, no caps, no overlaps to explain away | `references/world.md` |
| Water with depth, not a coloured surface | light is absorbed by the distance to the wall behind it, and the background bends | `references/fluid.md` |
| Movement that turns corners | a solved field, so water swirls in a bowl and speeds up in a throat | `references/fluid.md` |
| Simulated smoke, steam, fire, debris | filmed once in Blender, played back lit from two sides | `references/effects.md` |
| A horizon | sky, sea, land and haze; a model on a grey background is a model | `references/world.md` |
| One filmic grade over everything | bloom, tone curve, slight vignette, grain | `src/render/stage.js` |

## What makes it easy to understand

Read `references/story.md` before designing anything. The short form:

- Say the whole thing in one sentence first ("one needs pumps, the other only
  gravity"). Cut whatever does not serve that sentence.
- **Exaggerate what matters, remove what does not.** Pipes are three times too
  fat, there is one loop instead of four, the pump hall has no pump hall.
- Colour means one thing. Here it is temperature, and nothing else may use blue
  to orange.
- One title, one sentence per side, at any moment. Everything else is a label
  on the thing itself.
- Say where to look: light one thing, dim the rest, one side after the other, and
  keep a chain of causes at the top. A picture in which everything moves equally
  is admired and not understood.
- **Two things at once cannot be compared.** Show one, then run the clock back in
  sight and show the same moment in the other. This is the guided film
  (`src/story/film.js`), and it is the default; running side by side is one press away.
- Let a voice say the sentence, so the eyes stay on the picture. Record it ahead,
  one file per line, and let the voice keep the time of the film (`src/voice.js`).
- When the visitor touches anything, the story waits.
- Slow down for the seconds that matter; skip the empty hours.
- Show where the good side fails too. It is why people believe the rest.

## Order of work

Each step ends with a picture you have looked at. Do not start the next one on
a picture you would not show.

1. **Story** (`references/story.md`): the sentence, the events, what the viewer
   sees at each. One page.
2. **Look at the best photographs and cutaway drawings** of the subject, and
   list what is always there. Fact-check the machinery.
3. **Layout**: one file in metres, cavities only (`tools/world/layout.py`).
   Draw it as flat coloured shapes and check that a stranger can read it.
4. **Model** (`references/model.md`): one state, one step, checks against
   published numbers. It can be built at the same time as 5.
5. **World** (`references/world.md`): draft bake first (small maps, few samples,
   four minutes), final bake last (twelve).
6. **Fluid** (`references/fluid.md`).
7. **Renderer and controls**: `src/render`, `src/view`, `src/ui`. Reuse as is.
8. **Effects** (`references/effects.md`), one at a time, each behind a number.
9. **Words, labels, sound.**
10. **Verify** (`references/verify.md`): the gate, the phones, a stranger.

Steps 4, 5, 8 and the sound do not depend on each other. Give each to its own
agent with the layout file and a written contract (names and units of every
number that crosses over), and keep the fluid, the look and the words in one
head.

## Budgets that held

| | |
|---|---|
| before the start button | 1.5 MB, no WebGL work |
| narrator | 151 lines, 16 minutes, 4 MB a language, fetched two lines ahead |
| whole download | 18.5 MB: meshes and light 8, textures 3.5, effects 5, code 1 |
| light maps | 2 per station at 2048 px, WebP, two layers each |
| flow field | 784 x 640 cells, 12 bytes each, 0.35 MB zipped per station |
| the run | under 80 ms for three days, 100 seconds to watch |
| frame | 130 a second at 1600 x 900 on the laptop it was made on; phones draw fewer pixels |

## What to reuse, file by file

| copy unchanged | change the data in it | write anew |
|---|---|---|
| `src/render/{load,stage,merge,sea}.js`, `src/view/rig.js`, `src/player.js`, `src/story/film.js`, `src/voice.js`, `src/i18n.js`, `tools/narrate.mjs`, `src/ui/controls.js`, `src/render/{tops,arrows}.js`, `src/quality.js`, `tools/{stamp,look,check,serve,pw,proof,build}.mjs`, `tools/blender/{kit,bake,fx_gas,fx_pack}.py`, `tools/world/{lightmaps,textures,sky,section}.py` | `src/render/surface.js` (material table), `src/render/fluid.js` (region list, palette), `src/render/fx.js` (where things leak and burn), `src/ui/labels.js`, `src/ui/things.js` (points and words), `src/ui/tape.js` (the chain), `src/ui/director.js` (the spots), `tools/world/layout.py`, `tools/world/fields.py` (which circuits) | `src/sim/*`, `src/story/narration*.js`, `src/lang/*.js`, `src/ui/card.js`, `src/render/{machines,extras}.js`, `tools/blender/{nuclear,shell,hall,coast}.py` |
