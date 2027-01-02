# Handoff

Read `AGENTS.md` first.

## Where it stands

The page opens as a **guided film with a narrator**: the active station alone, then
the clock runs back and the passive one goes through the same moment. At the worst
moment the clock stops and both cores stand side by side. Every story plays like
that, one after the other. Taking the camera pauses it. "Active", "Both" and
"Passive" in the bar leave the film and let both clocks run.

It speaks **English and French**, follows the browser and can be changed in
Settings. Cards beside the story show what the cut cannot: the atoms in the fuel, the
leftover heat, the lamp of 1979, the button of 1986, the land that has to be left.

**The tour starts from nothing**: one flame under one loop of pipes, then the station
as that loop, built large. The loop (`assets/img/bench.mp4`) is a recording of the
owner's fluid library, made by `tools/bench.mjs` of the films' repository; the chain
reaction (`src/story/atoms.js`) is worked out live. The films use both too.

**What the narrator names is drawn**: the pressurised tanks, the steam pump, the
drain in the floor, the fire engine and its hose, the weeds, the burning cables, the
lid of the reactor. Keep it so: a word with nothing in the picture is a defect.

**The hammer** (`src/ui/hammer.js`) breaks twelve kinds of part: the pipes, the reactor
building, the engines, the batteries, the power line. Each has one place where it gives
way (`SPOTS` in `src/render/breaks.js`) and a case in `breakPipe` in the model. Anything
else rings and says that it is not worked out: do not fake a break.

- The beats: `src/story/film.js`. The words: `src/story/narration.js` and
  `narration.fr.js`. The voice: `src/voice.js`, recorded by `tools/narrate.mjs`.
- Languages: `src/i18n.js`, `src/lang/fr.js`. A third one needs those two files, a
  line in `LANGS`, `speak()` and `TONGUES` in `tools/narrate.mjs`.
- What comes, goes or falls with a story (crane, lid, fire engine, weeds) is a `dyn_`
  part of the Blender files, moved by `Extras.loose` in `src/render/extras.js`.
- Consistency: `src/sim/audit.mjs` holds the rules of what cannot be true together.
  Add a rule when you find another.
- What leads the eye: the chain (`src/ui/tape.js`), the light and the arrows
  (`src/ui/director.js`, `src/render/stage.js`, `src/render/arrows.js`), the cards
  (`src/ui/card.js`, `src/ui/things.js`).

The gate passes in all parts. What is not DONE in the register:

- **The voice (N3).** The owner has not listened to the French.
- **Real phones (S3).** Only the emulator: layout is right, speed is unknown.
- **Safari (S4).** Playwright's Firefox and WebKit ran the version of 2026-12-22. A
  real Safari was never tried; it is the strictest about sound.
- **A 14 year old (P2).** Not asked.

## Known limits, in case someone asks

- The release figures are estimates set against Fukushima and Chernobyl; the maps at
  the end are drawn from them, not from a weather model. The Three Mile Island run is
  sensitive: a few minutes in the timing of the valve or the pumps change how much melts.
- With the passive safety off, the steel building stays closed for the three days at about
  0.7 MPa, near the limit of its code. The NRC (NUREG-1793, 19.1.2) expects that one would
  have to let steam out of it after the first day; the model does not.
- In the runaway reactor the active station stands in for a Soviet RBMK. Its fire
  after the explosion is told by the story (`Player.sample`), not worked out.
- A run that the visitor changes (a broken pipe, passive safety off) has a film too,
  with words but no voice: nobody can record what has not been thought of.
- The turbine hall and the sea side are the same for both stations on purpose.
- The machines stand on one plane and are drawn wide. The help sheet says so.
- The passive station's roof tank is not endless: about three days, then a hose
  fills it. After that, or without it, air alone carries most of the heat.
- The valves of the passive station open without power. In a real AP1000 the last and
  largest ones need a pulse from its batteries, so burnt batteries matter more there
  than here.
- It works out every accident and every broken part, but not what a blow does to a
  wall: nobody can throw something at a station and get an honest answer.
- Speed: the graphics chip is the limit, not the processor. Halving the smoothing of
  edges or the depth of the colours would be faster and was left out: both show.

## If you continue

1. Show the film to someone who knows nothing of reactors, say nothing, and ask
   afterwards why one station held.
2. Open it on a real phone and in a real Safari, with the sound on. Pictures a second
   are in Settings; the `low` row of `src/quality.js` is the one to adjust.
