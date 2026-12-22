# The model

`src/sim/model.js` (physics), `scenarios.js` (what goes wrong), `run.js` (plays
and keeps a run), `test.mjs` (checks). No DOM, no Three.js: it runs in node.

## The shape

```
createPlant(kind, options) -> state          plain object
advance(state, dt)                           one step; dt chosen from how fast things change
readout(state) -> { level, tFuel, qPrimary, ... }   the only thing the picture may read
simulate(id, { breaks, ... }) -> run         run.sample(t), run.events, run.chapters, run.pace(t), run.verdict
```

- **Run it all, then play it.** Keep samples closely enough to blend between
  them. Dragging time, slow motion, jumping to a chapter and "watch again" then
  cost nothing, and a run is the same every time.
- **Readouts are fractions or plain units** (0 to 1 of rated flow, °C, metres of
  level as a fraction). Write the list down before anyone draws: it is the
  contract between model and picture.
- **Scenarios only break things.** "At 14 s the diesels fail." What follows is
  the model's business.
- **Events carry an id.** The effects and the sound listen for ids
  (`explosion`, `flood`, `break-hotleg`), never for times.

## How much physics

Enough that the consequences are not chosen: energy, mass, saturation, decay
heat, buoyancy against friction, a few slices of the thing that overheats. Less
than a study: no grids, no iteration that can fail. If a result needs a fudge,
write it beside the number and list it in the limits.

## Checks worth writing

1. The books close: mass and energy in = out + stored, every run.
2. The timeline matches published events within a stated band.
3. The words are true: for each chapter's sentence, test the numbers behind it.
4. A run handed to the page never contains a NaN, and `sample` is continuous
   except where it should not be.
5. The good design's failures are failures.
