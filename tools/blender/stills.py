"""Two close-ups for the cards beside the story, the lamp of 1979 and the button of 1986, and the hammer in the visitor's hand.

    blender -b --factory-startup -P tools/blender/stills.py -- <outdir>

writes lamp.png, button.png and hammer.png (add their names to make only those), which tools/build.mjs has no part in: turn them into assets/img/*.webp with Pillow.
"""

import math, os, sys
import bpy
from mathutils import Vector

OUT, *ONLY = sys.argv[sys.argv.index('--') + 1 :]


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


def shoot(name, eye, to, lens, f, size=(1280, 840)):
    if ONLY and name not in ONLY:
        return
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
    s.render.resolution_x, s.render.resolution_y = size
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

# ---- the hammer that breaks things: seen from afar with a long lens, and nothing behind it ----------------------------
fresh((0.05, 0.055, 0.065))
S = bpy.context.scene
n, l = S.world.node_tree.nodes, S.world.node_tree.links
# bright above and dark below, so that the steel has something to mirror
t, turn, up, ramp = (n.new('ShaderNode' + k) for k in ('TexCoord', 'Mapping', 'TexGradient', 'ValToRGB'))
turn.inputs['Rotation'].default_value = (0, math.pi / 2, 0)
ramp.color_ramp.elements[0].color = (0.05, 0.055, 0.065, 1)
ramp.color_ramp.elements[1].color = (0.9, 0.93, 1, 1)
for a, b in ((t.outputs['Generated'], turn), (turn.outputs[0], up), (up.outputs[0], ramp), (ramp.outputs[0], n['Background'])):
    l.new(a, b.inputs[0])


def grained(m, stretch, scale, lo, hi, rough=None, dents=0.0):
    """A colour that runs from lo to hi along a noise, and small dents."""
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n['Principled BSDF']
    t, mp, ns, cr = (n.new('ShaderNode' + k) for k in ('TexCoord', 'Mapping', 'TexNoise', 'ValToRGB'))
    mp.inputs['Scale'].default_value = stretch
    ns.inputs['Scale'].default_value, ns.inputs['Detail'].default_value, ns.inputs['Distortion'].default_value = scale, 9, 0.8
    cr.color_ramp.elements[0].position, cr.color_ramp.elements[1].position = 0.34, 0.67
    cr.color_ramp.elements[0].color, cr.color_ramp.elements[1].color = (*lo, 1), (*hi, 1)
    l.new(t.outputs['Object'], mp.inputs[0])
    l.new(mp.outputs[0], ns.inputs[0])
    l.new(ns.outputs[0], cr.inputs[0])
    l.new(cr.outputs[0], b.inputs['Base Color'])
    if rough:
        r = n.new('ShaderNodeMapRange')
        r.inputs['To Min'].default_value, r.inputs['To Max'].default_value = rough
        l.new(ns.outputs[0], r.inputs[0])
        l.new(r.outputs[0], b.inputs['Roughness'])
    if dents:
        d, u = n.new('ShaderNodeTexNoise'), n.new('ShaderNodeBump')
        d.inputs['Scale'].default_value = 36
        u.inputs['Strength'].default_value, u.inputs['Distance'].default_value = dents, 0.02
        l.new(d.outputs[0], u.inputs['Height'])
        l.new(u.outputs[0], b.inputs['Normal'])
    return m


def bar(x0, x1, r0, r1, m, bevel=0.02):
    """A piece of the head: eight sides, along x."""
    bpy.ops.mesh.primitive_cone_add(
        vertices=8, radius1=r0, radius2=r1, depth=x1 - x0, location=((x0 + x1) / 2, 0, 0), rotation=(0, math.pi / 2, 0)
    )
    o = bpy.context.object
    bpy.ops.object.transform_apply(rotation=True)
    o.rotation_euler = (math.pi / 8, 0, 0)
    q = o.modifiers.new('b', 'BEVEL')
    q.width, q.segments, q.limit_method, q.angle_limit = bevel, 4, 'ANGLE', math.radians(25)
    o.data.materials.append(m)
    bpy.ops.object.shade_auto_smooth(angle=math.radians(35))


def shaft(z0, z1, radii, m, wide, seg=64):
    """Turned like wood on a lathe, and a little wider than deep."""
    vs, fs, k = [], [], len(radii)
    for i, r in enumerate(radii):
        for j in range(seg):
            a = 2 * math.pi * j / seg
            vs.append((math.cos(a) * r * wide, math.sin(a) * r, z0 + (z1 - z0) * i / (k - 1)))
    for i in range(k - 1):
        for j in range(seg):
            e = (j + 1) % seg
            fs.append((i * seg + j, (i + 1) * seg + j, (i + 1) * seg + e, i * seg + e))
    fs += [tuple(range(seg)), tuple((k - 1) * seg + j for j in reversed(range(seg)))]
    me = bpy.data.meshes.new('shaft')
    me.from_pydata(vs, [], fs)
    me.materials.append(m)
    me.shade_smooth()
    S.collection.objects.link(bpy.data.objects.new('shaft', me))


iron = grained(mat('iron', (0.3, 0.3, 0.3), 0.4, 1), (1, 1, 1), 5, (0.32, 0.33, 0.35), (0.13, 0.115, 0.105), (0.26, 0.62), 0.22)
worn = grained(mat('worn', (0.6, 0.6, 0.6), 0.3, 1), (1, 1, 1), 9, (0.70, 0.70, 0.71), (0.42, 0.41, 0.40), (0.24, 0.42), 0.16)
ash = grained(mat('ash', (0.5, 0.3, 0.2), 0.42, coat=0.35), (9, 9, 0.55), 2.2, (0.36, 0.18, 0.065), (0.74, 0.48, 0.24))
rubber = mat('rubber', (0.018, 0.018, 0.02), 0.5)
bar(-0.36, 0.36, 0.30, 0.30, iron)
for s in (-1, 1):
    wide, slim = (0.30, 0.291), (0.24, 0.28)
    bar(*sorted((s * 0.34, s * 0.60)), *(wide if s < 0 else wide[::-1]), iron)
    bar(*sorted((s * 0.585, s * 0.635)), *(slim if s < 0 else slim[::-1]), worn, 0.012)
END = -3.35
shaft(0.34, END, [0.118 - 0.022 * math.sin(math.pi * min(1, i / 30)) + 0.03 * max(0, (i - 46) / 14) ** 2 for i in range(61)], ash, 1.32)
grip = [0.124 + 0.007 * (i % 5 < 3) + 0.030 * (i / 90) ** 2 for i in range(91)]
shaft(END * 0.66, END - 0.02, [0.104, 0.122, *grip, 0.150, 0.120], rubber, 1.33)
box(0, 0, 0.335, 0.24, 0.05, 0.035, worn, 0)
lamp((-3.5, -5, 4.5), (0, 0, -1), 420, 2.4, (1, 0.95, 0.87))
lamp((-7, -2.5, 0.6), (-0.6, 0, 0), 150, 2, (1, 0.97, 0.92))
lamp((4, -3, 1), (0, 0, -1), 120, 2.5, (0.72, 0.84, 1))
lamp((0, 3.5, 3), (0, 0, -0.6), 260, 2)
S.render.film_transparent = True
S.render.image_settings.color_mode = 'RGBA'
S.view_settings.exposure = 0.35
shoot('hammer', (-5.2, -15, 1.78), (0, 0, -1.42), 125, 64, (720, 720))
