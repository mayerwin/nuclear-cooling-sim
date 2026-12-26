"""The coast: cut earth, quay, sea bed, terrain, yard. One side; the other is its mirror."""

import math, random
from mathutils import Matrix, Vector, noise
from kit import *
from nuclear import line


def fbm(x, y, s, o=5):
    return noise.fractal(Vector((x / s, y / s, 3.7)), 0.9, 2.1, o)


def height(u, d):
    """The land and the sea bed as one height field."""
    au = abs(u)
    land = 0.0
    hill = max(0, (au - 98) / 60)
    land += 26 * (1 - math.exp(-hill * 1.3)) * (0.75 + 0.35 * fbm(u, d, 60)) if hill > 0 else 0
    land += 0.10 * fbm(u, d, 9) + (1.6 * abs(fbm(u, d, 16)) if au > 100 else 0)
    sh = 61 + 5 * fbm(u, 0, 40) + (12 * min(1, hill) if hill else 0)
    k = (d - sh) / 13  # the back shore
    bed = -16 - 2.5 * fbm(u, d, 30) - max(0, d - 90) * 0.03
    if k > 0:
        s = min(1, k)
        s = s * s * (3 - 2 * s)
        land = land * (1 - s) + bed * s + 1.4 * fbm(u, d, 5) * (1 - abs(2 * s - 1))
    return land


