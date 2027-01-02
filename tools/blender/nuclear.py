"""The nuclear steel of one station: reactor, steam generator, loops, pumps, stores.

One boolean makes every joint: the union of all outsides minus all cavities.
"""

import math, random
from mathutils import Matrix, Vector
from kit import *


def line(p, ext=0.0):
    P = [Vector((a[0], 0, a[1])) for a in p['line']]
    if ext:
        P[0] = P[0] + (P[0] - P[1]).normalized() * ext
        P[-1] = P[-1] + (P[-1] - P[-2]).normalized() * ext
    return P


def motor(name, u0, u1, y, r, mat_='green'):
    """A finned electric motor lying along u, with a terminal box and feet."""
    L = u1 - u0
    o = [
        lathe(
            name,
            [
                (0, u0 + 0.02),
                (r * 0.62, u0 + 0.02),
                (r * 0.8, u0 + 0.12),
                (r * 0.82, u0 + 0.3),
                (r * 0.82, u1 - 0.3),
                (r * 0.86, u1 - 0.28),
                (r * 0.86, u1 - 0.05),
                (r * 0.7, u1),
                (0, u1),
            ],
            mat_,
            'u',
            (0, 0, y),
            40,
            False,
        )
    ]
    for i in range(26):
        a = 2 * math.pi * i / 26
        f = box(name, u0 + 0.32, u1 - 0.32, -0.022, 0.022, r * 0.78, r, mat_)
        f.data.transform(Matrix.Translation((0, 0, y)) @ Matrix.Rotation(a, 4, 'X'))
        o.append(f)
    o.append(box(name, u0 + L * 0.36, u0 + L * 0.64, y + r * 0.85, y + r * 1.25, -0.28, 0.28, mat_, 0.03))
    for uu in (u0 + L * 0.22, u1 - L * 0.22):
        o.append(box(name, uu - 0.14, uu + 0.14, y - r * 1.25, y - r * 0.7, -r * 0.75, r * 0.75, mat_, 0.02))
    o.append(box(name, u0 + 0.1, u1 - 0.05, y - r * 1.42, y - r * 1.22, -r * 0.95, r * 0.95, 'concrete', 0.03))
    return o


def impeller(name, u, y, r, d=1):
    """An axial impeller on its hub, origin on the shaft, spinning about u."""
    V = []
    F = []
    hub = r * 0.3
    nb = 5
    nr, nc = 6, 8
    th = 0.035 * r / 0.6
    for b in range(nb):
        a0 = 2 * math.pi * b / nb
        for side in (0, 1):
            for i in range(nr + 1):
                rr = hub * 0.9 + (r * 0.95 - hub * 0.9) * i / nr
                pitch = math.radians(58 - 26 * i / nr)
                chord = r * (0.62 + 0.2 * i / nr)
                for j in range(nc + 1):
                    t = j / nc - 0.5
                    ang = a0 + d * t * chord * math.sin(pitch) / rr * 0.9
                    x = t * chord * math.cos(pitch) + 0.1 * r * math.cos(t * math.pi)
                    off = th * math.cos(t * math.pi) * (1 if side else -1) * 0.5
                    V.append((x + off, rr * math.cos(ang), rr * math.sin(ang)))
        base = b * 2 * (nr + 1) * (nc + 1)
        s = (nr + 1) * (nc + 1)
        w = nc + 1
        for side in (0, 1):
            for i in range(nr):
                for j in range(nc):
                    q = [
                        base + side * s + i * w + j,
                        base + side * s + i * w + j + 1,
                        base + side * s + (i + 1) * w + j + 1,
                        base + side * s + (i + 1) * w + j,
                    ]
                    F.append(q if side else q[::-1])
    o = [obj(name, V, F, 'steel_cut', None)]
    o.append(
        lathe(
            name,
            [
                (0, -r * 0.62),
                (hub * 0.55, -r * 0.52),
                (hub * 0.92, -r * 0.32),
                (hub, -r * 0.1),
                (hub, r * 0.34),
                (hub * 0.5, r * 0.4),
                (0, r * 0.4),
            ],
            'steel_cut',
            'u',
            (0, 0, 0),
            28,
            False,
        )
    )
    o = join('imp_' + name, o)
    smooth(o, 40)
    o.location = (u, 0, y)
    return o


