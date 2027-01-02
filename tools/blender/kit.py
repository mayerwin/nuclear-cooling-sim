"""A small kit for building engineering models in bpy.

Section coordinates everywhere: u outward, y up, d = depth BEHIND the cut
(d = 0 is the cut plane). Blender's axes are X = u, Y = d, Z = y, which the
glTF exporter turns into x = u, y = y, z = -d.

Every primitive is a closed solid, carries a UV in METRES (so one texture scale
suits every part) and a material. Solids are cut and joined with the Manifold
solver, which keeps both.
"""

import math
import bmesh
import bpy
from mathutils import Matrix, Vector

UVN = 'UVMap'
ALBEDO = {  # what each material bounces while the light is being baked
    'concrete': (0.50, 0.49, 0.46),
    'concrete_in': (0.70, 0.69, 0.64),
    'concrete_cut': (0.50, 0.48, 0.45),
    'floor': (0.38, 0.39, 0.40),
    'steel': (0.52, 0.53, 0.55),
    'steel_in': (0.40, 0.42, 0.45),
    'steel_cut': (0.72, 0.73, 0.75),
    'lagging': (0.68, 0.69, 0.70),
    'green': (0.18, 0.36, 0.29),
    'blue': (0.13, 0.27, 0.42),
    'yellow': (0.72, 0.49, 0.08),
    'copper': (0.72, 0.36, 0.18),
    'dark': (0.09, 0.095, 0.10),
    'cladding': (0.55, 0.58, 0.60),
    'white': (0.78, 0.78, 0.76),
    'red': (0.55, 0.10, 0.07),
    'liner': (0.60, 0.62, 0.62),
    'lamp': (1, 0.9, 0.75),
    'grating': (0.26, 0.27, 0.28),
    'earth_cut': (0.30, 0.21, 0.15),
    'terrain': (0.22, 0.25, 0.13),
    'asphalt': (0.12, 0.12, 0.125),
    'seabed': (0.33, 0.30, 0.24),
    'glass': (0.3, 0.38, 0.42),
    'cabinet': (0.62, 0.65, 0.64),
    'machine': (0.30, 0.40, 0.44),
    'rock': (0.30, 0.27, 0.24),
    'beacon': (0.8, 0.1, 0.05),
    'weed': (0.10, 0.14, 0.05),
    'wool': (0.62, 0.52, 0.28),
}


def mat(name):
    m = bpy.data.materials.get(name)
    if not m:
        m = bpy.data.materials.new(name)
        if hasattr(m, 'use_nodes'):
            m.use_nodes = True
        b = m.node_tree.nodes.get('Principled BSDF')
        c = ALBEDO[name]
        b.inputs['Base Color'].default_value = (*c, 1)
        b.inputs['Roughness'].default_value = 0.75
        m.diffuse_color = (*c, 1)
    return m


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def obj(name, verts, faces, material, uvs=None, smooth=True, coll=None):
    """uvs: one (u, v) per face corner, flat list; None = box projection."""
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    lay = me.uv_layers.new(name=UVN)
    if uvs is not None:
        lay.data.foreach_set('uv', [c for p in uvs for c in p])
    me.materials.append(mat(material))
    me.validate()
    o = bpy.data.objects.new(name, me)
    (coll or bpy.context.scene.collection).objects.link(o)
    if uvs is None:
        boxuv(o)
    if smooth:
        me.shade_smooth()
    return o


def boxuv(o):
    me = o.data
    lay = me.uv_layers[UVN].data
    vs = me.vertices
    for p in me.polygons:
        n = p.normal
        a = max(range(3), key=lambda i: abs(n[i]))
        for li in p.loop_indices:
            c = vs[me.loops[li].vertex_index].co
            lay[li].uv = (c.y, c.z) if a == 0 else (c.x, c.z) if a == 1 else (c.x, c.y)


