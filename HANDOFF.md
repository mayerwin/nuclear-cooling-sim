# Handoff

Read `AGENTS.md` first.

## Where it stands

On 2026-12-22 the whole page was rebuilt from nothing: new model, new geometry
and light from Blender 5.3, new water, sea, effects, camera, words and sound. Of
the old version only the idea, the specification, the surf recording and two
tools (`serve`, `pw`) are left. The old code is in git history. The owner's fluid
library is not used any more: one flow field on one plane, solved beforehand,
gave a better picture for less work.

The gate passes in all parts and every line of the register has been read
against its picture. What is not DONE there:

- **Sound (N1, N2).** Levels and spectrum were measured. Nobody has listened.
- **Real phones (S3).** Only the emulator: layout is right, speed is unknown.
- **Safari (S4).** The Firefox and WebKit builds of Playwright run the page and draw it
  right. A real Safari, on a Mac or an iPhone, was never tried.
- **A 14 year old (P2).** Not asked.

## Known limits, in case someone asks

- The release figures are estimates set against Fukushima and Chernobyl. The
  Three Mile Island run is sensitive: a few minutes in the timing of the valve
  or the pumps change how much melts.
- In the runaway reactor the left station stands in for a Soviet RBMK. Its fire
  after the explosion is told by the story (`Player.sample`), not worked out.
- The turbine hall and the sea side are the same for both stations on purpose.
- The machines stand on one plane and are drawn wide. The help sheet says so.

## If you continue

1. Listen to it, on speakers and on a phone (`src/audio.js`, one place for all
   levels: `LEVEL` at the top).
2. Open it on a real phone, look at Settings for the pictures a second, and
   adjust the `low` row of `src/quality.js`.
3. Open it in Safari on a Mac and on an iPhone.
