"""The section's cavities as 2-D polygons (shapely), from layout.py."""

import math
from shapely.geometry import LineString, Polygon, box
from shapely.ops import unary_union
import layout as L


def rounded(pts, bend):
    """A centreline with circular elbows of radius `bend` at every corner."""
    out = [tuple(pts[0])]
    for i in range(1, len(pts) - 1):
        a, b, c = pts[i - 1], pts[i], pts[i + 1]
        d1 = (a[0] - b[0], a[1] - b[1])
        d2 = (c[0] - b[0], c[1] - b[1])
        l1 = math.hypot(*d1)
        l2 = math.hypot(*d2)
        d1 = (d1[0] / l1, d1[1] / l1)
        d2 = (d2[0] / l2, d2[1] / l2)
        cos = d1[0] * d2[0] + d1[1] * d2[1]
        ang = math.acos(max(-1, min(1, cos)))
        cut = min(bend / math.tan(ang / 2), l1 * 0.49 if i > 1 else l1 * 0.95, l2 * 0.49 if i < len(pts) - 2 else l2 * 0.95)
        rad = cut * math.tan(ang / 2)
        p1 = (b[0] + d1[0] * cut, b[1] + d1[1] * cut)
        p2 = (b[0] + d2[0] * cut, b[1] + d2[1] * cut)
        bis = (d1[0] + d2[0], d1[1] + d2[1])
        lb = math.hypot(*bis)
        cen = (b[0] + bis[0] / lb * rad / math.sin(ang / 2), b[1] + bis[1] / lb * rad / math.sin(ang / 2))
        a1 = math.atan2(p1[1] - cen[1], p1[0] - cen[0])
        a2 = math.atan2(p2[1] - cen[1], p2[0] - cen[0])
        da = (a2 - a1 + math.pi) % (2 * math.pi) - math.pi
        n = 12
        out += [(cen[0] + rad * math.cos(a1 + da * k / n), cen[1] + rad * math.sin(a1 + da * k / n)) for k in range(n + 1)]
    out.append(tuple(pts[-1]))
    return out


def pipe_poly(p, extra=0.0):
    g = LineString(rounded(p['pts'], p['bend'])).buffer(p['r'] + extra, cap_style=2, quad_segs=8)
    if p.get('case'):
        c = L.casing(p['case'], extra)
        y = p['case'][1]
        g = g.union(Polygon([(u, y + r) for u, r in c] + [(u, y - r) for u, r in reversed(c)]))
    return g


def vessel_poly(v, extra=0.0):
    pr = v['profile']
    right = [(v['u'] + r, y) for r, y in pr]
    left = [(v['u'] - r, y) for r, y in reversed(pr)]
    g = Polygon(right + left).buffer(0)
    return g.buffer(extra, quad_segs=8) if extra else g


def box_poly(b, extra=0.0):
    r = b.get('r', 0)
    g = box(b['u0'], b['y0'], b['u1'], b['y1'])
    if r:
        g = g.buffer(-r).buffer(r, quad_segs=8)
    return g.buffer(extra, join_style=2) if extra else g


def ellipse_shell(cx, r, h, y0, spring, n=64):
    pts = [(cx - r, y0), (cx - r, spring)]
    pts += [(cx - r * math.cos(a), spring + h * math.sin(a)) for a in [math.pi * i / n for i in range(1, n)]]
    pts += [(cx + r, spring), (cx + r, y0)]
    return Polygon(pts)


def turbine_poly(extra=0.0):
    """The casing's cavity: a cone opening from the steam inlet to the exhaust."""
    t = L.TURB
    y = t['y']
    prof = [(28.6, 1.2), (28.9, 4.2), (30.0, 4.5), (33.0, 4.3), (36.6, 3.1), (39.4, 2.25), (40.6, 1.9), (40.9, 1.1)]
    g = Polygon([(u, y + r) for u, r in prof] + [(u, y - r) for u, r in reversed(prof)])
    return g.buffer(extra) if extra else g


