"""Two close-ups for the cards beside the story: the lamp of 1979 and the button of 1986.

    blender -b --factory-startup -P tools/blender/stills.py -- <outdir>

writes lamp.png and button.png, which tools/build.mjs has no part in: turn them into assets/img/*.webp with Pillow.
"""

import math, os, sys
import bpy
from mathutils import Vector

OUT = sys.argv[sys.argv.index('--') + 1]


def mat(name, col, rough=0.5, metal=0.0, glow=0.0, coat=0.0, worn=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat
    if glow:
        b.inputs['Emission Color'].default_value = (*col, 1)
        b.inputs['Emission Strength'].default_value = glow
    if worn:
        t = n.new('ShaderNodeTexNoise')
        t.inputs['Scale'].default_value = 9
        t.inputs['Detail'].default_value = 9
        r = n.new('ShaderNodeMapRange')
        r.inputs['From Min'].default_value, r.inputs['From Max'].default_value = 0.3, 0.7
        r.inputs['To Min'].default_value, r.inputs['To Max'].default_value = rough - worn, rough + worn
        l.new(t.outputs[0], r.inputs[0])
        l.new(r.outputs[0], b.inputs['Roughness'])
        u = n.new('ShaderNodeBump')
        u.inputs['Strength'].default_value = 0.06
        t2 = n.new('ShaderNodeTexNoise')
        t2.inputs['Scale'].default_value = 160
        l.new(t2.outputs[0], u.inputs['Height'])
        l.new(u.outputs[0], b.inputs['Normal'])
    return m


def box(x, y, z, a, b, c, m, bevel=0.03):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z))
    o = bpy.context.object
    o.scale = (a, b, c)
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        q = o.modifiers.new('b', 'BEVEL')
        q.width = bevel
        q.segments = 4
    o.data.materials.append(m)
    o.data.shade_smooth() if bevel else None
    return o


def cyl(x, y, z, r, h, m, bevel=0.03, n=72):
    bpy.ops.mesh.primitive_cylinder_add(vertices=n, radius=r, depth=h, location=(x, y, z))
    o = bpy.context.object
    if bevel:
        q = o.modifiers.new('b', 'BEVEL')
        q.width = bevel
        q.segments = 5
        q.limit_method = 'ANGLE'
    o.data.materials.append(m)
    o.data.shade_smooth()
    return o


def lamp(p, to, e, size, col=(1, 1, 1)):
    d = bpy.data.lights.new('l', 'AREA')
    d.energy, d.size, d.color = e, size, col
    o = bpy.data.objects.new('l', d)
    bpy.context.scene.collection.objects.link(o)
    o.location = p
    o.rotation_euler = (Vector(to) - Vector(p)).to_track_quat('-Z', 'Y').to_euler()


