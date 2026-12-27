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
    hill = max(0, (au - 107) / 60)  # level ground as far as the road goes, and the fire engine with it
    land += 26 * (1 - math.exp(-hill * 1.3)) * (0.75 + 0.35 * fbm(u, d, 60)) if hill > 0 else 0
    out = min(1, max(0, (au - 104) / 16))
    out = out * out * (3 - 2 * out)
    back = min(1, max(0, (d - 51) / 6))
    land += 0.10 * fbm(u, d, 9) * max(out, back) - 0.05 * (1 - max(out, back)) + 1.0 * out * fbm(u, d, 24)
    sh = 61 + 5 * fbm(u, 0, 40) + (12 * min(1, hill) if hill else 0)
    k = (d - sh) / 13  # the back shore
    bed = -16 - 2.5 * fbm(u, d, 30) - max(0, d - 90) * 0.03
    if k > 0:
        s = min(1, k)
        s = s * s * (3 - 2 * s)
        land = land * (1 - s) + bed * s + 1.4 * fbm(u, d, 5) * (1 - abs(2 * s - 1))
    return land


def weed(Q):
    """What a storm drives into the mouth of the intake: long blades wound round each other, and drift between them."""
    rnd = random.Random(12)
    o = lumps(
        'weed',
        [(Q[0] - 0.35 - 0.7 * rnd.random(), -0.2 + 2.3 * rnd.random(), -14.0 + 2.2 * rnd.random(), 0.32 + 0.4 * rnd.random()) for _ in range(34)],
        'weed',
        2,
        0.8,
    )
    for i in range(90):
        a = Vector((Q[0] - 0.2 - 0.8 * rnd.random(), -0.35 + 2.6 * rnd.random(), -14.3 + 2.8 * rnd.random()))
        p = [a]
        v = Vector((-0.5 - rnd.random(), rnd.uniform(-0.6, 0.6), rnd.uniform(-0.5, 0.7))).normalized() * 0.22
        for _ in range(rnd.randint(4, 11)):
            v = (v + Vector((rnd.uniform(-0.09, 0.05), rnd.uniform(-0.09, 0.09), rnd.uniform(-0.1, 0.07)))).normalized() * 0.22
            p.append(p[-1] + v)
        n = len(p)
        o.append(tube('weed', p, [0.045 * (1 - 0.8 * k / n) + 0.008 for k in range(n)], 'weed', 5))
    for i in range(5):  # driftwood
        a = Vector((Q[0] - 0.6 - 0.3 * rnd.random(), 2.0 * rnd.random(), -14.2 + 2.4 * rnd.random()))
        o.append(cyl('drift', a, a + Vector((-0.5 * rnd.random(), rnd.uniform(-1.2, 1.2), rnd.uniform(-1, 1))), 0.06, 'rock', 7))
    return loose('dyn_weed', o, Q[0], 0, -12.9)


