"""The containment of one station: its walls, its crane, its platforms, its lamps."""

import math
from mathutils import Matrix, Vector
from kit import *
from nuclear import line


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
    through = [p for p in P if p['name'] in ('steam', 'feed', 'fill', 'ctvent', 'spray1', 'spray2')]
    sleeve = lambda: [tube('h', line(p), p['r'] + p['t'] + 0.02, 'concrete', 36) for p in through]
    det = out['detail'] = []
    lamps = out['lamps'] = []
    ri = C['ri']
    if kind == 'active':
        o = lathe('ctmt', [(0, fl - 3.6), (C['ro'], fl - 3.6)] + dome(C['ro'], C['ho'], sp), 'concrete', 'y', at, 128, False)
        q = D['SUMP']
        pit = lambda: box('h', q['u0'], q['u1'], q['y0'], fl + 0.3, -2, q['d'], 'concrete_in')
        minus(o, [lathe('c', [(0, fl), (ri, fl)] + dome(ri, C['hi'], sp), 'concrete_in', 'y', at, 128, False), pit()] + sleeve())
        section(o, 'concrete_cut')
        smooth(o)
        out['wall'] = [o]
        # the sump's grid
        e = 84.4
        for i in range(11):
            u = q['u0'] + 0.07 + i * (e - q['u0'] - 0.1) / 10
            det.append(box('grid', u - 0.03, u + 0.03, fl - 0.08, fl + 0.02, 0, q['d'], 'steel'))
        for d in (0.02, 1.0, 2.0):
            det.append(box('grid', q['u0'], e, fl - 0.07, fl - 0.01, d, d + 0.06, 'steel'))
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
            [(b - 0.07, fl + 4.5), (b + 0.07, fl + 4.5), (b + 0.07, C['lid']), (gi, C['lid']), (gi, C['lid'] + 0.18), (b - 0.07, C['lid'] + 0.18)],
            'cladding',
            'y',
            at,
            128,
        )
        minus(o, sleeve())
        section(o)
        smooth(o)
        out['wall'].append(o)
        # the gutter inside: what runs down the steel all round ends in it, and falls into the pool through its spout
        g0, g1, y0, y1 = C['gutter']
        su, sy = C['spout']
        w = 0.16
        o = lathe('gutter', [(g0, y0), (g1 + 0.02, y0), (g1 + 0.02, y0 + w), (g0 + w, y0 + w), (g0 + w, y1), (g0, y1)], 'steel', 'y', at, 128)
        o = fold([o, tube('spout', [(cx + su, 0, sy), (cx + su, 0, y0 + w * 0.5)], 0.34, 'steel', 24)])
        minus(o, [tube('h', [(cx + su, 0, sy - 0.1), (cx + su, 0, y0 + w + 0.1)], 0.24, 'steel_in', 24)])
        section(o)
        smooth(o)
        out['wall'].append(o)
    # ---- the floor's finish ---------------------------------------------------------------------
    o = lathe('floor', [(0, fl), (ri - 0.02, fl), (ri - 0.02, fl + 0.06), (0, fl + 0.06)], 'floor', 'y', at, 96, False)
    if kind == 'active':
        minus(o, [pit()])
    section(o, 'concrete_cut')
    out['wall'].append(o)
    # ---- the polar crane: how the lid and the fuel are lifted --------------------------------------
    # in the active station it is loose: it falls when the roof is blown off
    cr = [] if kind == 'active' else det
    hang = [] if kind == 'active' else det
    cy = 40.2 if kind == 'active' else 41.1  # clear of the gutter
    rr = ri * math.sqrt(1 - ((cy - 0.8 - sp) / C['hi']) ** 2) - 0.15
    ring = lathe('crring', [(rr - 0.9, cy - 1.3), (rr, cy - 1.5), (rr, cy - 0.95), (rr - 0.9, cy - 0.95)], 'machine', 'y', at, 96)
    section(ring)
    hang.append(ring)
    for d in (5.4, 8.0):
        L = math.sqrt((rr - 0.5) ** 2 - d * d)
        cr.append(box('girder', cx - L, cx + L, cy - 0.9, cy + 0.7, d, d + 0.75, 'machine', 0.06))
        cr.append(box('truck', cx - L - 0.3, cx - L + 1.2, cy - 1.0, cy - 0.4, d - 0.2, d + 0.95, 'dark', 0.05))
        cr.append(box('truck', cx + L - 1.2, cx + L + 0.3, cy - 1.0, cy - 0.4, d - 0.2, d + 0.95, 'dark', 0.05))
    cr += rail('gr', [(cx - 13, 5.3, cy + 0.7), (cx + 13, 5.3, cy + 0.7)], 1.0, 2.0, 'machine')
    hu = cx - 1.0
    cr.append(box('trolley', hu - 2, hu + 2, cy + 0.7, cy + 1.7, 5.2, 9.0, 'machine', 0.08))
    cr.append(cyl('drum', (hu - 1.4, 7, cy + 2.1), (hu + 1.4, 7, cy + 2.1), 0.55, 'dark', 24))
    for s in (-0.3, 0.3):
        hang.append(cyl('rope', (hu + s, 7, cy + 0.7), (hu + s, 7, cy - 4.6), 0.035, 'dark', 6))
    hang.append(box('block', hu - 0.55, hu + 0.55, cy - 5.6, cy - 4.6, 6.7, 7.3, 'machine', 0.08))
    hang.append(
        tube(
            'hook',
            [(hu, 7, cy - 5.6), (hu, 7, cy - 6.1), (hu + 0.3, 7, cy - 6.4), (hu + 0.2, 7, cy - 6.8), (hu - 0.15, 7, cy - 6.8)],
            0.09,
            'dark',
            10,
        )
    )
    if kind == 'active':
        import random

        rnd = random.Random(3)
        wool = [(q['u0'] + 1.5 * rnd.random(), 0.1 + 1.9 * rnd.random(), fl + 0.05 + 0.1 * rnd.random(), 0.2 + 0.24 * rnd.random()) for _ in range(26)]
        out['dyn'] = [
            loose('dyn_crane', cr, cx, 7.0, cy),
            loose('dyn_hang', hang, cx, 7.0, cy),
            loose('dyn_wool', lumps('wool', wool, 'wool', 5, 0.45), 84.0, 1.0, fl),
        ]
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
