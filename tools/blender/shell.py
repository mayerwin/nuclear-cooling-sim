"""The containment of one station: its walls, its crane, its platforms, its lamps."""

import math
from mathutils import Matrix, Vector
from kit import *
from nuclear import line


def arc(cx, r, a0, a1, y, n=24):
    return [(cx + r * math.cos(a0 + (a1 - a0) * i / n), r * math.sin(a0 + (a1 - a0) * i / n), y) for i in range(n + 1)]


def dome(r, h, y, n=28):
    return [(r * math.cos(math.pi / 2 * i / n), y + h * math.sin(math.pi / 2 * i / n)) for i in range(n + 1)]


def build(D, kind):
    cx = D['CX']
    fl = D['FLOOR']
    sp = D['SPRING']
    C = D['CTMT'][kind]
    P = D[kind]['pipes']
    out = {}
    at = (cx, 0, 0)
    through = [p for p in P if p['name'] in ('steam', 'feed')]
    sleeve = lambda: [tube('h', line(p), p['r'] + p['t'] + 0.02, 'concrete', 36) for p in through]
    det = out['detail'] = []
    lamps = out['lamps'] = []
    ri = C['ri']
    if kind == 'active':
        o = lathe('ctmt', [(0, fl - 3.6), (C['ro'], fl - 3.6)] + dome(C['ro'], C['ho'], sp), 'concrete', 'y', at, 128, False)
        minus(o, [lathe('c', [(0, fl), (ri, fl)] + dome(ri, C['hi'], sp), 'concrete_in', 'y', at, 128, False)] + sleeve())
        section(o, 'concrete_cut')
        smooth(o)
        out['wall'] = [o]
        vent = tube('ventpipe', [(cx + ri - 0.1, 0.0, 30), (cx + C['ro'] + 1.6, 0.0, 30)], 0.55, 'steel', 24)
        out['wall'].append(vent)
    else:
        s = C['shell']
        o = lathe('steelshell', [(0, fl), (ri + s, fl)] + dome(ri + s, C['hi'] + s, sp), 'steel', 'y', at, 128, False)
        minus(o, [lathe('c', [(0, fl + 0.01), (ri, fl + 0.01)] + dome(ri, C['hi'], sp), 'liner', 'y', at, 128, False)] + sleeve())
        section(o)
        smooth(o)
        out['wall'] = [o]
        gi, go, ry, rt, ch = C['gi'], C['go'], C['roof_y'], C['roof_t'], C['chimney']
        t = C['tank']
        prof = [
            (0, fl - 3.6),
            (go, fl - 3.6),
            (go, ry + 0.5),
            (t[1] + 0.8, t[2] - 1.7),
            (t[1] + 0.8, t[3] + 0.8),
            (ch + 1.0, t[3] + 0.8),
            (ch + 0.8, C['top'] + 1.2),
            (0, C['top'] + 1.2),
        ]
        o = lathe('shield', prof, 'concrete', 'y', at, 128, False)
        cut = [
            lathe(
                'c',
                [(0, fl + 0.02), (gi, fl + 0.02), (gi, ry), (ch, rt), (ch, C['top'] + 2), (0, C['top'] + 2)],
                'concrete_in',
                'y',
                at,
                128,
                False,
            ),
            lathe('c', [(t[0], t[2]), (t[1], t[2]), (t[1], t[3]), (t[0], t[3])], 'liner', 'y', at, 96),
        ] + sleeve()
        a0, a1 = C['inlet']
        n = 22  # the air inlets, a ring of openings under the roof
        for i in range(n):
            a = math.pi * 2 * i / n
            b = box('in', gi - 0.6, go + 0.8, a0, a1, -1.15, 1.15, 'concrete', 0.0)
            b.data.transform(Matrix.Translation(at) @ Matrix.Rotation(a, 4, 'Z'))
            cut.append(b)
        minus(o, cut)
        section(o, 'concrete_cut')
        smooth(o)
        out['wall'].append(o)
        b = C['baffle']
        o = lathe(
            'baffle',
            [(b - 0.07, fl + 4.5), (b + 0.07, fl + 4.5), (b + 0.07, 38.3), (gi, 38.3), (gi, 38.5), (b - 0.07, 38.5)],
            'cladding',
            'y',
            at,
            128,
        )
        minus(o, sleeve())
        section(o)
        smooth(o)
        out['wall'].append(o)
        # the pipes that wet the shell: one from each half of the roof tank, a valve on each
        for sg in (-1, 1):
            u = cx + sg * 6.4
            det.append(tube('film', [(u, 0.25, t[2] + 0.1), (u, 0.25, 50.6), (u - sg * 1.2, 0.25, 48.6)], 0.2, 'green', 14))
            det.append(cyl('v', (u, 0.25, 51.5), (u, 0.25, 52.1), 0.42, 'yellow', 18))
    # ---- the floor's finish ---------------------------------------------------------------------
    o = lathe('floor', [(0, fl), (ri - 0.02, fl), (ri - 0.02, fl + 0.06), (0, fl + 0.06)], 'floor', 'y', at, 96, False)
    section(o, 'concrete_cut')
    out['wall'].append(o)
    # ---- the polar crane: how the lid and the fuel are lifted --------------------------------------
    cy = 40.2
    rr = ri * math.sqrt(1 - ((cy - 0.8 - sp) / C['hi']) ** 2) - 0.15
    ring = lathe('crring', [(rr - 0.9, cy - 1.3), (rr, cy - 1.5), (rr, cy - 0.95), (rr - 0.9, cy - 0.95)], 'yellow', 'y', at, 96)
    section(ring)
    det.append(ring)
    for d in (5.4, 8.0):
        L = math.sqrt((rr - 0.5) ** 2 - d * d)
        det.append(box('girder', cx - L, cx + L, cy - 0.9, cy + 0.7, d, d + 0.75, 'yellow', 0.06))
        det.append(box('truck', cx - L - 0.3, cx - L + 1.2, cy - 1.0, cy - 0.4, d - 0.2, d + 0.95, 'dark', 0.05))
        det.append(box('truck', cx + L - 1.2, cx + L + 0.3, cy - 1.0, cy - 0.4, d - 0.2, d + 0.95, 'dark', 0.05))
    det += rail('gr', [(cx - 13, 5.3, cy + 0.7), (cx + 13, 5.3, cy + 0.7)], 1.0, 2.0)
    hu = cx - 1.0
    det.append(box('trolley', hu - 2, hu + 2, cy + 0.7, cy + 1.7, 5.2, 9.0, 'yellow', 0.08))
    det.append(cyl('drum', (hu - 1.4, 7, cy + 2.1), (hu + 1.4, 7, cy + 2.1), 0.55, 'dark', 24))
    for s in (-0.3, 0.3):
        det.append(cyl('rope', (hu + s, 7, cy + 0.7), (hu + s, 7, 35.6), 0.035, 'dark', 6))
    det.append(box('block', hu - 0.55, hu + 0.55, 34.6, 35.6, 6.7, 7.3, 'yellow', 0.08))
    det.append(
        tube(
            'hook',
            [(hu, 7, 34.6), (hu, 7, 34.1), (hu + 0.3, 7, 33.8), (hu + 0.2, 7, 33.4), (hu - 0.15, 7, 33.4)],
            0.09,
            'dark',
            10,
        )
    )
    # ---- platforms on the far wall, joined by ladders ------------------------------------------------
    for k, y in enumerate((11.5, 21.0, 30.0)):
        a0, a1 = math.radians(28 if kind == 'active' else 42), math.radians(152)
        r0 = ri - 3.2
        o = lathe('plat', [(r0, y - 0.16), (ri - 0.05, y - 0.16), (ri - 0.05, y), (r0, y)], 'grating', 'y', at, 40, True, a0, a1)
        det.append(o)
        e = lathe(
            'edge',
            [(r0 - 0.06, y - 0.3), (r0 + 0.04, y - 0.3), (r0 + 0.04, y + 0.12), (r0 - 0.06, y + 0.12)],
            'yellow',
            'y',
            at,
            40,
            True,
            a0,
            a1,
        )
        det.append(e)
        det += rail('pr', arc(cx, r0, a0, a1, y, 18), 1.15, 2.4)
        for i in range(7):
            a = a0 + (a1 - a0) * (i + 0.5) / 7
            c, s_ = math.cos(a), math.sin(a)
            det += ibeam('br', (cx + ri * c, ri * s_, y - 0.42), (cx + r0 * c, r0 * s_, y - 0.34), 0.36, 0.2)
            det.append(
                cyl(
                    'brd',
                    (cx + (ri - 0.1) * c, (ri - 0.1) * s_, y - 2.2),
                    (cx + (r0 + 0.5) * c, (r0 + 0.5) * s_, y - 0.3),
                    0.07,
                    'steel',
                    8,
                )
            )
    for y0, y1, a in ((fl, 11.5, 118), (11.5, 21.0, 74), (21.0, 30.0, 122)):
        a = math.radians(a)
        r = ri - 3.7
        o = ladder('ld', 0, 0, y0, y1 + 1.1)
        [
            x.data.transform(
                Matrix.Translation((cx + r * math.cos(a), r * math.sin(a), 0)) @ Matrix.Rotation(a - math.pi / 2, 4, 'Z')
            )
            for x in o
        ]
        det += o
    # ---- the equipment hatch, a round steel door in the far wall ----------------------------------------
    a = math.radians(98 if kind == 'active' else 100)
    m = Matrix.Translation(at) @ Matrix.Rotation(a, 4, 'Z')
    h = [
        lathe(
            'hatch',
            [(0, ri - 0.55), (2.4, ri - 0.55), (2.8, ri - 0.4), (2.8, ri + 0.1), (0, ri + 0.1)],
            'white',
            'u',
            (0, 0, 3.2),
            48,
            False,
        ),
        lathe('hr', [(2.8, ri - 0.75), (3.25, ri - 0.75), (3.25, ri + 0.1), (2.8, ri + 0.1)], 'yellow', 'u', (0, 0, 3.2), 48),
    ] + bolts('hb', (ri - 0.85, 0, 3.2), 3.02, 24, 0.09, 0.14, 'u', 'dark')
    for x in h:
        x.data.transform(m)
    det += h
    # ---- lamps: what goes dark when the power goes ---------------------------------------------------------
    for y, degs in ((33.6, (35, 60, 90, 120, 145)), (18.4, (40, 65, 90, 115, 140)), (8.2, (50, 76, 122, 142))):
        for dg in degs:
            a = math.radians(dg)
            m = Matrix.Translation(at) @ Matrix.Rotation(a, 4, 'Z')
            b = box('lampb', ri - 0.5, ri - 0.05, y - 0.22, y + 0.22, -0.75, 0.75, 'dark', 0.04)
            g = box('lampg', ri - 0.56, ri - 0.5, y - 0.15, y + 0.15, -0.66, 0.66, 'lamp')
            b.data.transform(m)
            g.data.transform(m)
            det.append(b)
            lamps.append(g)
    return out