def lathe(name, prof, material, axis='y', at=(0, 0, 0), n=64, closed=True, a0=0.0, a1=2 * math.pi):
    """Revolve [(r, h)]. axis 'y' = vertical through u = at[0]; 'u' = horizontal along u.
    `closed` profiles are loops (a wall's section); open ones start and end on the axis."""
    full = abs(a1 - a0 - 2 * math.pi) < 1e-6
    m = len(prof)
    V = []
    F = []
    UV = []
    k = n if full else n + 1
    for i in range(k):
        a = a0 + (a1 - a0) * i / n
        c, s = math.cos(a), math.sin(a)
        for r, h in prof:
            V.append((at[0] + r * c, at[1] + r * s, at[2] + h) if axis == 'y' else (at[0] + h, at[1] + r * c, at[2] + r * s))
    arc = [0]
    for j in range(1, m + 1):
        p, q = prof[j - 1], prof[j % m]
        arc.append(arc[-1] + math.hypot(q[0] - p[0], q[1] - p[1]))
    rm = max(r for r, _ in prof)
    for i in range(n):
        i2 = (i + 1) % k
        for j in range(m if closed else m - 1):
            j2 = (j + 1) % m
            r1, r2 = prof[j][0], prof[j2][0]
            if r1 < 1e-6 and r2 < 1e-6:
                continue
            t0, t1 = (a0 + (a1 - a0) * i / n) * rm, (a0 + (a1 - a0) * (i + 1) / n) * rm
            q = [
                (i * m + j, (t0, arc[j])),
                (i2 * m + j, (t1, arc[j])),
                (i2 * m + j2, (t1, arc[j + 1])),
                (i * m + j2, (t0, arc[j + 1])),
            ]
            if r1 < 1e-6:
                q = [q[0], q[2], q[3]]
            elif r2 < 1e-6:
                q = [q[0], q[1], q[2]]
            F.append([x[0] for x in q])
            UV += [x[1] for x in q]
    if not full and closed:
        F.append(list(range(m)))
        UV += [prof[j] for j in range(m)]
        F.append([(k - 1) * m + j for j in reversed(range(m))])
        UV += [prof[j] for j in reversed(range(m))]
    o = obj(name, V, F, material, UV)
    weld(o)
    return o


def weld(o, d=1e-5):
    b = bmesh.new()
    b.from_mesh(o.data)
    bmesh.ops.remove_doubles(b, verts=b.verts, dist=d)
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    b.to_mesh(o.data)
    b.free()


def tube(name, pts, r, material, n=28, caps=True, ends=None):
    """Sweep a circle along 3-D points (u, d, y order is Blender's X, Y, Z)."""
    P = [Vector(p) for p in pts]
    V = []
    F = []
    UV = []
    t = [(P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized() for i in range(len(P))]
    ref = Vector((0, 1, 0)) if abs(t[0].y) < 0.9 else Vector((1, 0, 0))
    nrm = (ref - t[0] * ref.dot(t[0])).normalized()
    s = 0
    S = []
    for i, p in enumerate(P):
        if i:
            nrm = (nrm - t[i] * nrm.dot(t[i])).normalized()
            s += (p - P[i - 1]).length
        S.append(s)
        b = t[i].cross(nrm)
        rr = r[i] if isinstance(r, (list, tuple)) else r
        for k in range(n):
            a = 2 * math.pi * k / n
            V.append(p + (nrm * math.cos(a) + b * math.sin(a)) * rr)
    rm = max(r) if isinstance(r, (list, tuple)) else r
    for i in range(len(P) - 1):
        for k in range(n):
            k2 = (k + 1) % n
            F.append([i * n + k, i * n + k2, (i + 1) * n + k2, (i + 1) * n + k])
            u0, u1 = 2 * math.pi * k / n * rm, 2 * math.pi * (k + 1) / n * rm
            UV += [(u0, S[i]), (u1, S[i]), (u1, S[i + 1]), (u0, S[i + 1])]
    if caps:
        F.append(list(reversed(range(n))))
        UV += [(0, 0)] * n
        F.append([(len(P) - 1) * n + k for k in range(n)])
        UV += [(0, 0)] * n
    o = obj(name, V, F, material, UV)
    weld(o, 1e-6)
    return o


def arcs(pts, r, n=7):
    """A path in space with round corners."""
    P = [Vector(p) for p in pts]
    out = [P[0]]
    for a, b, c in zip(P, P[1:], P[2:]):
        e, f = (a - b).normalized(), (c - b).normalized()
        k = min(r, (a - b).length * 0.45, (c - b).length * 0.45)
        for i in range(n + 1):
            t = i / n
            out.append((b + e * k) * (1 - t) ** 2 + b * 2 * t * (1 - t) + (b + f * k) * t * t)
    return out + [P[-1]]


def cyl(name, a, b, r, material, n=24):
    # rings along the way: the light is kept per vertex, and an end that stands in a floor is black
    a, b = Vector(a), Vector(b)
    k = max(1, min(12, round((b - a).length / 0.9)))
    return tube(name, [a.lerp(b, i / k) for i in range(k + 1)], r, material, n)


def box(name, u0, u1, y0, y1, d0, d1, material, bevel=0.0, smooth=False):
    V = [(u, d, y) for u in (u0, u1) for d in (d0, d1) for y in (y0, y1)]
    F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    o = obj(name, V, F, material, None, smooth)
    if bevel:
        b = bmesh.new()
        b.from_mesh(o.data)
        bmesh.ops.bevel(
            b,
            geom=b.edges[:],
            offset=min(bevel, 0.45 * min(u1 - u0, y1 - y0, d1 - d0)),
            segments=2 if bevel > 0.05 else 1,
            affect='EDGES',
            profile=0.6,
        )
        b.to_mesh(o.data)
        b.free()
        boxuv(o)
    return o


def prism(name, rings, d0, d1, material):
    """Extrude section polygons (outer ring, holes) from d0 to d1."""
    from mathutils.geometry import tessellate_polygon

    V = []
    F = []
    for poly in rings:
        flat = [Vector((p[0], p[1], 0)) for r in poly for p in r]
        base = len(V)
        n = len(flat)
        tri = tessellate_polygon([[Vector((p[0], p[1], 0)) for p in r] for r in poly])
        for d in (d0, d1):
            V += [(p.x, d, p.y) for p in flat]
        F += [[base + i for i in t] for t in tri] + [[base + n + i for i in reversed(t)] for t in tri]
        o = 0
        for r in poly:
            m = len(r)
            for i in range(m):
                a, b = base + o + i, base + o + (i + 1) % m
                F.append([a, b, b + n, a + n])
            o += m
    ob = obj(name, V, F, material, None, False)
    weld(ob)
    boxuv(ob)
    return ob


def boolean(a, b, op, solver='MANIFOLD'):
    m = a.modifiers.new('b', 'BOOLEAN')
    m.object = b
    m.operation = op
    m.solver = solver
    if hasattr(m, 'material_mode'):
        m.material_mode = 'TRANSFER'
    bpy.context.view_layer.objects.active = a
    dg = bpy.context.evaluated_depsgraph_get()
    ev = a.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg)
    n0 = len(a.data.polygons)
    a.modifiers.remove(m)
    old = a.data
    a.data = me
    bpy.data.meshes.remove(old)
    if len(me.polygons) == 0:
        raise RuntimeError(f'boolean {op} of {a.name} with {b.name} came out empty (had {n0} faces)')
    return a


