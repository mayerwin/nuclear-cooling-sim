"""blender -b --factory-startup -P tools/blender/look.py -- <kind> <cam> <out.jpg> [part ...]: a quick Cycles look at built parts."""

import os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
ROOT = os.path.join(HERE, '..', '..')
import bpy
from build import CAMS, preview
from kit import reset

a = sys.argv[sys.argv.index('--') + 1 :]
reset()
for part in a[3:] or ['nuclear', 'shell', 'hall', 'coast']:
    with bpy.data.libraries.load(os.path.abspath(os.path.join(ROOT, 'build', f'{a[0]}_{part}.blend'))) as (src, dst):
        dst.objects = src.objects
    for o in dst.objects:
        if o and o.type == 'MESH':
            bpy.context.scene.collection.objects.link(o)
seen = {}
for m in list(bpy.data.materials):  # one material per name, whichever file it came from
    k = m.name.split('.')[0]
    if k in seen:
        m.user_remap(seen[k])
    else:
        seen[k] = m
        m.name = k
preview(os.path.abspath(a[2]), CAMS[a[1]])
