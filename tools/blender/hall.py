"""The turbine hall of one station, with the diesels in its basement."""

import math
from mathutils import Matrix, Vector
from kit import *
from nuclear import line, motor

CONE = [(28.6, 1.2), (28.9, 4.2), (30.0, 4.5), (33.0, 4.3), (36.6, 3.1), (39.4, 2.25), (40.6, 1.9), (40.9, 1.1)]


def bore(u):
    for (a, ra), (b, rb) in zip(CONE, CONE[1:]):
        if a <= u <= b:
            return ra + (rb - ra) * (u - a) / (b - a)
    return 1


def blades(name, u, r0, r1, n, pitch, chord, y, a0=0, a1=2 * math.pi, material='steel_cut'):
    V = []
    F = []
    for i in range(n):
        a = a0 + (a1 - a0) * (i + 0.5) / n
        for k, (r, p, c) in enumerate(
            ((r0, pitch * 0.55, chord * 0.8), ((r0 + r1) / 2, pitch, chord), (r1, pitch * 1.35, chord * 1.05))
        ):
            for sx, th in ((-0.5, 0), (0, 0.05), (0.5, 0), (0, -0.02)):
                x = sx * c * math.cos(p)
                w = sx * c * math.sin(p) + th * c * 2
                aa = a + w / r
                V.append((u + x + th * c, r * math.cos(aa), y + r * math.sin(aa)))
        b = i * 12
        for k in (0, 4):
            for j in range(4):
                F.append([b + k + j, b + k + (j + 1) % 4, b + k + 4 + (j + 1) % 4, b + k + 4 + j])
        F.append([b + 8, b + 9, b + 10, b + 11])
        F.append([b + 3, b + 2, b + 1, b])
    return obj(name, V, F, material, None, True)


def rotor(D):
    """Everything on the shaft: turbine stages, coupling, the generator's rotor. Origin on the axis."""
    o = [
        lathe(
            'r',
            [
                (0, 16.7),
                (0.34, 16.7),
                (0.34, 18.3),
                (0.5, 18.4),
                (0.5, 25.3),
                (0.42, 25.4),
                (0.42, 26.0),
                (0.8, 26.05),
                (0.8, 26.5),
                (0.42, 26.55),
                (0.42, 29.4),
                (0.95, 29.9),
                (1.05, 33),
                (0.95, 37),
                (0.8, 40.2),
                (0.42, 40.6),
                (0.42, 42.86),
                (0.34, 42.94),
                (0.24, 42.95),
                (0.24, 43.12),
                (0.19, 43.17),
                (0, 43.17),
            ],
            'steel_cut',
            'u',
            (0, 0, 0),
            48,
            False,
        )
    ]
    us = [30.7, 32.5, 34.2, 35.8, 37.25, 38.55, 39.7]
    for i, u in enumerate(us):
        r1 = bore(u) - 0.1
        w = 0.34 - 0.02 * i
        o.append(
            lathe(
                'disc',
                [(0.7, u - w / 2 - 0.12), (r1 * 0.52, u - w / 2), (r1 * 0.52, u + w / 2), (0.7, u + w / 2 + 0.12)],
                'steel',
                'u',
                (0, 0, 0),
                48,
            )
        )
        o.append(blades('bl', u, r1 * 0.5, r1 - 0.06, 46 - 2 * i, math.radians(36), 0.62 - 0.05 * i, 0))
        o.append(
            lathe(
                'shroud',
                [(r1 - 0.09, u - w * 0.7), (r1, u - w * 0.7), (r1, u + w * 0.7), (r1 - 0.09, u + w * 0.7)],
                'steel',
                'u',
                (0, 0, 0),
                56,
            )
        )
    g = lathe('g', [(0.3, 18.9), (1.36, 18.9), (1.36, 24.3), (0.3, 24.3)], 'dark', 'u', (0, 0, 0), 64)
    o.append(g)
    for i in range(20):
        a = 2 * math.pi * i / 20
        b = box('wedge', 19.0, 24.2, -0.075, 0.075, 1.34, 1.39, 'copper' if i % 5 else 'steel')
        b.data.transform(Matrix.Rotation(a, 4, 'X'))
        o.append(b)
    for u in (18.55, 24.3):
        o.append(
            lathe(
                'ring',
                [(0.5, u), (1.3, u), (1.34, u + 0.04), (1.34, u + 0.31), (1.3, u + 0.35), (0.5, u + 0.35)],
                'steel_cut',
                'u',
                (0, 0, 0),
                56,
            )
        )
    o = join('rotor', o)
    smooth(o, 35)
    o.location = (0, 0, D['TURB']['y'])
    return o