def fold(objs, op='UNION'):
    a = objs[0]
    for b in objs[1:]:
        boolean(a, b, op)
        bpy.data.objects.remove(b, do_unlink=True)
    return a


def minus(a, objs, keep=False):
    for b in objs:
        boolean(a, b, 'DIFFERENCE')
        if not keep:
            bpy.data.objects.remove(b, do_unlink=True)
    return a


_half = [None]


def section(o, cut='steel_cut'):
    """Keep what stands behind the cut plane, and give the cut its own material."""
    if not _half[0] or _half[0].name not in bpy.data.objects:
        _half[0] = box('half', -400, 400, -120, 260, 0, 300, cut)
        _half[0].hide_render = True
    h = _half[0]
    h.data.materials[0] = mat(cut)
    boolean(o, h, 'INTERSECT')
    return o


def smooth(o, deg=32):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(deg))
    return o


def join(name, objs):
    objs = [o for o in objs if o and o.name in bpy.data.objects]
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    objs[0].name = name
    objs[0].data.name = name
    return objs[0]


def move(o, u=0, y=0, d=0, rot=None):
    m = Matrix.Translation((u, d, y))
    if rot:
        m = m @ rot
    o.data.transform(m)
    return o


def lumps(name, spots, material, seed=1, flat=0.6):
    """Soft heaps: [(u, d, y, size)], each a ball that has been squeezed out of shape."""
    from mathutils import noise

    out = []
    for i, (u, d, y, s) in enumerate(spots):
        b = bmesh.new()
        bmesh.ops.create_icosphere(b, subdivisions=3, radius=1)
        for v in b.verts:
            p = v.co * 1.3 + Vector((i * 3.7 + seed, 0, 0))
            v.co *= 0.7 + 0.55 * noise.noise(p) + 0.3 * noise.noise(p * 3.1)
        me = bpy.data.meshes.new(name)
        b.to_mesh(me)
        b.free()
        me.uv_layers.new(name=UVN)
        me.materials.append(mat(material))
        me.shade_smooth()
        o = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(o)
        me.transform(
            Matrix.Translation((u, d, y))
            @ Matrix.Rotation(i * 2.4 + seed, 4, 'Z')
            @ Matrix.Diagonal((s * (1 + 0.4 * math.sin(i * 5.1)), s, s * flat, 1))
        )
        boxuv(o)
        out.append(o)
    return out