def build(D, kind):
    out = {}
    con = []
    det = []
    Q = D['QUAY']
    rnd = random.Random(4)
    P = {p['name']: p for p in D[kind]['pipes']}
    ro = 21.9 if kind == 'passive' else 21.6
    out['earth'] = [prism('earth', D[kind]['ground'], 0, 0.4, 'earth_cut')]

    # ---- terrain: fine near the plant, coarse far away -------------------------------------------------------------
    def grid(us, ds, material, name, f=height, keep=lambda u, d: True):
        V = [(u, d, f(u, d)) for d in ds for u in us]
        n = len(us)
        F = [
            [j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i]
            for j in range(len(ds) - 1)
            for i in range(n - 1)
            if keep((us[i] + us[i + 1]) / 2, (ds[j] + ds[j + 1]) / 2)
        ]
        return obj(name, V, F, material, None, True)

    r = lambda a, b, s: [a + (b - a) * i / max(1, round((b - a) / s)) for i in range(round((b - a) / s) + 1)]
    inside = lambda u, d: (D['HALL']['u0'] + 0.3 < u < D['HALL']['u1'] - 0.3 and d < 22.2) or (
        math.hypot(u - D['CX'], d) < ro - 0.4
    )
    us = sorted(set([round(x, 3) for x in r(Q[1], 118, 1.0) + r(118, 150, 2)]))
    ds = [0, 0.4] + r(1, 80, 1.0)
    out['land'] = [grid(us, ds, 'terrain', 'land', keep=lambda u, d: not inside(u, d))]
    bedf = (
        lambda u, d: D['BED_Y']
        + 0.2
        + (1.2 * max(0, (u - 6) / 6.6))
        + 0.35 * fbm(u, d, 6) * min(1, d / 2)
        - (max(0, d - 80) * 0.03)
    )
    out['bed'] = [grid(r(0, Q[0] + 0.2, 1.05), r(0, 78, 1.5), 'seabed', 'bed', bedf)]
    # far from the plant the light is smooth: the vertices carry it
    out['far'] = [grid(r(150, 260, 4) + r(260, 900, 16)[1:], ds[:2] + r(1, 80, 2.5), 'terrain', 'farland')]
    # the cut goes on along the hill and down into the dark; its texture hangs from the turf
    cu = r(98, 150, 2) + r(150, 260, 4)[1:] + r(260, 900, 16)[1:]
    dp = [0, 0.3, 0.8, 1.6, 3, 6, 11, 21, 40, 92]

    def strip(us, tops, deps):
        n = len(us)
        V = [(u, -0.002, (height(u, 0) if tops else 0) - k) for k in deps for u in us]
        F = [
            [j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i][::-1]
            for j in range(len(deps) - 1)
            for i in range(n - 1)
        ]
        o = obj('strip', V, F, 'earth_cut', None, True)
        lay = o.data.uv_layers[UVN].data
        for l in o.data.loops:
            v = o.data.vertices[l.vertex_index].co
            lay[l.index].uv = (v.x, v.z - (height(v.x, 0) if tops else 0))
        return o

    out['far'] += [strip(cu, True, dp), strip(r(0, 98, 7), False, [21, 30, 45, 92])]
    # ---- quay and sea wall -----------------------------------------------------------------------------------------------
    top = D['SEAWALL_TOP']
    b = D['BED_Y'] + 1.0
    q = prism(
        'quay',
        [
            [
                [
                    (Q[0], b),
                    (Q[1], b),
                    (Q[1], 0),
                    (13.9, 0),
                    (13.75, top - 0.5),
                    (13.7, top),
                    (12.55, top),
                    (12.35, top - 0.35),
                    (12.6, top - 1.0),
                    (Q[0], 0),
                ]
            ]
        ],
        -1,
        62,
        'concrete',
    )
    minus(
        q,
        [
            tube('h', line(P[n], 1.0), P[n]['r'] + (0.0 if n else 0) + P[n]['t'] + 0.01, 'concrete', 32)
            for n in ('intake', 'outfall')
        ],
    )
    section(q, 'concrete_cut')
    con.append(q)
    for i in range(7):
        det.append(cyl('rack', (Q[0] - 0.12, 0.15 + i * 0.19, -14.1), (Q[0] - 0.12, 0.15 + i * 0.19, -11.7), 0.035, 'dark', 6))
    pav = box('pave', Q[1], D['HALL']['u0'], -0.8, 0.03, 0, 62, 'asphalt')
    con.append(pav)
    con.append(box('road', Q[1], 97, -0.3, 0.05, 30, 36, 'asphalt'))
    con.append(box('apron', Q[1], 97, -0.3, 0.04, 22.6, 30, 'concrete'))
    det += rail('qr', [(14.4, 0.4, 0.04), (14.4, 60, 0.04)], 1.1, 2.2)
    # ---- the yard: transformers, lines, a workshop, stores ----------------------------------------------------------------------
    for i in range(3):
        u = 20 + i * 6.4
        det += [
            box('tr', u, u + 3.6, 0.3, 3.6, 25.2, 27.6, 'machine', 0.1),
            box('trb', u - 0.4, u + 4, 0, 0.3, 24.4, 28.4, 'concrete', 0.04),
            cyl('con', (u + 0.4, 26.4, 4.5), (u + 3.2, 26.4, 4.5), 0.42, 'machine', 16),
        ]
        for k in range(9):
            det.append(box('fin', u + 0.2 + k * 0.38, u + 0.28 + k * 0.38, 0.7, 3.2, 24.6, 25.2, 'machine'))
        for k in range(3):
            a = Vector((u + 0.8 + k, 26.4, 3.6))
            det += [
                lathe(
                    'bush',
                    [(0, 0), (0.16, 0)] + [(rr, 0.12 * j) for j, rr in enumerate([0.2, 0.11] * 6, 1)] + [(0, 1.7)],
                    'white',
                    'y',
                    (a.x, a.y, a.z),
                    10,
                    False,
                )
            ]
    # from the transformers up the back wall to the roof, where the line over the bay begins (src/render/power.js)
    out['wires'] = [
        tube('w', [(21.8 + i * 6.4, 26.4, 5.2), (21.6 + i * 1.6, 23.2, 13), (21.6 + i * 0.5, 22.4, 25.4)], 0.045, 'dark', 4)
        for i in range(3)
    ]
    con += [
        box('aux', 50, 66, 0, 9, 38, 50, 'concrete', 0.08),
        box('auxr', 49.7, 66.3, 9, 9.5, 37.7, 50.3, 'concrete', 0.05),
        box('shed', 74, 88, 0, 6, 39, 48, 'cladding', 0.05),
        box('shedr', 73.7, 88.3, 6, 6.4, 38.7, 48.3, 'machine', 0.05),
    ]
    for i in range(5):
        det.append(box('auxw', 51.2 + i * 2.9, 53.2 + i * 2.9, 5.2, 7.2, 37.95, 38.0, 'glass'))
        det.append(box('auxw', 51.2 + i * 2.9, 53.2 + i * 2.9, 1.6, 3.6, 37.95, 38.0, 'glass'))
    det += [box('sdoor', 76 + i * 4, 79 + i * 4, 0, 4, 38.93, 39, 'white') for i in range(3)]
    lamps = []
    for u in (46, 64, 82, 96):
        det += [
            cyl('lp', (u, 37, 0), (u, 37, 9), 0.09, 'steel', 8),
            box('lh', u - 0.5, u + 0.5, 8.9, 9.05, 36.2, 37, 'dark', 0.02),
        ]
        lamps.append(box('ll', u - 0.4, u + 0.4, 8.84, 8.9, 36.3, 36.9, 'lamp'))
    out['lamps'] = lamps
    if kind == 'active':  # the vent: out through the wall and up a stack
        det += [
            lathe('stack', [(0.62, 0), (1.05, 0), (0.8, 56), (0.62, 56)], 'steel', 'y', (95.2, 1.3, 0), 28),
            tube('vp', [(92.4, 0.0, 30), (93.6, 0.3, 30), (94.6, 1.0, 30)], 0.55, 'steel', 20),
        ]
    # ---- rocks along the back shore -----------------------------------------------------------------------------------------------------
    rocks = []
    for i in range(240):
        u = rnd.uniform(16, 150)
        d = 63 + 5 * fbm(u, 0, 40) + rnd.gauss(3, 3.2)
        s = rnd.uniform(0.5, 1.7)
        import bmesh as bm

        b_ = bm.new()
        bm.ops.create_icosphere(b_, subdivisions=2, radius=1)
        for v in b_.verts:
            v.co *= 0.75 + 0.5 * noise.noise(v.co * 1.1 + Vector((i * 3.1, 0, 0)))
        me = bpy.data.meshes.new('rock')
        b_.to_mesh(me)
        b_.free()
        me.uv_layers.new(name=UVN)
        me.materials.append(mat('rock'))
        me.shade_smooth()
        o = bpy.data.objects.new('rock', me)
        bpy.context.scene.collection.objects.link(o)
        me.transform(
            Matrix.Translation((u, d, height(u, d) - 0.1 * s))
            @ Matrix.Rotation(rnd.uniform(0, 6), 4, 'Z')
            @ Matrix.Diagonal((s * rnd.uniform(0.8, 1.5), s, s * rnd.uniform(0.5, 0.9), 1))
        )
        boxuv(o)
        rocks.append(o)
    out['rocks'] = rocks
    out['con'] = con
    out['detail'] = det
    return out
