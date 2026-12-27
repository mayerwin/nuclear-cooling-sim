"""blender -b --factory-startup -P tools/blender/build.py -- <kind> <part> [--shot out.jpg cam]
Builds one part of one station into build/<kind>_<part>.blend. Parts are
independent, so they build in parallel; tools/build.mjs runs them all."""

import json, math, os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
ROOT = os.path.join(HERE, '..', '..')
import bpy
import kit
from kit import *


def camera(loc, look, fov=32, res=(1200, 900)):
    c = bpy.data.cameras.new('cam')
    o = bpy.data.objects.new('cam', c)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(look) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    c.angle = math.radians(fov)
    c.clip_end = 5000
    s = bpy.context.scene
    s.camera = o
    s.render.resolution_x, s.render.resolution_y = res


def gpu():
    p = bpy.context.preferences.addons['cycles'].preferences
    p.compute_device_type = 'OPTIX'
    p.get_devices()
    for d in p.devices:
        d.use = d.type == 'OPTIX'
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'GPU'
    return s


def preview(path, cam):
    s = gpu()
    s.cycles.samples = 48
    s.cycles.use_denoising = True
    w = bpy.data.worlds.new('w')
    s.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.55, 0.68, 0.9, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = 0.8
    l = bpy.data.lights.new('sun', 'SUN')
    l.energy = 3.4
    l.angle = 0.01
    o = bpy.data.objects.new('sun', l)
    s.collection.objects.link(o)
    o.rotation_euler = (math.radians(52), 0, math.radians(-32))
    m = bpy.data.materials.get('lamp')
    if m:
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Emission Color'].default_value = (1, 0.82, 0.6, 1)
        b.inputs['Emission Strength'].default_value = 30
    camera(*cam)
    s.view_settings.view_transform = 'AgX'
    s.render.image_settings.file_format = 'JPEG'
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)


CAMS = {
    'station': ((52, -150, 34), (49, 6, 17), 40),
    'wide': ((44, -190, 60), (50, 20, 8), 42),
    'ctmt': ((71, -92, 34), (71, 4, 23), 36),
    'reactor': ((70, -34, 14), (70, 2, 10), 44),
    'hall': ((32, -62, 20), (32, 4, 9), 36),
    'pool': ((84, -26, 27), (84, 2, 24), 40),
    'base': ((30, -40, -2), (30, 2, -7), 36),
}
if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1 :]
    kind, part = a[0], a[1]
    t0 = time.time()
    D = json.load(open(os.path.join(ROOT, 'build', 'layout.json')))
    reset()
    G = __import__(part).build(D, kind)
    if kit._half[0]:
        bpy.data.objects.remove(kit._half[0], do_unlink=True)
    for name, objs in G.items():
        if name in ('imps', 'dyn'):
            continue
        # small things are lit per vertex, large faces from the light map: thousands of rail posts would eat the atlas
        big = [
            o
            for o in objs
            if max((p.area for p in o.data.polygons), default=0) > 1.1 or name in ('steel', 'wall', 'land', 'bed', 'earth', 'gen')
        ]
        ids = {o.name for o in big}
        small = [o for o in objs if o.name not in ids]
        if name in ('lamps', 'far', 'rocks'):
            big, small = [], objs
        if big:
            join(f'{part}_{name}_L', big)
        if small:
            join(f'{part}_{name}_V', small)
    print(
        'BUILT',
        kind,
        part,
        f'{time.time() - t0:.1f}s',
        {o.name: len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'},
    )
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(os.path.join(ROOT, 'build', f'{kind}_{part}.blend')), compress=True)
    if '--shot' in a:
        i = a.index('--shot')
        preview(os.path.abspath(a[i + 1]), CAMS[a[i + 2]])
        print('SHOT', f'{time.time() - t0:.1f}s')