def generator(D):
    g = D['GEN']
    y = D['TURB']['y']
    o = []
    ax = (0, 0, y)
    r = g['r']
    c = lathe(
        'gcase',
        [
            (0.75, g['u0']),
            (r - 0.5, g['u0']),
            (r - 0.1, g['u0'] + 0.2),
            (r - 0.1, g['u1'] - 0.2),
            (r - 0.5, g['u1']),
            (0.75, g['u1']),
            (0.75, g['u1'] - 0.2),
            (r - 0.6, g['u1'] - 0.2),
            (r - 0.3, g['u1'] - 0.45),
            (r - 0.3, g['u0'] + 0.45),
            (r - 0.6, g['u0'] + 0.2),
            (0.75, g['u0'] + 0.2),
        ],
        'machine',
        'u',
        ax,
        72,
    )
    section(c)
    smooth(c)
    o.append(c)
    k = lathe('core', [(1.98, 19.2), (2.52, 19.2), (2.52, 24.0), (1.98, 24.0)], 'dark', 'u', ax, 72)
    section(k, 'steel_in')
    o.append(k)
    w = lathe('wind', [(1.5, 19.0), (1.95, 19.0), (1.95, 24.2), (1.5, 24.2)], 'copper', 'u', ax, 72)
    section(w, 'copper')
    o.append(w)
    for i in range(36):  # end turns: a basket of slanted copper bars at each end
        a = math.pi * (i + 0.5) / 36
        for u, s in ((19.0, -1), (24.2, 1)):
            for t in (-0.2, 0.2):
                p = [
                    Vector(
                        (u + s * 0.85 * q, (1.72 + 0.28 * q) * math.cos(a + t * q), y + (1.72 + 0.28 * q) * math.sin(a + t * q))
                    )
                    for q in (0, 0.35, 0.7, 1)
                ]
                if min(x.y for x in p) > -0.05:
                    o.append(tube('et', p, 0.065, 'copper', 6))
    for u in (18.15, 25.05):
        t = lathe('er', [(1.86, u - 0.09), (2.12, u - 0.09), (2.12, u + 0.09), (1.86, u + 0.09)], 'copper', 'u', ax, 56)
        section(t, 'copper')
        o.append(t)
    for i in range(8):
        b = lathe(
            'rib',
            [(r - 0.1, 18.4 + i * 0.92), (r + 0.06, 18.4 + i * 0.92), (r + 0.06, 18.5 + i * 0.92), (r - 0.1, 18.5 + i * 0.92)],
            'machine',
            'u',
            ax,
            56,
        )
        section(b, 'machine')
        o.append(b)
    o.append(box('gfoot', g['u0'] + 0.3, g['u1'] - 0.3, 11.2, y - r + 0.55, 0.02, 2.9, 'machine', 0.05))
    o.append(box('exc', 16.35, 17.3, y - 0.9, y + 0.9, 0.5, 1.6, 'green', 0.06))
    return o


