# Handoff

Read `AGENTS.md` first.

## Where it stands

The page was rebuilt from nothing on 2026-12-22: model, geometry and light from
Blender 5.3, water, sea, effects, camera, words and sound. The owner then looked
at it: the sound is perfect, the picture is nice, but it was hard to follow. A
second round the same day fixed the owner's points and built ten ideas of a
critical reviewer. The page now leads the eye:

- the chain of five links at the top (`src/ui/tape.js`), with what knocked each
  link over and where the heat goes;
- a light on what the words speak of, first one station, then the other
  (`src/ui/director.js`, last pass of `src/render/stage.js`), and arrows along
  the circuit that matters (`src/render/arrows.js`);
- a normal day that is a tour of nine steps, some of which borrow a hidden run
  (`ASIDES` in `src/sim/scenarios.js`, `Player.sample`);
- a city that is lit by the turbines (`src/render/city.js`, `power.js`);
- cards for everything (`src/ui/things.js`), and an end sheet with both chains.

The gate passes in all parts and every line of the register has been read
against its picture. What is not DONE there:

- **Real phones (S3).** Only the emulator: layout is right, speed is unknown.
- **Safari (S4).** The Firefox and WebKit builds of Playwright ran the version of the
  morning. A real Safari, on a Mac or an iPhone, was never tried.
- **A 14 year old (P2).** Not asked.

## Known limits, in case someone asks

- The release figures are estimates set against Fukushima and Chernobyl. The
  Three Mile Island run is sensitive: a few minutes in the timing of the valve
  or the pumps change how much melts.
- In the runaway reactor the active station stands in for a Soviet RBMK. Its fire
  after the explosion is told by the story (`Player.sample`), not worked out.
- The turbine hall and the sea side are the same for both stations on purpose.
- The machines stand on one plane and are drawn wide. The help sheet says so.
- The passive station's roof tank is not endless: about three days, then a hose
  fills it. After that, or without it, air alone carries most of the heat.

## If you continue

1. Show it to someone who knows nothing of reactors, say nothing, and ask
   afterwards why one station held.
2. Open it on a real phone, look at Settings for the pictures a second, and
   adjust the `low` row of `src/quality.js`.
3. Open it in Safari on a Mac and on an iPhone.
