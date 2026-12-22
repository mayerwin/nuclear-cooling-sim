# The world: Blender does what stands still

## One description

`tools/world/layout.py` holds every size in metres, once. A vessel is the
profile of its **cavity**; a pipe is a centreline and a bore. Two readers:

```
steel  = union(all outsides) - union(all cavities)        tools/blender, Manifold booleans
fluid  = union(cavities of one circuit)                    tools/world/section.py, shapely
```

Because both come from the same cavities, every joint is open, no pipe ends in
a wall and no water shows outside its steel. This rule removed a class of
defects that the earlier version of this project kept fighting by hand.

## Building

`kit.py` has the primitives: `lathe`, `tube`, `box`, `prism`, `boolean`,
`section`. Every primitive is closed and carries its UVs **in metres**, so one
texture scale suits everything. `section()` cuts at the plane and gives the cut
face its own material, a little brighter: that bright edge is what makes a
cutaway readable.

Split the subject into parts that build alone (`nuclear`, `shell`, `hall`,
`coast`) and run them in parallel.

## Baking the light

`bake.py` bakes irradiance without colour, in layers: `day`, `lamps`, `glow`
(molten fuel), `fire`. The app adds them with live weights:

```
light = day * sun colour + lamps * power + glow * melt + fire * burning
```

- Large faces get a light map, small parts (rails, bolts) get light per vertex.
  A thousand rail posts would eat the atlas.
- Delete the faces no allowed camera can see, after they have cast their
  shadow. It is free, and saves about a tenth of the download.
- Encode as `sqrt(x / 3)` in WebP. Denoise with a gentle edge-keeping blur in
  `lightmaps.py`.
- Draft at 512 px and 16 samples while the design moves. Final: 2048 px, 96 to
  128 samples, twelve minutes for two stations on a laptop's RTX GPU.
- The sun in the bake, in the shader's highlight and in the sky picture must
  stand in the same place. `sky.py` turns the sky to match.

## Meshes

`bake.py mesh` writes a small binary: 16-bit positions, 8-bit normals, 16-bit
UVs, gzip. `src/render/load.js` reads it straight into buffers. No glTF, no
decoder, no parse time.

## Textures and sky

CC0 maps from Poly Haven. The colour is made neutral so that the material table
in `surface.js` tints it; normal and roughness share one image. Names are in
`tools/world/textures.py`, and `tools/world/fetch.mjs` downloads them.

## Materials in the app

One shader, `src/render/surface.js`: baked light, tiled detail, an approximate
environment reflection, the sun's highlight where the bake says the sun
reaches. A room open to the viewer reflects itself, not the sky: mixing the two
by the reflected direction stops metal in a dark hall from shining like metal
outdoors.
