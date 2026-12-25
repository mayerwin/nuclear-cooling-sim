# Handoff

Read `AGENTS.md` first.

## Where it stands

The page was rebuilt from nothing on 2026-12-22. The owner found the sound perfect
and the picture nice, but the two stations hard to follow, twice. So since
2026-12-24 it opens as a **guided film with a narrator**: the active station alone,
then the clock runs back and the passive one goes through the same moment. Every
story plays like that, one after the other. Taking the camera pauses it. "Active",
"Both" and "Passive" in the bar leave the film and let both clocks run, as before.

- The beats: `src/story/film.js`. The words: `src/story/narration.js`. The voice:
  `src/voice.js`, recorded by `tools/narrate.mjs`.
- Consistency: `src/sim/audit.mjs` holds the rules of what cannot be true together
  (a fire under water was the first). Add a rule when you find another.
- What leads the eye: the chain (`src/ui/tape.js`), the light and the arrows
  (`src/ui/director.js`, `src/render/stage.js`, `src/render/arrows.js`), the cards
  (`src/ui/things.js`).

The gate passes in all parts and every line of the register has been read against
its picture. What is not DONE there:

- **The voice (N3).** A recogniser understood every line; the owner has not listened yet.
- **Real phones (S3).** Only the emulator: layout is right, speed is unknown.
- **Safari (S4).** Playwright's Firefox and WebKit ran the version of 2026-12-22, before
  the narrator. A real Safari was never tried; it is the strictest about sound.
- **A 14 year old (P2).** Not asked.

## Known limits, in case someone asks

- The release figures are estimates set against Fukushima and Chernobyl. The
  Three Mile Island run is sensitive: a few minutes in the timing of the valve
  or the pumps change how much melts.
- In the runaway reactor the active station stands in for a Soviet RBMK. Its fire
  after the explosion is told by the story (`Player.sample`), not worked out.
- A run that the visitor changes (a broken pipe, passive safety off) has a film too,
  with words but no voice: nobody can record what has not been thought of.
- The turbine hall and the sea side are the same for both stations on purpose.
- The machines stand on one plane and are drawn wide. The help sheet says so.
- The passive station's roof tank is not endless: about three days, then a hose
  fills it. After that, or without it, air alone carries most of the heat.

## If you continue

1. The owner has a ranked list of ten improvements (2026-12-24). Build only what
   they pick.
2. Show the film to someone who knows nothing of reactors, say nothing, and ask
   afterwards why one station held.
3. Open it on a real phone and in a real Safari, with the sound on. Pictures a second
   are in Settings; the `low` row of `src/quality.js` is the one to adjust.