def diesel(u0, y, d):
    """A V16 on its skid with its own generator."""
    o = [
        box('skid', u0, u0 + 12.2, y, y + 0.45, d - 1.5, d + 1.5, 'dark', 0.04),
        box('sump', u0 + 0.6, u0 + 7.6, y + 0.45, y + 1.3, d - 0.75, d + 0.75, 'yellow', 0.1),
        box('block', u0 + 0.5, u0 + 7.7, y + 1.2, y + 2.35, d - 0.95, d + 0.95, 'yellow', 0.12),
    ]
    for i in range(8):
        u = u0 + 0.75 + i * 0.86
        for s in (-1, 1):
            h = box('head', -0.36, 0.36, -0.3, 0.42, -0.42, 0.42, 'yellow', 0.06)
            h.data.transform(Matrix.Translation((u + 0.36, d + s * 0.82, y + 2.72)) @ Matrix.Rotation(-s * 0.52, 4, 'X'))
            o.append(h)
            h = box('cover', -0.3, 0.3, 0.42, 0.62, -0.34, 0.34, 'dark', 0.05)
            h.data.transform(Matrix.Translation((u + 0.36, d + s * 0.82, y + 2.72)) @ Matrix.Rotation(-s * 0.52, 4, 'X'))
            o.append(h)
        o.append(
            tube('ex', [(u + 0.36, d - 0.45, y + 2.7), (u + 0.36, d - 0.16, y + 3.25), (u + 0.36, d, y + 3.4)], 0.1, 'steel', 8)
        )
        o.append(box('door', u + 0.06, u + 0.66, y + 1.45, y + 2.05, d - 0.99, d - 0.94, 'dark', 0.02))
    o += [
        cyl('man', (u0 + 0.7, d, y + 3.42), (u0 + 7.9, d, y + 3.42), 0.2, 'steel', 14),
        lathe(
            'turbo',
            [(0, 0), (0.5, 0), (0.62, 0.14), (0.62, 0.4), (0.4, 0.52), (0.34, 0.9), (0.2, 1), (0, 1)],
            'steel',
            'u',
            (u0 + 7.8, d, y + 3.15),
            28,
            False,
        ),
        tube(
            'stack',
            [(u0 + 8.4, d, y + 3.5), (u0 + 8.4, d, y + 6.0), (u0 + 8.4, d + 0.6, y + 6.6), (u0 + 8.4, d + 7, y + 6.6)],
            0.3,
            'lagging',
            16,
        ),
    ]
    o += [lathe('fly', [(0.2, 0), (0.95, 0), (0.95, 0.3), (0.2, 0.3)], 'dark', 'u', (u0 + 7.75, d, y + 1.75), 40)]
    gen = motor('dg', u0 + 8.3, u0 + 11.8, y + 1.75, 1.05, 'green')
    [m.data.transform(Matrix.Translation((0, d, 0))) for m in gen]
    o += gen
    o += [
        box('dgb', u0 + 8.6, u0 + 11.5, y + 0.45, y + 1.1, d - 0.8, d + 0.8, 'green', 0.04),
        box('rad', u0 - 0.35, u0 + 0.3, y + 0.5, y + 3.3, d - 1.25, d + 1.25, 'dark', 0.05),
    ]
    return o


def cabinets(u0, u1, y, d, h=2.2, w=0.85, material='cabinet', dd=0.7):
    o = []
    n = int((u1 - u0) / w)
    for i in range(n):
        u = u0 + i * w
        o.append(box('cab', u + 0.02, u + w - 0.02, y, y + h, d, d + dd, material, 0.02))
        o.append(box('cabd', u + 0.08, u + w - 0.08, y + 0.12, y + h - 0.5, d - 0.02, d, 'white'))
        o.append(box('cabs', u + 0.2, u + w - 0.2, y + h - 0.42, y + h - 0.16, d - 0.025, d, 'dark'))
    return o