def shoot(name, eye, to, lens, f):
    s = bpy.context.scene
    c = bpy.data.cameras.new('c')
    o = bpy.data.objects.new('c', c)
    s.collection.objects.link(o)
    o.location = eye
    o.rotation_euler = (Vector(to) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler()
    c.lens = lens
    c.dof.use_dof = True
    c.dof.focus_distance = (Vector(to) - Vector(eye)).length
    c.dof.aperture_fstop = f
    s.camera = o
    s.render.engine = 'CYCLES'
    p = bpy.context.preferences.addons['cycles'].preferences
    p.compute_device_type = 'OPTIX'
    p.get_devices()
    for d in p.devices:
        d.use = d.type == 'OPTIX'
    s.cycles.device = 'GPU'
    s.cycles.samples = 160
    s.cycles.use_denoising = True
    s.render.resolution_x, s.render.resolution_y = 1280, 840
    s.view_settings.view_transform = 'AgX'
    s.view_settings.look = 'AgX - Medium High Contrast'
    s.render.filepath = os.path.join(OUT, name + '.png')
    bpy.ops.render.render(write_still=True)


def fresh(sky):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    w = bpy.data.worlds.new('w')
    bpy.context.scene.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (*sky, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = 1


# ---- a panel full of lamps, and one that has gone out ------------------------------------------------------------
fresh((0.05, 0.055, 0.06))
panel = mat('panel', (0.24, 0.31, 0.29), 0.48, worn=0.14)
rim = mat('rim', (0.05, 0.05, 0.052), 0.35)
steel = mat('steel', (0.6, 0.6, 0.6), 0.25, 1)
plate = mat('plate', (0.75, 0.73, 0.66), 0.5)
dark = mat('dark', (0.055, 0.02, 0.016), 0.22, coat=0.6)
RED, AMBER, GREEN = (0.9, 0.018, 0.008), (0.95, 0.27, 0.01), (0.02, 0.55, 0.10)
lit = {c: mat('lit', c, 0.3, glow=1.3, coat=0.5) for c in (RED, AMBER, GREEN)}
box(0, 0, -0.5, 16, 12, 1, panel, 0.02)
row = [
    [GREEN, RED, RED, AMBER, GREEN, RED, RED],
    [RED, AMBER, GREEN, RED, RED, GREEN, AMBER],
    [RED, RED, RED, None, RED, AMBER, RED],
    [AMBER, GREEN, RED, RED, GREEN, RED, GREEN],
]
for j, r in enumerate(row):
    for i, c in enumerate(r):
        x, y = (i - 3) * 1.35, (2 - j) * 1.75
        box(x, y, 0.06, 0.92, 0.66, 0.16, rim, 0.04)
        box(x, y, 0.15, 0.76, 0.50, 0.12, lit[c] if c else dark, 0.05)
        box(x, y - 0.50, 0.015, 0.92, 0.17, 0.03, plate, 0.01)
        cyl(x, y - 0.86, 0.05, 0.13, 0.12, steel, 0.02)
        t = cyl(x, y - 0.86 + (0.05 if (i + j) % 3 else -0.05), 0.24, 0.045, 0.34, steel, 0.02)
        t.rotation_euler = (0.35 if (i + j) % 3 else -0.35, 0, 0)
for x in (-4.72, 4.72):
    for y in (-3, -1, 1, 3, 4.6):
        cyl(x, y, 0.02, 0.09, 0.05, steel, 0.01, 24)
lamp((-4, 5, 7), (0, 0, 0), 420, 4, (1, 0.96, 0.9))
lamp((5, -3, 6), (0, 0, 0), 90, 3, (0.75, 0.86, 1))
shoot('lamp', (0.9, -4.6, 4.3), (0.0, -0.08, 0.1), 62, 0.10)

# ---- the button nobody wants to press -------------------------------------------------------------------------------
fresh((0.06, 0.06, 0.065))
cream = mat('cream', (0.60, 0.56, 0.44), 0.45, worn=0.14)
seam = mat('seam', (0.09, 0.085, 0.07), 0.8)
red = mat('red', (0.62, 0.018, 0.012), 0.28, coat=0.7)
steel = mat('steel', (0.62, 0.62, 0.62), 0.24, 1)
black = mat('black', (0.03, 0.03, 0.03), 0.4)
ink = mat('ink', (0.02, 0.02, 0.02), 0.6)
tag = mat('tag', (0.86, 0.85, 0.80), 0.5)
box(0, 0, -0.6, 16, 12, 1, seam, 0)
for i in range(-3, 4):
    for j in range(-3, 4):
        box(i * 2.3, j * 2.3, -0.1, 2.26, 2.26, 0.2, cream, 0.03)
cyl(0, 0, 0.09, 0.92, 0.18, steel, 0.05)
cyl(0, 0, 0.16, 0.76, 0.2, black, 0.04)
cyl(0, 0, 0.40, 0.44, 0.5, steel, 0.02)
b = cyl(0, 0, 0.72, 0.68, 0.26, red, 0.11)
box(0, -1.42, 0.02, 1.36, 0.52, 0.05, tag, 0.015)
bpy.ops.object.text_add(location=(0, -1.42, 0.05))
t = bpy.context.object
t.data.body = '\u0410\u0417-5'
t.data.size = 0.44
t.data.align_x = t.data.align_y = 'CENTER'
t.data.extrude = 0.004
t.data.materials.append(ink)
for i, j in ((-1, 0), (1, 0), (-1, 1), (0, 1), (1, 1), (-1, -1), (1, -1), (-2, 0), (2, 0), (-2, 1), (2, 1), (0, 2), (1, 2), (-1, 2)):
    x, y = i * 2.3, j * 2.3
    cyl(x, y, 0.07, 0.42, 0.14, steel, 0.03)
    if (i + j) % 2:
        cyl(x, y, 0.24, 0.27, 0.34, black, 0.05)
        box(x, y + 0.13, 0.42, 0.05, 0.24, 0.03, tag, 0)
    else:
        cyl(x, y, 0.17, 0.28, 0.16, mat('l', (1, 0.55, 0.12), 0.3, glow=2.2 if j else 0.0), 0.06)
lamp((-4, 4, 6), (0, 0, 0), 420, 3, (1, 0.95, 0.86))
lamp((5, -2, 5), (0, 0, 0), 110, 3, (0.78, 0.88, 1))
shoot('button', (1.5, -5.2, 4.3), (0.0, -0.32, 0.35), 58, 0.16)
