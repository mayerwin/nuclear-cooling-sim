# Verifying, and the traps

## Look at it

The only proof is a picture. `tools/look.mjs` opens the page at a scenario, a
time and a view, runs a line of script and saves what it sees:

```
node tools/look.mjs "quick&scenario=tsunami&t=3000" build/look '[{"wait":3000,"n":"wave"}]'
```

Look at full size, then at the size of a phone, then at a tile sheet of every
scenario next to each other. The tile sheet finds what single pictures do not:
one accident that is too dark, a view that is always the same.

## The gate

`tools/check.mjs`, in parts of a minute or two each: no heavy download before the
button, every scenario runs, every view at every size with no text on other
text, no console error. Collisions of labels are computed, not judged.

## Traps that cost hours

- Small contradictions cost trust: here an engine burned under water. Write down
  what cannot be true together (fire and flood, a pump that runs without power, a
  dry boiler that steams) and let a script look for it in every second of every
  run (`src/sim/audit.mjs`). It found more than looking did.
- A browser lets a page speak only after a click, and only from the audio element
  that was started inside that click. Keep that one element and change its source.
- A camera that eases into place is not where the check thinks it is. Give it an
  instant mode for tests.
- A background browser tab, a sleeping laptop or a dragged time bar gives a huge
  time step. Clamp it everywhere.
- Shader programs compile on first use, one after the other: 7 seconds of frozen
  page here. `Stage.warm` compiles them side by side with `compileAsync` and
  uploads the textures one per turn while the bar moves; the wait fell from 11 to
  4 seconds and nothing freezes later.
- The WebKit tried had no `OffscreenCanvas`: use a plain canvas. Open
  the page in Playwright's Firefox and WebKit once before calling it done.
- Cached modules and new data do not mix. `tools/stamp.mjs` puts a hash on every
  URL, code and data alike.
- Anything that steps through time must be tried at ten pictures a second. The
  sea was perfect at 60 and went to infinity at 10, because its step grew with
  the frame. Cap the step, take more of them, and put a ceiling on the result.
- Half-float targets lose small steps. The sea and the tracers need 32 bits.
- `discard` in a shader that also writes depth turns off early depth tests; keep
  it to the materials that need it.
- Bakes run one at a time: two on one GPU take longer than one after the other.
- Phones: no multisampling, half the field, a cap on pixels rather than on
  ratio, and a controller that lowers the resolution when frames get slow.
- Reduced motion, keyboard and captions for screen readers are cheap at the
  start and expensive at the end.