def trays(B, dk):
    """The cables of everything, on two racks under the ceiling of the engine room, and up into the hall."""
    o = []
    rnd = __import__('random').Random(8)
    u0, u1 = B['u0'] + 0.05, 42.55
    for y in (-2.05, -3.05):
        for d in (0.35, 1.45):
            o.append(box('tray', u0, u1 + 0.2, y - 0.02, y + 0.13, d - 0.025, d + 0.025, 'steel'))
        for i in range(27):
            o.append(box('rung', u0 + 0.2 + i * 0.5, u0 + 0.26 + i * 0.5, y - 0.02, y + 0.02, 0.35, 1.45, 'steel'))
        for u in (30.2, 33.2, 36.2, 39.2, 42.2):
            for d in (0.35, 1.45):
                o.append(cyl('hang', (u, d, y), (u, d, B['y1']), 0.025, 'steel', 6))
        paint = ['dark', 'copper', 'dark', 'yellow', 'dark', 'blue', 'dark', 'red', 'dark', 'white', 'dark']
        for k, m in enumerate(paint):
            d = 0.45 + 0.9 * k / (len(paint) - 1)
            a = rnd.random() * 6
            p = [(u0 + (u1 - u0) * i / 14, d + 0.03 * math.sin(a + i * 0.9), y + 0.07 + 0.015 * math.sin(a * 2 + i * 1.7)) for i in range(15)]
            e = 42.62 + 0.3 * (k % 2) - (0.12 if y < -2.5 else 0)
            p += [(e, d, y + 0.3), (e, d, -0.4), (e, d, dk - 0.8)]
            o.append(tube('cable', p, 0.05, m, 7))
    for d in (0.35, 1.45):
        o.append(box('riser', 42.45, 42.95, 0, dk - 0.8, d - 0.025, d + 0.025, 'steel'))
    for i in range(20):
        o.append(box('rung', 42.95, 42.99, 0.3 + i * 0.5, 0.36 + i * 0.5, 0.35, 1.45, 'steel'))
    return o


def steampump(D, dk):
    """A pump on the boiler's own steam: a branch of the steam line, a small turbine, a pump under it on the same shaft,
    and the water line from the spare tank to the boiler's pipe. It stands upright beside that pipe, so that nothing
    hides either half; the coupling between them turns (coupling, below)."""
    P = {p['name']: p for p in D['active']['pipes']}
    u, d = STEAMPUMP
    ax = (u, d, 0)
    g0, g1, r0, r1 = dk + 0.42, dk + 1.62, dk + 3.0, dk + 4.25  # the green half from, to; the red half from, to
    prof = lambda u0, u1, r, s: [(0, u0), (r * 0.55, u0), (r * 0.72, u0 + 0.05), (r, u0 + s), (r, u1 - s), (r * 0.72, u1 - 0.05), (r * 0.55, u1), (0, u1)]
    o = [
        box('bed', u - 0.8, u + 0.8, dk, dk + 0.32, d - 0.8, d + 0.8, 'concrete', 0.04),
        lathe('pcase', prof(g0, g1, 0.66, 0.26), 'green', 'y', ax, 40, False),
        lathe('pfl', [(0, g1 - 0.34), (0.73, g1 - 0.34), (0.73, g1 - 0.2), (0, g1 - 0.2)], 'green', 'y', ax, 40, False),
        lathe('tcase', prof(r0, r1, 0.72, 0.2), 'red', 'y', ax, 40, False),
        lathe('tfl', [(0, r0 + 0.5), (0.79, r0 + 0.5), (0.79, r0 + 0.64), (0, r0 + 0.64)], 'red', 'y', ax, 40, False),
    ]
    # the turbine stands on four legs over the pump, and between them one sees the coupling
    for a in (45, 135, 225, 315):
        x, z = 0.56 * math.cos(math.radians(a)), 0.56 * math.sin(math.radians(a))
        o.append(tube('leg', [(u + x, d + z, g1 - 0.3 + (r0 - g1 + 0.6) * i / 6) for i in range(7)], 0.05, 'steel', 10))
        o.append(box('foot', u + x - 0.09, u + x + 0.09, dk + 0.3, g0 + 0.3, d + z - 0.09, d + z + 0.09, 'dark', 0.01))
    bend = lambda pts, r, m, n=16: tube('sp', arcs(pts, 2.2 * r), r, m, n)
    o += [
        bend(
            [(u, 0.5, 23.4 - 0.8 * P['steam']['r']), (u, d, 23.1 - 1.2 * P['steam']['r'])] + [(u, d, 21.6 - (21.7 - r1) * i / 8) for i in range(9)],
            0.2,
            'lagging',
        ),
        lathe('sv', [(0, -0.4), (0.3, -0.34), (0.36, 0), (0.3, 0.34), (0, 0.4)], 'red', 'y', (u, d, r1 + 1.5), 24, False),
        # what the turbine has used leaves through the roof
        bend([(u - 0.35, d + 0.4, r1 - 0.35), (u - 0.35, 3.6, r1 - 0.35), (u - 0.35, 3.6, 19.6), (43.75, 3.35, 19.6), (43.75, 3.35, 29.2)], 0.24, 'steel'),
        # out of the spare tank, under the floor and up to the pump
        bend([(86.6, 3.5, -3.1), (86.6, 5.9, -3.1), (u - 0.4, 5.9, -3.1), (u - 0.4, 5.9, g0 + 0.3), (u - 0.4, d + 0.3, g0 + 0.3)], 0.2, 'green'),
        # and from the pump into the back of the boiler's pipe
        bend([(u - 0.4, d, g0 + 0.45), (45.4, d, g0 + 0.45), (45.4, 0.98 * (P['feed']['r'] + P['feed']['t']), g0 + 0.45)], 0.16, 'green'),
    ]
    return o