def cavities(kind):
    """name -> polygon of every fluid space, before levels are applied."""
    s = L.station(kind)
    pipes = {p['name']: pipe_poly(p) for p in s['pipes']}
    ves = {v['name']: vessel_poly(v) for v in s['vessels']}
    bx = {b['name']: box_poly(b) for b in s['boxes']}
    c = L.CORE
    ru = c['u']
    # the core barrel and the ledge that closes the downcomer under the nozzles
    b0, b1 = c['barrel']
    barrel = unary_union(
        [
            box(ru - b1, c['plate'], ru - b0, c['ledge']),
            box(ru + b0, c['plate'], ru + b1, c['ledge']),
            box(ru - 4.4, c['ledge'] - 0.22, ru - b0, c['ledge']),
            box(ru + b0, c['ledge'] - 0.22, ru + 4.4, c['ledge']),
        ]
    )
    divider = box(L.SGU - 0.12, 11.5, L.SGU + 0.12, L.TUBESHEET[0] + 0.1)
    D = {}
    D['primary'] = unary_union(
        [ves['rpv'], ves['sghead']]
        + [pipes[k] for k in pipes if k in ('hotleg', 'coldleg', 'relief', 'poolup', 'pooldown', 'drain', 'inject', 'suck', 'pressline') or k.startswith('rod')]
        + [ves['press']]
    ).difference(unary_union([barrel, divider]))
    turb = turbine_poly()
    D['secondary'] = unary_union([ves['sg'], pipes['steam'], turb, pipes['exhaust'], bx['condenser'], pipes['feed']])
    D['vent'] = pipes['vent']
    for k in ('fill', 'ctvent'):
        if k in pipes:
            D[k] = pipes[k]
    if 'auxsteam' in pipes:
        D['auxsteam'] = unary_union([pipes['auxsteam'], ves['auxturb']])
        D['auxwater'] = unary_union([pipes['auxsuck'], ves['auxpump'], pipes['auxout']])
    sea = Polygon([(-1, L.BED_Y), (6, L.BED_Y + 0.2), (L.QUAY[0], L.BED_Y + 1.4), (L.QUAY[0], 9.5), (-1, 9.5)])
    D['sea'] = unary_union([sea, pipes['intake'], pipes['outfall'], bx['boxin'], bx['boxout'], bx['boxturn']])
    if kind == 'passive':
        D['store'] = bx['pool']
        t = L.CTMT['passive']
        top = t['lid']
        steel_o = ellipse_shell(L.CX, t['ri'] + t['shell'], t['hi'] + t['shell'], L.FLOOR, L.SPRING)
        baf = unary_union(
            [
                box(L.CX - t['baffle'] - 0.1, L.FLOOR + 4.5, L.CX - t['baffle'] + 0.1, top + 0.2),
                box(L.CX + t['baffle'] - 0.1, L.FLOOR + 4.5, L.CX + t['baffle'] + 0.1, top + 0.2),
            ]
        )
        # the ledge that sends the incoming air down before it can go up
        lid = unary_union(
            [
                box(L.CX - t['gi'] - 0.1, top, L.CX - t['baffle'] + 0.1, top + 0.2),
                box(L.CX + t['baffle'] - 0.1, top, L.CX + t['gi'] + 0.1, top + 0.2),
            ]
        )
        roof = Polygon(
            [
                (L.CX - t['gi'], L.FLOOR + 0.05),
                (L.CX - t['gi'], t['roof_y']),
                (L.CX - t['chimney'], t['roof_t']),
                (L.CX - t['chimney'], t['top'] + 0.9),
                (L.CX + t['chimney'], t['top'] + 0.9),
                (L.CX + t['chimney'], t['roof_t']),
                (L.CX + t['gi'], t['roof_y']),
                (L.CX + t['gi'], L.FLOOR + 0.05),
            ]
        )
        inl = unary_union(
            [
                box(L.CX - t['go'], t['inlet'][0], L.CX - t['gi'] + 0.1, t['inlet'][1]),
                box(L.CX + t['gi'] - 0.1, t['inlet'][0], L.CX + t['go'], t['inlet'][1]),
            ]
        )
        sp = [p for p in s['pipes'] if p['name'].startswith('spray')]
        D['air'] = unary_union([roof, inl]).difference(unary_union([steel_o, baf, lid] + [pipe_poly(p, p['t']) for p in sp]))
        k = t['tank']
        D['roof'] = unary_union(
            [box(L.CX - k[1], k[2], L.CX - k[0], k[3]), box(L.CX + k[0], k[2], L.CX + k[1], k[3])] + [pipe_poly(p) for p in sp]
        )
        a, b, y0, y1 = t['gutter']
        w = 0.16
        D['gutter'] = unary_union([box(L.CX + s_ * a + s_ * w, y0 + w, L.CX + s_ * b, y1) if s_ > 0 else box(L.CX - b, y0 + w, L.CX - a - w, y1) for s_ in (1, -1)])
        su, sy = t['spout']
        D['spout'] = box(L.CX + su - 0.24, sy, L.CX + su + 0.24, y0 + w)
        inner = ellipse_shell(L.CX, t['ri'], t['hi'], L.FLOOR, L.SPRING)
    else:
        D['store'] = bx['tank']
        t = L.CTMT['active']
        q = L.SUMP
        inner = ellipse_shell(L.CX, t['ri'], t['hi'], L.FLOOR, L.SPRING).union(box(q['u0'], q['y0'], q['u1'], L.FLOOR + 0.01))
    # the containment's air: what is left once every machine is taken out
    solid = [pipe_poly(p, p['t']) for p in s['pipes']] + [vessel_poly(v, v['t']) for v in s['vessels']]
    solid += [box_poly(b, b['t']) for b in s['boxes'] if b['name'] == 'tank']
    if kind == 'passive':
        p = L.POOL
        solid.append(box(p['u0'] - 0.7, p['y0'] - 0.8, p['u1'] + 1.0, p['level']))
        solid += [box(L.CX + a, y0, L.CX + b, y1), box(L.CX - b, y0, L.CX - a, y1), D['spout'].buffer(0.1, join_style=2)]
    D['ctmt'] = inner.difference(unary_union(solid))
    b = L.BASEMENT
    q = L.PUMPROOM
    a, h = L.SHAFT, L.HATCH
    D['cellar'] = unary_union(
        [
            box(b['u0'], b['y0'], b['u1'], b['y1']),
            box(q['u0'], q['y0'], q['u1'], q['y1']),
            box(a['u0'], q['y1'] - 0.01, a['u1'], 0),
            box(h['u0'], b['y1'] - 0.01, h['u1'], 0),
        ]
    )
    # the floor of the hall and the strip of quay before its gate, where the wave runs in
    c = L.COND
    feet = [box(u - 0.5, 0, u + 0.5, c['y0']) for u in (c['u0'] + 2.6, c['u1'] - 2.6)]
    D['hall'] = box(13.95, 0, L.HALL['u1'] - L.HALL['wall'], 1.35).difference(
        unary_union(
            feet
            + [box_poly(x, x['t']) for x in s['boxes'] if x['name'] == 'condenser']
            + [pipe_poly(p, p['t']) for p in s['pipes'] if p['name'] in ('feed', 'intake', 'outfall')]
        )
    )
    return D