def loose(name, objs, u, d, y):
    """Things that move or come and go: one object with an origin of its own, lit as it goes."""
    o = join(name, objs)
    o.data.transform(Matrix.Translation((-u, -d, -y)))
    o.location = (u, d, y)
    return o


def rail(name, pts, h=1.1, gap=1.6, material='yellow', r=0.035, kick=True):
    """A handrail along a polyline of (u, d, y)."""
    out = []
    P = [Vector(p) for p in pts]
    for k, hh in enumerate((h, h * 0.52)):
        out.append(tube(f'{name}_r{k}', [p + Vector((0, 0, hh)) for p in P], r if k == 0 else r * 0.75, material, 8))
    for a, b in zip(P, P[1:]):
        L = (b - a).length
        n = max(1, round(L / gap))
        for i in range(n + 1):
            q = a.lerp(b, i / n)
            out.append(cyl(f'{name}_p', q, q + Vector((0, 0, h)), r * 0.9, material, 6))
    return out


def ladder(name, u, d, y0, y1, w=0.5, material='yellow', along='u'):
    o = []
    e = Vector((w / 2, 0, 0)) if along == 'u' else Vector((0, w / 2, 0))
    c = Vector((u, d, 0))
    up = Vector((0, 0, 1))
    for s in (-1, 1):
        o.append(cyl(name, c + e * s + up * y0, c + e * s + up * y1, 0.035, material, 6))
    for i in range(int((y1 - y0) / 0.35)):
        o.append(cyl(name, c - e + up * (y0 + 0.2 + i * 0.35), c + e + up * (y0 + 0.2 + i * 0.35), 0.022, material, 5))
    return o


def stairs(name, u0, y0, u1, y1, d, w=1.1, material='grating'):
    o = []
    n = max(3, round(abs(y1 - y0) / 0.24))
    du = (u1 - u0) / n
    dy = (y1 - y0) / n
    for i in range(n):
        o.append(
            box(
                name,
                min(u0 + du * i, u0 + du * (i + 1)) - 0.02,
                max(u0 + du * i, u0 + du * (i + 1)) + 0.02,
                y0 + dy * (i + 1) - 0.05,
                y0 + dy * (i + 1),
                d,
                d + w,
                material,
            )
        )
    for dd in (d - 0.04, d + w + 0.04):
        o.append(tube(name, [(u0, dd, y0 + 0.05), (u1, dd, y1 - 0.05)], 0.07, 'yellow', 4))
        o += rail(name, [(u0, dd, y0), (u1, dd, y1)], 1.0, 1.4)
    return o


def ibeam(name, a, b, h=0.5, w=0.3, t=0.06, material='steel'):
    """An I section swept between two points; the web stands in the plane of `up`."""
    a, b = Vector(a), Vector(b)
    f = (b - a).normalized()
    up = Vector((0, 0, 1)) if abs(f.z) < 0.9 else Vector((0, 1, 0))
    s = f.cross(up).normalized()
    up = s.cross(f)
    o = []
    for x0, x1, z0, z1 in (
        (-w / 2, w / 2, h / 2 - t, h / 2),
        (-w / 2, w / 2, -h / 2, -h / 2 + t),
        (-t / 2, t / 2, -h / 2 + t, h / 2 - t),
    ):
        V = [p + s * x + up * z for p in (a, b) for x in (x0, x1) for z in (z0, z1)]
        o.append(
            obj(
                name,
                V,
                [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)],
                material,
                None,
                False,
            )
        )
        weld(o[-1])
    return o


def bolts(name, center, R, n, r, h, axis='y', material='steel', a0=0, a1=2 * math.pi):
    o = []
    c = Vector(center)
    for i in range(n):
        a = a0 + (a1 - a0) * (i + 0.5) / n
        e = Vector((math.cos(a), math.sin(a), 0)) * R if axis == 'y' else Vector((0, math.cos(a), math.sin(a))) * R
        ax = Vector((0, 0, h)) if axis == 'y' else Vector((h, 0, 0))
        o.append(tube(name, [c + e, c + e + ax], r, material, 6))
    return o