STEAMPUMP = 47.0, 1.25  # along the cut, and how deep behind it: before the frame's column


def coupling(D):
    """Between the two halves of the steam pump: painted in stripes, so that one sees it turn, and stop."""
    n, r, h = 8, 0.36, 0.52
    o = []
    for i in range(n):
        a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        o.append(lathe('cp', [(0.05, -h / 2), (r, -h / 2), (r, h / 2), (0.05, h / 2)], 'yellow' if i % 2 else 'dark', 'y', (0, 0, 0), 5, True, a0, a1))
    # the one shaft of both halves turns with it
    o.append(cyl('shaft', (0, 0, -0.78), (0, 0, 0.8), 0.11, 'steel_cut', 20))
    c = join('imp_steampump', o)
    c.location = (STEAMPUMP[0], STEAMPUMP[1], D['HALL']['deck'] + 2.3)
    return c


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


def build(D, kind):
    H = D['HALL']
    B = D['BASEMENT']
    Q = D['PUMPROOM']
    P = {p['name']: p for p in D[kind]['pipes']}
    y0 = 0
    dk = H['deck']
    dep = 22
    out = {}
    con = []
    det = []
    lamps = []
    W = H['wall']
    holes = lambda names: [tube('h', line(P[n], 0.2), P[n]['r'] + P[n]['t'] + 0.03, 'concrete', 32) for n in names]
    # ---- the slab, the room under it, the pump room under that -----------------------------------------------
    fl = box('slab', H['u0'], H['u1'], -0.8, 0, -1, dep, 'floor', 0.0)
    s, g = D['SHAFT'], D['HATCH']
    ways = lambda: [
        box('h', 30.0, 33.2, -2, 1, 7.5, 9.2, 'concrete'),
        box('h', s['u0'], s['u1'], Q['y1'] - 0.2, 1, -2, s['d'], 'concrete_in'),
        box('h', g['u0'], g['u1'], -2, 1, -2, g['d'], 'concrete_in'),
    ]
    minus(fl, holes(['intake', 'outfall']) + ways())
    section(fl, 'concrete_cut')
    con.append(fl)
    r = box('cellar', B['u0'] - 0.6, B['u1'] + 0.6, B['y0'] - 0.7, -0.8, -1, 15.6, 'concrete')
    minus(
        r,
        [box('h', B['u0'], B['u1'], B['y0'], B['y1'], -2, 15, 'concrete_in')] + ways(),
    )
    section(r, 'concrete_cut')
    con.append(r)
    r = fold(
        [
            box('pumproom', Q['u0'] - 0.6, Q['u1'] + 0.6, Q['y0'] - 0.6, Q['y1'] + 0.6, -1, 7.6, 'concrete'),
            box('shaft', s['u0'] - 0.4, s['u1'] + 0.4, Q['y1'], -0.8, -1, s['d'] + 0.4, 'concrete'),
        ]
    )
    minus(r, [box('h', Q['u0'], Q['u1'], Q['y0'], Q['y1'], -2, 7, 'concrete_in'), box('h', s['u0'], s['u1'], Q['y1'] - 0.2, 1, -2, s['d'], 'concrete_in')] + holes(['intake']))
    section(r, 'concrete_cut')
    con.append(r)
    det += ladder('sl', (s['u0'] + s['u1']) / 2 + 0.35, s['d'] - 0.12, Q['y0'], 1.0) + ladder('hl', (g['u0'] + g['u1']) / 2, g['d'] - 0.12, B['y0'], 1.0)
    # ---- walls, roof, frame ----------------------------------------------------------------------------------------
    for u0, u1, nm in ((H['u0'], H['u0'] + W, 'wl'), (H['u1'] - W, H['u1'], 'wr')):
        w = box(nm, u0, u1, 0, 4.2, -1, dep, 'concrete')
        w2 = box(nm, u0 + 0.12, u1 - 0.12, 4.2, H['y1'] - 0.4, -1, dep, 'cladding')
        hs = holes(['outfall']) if nm == 'wl' else []
        if hs:
            gate = D['DOOR']
            minus(w, hs + [box('h', u0 - 1, u1 + 1, -1, gate['y1'], -2, gate['d'], 'concrete')])
            # its shutter, rolled up over the opening
            det.append(cyl('roll', (u1 + 0.32, 0.03, gate['y1'] + 0.34), (u1 + 0.32, gate['d'] + 0.1, gate['y1'] + 0.34), 0.3, 'cladding', 24))
            det.append(box('shut', u1 + 0.02, u1 + 0.07, gate['y1'] - 0.35, gate['y1'] + 0.34, 0.03, gate['d'], 'cladding'))
            det.append(box('jamb', u0 - 0.03, u1 + 0.12, 0, gate['y1'] + 0.1, gate['d'], gate['d'] + 0.12, 'machine', 0.01))
        if nm == 'wr':
            minus(w2, holes(['steam', 'feed']))
        section(w, 'concrete_cut')
        section(w2)
        con += [w, w2]
    con.append(box('wb', H['u0'], H['u1'], 0, 4.2, dep, dep + W, 'concrete', 0.0))
    bw = box('wb2', H['u0'], H['u1'], 4.2, H['y1'] - 0.4, dep + 0.1, dep + 0.35, 'cladding')
    minus(bw, [box('win', 18.4 + i * 4, 21.6 + i * 4, 17.2, 20.8, dep - 1, dep + 1, 'white') for i in range(7)])
    con.append(bw)
    for i in range(7):
        det.append(box('glass', 18.4 + i * 4, 21.6 + i * 4, 17.2, 20.8, dep + 0.2, dep + 0.25, 'glass'))
        det += [
            box('mul', 19.97 + i * 4, 20.03 + i * 4, 17.2, 20.8, dep + 0.08, dep + 0.3, 'dark'),
            box('mul', 18.4 + i * 4, 21.6 + i * 4, 18.95, 19.05, dep + 0.08, dep + 0.3, 'dark'),
        ]
    rf = box('roof', H['u0'] - 0.3, H['u1'] + 0.3, H['y1'] - 0.4, H['y1'], -1, dep + 0.8, 'concrete')
    minus(rf, holes(['vent']))
    section(rf, 'concrete_cut')
    con.append(rf)
    # where the three wires leave: a frame on the roof, and strings of insulators that keep them off it
    for u in (19.4, 23.8):
        det += ibeam('gan', (u, 21.0, H['y1']), (u, 21.0, 31.2), 0.34, 0.3, 0.05, 'steel')
    det += ibeam('gan', (19.2, 21.0, 31.0), (24.0, 21.0, 31.0), 0.34, 0.3, 0.05, 'steel')
    for i in range(3):
        u = 20.3 + i * 1.3
        det.append(cyl('ins', (u, 21.0, 29.25), (u, 21.0, 30.85), 0.035, 'steel', 8))
        det.append(lathe('ins', [(0, 0)] + [(r, 0.1 * j) for j, r in enumerate([0.17, 0.07] * 6, 1)] + [(0, 1.3)], 'white', 'y', (u, 21.0, 29.35), 14, False))
    for u in (H['u0'] - 0.3, H['u1'] - 0.1):
        p = box('par', u, u + 0.4, H['y1'], H['y1'] + 0.7, -1, dep + 0.8, 'concrete')
        section(p, 'concrete_cut')
        con.append(p)
    con.append(box('parb', H['u0'] - 0.3, H['u1'] + 0.3, H['y1'], H['y1'] + 0.7, dep + 0.4, dep + 0.8, 'concrete'))
    for d in (2.6, 8.4, 14.2, 20.6):
        for u in (H['u0'] + 1.0, H['u1'] - 1.0):
            det += ibeam('col', (u, d, 0), (u, d, 24.6), 0.7, 0.4, 0.06, 'machine')
        det += ibeam('tc', (H['u0'] + 0.6, d, 24.5), (H['u1'] - 0.6, d, 24.5), 0.3, 0.26, 0.05, 'machine') + ibeam(
            'tt', (H['u0'] + 0.6, d, 26.35), (H['u1'] - 0.6, d, 26.35), 0.3, 0.26, 0.05, 'machine'
        )
        n = 14
        for i in range(n):
            a, b = H['u0'] + 1 + (H['u1'] - H['u0'] - 2) * i / n, H['u0'] + 1 + (H['u1'] - H['u0'] - 2) * (i + 1) / n
            det.append(cyl('dg', (a, d, 24.6), ((a + b) / 2, d, 26.3), 0.07, 'machine', 6))
            det.append(cyl('dg', ((a + b) / 2, d, 26.3), (b, d, 24.6), 0.07, 'machine', 6))
    # ---- the operating deck: a concrete table the machines stand on ---------------------------------------------------
    t = box('deck', H['u0'] + W, H['u1'] - W, dk - 0.8, dk, -1, 21, 'floor')
    minus(t, [box('h', 28.1, 41.4, dk - 2, dk + 2, -2, 6.4, 'concrete')] + holes(['feed']))
    section(t, 'concrete_cut')
    con.append(t)
    for u, d in ((25.6, 2.9), (25.6, 9), (25.6, 17), (42.9, 2.9), (42.9, 9), (42.9, 17), (34, 9), (34, 17)):
        con.append(box('pil', u - 0.55, u + 0.55, 0, dk - 0.8, d - 0.55, d + 0.55, 'concrete', 0.05))
    det += (
        rail('rl', [(28.0, 6.5, dk), (41.5, 6.5, dk)])
        + rail('rl', [(16.3, 0.3, dk), (17.5, 0.3, dk)])
        + rail('rl', [(43.4, 0.3, dk), (44.4, 0.3, dk)])
        + stairs('st', 44.2, 0, 47.2, dk * 0.5, 12.0)
        + stairs('st', 47.0, dk * 0.5, 44.0, dk - 0.1, 13.6)
    )
    for u0, u1 in ((26.75, 28.0), (41.55, 43.0)):
        con.append(box('brg', u0, u1, dk, 15.4, 0.02, 2.2, 'concrete', 0.05))
        c = lathe(
            'brgc',
            [(0.45, u0 + 0.1), (1.05, u0 + 0.1), (1.15, u0 + 0.2), (1.15, u1 - 0.2), (1.05, u1 - 0.1), (0.45, u1 - 0.1)],
            'green',
            'u',
            (0, 0, D['TURB']['y']),
            40,
        )
        section(c)
        smooth(c)
        det.append(c)
    # stator vanes stand in the far half of the casing, between the moving rows
    for i, u in enumerate((31.6, 33.35, 35.0, 36.5, 37.9, 39.1)):
        r1 = bore(u)
        det.append(
            blades(
                'sv',
                u,
                r1 * 0.56,
                r1 + 0.02,
                24,
                -math.radians(34),
                0.5 - 0.04 * i,
                D['TURB']['y'],
                math.radians(-88),
                math.radians(88),
                'steel',
            )
        )
    out['gen'] = generator(D)
    # ---- the overhead crane ---------------------------------------------------------------------------------------------
    for d in (3.4, 20.4):
        det.append(box('crr', H['u0'] + 0.7, H['u1'] - 0.7, 21.3, 21.9, d, d + 0.5, 'machine', 0.03))
    for u in (21.2, 23.4):
        det.append(box('crg', u, u + 0.8, 21.9, 23.4, 3.2, 21, 'machine', 0.06))
    det += [
        box('crt', 21.0, 24.4, 23.4, 24.2, 6.4, 8.6, 'machine', 0.08),
        cyl('crd', (21.8, 7.5, 24.0), (23.6, 7.5, 24.0), 0.4, 'dark', 18),
        cyl('crw', (22.7, 7.5, 23.4), (22.7, 7.5, 21.0), 0.04, 'dark', 6),
        box('crb', 22.3, 23.1, 20.2, 21.0, 7.2, 7.8, 'machine', 0.06),
    ]
    # ---- the condenser's feet, cabinets, the basement -----------------------------------------------------------------------
    c = D['COND']
    for u in (c['u0'] + 2.6, c['u1'] - 2.6):
        con.append(box('cf', u - 0.5, u + 0.5, 0, c['y0'] - 0.2, 0.02, 4.4, 'concrete', 0.04))
    det += cabinets(29.4, 41.0, dk, 19.6) + cabinets(16.6, 20.8, 0, 14.0) + cabinets(33.0, 42.6, B['y0'], 13.6, 2.3)
    dd = diesel(31.6, B['y0'], 3.6)
    out['diesel'] = dd
    det += trays(B, dk)
    if kind == 'active':
        det += steampump(D, dk)
        # its own lamp, on the wall beside it
        lamps.append(box('lsp', H['u1'] - W - 0.2, H['u1'] - W - 0.06, dk + 5.6, dk + 5.8, 0.4, 1.7, 'lamp'))
    for k in range(3):  # batteries: what is left when the diesels are gone
        y = B['y0'] + 0.35 + k * 1.05
        det.append(box('rack', 29.3, 31.1, y - 0.1, y, 1.0, 6.4, 'machine', 0.01))
        det += [
            box(
                'cell',
                29.42 + i * 0.42,
                29.78 + i * 0.42,
                y,
                y + 0.62,
                1.15 + j * 0.52,
                1.6 + j * 0.52,
                'white' if k % 2 else 'cabinet',
                0.02,
            )
            for i in range(4)
            for j in range(10)
        ]
    det += stairs('bs', 30.2, B['y0'], 33.1, B['y1'] + 0.4, 7.8, 1.1)
    for x in range(3):
        lamps.append(box('lb', 32 + x * 5, 33.8 + x * 5, B['y1'] - 0.14, B['y1'] - 0.06, 5, 5.3, 'lamp'))
    lamps.append(box('lp', 25.4, 26.8, Q['y1'] - 0.14, Q['y1'] - 0.06, 3, 3.3, 'lamp'))
    for u in (20, 28, 36, 44):
        for d in (5.5, 13.5):
            det.append(
                lathe('hb', [(0, 24.2), (0.2, 24.2), (0.55, 23.6), (0.5, 23.58), (0, 24.0)], 'dark', 'y', (u, d, 0), 20, False)
            )
            lamps.append(cyl('hbl', (u, d, 23.62), (u, d, 23.66), 0.46, 'lamp', 20))
    for u in (19.8, 24.0, 41.4, 45.6):
        lamps.append(box('ul', u - 0.7, u + 0.7, dk - 0.98, dk - 0.9, 5, 5.3, 'lamp'))
    out['con'] = con
    out['detail'] = det
    out['lamps'] = lamps
    out['imps'] = [rotor(D)] + ([coupling(D)] if kind == 'active' else [])
    return out