def ground(kind):
    """The earth's cut face: everything below grade that is not a room, a wall or a pipe. Rings for Blender."""
    st = L.station(kind)
    b = L.BASEMENT
    q = L.PUMPROOM
    ro = 21.9 if kind == 'passive' else 21.6
    earth = Polygon(
        [
            (-0.0, L.WORLD_BOTTOM),
            (-0.0, L.BED_Y),
            (6, L.BED_Y + 0.2),
            (L.QUAY[0], L.BED_Y + 1.4),
            (L.QUAY[1], L.BED_Y + 1.4),
            (L.QUAY[1], 0),
            (98, 0),
            (98, L.WORLD_BOTTOM),
        ]
    )
    holes = [
        box(b['u0'] - 0.6, b['y0'] - 0.7, b['u1'] + 0.6, 1),
        box(q['u0'] - 0.6, q['y0'] - 0.6, q['u1'] + 0.6, q['y1'] + 0.6),
        box(L.HALL['u0'], -0.8, L.HALL['u1'], 1),
        box(L.SHAFT['u0'] - 0.4, q['y1'], L.SHAFT['u1'] + 0.4, 1),
        box(L.CX - ro, L.FLOOR - 3.6, L.CX + ro, 1),
    ]
    holes += [pipe_poly(p, p['t']) for p in st['pipes'] if p['sys'] == 'sea']
    g = earth.difference(unary_union(holes))
    return [
        [list(map(list, p.exterior.coords[:-1]))] + [list(map(list, r.coords[:-1])) for r in p.interiors]
        for p in (g.geoms if hasattr(g, 'geoms') else [g])
    ]


def half(v):
    """The outside of a vessel as a profile [(r, y)] from the bottom of the axis to the top."""
    g = vessel_poly(v, v['t']).intersection(box(v['u'], -50, v['u'] + 50, 100))
    ring = [(x - v['u'], y) for x, y in g.exterior.coords[:-1]]
    k = min(range(len(ring)), key=lambda i: (ring[i][0] > 1e-6, ring[i][1]))
    ring = ring[k:] + ring[:k]
    if ring[1][0] < 1e-6:
        ring = [ring[0]] + ring[:0:-1]
    return [(max(0.0, r), y) for r, y in ring]
