# Effects: simulate once, play many times

## Smoke, steam, fire, blast

`tools/blender/fx_gas.py` runs Mantaflow and renders with Cycles;
`fx_pack.py` packs 64 frames into one 8 x 8 WebP of 2048 px, about 1 MB each.

The four channels are what makes them sit in the scene:

| R | G | B | A |
|---|---|---|---|
| lit from the upper left | lit from the upper right | heat | opacity |

The app mixes R and G by the sun and the lamps, and turns B into fire colour, so
one picture works at noon, at night and over a glowing hole. They are drawn as
upright cards that fade where they meet solid things, using the depth buffer.

- Loops: drive every emitter with sines whose periods divide the loop, warm up,
  then cross-fade a short tail. The seam disappears.
- Leave empty room at the border of each cell, above all at the top. A plume
  that touches the edge shows a straight line in the sky.
- Turn a mirrored copy a little and run it at another speed: two cards read as
  a volume, one reads as a card.
- Flames need their own colour curve (`uFlame` in `fx.js`): red at the tips, orange,
  yellow only in the core. The curve that suits a fireball turns them pale. Give
  them a ragged base, dark smoke, and a place in front of the solid thing that
  burns: the soft edge against solids makes a fire inside a machine see-through.
- Render a preview at a quarter of the samples first and look at frames 1, 20,
  40 and 64 side by side.

## Things that break

`fx_dome.py`: Voronoi cracks with noisy faces, Bullet rigid bodies, then only
positions and quaternions are stored (118 shards, 190 frames, 1.5 MB). At the
event the whole dome is hidden and the shards take over from an identical pose.
The hole stays, because the shards end on the ground.

Give the simulation the ground of the finished picture: the roofs, the yard, the
quay, the bed of the inlet, the hill (`site()` in the script), and a wall along
the cut. A flat disc instead left stones hanging in the air over the water. Look
at every resting piece from two sides, and hide the ones that stop on nothing.

A tear in a wall is a `discard` in the surface shader inside a noisy sphere,
with the edge darkened. It shows the real thickness of the wall for free.

## Spray

`JV` in `fx.js`: one instanced mesh, each drop's path a closed formula of time.
No state, so dragging time works.

## One-shots and dragging time

An effect started by an event must also be correct when someone jumps into the
middle of it. `FX.seek(run, t)` works out how long ago each event was. Test it:
jump to one second, one minute and one day after the explosion.