def engine():
    """A fire engine, its nose to the hill, its hose coupled to the red pipe in the wall."""
    u0, d0, d1, y = 97.2, 1.3, 3.8, 0.05
    m = (d0 + d1) / 2
    o = [
        box('frame', u0 + 0.1, u0 + 8.0, y + 0.55, y + 0.85, d0 + 0.3, d1 - 0.3, 'dark', 0.03),
        box('body', u0, u0 + 5.3, y + 0.95, y + 3.0, d0, d1, 'red', 0.08),
        box('band', u0 + 0.05, u0 + 8.12, y + 1.28, y + 1.5, d0 - 0.015, d1 + 0.015, 'white', 0.01),
        box('cab', u0 + 5.45, u0 + 8.1, y + 0.75, y + 2.95, d0 + 0.02, d1 - 0.02, 'red', 0.16),
        box('screen', u0 + 7.55, u0 + 8.14, y + 1.85, y + 2.72, d0 + 0.16, d1 - 0.16, 'glass', 0.05),
        box('bump', u0 + 7.9, u0 + 8.35, y + 0.55, y + 0.95, d0 + 0.05, d1 - 0.05, 'white', 0.05),
        box('beam', u0 + 6.2, u0 + 6.5, y + 2.95, y + 3.15, d0 + 0.3, d1 - 0.3, 'blue', 0.05),
        box('tailp', u0 - 0.03, u0 + 0.02, y + 1.0, y + 2.6, d0 + 0.4, d1 - 0.4, 'steel', 0.0),
    ]
    for u in (u0 + 5.65, u0 + 6.75):
        o.append(box('win', u, u + 0.85, y + 1.8, y + 2.65, d0 - 0.01, d0 + 0.03, 'glass', 0.0))
    for i in range(3):  # the lockers' shutters
        o.append(box('lock', u0 + 0.25 + i * 1.7, u0 + 1.75 + i * 1.7, y + 1.6, y + 2.8, d0 - 0.012, d0 + 0.02, 'steel', 0.0))
        for k in range(7):
            o.append(box('slat', u0 + 0.25 + i * 1.7, u0 + 1.75 + i * 1.7, y + 1.68 + k * 0.16, y + 1.7 + k * 0.16, d0 - 0.02, d0, 'dark'))
    for u in (u0 + 1.25, u0 + 2.45, u0 + 6.6):
        for d, s in ((d0 + 0.02, 1), (d1 - 0.02, -1)):
            o.append(cyl('tyre', (u, d, y + 0.52), (u, d + s * 0.34, y + 0.52), 0.52, 'dark', 28))
            o.append(cyl('rim', (u, d - s * 0.012, y + 0.52), (u, d + s * 0.1, y + 0.52), 0.27, 'steel', 18))
    for d in (m - 0.32, m + 0.32):  # the ladder on its back
        o.append(box('lad', u0 - 0.4, u0 + 6.0, y + 3.24, y + 3.36, d - 0.03, d + 0.03, 'steel', 0.0))
    for i in range(19):
        o.append(cyl('rung', (u0 - 0.2 + i * 0.33, m - 0.32, y + 3.3), (u0 - 0.2 + i * 0.33, m + 0.32, y + 3.3), 0.02, 'steel', 6))
    for u in (u0 + 0.6, u0 + 4.6):
        o.append(box('rest', u, u + 0.08, y + 3.0, y + 3.24, m - 0.4, m + 0.4, 'dark'))
    # the hose, from the pump at the tail along the ground up to the coupling
    pts = [(u0 - 0.1, m, 1.2), (u0 - 0.5, m, 1.1), (u0 - 0.95, m - 0.1, 0.35), (u0 - 1.3, m - 0.4, 0.13), (u0 - 1.7, 1.5, 0.12), (u0 - 2.1, 1.15, 0.12), (95.0, 1.35, 0.12), (94.4, 1.2, 0.12), (94.05, 0.7, 0.2), (93.93, 0.3, 0.55), (93.9, 0.05, 1.0), (93.9, 0.0, 1.34)]
    fine = []
    for i in range(len(pts) - 1):
        q = [Vector(pts[max(0, i - 1)]), Vector(pts[i]), Vector(pts[i + 1]), Vector(pts[min(len(pts) - 1, i + 2)])]
        for k in range(5):
            t = k / 5
            fine.append(0.5 * (2 * q[1] + (q[2] - q[0]) * t + (2 * q[0] - 5 * q[1] + 4 * q[2] - q[3]) * t * t + (3 * q[1] - q[0] - 3 * q[2] + q[3]) * t**3))
    o.append(tube('hose', fine + [Vector(pts[-1])], 0.1, 'yellow', 12))
    o.append(cyl('coup', (93.9, 0, 1.2), (93.9, 0, 1.5), 0.4, 'copper', 24))
    return loose('dyn_engine', o, u0, 0, 0)


def build(D, kind):
    out = {}
    con = []
    det = []
    Q = D['QUAY']
    rnd = random.Random(4)
    P = {p['name']: p for p in D[kind]['pipes']}
    ro = 21.9 if kind == 'passive' else 21.3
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
        math.hypot(u - D['CX'], d) < ro - 0.7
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
    end = 106
    con.append(box('road', Q[1], end, -0.3, 0.05, 30, 36, 'asphalt'))
    con.append(box('apron', Q[1], end, -0.3, 0.04, 22.6, 30, 'concrete'))
    # the way round the building to where a fire engine can couple its hose
    con.append(box('spur', 95.6, end, -0.3, 0.045, 0, 22.6, 'asphalt'))
    con.append(box('kerb', end, end + 0.25, -0.4, 0.16, 0, 36.2, 'concrete', 0.03))
    con.append(box('kerb', Q[1], end, -0.4, 0.16, 36, 36.25, 'concrete', 0.03))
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
        tube('w', [(21.8 + i * 6.4, 26.4, 5.2), (20.3 + i * 1.6, 24.4, 20), (20.3 + i * 1.3, 21.0, 29.25)], 0.045, 'dark', 4)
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
    out['dyn'] = [weed(Q)]
    if kind == 'active':
        out['dyn'].append(engine())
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
