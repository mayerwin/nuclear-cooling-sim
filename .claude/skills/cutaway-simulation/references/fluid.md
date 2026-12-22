# The fluid: one field on the cut

## Why not a 3-D simulation

A viewer sees water through a cut. What convinces is depth, the way it turns,
its speed and its surface. All of that is on one plane. A 2-D field costs a
small part of what a particle or grid solver does, cannot leak or explode, and is right
the instant someone drags the time.

## Offline: solve each circuit once (`tools/world/fields.py`)

For each circuit, potential flow on a 12.5 cm grid with partly filled cells at
the walls: a source where a pump or a boiling surface drives it, a sink at the
other end, one sparse solve. The result is stored per unit of flow. Also
solved: how warm the water is along its way, by a steady advection balance.

Packed, 12 bytes a cell: two velocities, two more, then region number, distance
to the wall, temperature share, flags. Values are bled into the walls so that
texture filtering never mixes in a zero.

**Fail loudly**: the solver asserts that no flow is lost. A circuit that is not
connected is a mistake in the layout, found in seconds.

## Live (`src/render/fluid.js`)

```
velocity(x) = sum over circuits of basis(x) * the model's flow in that circuit
```

Any mixture still obeys continuity. On top:

1. **Dye**: two channels of noise carried by that velocity on the GPU, with new
   detail let in all the time, plus curl noise that grows with speed and dies at
   the walls. Without the new detail it blurs to nothing; without the curl it
   looks like sliding paint.
2. **Tracers**: 12,000 points carried by the same field, drawn as short
   streaks. Their length is the speed. Bubbles rise where the model says it
   boils.
3. **The section shader**: for each pixel of the plane, how far is it to the
   steel behind? Absorb along that distance (Beer's law), bend the background by
   the dye's slope, light by the dye read twice along the refracted ray, draw a
   bright line at the surface, a shade at the wall.
4. **Levels, colours, gas** come from three small arrays, one entry per region,
   written each frame by `World.apply`. That function is the whole bridge from
   model to picture. Keep it in one place.

## Colour

`pal(t)` is the only function that makes a colour, and it takes a temperature.
The gradient along a circuit comes from the solved temperature share, so two
pipes that meet can never disagree.

## Mistakes to skip

- Water with a uniform tint looks like plastic. Depth is what makes it water.
- Sampling a level or a height map with a linear filter across a wall draws
  curtains. Fetch single texels and use wet neighbours only.
- Refraction that samples in front of the plane smears the near edge. Test the
  depth and fall back to no offset.
- Very fast flows in thin pipes alias into noise. Fade the streaks by their size
  in pixels.
- Keep the field's units (m/s per unit of area flow) in its JSON.

## Open water

`src/render/sea.js` is a separate thing: shallow-water equations on a 400 x 108
grid over the site's real height map (rasterised from the same meshes at start
up). A wave is a changed height at the far edge. It climbs the quay, goes round
buildings and drains by itself.