def build(D, kind):
    S = D[kind]
    P = {p['name']: p for p in S['pipes']}
    steel = []
    cav = []
    out = {}
    core = D['CORE']
    ru = core['u']
    sg = D['SGU']
    ro = 18.9 if kind == 'passive' else 19.6
    x = D['AUX']
    # out of the depth of the hall, round a bend into the cut, and up
    suck = lambda e=0: [Vector((x['u'], 0, 11.9 - 0.4 * i)) for i in range(17)] + arcs(
        [(x['u'], 0, x['turn'] - 0.1), (x['u'], 0, x['low']), (x['u'], x['lip'] + e, x['low'])], 0.8, 12
    )
    # ---- outsides ---------------------------------------------------------------------
    for v in S['vessels']:
        if v['name'] == 'sghead':
            pr = [q for q in v['outer'] if q[1] < 15.9] + [(3.5, 15.9), (0, 15.9)]
            m = 'steel'
        else:
            pr = v['outer']
            m = {'rpv': 'steel', 'press': 'steel', 'auxturb': 'red', 'auxpump': 'green'}.get(v['name'], 'lagging')
        steel.append(lathe(v['name'], pr, m, 'y', (v['u'], 0, 0), 72, False))
    # the head's flange, a real joint with its studs, on the vessel it belongs to
    steel.append(
        lathe(
            'flange',
            [(4.2, 16.3), (4.95, 16.3), (5.15, 16.5), (5.15, 17.7), (4.95, 17.9), (4.2, 17.9)],
            'steel',
            'y',
            (ru, 0, 0),
            72,
        )
    )
    for p in S['pipes']:
        way = line(p)
        if p['circuit'] == 'rod':  # closed at the top
            way[-1] = way[-1] + Vector((0, 0, 0.14))
            u, y = p['pts'][0]
            steel.append(lathe('coil', [(0, y + 3.1), (0.33, y + 3.1), (0.36, y + 3.14), (0.36, y + 5.4), (0.33, y + 5.44), (0, y + 5.44)], 'steel', 'y', (u, 0, 0), 28, False))
        if p['name'] == 'auxsuck':
            way = suck()
        steel.append(tube(p['name'], way, p['r'] + p['t'], p['paint'], 36))

    def bulge(c, e, m):
        u0, y0, r0 = c
        q = []
        for i in range(29):
            t = 2 * i / 28 - 1
            s = min(1, (1 - abs(t)) / 0.62)
            s = s * s * (3 - 2 * s)
            q.append((r0 * (1 + 0.52 * s) + e, u0 + 1.5 * r0 * t))
        return lathe('case', [(0, q[0][1])] + q + [(0, q[-1][1])], m, 'u', (0, 0, y0), 56, False)

    for p in S['pipes']:
        if p.get('case'):
            steel.append(bulge(p['case'], p['t'] + 0.02, 'machine'))
    cone = [(1.2, 28.6), (4.2, 28.9), (4.5, 30.0), (4.3, 33.0), (3.1, 36.6), (2.25, 39.4), (1.9, 40.6), (1.1, 40.9)]
    ty = D['TURB']['y']
    case = (
        [(0, 28.25)]
        + [(1.5, 28.25), (4.35, 28.45), (4.85, 29.9), (4.66, 33.1), (3.45, 36.75), (2.6, 39.55), (2.2, 40.95), (1.4, 41.25)]
        + [(0, 41.25)]
    )
    steel.append(lathe('turbine', case, 'machine', 'u', (0, 0, ty), 72, False))
    steel.append(lathe('tflange', [(3.0, 36.3), (3.9, 36.3), (3.9, 36.75), (3.0, 36.75)], 'machine', 'u', (0, 0, ty), 72))
    for b in S['boxes']:
        if b['name'] in ('pool',):
            continue
        t = b['t']
        steel.append(
            box(
                b['name'],
                b['u0'] - t,
                b['u1'] + t,
                b['y0'] - t,
                b['y1'] + t,
                -b['z'] - t,
                b['z'] + t,
                'steel' if b['name'] == 'tank' else 'machine' if b['name'] == 'condenser' else 'blue',
                b['r'] * 0.8 + 0.05,
            )
        )
    for n, u, y, r in (
        ('relief', ru + 2.6, 22.3, 0.82),
        ('drain', 83.7, 16.2, 0.95),
        ('pooldown', 86.9, 13.4, 1.0),
        ('vent', D['VENT'], 25.5, 0.62),
        ('auxsteam', x['u'], x['valve'], 0.52),
    ):
        if n in P:
            o = lathe(
                'valve',
                [(0, -r), (r * 0.7, -r * 0.9), (r, -r * 0.45), (r, r * 0.45), (r * 0.7, r * 0.9), (0, r)],
                'red' if n in ('relief', 'vent', 'auxsteam') else 'green',
                'y',
                (u, 0, y),
                36,
                False,
            )
            steel.append(o)
    # valves in a level run: on each roof pipe, and the flap that the reactor's own pressure holds shut
    flat = [(n, D['CX'] + s * 3.9, 49.35, 0.66) for n, s in (('spray1', 1), ('spray2', -1)) if n in P]
    if 'ctvent' in P:
        flat.append(('ctvent', 93.15, 31.0, 0.7))
    flat.append(('pressline', 83.3, P['pressline']['pts'][2][1], 0.78))
    for n, u, y, r in flat:
        steel.append(
            lathe(
                'valve',
                [(0, -r), (r * 0.7, -r * 0.9), (r, -r * 0.45), (r, r * 0.45), (r * 0.7, r * 0.9), (0, r)],
                'green',
                'u',
                (u, 0, y),
                36,
                False,
            )
        )
    if 'auxsteam' in P:  # where the used steam leaves, backwards, and where the shaft comes through
        steel.append(cyl('auxexit', (x['u'], 0.7, x['exit']), (x['u'], x['lip'], x['exit']), 0.4, 'red', 32))
        steel += [cyl('gland', (x['u'], 0, a), (x['u'], 0, b), 0.27, 'dark', 32) for a, b in ((15.26, 15.5), (13.8, 14.02))]
    A = fold(steel)
    # ---- cavities ------------------------------------------------------------------------
    for v in S['vessels']:
        cav.append(lathe('c', v['profile'], 'steel_in', 'y', (v['u'], 0, 0), 72, False))
    for p in S['pipes']:
        way = suck(0.1) if p['name'] == 'auxsuck' else line(p, 0.06 if p['name'] in ('intake', 'outfall', 'relief', 'vent', 'fill', 'ctvent') else 0)
        cav.append(tube('c', way, p['r'], 'steel_in', 36))
    for p in S['pipes']:
        if p.get('case'):
            cav.append(bulge(p['case'], 0, 'steel_in'))
    cav.append(lathe('c', [(0, 28.6)] + cone + [(0, 40.9)], 'steel_in', 'u', (0, 0, ty), 72, False))
    for b in S['boxes']:
        if b['name'] == 'pool':
            continue
        cav.append(
            box(
                'c', b['u0'], b['u1'], b['y0'], b['y1'] + (0.9 if b.get('open') else 0), -b['z'], b['z'], 'steel_in', b['r'] * 0.8
            )
        )
    if 'auxsteam' in P:
        cav.append(cyl('c', (x['u'], 0.3, x['exit']), (x['u'], x['lip'] + 0.1, x['exit']), 0.3, 'steel_in', 32))
        cav.append(cyl('c', (x['u'], 0, 13.5), (x['u'], 0, 15.8), 0.13, 'steel_in', 24))
    minus(A, cav)
    section(A)
    smooth(A, 30)
    out['steel'] = [A]
    parts = out['parts'] = []
    # ---- inside the reactor: the barrel that sends the cold water down first ------------------
    b0, b1 = core['barrel']
    led = core['ledge']
    o = lathe(
        'barrel',
        [(b0, core['plate']), (b1, core['plate']), (b1, led - 0.22), (4.2, led - 0.22), (4.2, led), (b0, led)],
        'steel',
        'y',
        (ru, 0, 0),
        72,
    )
    section(o)
    smooth(o)
    parts.append(o)
    o = box('dv', sg - 0.12, sg + 0.12, 11.4, 15.7, -3.2, 3.2, 'steel')
    h = lathe('h', [q for q in S['vessels'][1]['profile']], 'steel', 'y', (sg, 0, 0), 48, False)
    boolean(o, h, 'INTERSECT')
    bpy.data.objects.remove(h)
    section(o)
    parts.append(o)
    # core plates: perforated, and cut open along a row of holes, so that one sees where the water comes in and
    # where the melt runs out (fluid.js lets it fall through three of these holes)
    for y, thick in ((core['y0'] - 0.44, 0.32), (core['y1'] + 0.25, 0.16)):
        pl = lathe('plate', [(0, y), (b0, y), (b0, y + thick), (0, y + thick)], 'steel', 'y', (ru, 0, 0), 48, False)
        minus(
            pl,
            [
                tube('h', [(ru + i * 0.7, j * 0.7, y - 0.1), (ru + i * 0.7, j * 0.7, y + thick + 0.1)], 0.22, 'steel', 12)
                for i in range(-3, 4)
                for j in range(0, 4)
                if math.hypot(i * 0.7, j * 0.7) < 2.6
            ],
        )
        section(pl)
        parts.append(pl)
    # studs, drive housings
    studs = [o for i in range(20) for o in [None]]
    for i in range(22):
        a = math.pi * (i + 0.5) / 22
        q = Vector((ru + 5.0 * math.cos(a) * 0.985, 5.0 * math.sin(a) * 0.985, 0))
        parts.append(tube('stud', [q + Vector((0, 0, 17.7)), q + Vector((0, 0, 18.35))], 0.13, 'steel', 8))
        parts.append(tube('nut', [q + Vector((0, 0, 17.86)), q + Vector((0, 0, 18.1))], 0.2, 'steel', 6))
    house = []
    for d in (1.5, 2.55):  # the first row is cut open: it belongs to the steel
        for i in range(-2, 3):
            u = ru + i * 1.05
            if math.hypot(i * 1.05, d) > 2.7:
                continue
            y0 = 17.1 + (3.9 + 0.5) * math.sqrt(max(0, 1 - (math.hypot(i * 1.05, d) / 4.75) ** 2)) - 0.3
            house.append(
                lathe(
                    'crdm',
                    [
                        (0, y0),
                        (0.21, y0),
                        (0.21, y0 + 2.2),
                        (0.27, y0 + 2.25),
                        (0.27, y0 + 4.6),
                        (0.2, y0 + 4.7),
                        (0.2, 28.6),
                        (0.1, 28.8),
                        (0, 28.8),
                    ],
                    'steel',
                    'y',
                    (u, d, 0),
                    14,
                    False,
                )
            )
    parts += house
    parts.append(box('crdmtop', ru - 2.7, ru + 1.6, 28.1, 28.3, 0.1, 3.0, 'grating', 0.02))
    # ---- the steam generator's inside: plates that hold the tubes, driers above ------------------
    for y in (18.6, 21.0, 23.2):
        pl = lathe('tsp', [(0, y), (3.02, y), (3.02, y + 0.1), (0, y + 0.1)], 'steel', 'y', (sg, 0, 0), 48, False)
        section(pl)
        parts.append(pl)
    ring = lathe('dryring', [(3.55, 33.0), (4.08, 33.0), (4.03, 33.18), (3.55, 33.18)], 'steel', 'y', (sg, 0, 0), 64)
    section(ring)
    parts.append(ring)
    for d in (1.05, 2.35):  # the plates that dry the steam hang from two beams
        w = math.sqrt(3.7**2 - d * d)
        parts += ibeam('dryb', (sg - w, d, 33.05), (sg + w, d, 33.05), 0.3, 0.22, 0.05)
    for i in range(-3, 4):
        for d in (0.6, 1.9):
            parts.append(box('dry', sg + i * 0.95 - 0.34, sg + i * 0.95 + 0.34, 31.0, 32.9, d, d + 0.9, 'steel', 0.05))
    # ---- supports: they stand behind the cut, on the floor, under what they carry ------------------
    fl = D['FLOOR']
    ped = lathe('ped', [(3.0, fl), (4.15, fl), (4.15, 3.1), (3.0, 3.1)], 'concrete', 'y', (ru, 0, 0), 64)
    minus(
        ped,
        [
            lathe(
                'h',
                [(q[0] + 0.01, q[1]) if q[0] > 0 else q for q in S['vessels'][0]['outer']],
                'concrete',
                'y',
                (ru, 0, 0),
                72,
                False,
            )
        ],
    )
    section(ped, 'concrete_cut')
    smooth(ped)
    out['ped'] = [ped]
    for s in (-1, 1):
        for d in (2.2,):
            a = Vector((sg + s * 2.6, d, fl))
            parts.append(cyl('leg', a, a + Vector((0, 0, 17.2)), 0.34, 'steel', 20))
            parts.append(box('foot', a.x - 0.7, a.x + 0.7, fl, fl + 0.18, d - 0.7, d + 0.7, 'steel', 0.03))
            parts.append(box('lug', a.x - 0.5, a.x + 0.5, 12.9, 13.7, d - 0.9, d + 0.5, 'steel', 0.04))
    # ---- the valves' actuators: air drives them, a spring opens them when the power goes ---------------
    for n, u, y in (('relief', ru + 2.6, 22.3), ('drain', 83.7, 16.2), ('pooldown', 86.9, 13.4), ('vent', D['VENT'], 25.5)):
        if n not in P:
            continue
        s = 1 if n != 'pooldown' else -1
        r = P[n]['r']
        parts.append(tube('stem', [(u + s * (r + 0.95 * i / 9), 0.3, y) for i in range(10)], 0.12, 'steel', 16))
        parts.append(
            lathe(
                'act',
                [(0, 0), (0.42, 0), (0.5, 0.08), (0.5, 0.3), (0.42, 0.38), (0.3, 0.4), (0.3, 1.0), (0.24, 1.06), (0, 1.06)],
                'yellow',
                'u',
                (0, 0, 0),
                24,
                False,
            )
        )
        move(parts[-1], u + s * (r + 0.75), y, 0.3, Matrix.Rotation(math.pi if s < 0 else 0, 4, 'Z'))
    for n, u, y, r in flat[:-1]:  # the roof's valves have the same kind of actuator, standing on top
        q = P[n]['r']
        parts.append(tube('stem', [(u, 0.3, y + q + 0.5 * i / 6) for i in range(7)], 0.1, 'steel', 14))
        parts.append(
            lathe('act', [(0, 0), (0.34, 0), (0.4, 0.06), (0.4, 0.24), (0.34, 0.3), (0.24, 0.32), (0.24, 0.7), (0, 0.74)], 'yellow', 'y', (u, 0.3, y + q + 0.4), 24, False)
        )
    # ---- what carries the pressurised tank -----------------------------------------------------------
    a = D['PRESS'][kind]
    if kind == 'passive':
        for s in (-1, 1):
            parts.append(cyl('pleg', (a['u'] + s * 1.5, 1.4, fl), (a['u'] + s * 1.5, 1.4, a['y0'] + 0.58), 0.17, 'steel', 14))
            parts.append(box('pft', a['u'] + s * 1.5 - 0.35, a['u'] + s * 1.5 + 0.35, fl, fl + 0.1, 1.05, 1.75, 'steel', 0.02))
    else:
        d1 = math.sqrt(19.6**2 - (abs(a['u'] - D['CX']) + 1.2) ** 2)
        for s in (-1.2, 1.2):  # brackets from the wall behind it
            y = a['y0'] + 1.1
            parts += ibeam('pb', (a['u'] + s, 1.95, y), (a['u'] + s, d1 + 0.2, y), 0.5, 0.3)
    # ---- pumps ------------------------------------------------------------------------------------
    imps = out['imps'] = []
    for m in S['pumps']:
        imps.append(impeller(m['name'], m['u'], m['y'], m['r'] * 1.5, m['dir']))
        a, b = m['motor']
        near = a if m['dir'] > 0 else b
        parts.append(cyl('shaft', (m['u'], 0, m['y']), (near, 0, m['y']), m['r'] * 0.13 + 0.03, 'steel_cut', 16))
        parts += motor('motor', a, b, m['y'], m['mr'], 'blue' if m['name'] == 'seapump' else 'green')
        # it stands on something: a block of concrete, or a table when the floor is far below
        foot = m['y'] - m['mr'] * 1.42
        low = {'seapump': D['PUMPROOM']['y0'], 'feedpump': 0.0}.get(m['name'], fl)
        w = m['mr'] * 0.95
        if foot - low < 2:
            parts.append(box('plinth', a, b + 0.05, low, foot, -w, w, 'concrete', 0.04))
        else:
            parts.append(box('table', a - 0.1, b + 0.15, foot - 0.22, foot, -w - 0.1, w + 0.5, 'steel', 0.03))
            for uu in (a + 0.12, b - 0.08):
                for d in (0.34, w + 0.3):  # behind the cut, where there is a floor to stand on
                    parts.append(cyl('tleg', (uu, d, low + 0.09), (uu, d, foot - 0.23), 0.13, 'steel', 14))
                    parts.append(box('tft', uu - 0.3, uu + 0.3, low, low + 0.08, d - 0.3, d + 0.3, 'steel', 0.02))
                parts.append(cyl('tbr', (uu, 0.34, low + 0.5), (uu, w + 0.3, foot - 0.5), 0.05, 'steel', 8))
    if 'auxsteam' in P:  # the steam pump's one shaft: two rows of blades in the steam, a striped coupling, a screw in the water
        import hall

        imps.append(hall.auxrotor(x, impeller))
        parts += hall.auxstand(x, D['HALL']['deck'])
        for a in (x['valve'],):
            parts.append(tube('stem', [(x['u'] - 0.28 - 0.5 * i / 6, 0.24, a) for i in range(7)], 0.07, 'steel', 14))
            parts.append(lathe('act', [(0, 0), (0.26, 0), (0.31, 0.05), (0.31, 0.19), (0.26, 0.24), (0.18, 0.26), (0.18, 0.56), (0, 0.6)], 'yellow', 'u', (0, 0, 0), 24, False))
            move(parts[-1], x['u'] - 0.62, a, 0.24, Matrix.Rotation(math.pi, 4, 'Z'))
    # ---- the pool, higher than the reactor -----------------------------------------------------------
    if kind == 'passive':
        p = D['POOL']
        w = 0.7
        o = box('poolc', p['u0'] - w, p['u1'] + 0.55, p['y0'] - 0.8, p['y1'], -9, 11.0, 'concrete', 0.06)
        cl = lathe('cl', [(0, 0), (18.15, 0), (18.15, 60), (0, 60)], 'concrete', 'y', (D['CX'], 0, 0), 96, False)
        boolean(o, cl, 'INTERSECT')
        bpy.data.objects.remove(cl, do_unlink=True)
        q = box('pc', p['u0'], p['u1'], p['y0'], p['y1'] + 2, -9.4, 9.4, 'liner')
        cut = [q]
        for n in ('poolup', 'pooldown', 'drain'):
            cut.append(tube('h', line(P[n], 0.02), P[n]['r'] + P[n]['t'] + 0.004, 'concrete', 32))
        minus(o, cut)
        section(o, 'concrete_cut')
        out['poolc'] = [o]
        for u, d in ((82.6, 8.6), (87.6, 8.6), (82.6, 3.4)):
            parts.append(cyl('col', (u, d, fl), (u, d, p['y0'] - 0.7), 0.42, 'concrete', 20))
        parts += ibeam('bm', (82.0, 8.6, p['y0'] - 1.1), (88.4, 8.6, p['y0'] - 1.1), 0.6, 0.4)
        parts += rail('pr', [(81.95, 0.3, p['y1']), (81.95, 10.2, p['y1'])], 1.1, 1.6, 'steel')
        up = P['poolup']['line'][-1]
        dn = P['pooldown']['line'][0]  # the heat exchanger's two headers
        parts.append(box('hdr', up[0] - 0.1, up[0] + 0.75, up[1] - 0.75, up[1] + 0.75, 0.02, 4.6, 'steel', 0.08))
        parts.append(box('hdr', dn[0] - 0.75, dn[0] + 0.75, dn[1] - 0.55, dn[1] + 0.3, 0.02, 4.6, 'steel', 0.08))
    else:
        # the lid once more, on its own: in one story it is thrown off
        y0 = 17.1
        pr = [q for q in S['vessels'][0]['outer'] if q[1] >= y0 - 1e-6 and q[0] > 1e-6]
        top = max(q[1] for q in S['vessels'][0]['outer'])
        inn = [(4.2 * math.cos(a), y0 + 3.9 * math.sin(a)) for a in (math.pi / 2 * i / 20 for i in range(20))]
        lid = [lathe('lid', pr + [(0, top), (0, y0 + 3.9)] + inn[::-1], 'steel', 'y', (ru, 0, 0), 64)]
        lid.append(lathe('lidf', [(4.2, y0), (5.15, y0), (5.15, 17.7), (4.95, 17.9), (4.2, 17.9)], 'steel', 'y', (ru, 0, 0), 64))
        o = fold(lid)
        section(o)
        smooth(o)
        tubes = [o]
        for i in range(-2, 3):
            for d in (0.1, 1.5, 2.55):
                r = math.hypot(i * 1.05, d)
                if r < 2.7 and not (i == 2 and d < 1):
                    y = y0 + 4.4 * math.sqrt(1 - (r / 4.75) ** 2) - 0.3
                    tubes.append(cyl('stub', (ru + i * 1.05, d, y), (ru + i * 1.05 + 0.3 * math.sin(i * 7 + d * 5), d, y + 2.2 + 3.1 * abs(math.sin(i * 3 + d * 9))), 0.22, 'steel', 12))
        o = join('dyn_lid', tubes)
        o.data.transform(Matrix.Translation((-ru, 0, -y0)))
        o.location = (ru, 0, y0)
        out['dyn'] = [o]
    return out
