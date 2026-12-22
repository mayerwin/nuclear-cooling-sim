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

- A camera that eases into place is not where the check thinks it is. Give it an
  instant mode for tests.
- A background browser tab, a sleeping laptop or a dragged time bar gives a huge
  time step. Clamp it everywhere.
- Shader programs compile on first use: draw everything once while the intro
  covers the screen, or the first explosion freezes the page.
- Cached modules and new data do not mix. `tools/stamp.mjs` puts a hash on every
  URL, code and data alike.
- Half-float targets lose small steps. The sea and the tracers need 32 bits.
- `discard` in a shader that also writes depth turns off early depth tests; keep
  it to the materials that need it.
- Bakes run one at a time: two on one GPU take longer than one after the other.
- Phones: no multisampling, half the field, a cap on pixels rather than on
  ratio, and a controller that lowers the resolution when frames get slow.
- Reduced motion, keyboard and captions for screen readers are cheap at the
  start and expensive at the end.
