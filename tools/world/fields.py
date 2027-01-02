"""Solves the flow of every circuit on the section, once, offline.

For each circuit: potential flow with cut-cell apertures, div(a grad p) = s,
driven by a source and a sink (a pump, a boiling surface, a tube bank), or by a
body force (convection). The runtime scales each basis by the model's own mass
flow and adds them, so any mixture of circuits is still divergence free and
still turns every corner. Also solved: `g`, where in a circuit's temperature
span the water stands, from a steady advection-diffusion balance.

`py -3 tools/world/fields.py active|passive [--png out.png]`
writes assets/world/field_<kind>.bin.gz: W*H cells, 12 bytes each, rows from
the bottom: A = main.xy, loop.xy; B = aux.xy, relief.xy (int8, signed square
root); M = region, wall distance, g, flags (uint8).
"""

import gzip, json, os, sys, time
import cv2
import numpy as np
import scipy.sparse as sp
import scipy.sparse.linalg as sla
import shapely
from shapely.geometry import LineString, box
from shapely.ops import unary_union
import layout as L, section as S

HX = 0.125
W, H = int(L.WIN['w'] / HX), int(L.WIN['h'] / HX)
SS = 8
REG = dict(
    primary=1, sgwater=2, steam=3, condenser=4, sea=5, store=6, ctmt=7, air=8, roof=9, cellar=10, feed=11,
    poolup=12, pooldown=13, drain=14, inject=15, gutter=16, spout=17, spray=18, press=19, pressline=20,
    vent=21, hall=22, fill=23, rod=24, ctvent=25, auxsteam=26, auxwater=27,
)  # poolup to inject stand full of water behind a shut valve: each has a level and two ends of its own


def raster(g):
    im = np.zeros((H * SS, W * SS), np.uint8)
    if g.is_empty:
        return im
    sh = 4
    k = SS / HX * (1 << sh)
    f = lambda r: np.round((np.asarray(r.coords)[:, :2] - [L.WIN['u0'], L.WIN['y0']]) * k - (1 << (sh - 1))).astype(np.int32)
    for p in (g.geoms if hasattr(g, 'geoms') else [g]):
        if p.geom_type != 'Polygon':
            continue
        cv2.fillPoly(im, [f(p.exterior)] + [f(r) for r in p.interiors], 1, shift=sh)
    return im


def cover(g):
    """Cell coverage of a small polygon, rasterised only over its own bounding box."""
    out = np.zeros((H, W), np.float32)
    a, b, c, d = g.bounds
    i0 = max(int((a - L.WIN['u0']) / HX) - 1, 0)
    i1 = min(int((c - L.WIN['u0']) / HX) + 2, W)
    j0 = max(int((b - L.WIN['y0']) / HX) - 1, 0)
    j1 = min(int((d - L.WIN['y0']) / HX) + 2, H)
    if i1 <= i0 or j1 <= j0:
        return out
    im = np.zeros(((j1 - j0) * SS, (i1 - i0) * SS), np.uint8)
    k = SS / HX * 16
    org = [L.WIN['u0'] + i0 * HX, L.WIN['y0'] + j0 * HX]
    q = lambda r: np.round((np.asarray(r.coords)[:, :2] - org) * k - 8).astype(np.int32)
    for p in (g.geoms if hasattr(g, 'geoms') else [g]):
        if p.geom_type == 'Polygon':
            cv2.fillPoly(im, [q(p.exterior)] + [q(r) for r in p.interiors], 1, shift=4)
    out[j0:j1, i0:i1] = im.reshape(j1 - j0, SS, i1 - i0, SS).mean((1, 3))
    return out


class Domain:
    def __init__(self, g, eps=1e-7):
        self.eps = eps
        im = raster(g).astype(np.float32)
        self.frac = im.reshape(H, SS, W, SS).mean((1, 3))
        ax = im.reshape(H, SS, W * SS).mean(1)
        ay = im.reshape(H * SS, W, SS).mean(2)
        self.ax = np.zeros((H, W + 1), np.float32)
        self.ay = np.zeros((H + 1, W), np.float32)
        self.ax[:, 1:W] = np.minimum(ax[:, SS - 1 : -1 : SS][:, : W - 1], ax[:, SS::SS][:, : W - 1])
        self.ay[1:H, :] = np.minimum(ay[SS - 1 : -1 : SS][: H - 1], ay[SS::SS][: H - 1])
        self.on = self.frac > 0.02
        for a, sl in ((self.ax, (slice(None), slice(1, W))), (self.ay, (slice(1, H), slice(None)))):
            pass
        self.ax[:, 1:W] *= self.on[:, 1:] & self.on[:, :-1]
        self.ay[1:H] *= self.on[1:] & self.on[:-1]
        self.idx = -np.ones((H, W), int)
        self.idx[self.on] = np.arange(self.on.sum())
        self.n = int(self.on.sum())
        self._lu = None

    def lap(self):
        I = self.idx
        r, c, v = [], [], []
        d = np.full(self.n, self.eps)
        for a, i, j in ((self.ax[:, 1:W], I[:, :-1], I[:, 1:]), (self.ay[1:H], I[:-1], I[1:])):
            m = a > 1e-4
            p, q, w = i[m], j[m], a[m]
            r += [p, q]
            c += [q, p]
            v += [-w, -w]
            np.add.at(d, p, w)
            np.add.at(d, q, w)
        k = np.arange(self.n)
        return sp.csc_matrix((np.concatenate(v + [d]), (np.concatenate(r + [k]), np.concatenate(c + [k]))), (self.n, self.n))

    def solve(self, src=None, force=None):
        """Face fluxes of u = f - grad p with div u = src. `src`: list of (polygon, amount)."""
        if self._lu is None:
            self._lu = sla.splu(self.lap())
        b = np.zeros((H, W))
        fx = np.zeros_like(self.ax)
        fy = np.zeros_like(self.ay)
        for g, amt in src or []:
            m = cover(g) * self.on * self.frac
            assert m.sum() > 0, 'a source outside its domain'
            b += amt * m / m.sum()
        if force is not None:
            fx[:, 1:W] = (force[0][:, 1:] + force[0][:, :-1]) / 2 * self.ax[:, 1:W]
            fy[1:H] = (force[1][1:] + force[1][:-1]) / 2 * self.ay[1:H]
            b -= fx[:, 1:] - fx[:, :-1] + fy[1:] - fy[:-1]
        p = np.zeros((H, W))
        p[self.on] = self._lu.solve(b[self.on])
        # what the regularisation had to swallow: large only if a source cannot reach its sink
        lost = self.eps * np.abs(p).sum()
        assert lost < 0.02 * max(1.0, np.abs(b).sum() / 2), f'a circuit is not connected ({lost:.3f} of the flow is lost)'
        fx[:, 1:W] -= (p[:, 1:] - p[:, :-1]) * self.ax[:, 1:W]
        fy[1:H] -= (p[1:] - p[:-1]) * self.ay[1:H]
        return fx, fy

    def cell(self, f):
        fx, fy = f
        e = 1e-3
        u = (fx[:, 1:] + fx[:, :-1]) / np.maximum(self.ax[:, 1:] + self.ax[:, :-1], e)
        v = (fy[1:] + fy[:-1]) / np.maximum(self.ay[1:] + self.ay[:-1], e)
        return np.where(self.on, u, 0) / HX, np.where(self.on, v, 0) / HX  # per unit of area flow (m2/s)

    def carry(self, f, heat, fixed, diff=0.02, decay=None, q0=1.0):
        """Steady upwind transport of a scalar: `heat` adds, `fixed` = [(polygon, value)] pins."""
        fx, fy = [a * q0 for a in f]
        I = self.idx
        r, c, v = [], [], []
        d = np.full(self.n, 1e-9)
        b = np.zeros(self.n)
        for F, a, i, j in ((fx[:, 1:W], self.ax[:, 1:W], I[:, :-1], I[:, 1:]), (fy[1:H], self.ay[1:H], I[:-1], I[1:])):
            m = a > 1e-4
            p, q, w, Fm = i[m], j[m], a[m] * diff, F[m]
            np.add.at(d, p, w + np.maximum(-Fm, 0))
            np.add.at(d, q, w + np.maximum(Fm, 0))
            r += [p, q]
            c += [q, p]
            v += [-(w + np.maximum(-Fm, 0)), -(w + np.maximum(Fm, 0))]
        if heat is not None:
            b += heat[self.on]
        if decay is not None:
            d += decay[self.on]
        for g, val in fixed:
            m = (cover(g) > 0.3)[self.on]
            d[m] += 1e4
            b[m] += 1e4 * val
        k = np.arange(self.n)
        A = sp.csc_matrix((np.concatenate(v + [d]), (np.concatenate(r + [k]), np.concatenate(c + [k]))), (self.n, self.n))
        t = np.zeros((H, W))
        t[self.on] = sla.spsolve(A, b)
        return t


def grid():
    u = L.WIN['u0'] + (np.arange(W) + 0.5) * HX
    y = L.WIN['y0'] + (np.arange(H) + 0.5) * HX
    return np.meshgrid(u, y)


def spread(val, on, n=24):
    """Bleed values into the walls so that filtering never mixes in a zero."""
    v = np.where(on, val, 0).astype(np.float32)
    w = on.astype(np.float32)
    k = np.ones((3, 3), np.float32)
    for _ in range(n):
        s = cv2.filter2D(v * (w > 0), -1, k, borderType=cv2.BORDER_REPLICATE)
        c = cv2.filter2D((w > 0).astype(np.float32), -1, k, borderType=cv2.BORDER_REPLICATE)
        new = (w == 0) & (c > 0)
        v[new] = (s / np.maximum(c, 1))[new]
        w[new] = 1
    return v


def build(kind, png=None):
    t0 = time.time()
    D = S.cavities(kind)
    U, Y = grid()
    st = L.station(kind)
    pipes = {p['name']: p for p in st['pipes']}
    A = np.zeros((4, H, W), np.float32)
    B = np.zeros((4, H, W), np.float32)
    region = np.zeros((H, W), np.uint8)
    g = np.zeros((H, W), np.float32)
    on = np.zeros((H, W), bool)
    solid = np.zeros((H * SS, W * SS), np.uint8)
    peak = {}

    def put(T, ch, dom, f, name, q=1.0):
        u, v = dom.cell(f)
        s = np.hypot(u, v)
        m = np.percentile(s[dom.on & (s > 0)], 99.5)
        peak[name] = float(m)
        T[ch][dom.on] += u[dom.on] * q
        T[ch + 1][dom.on] += v[dom.on] * q

    def mark(dom, r, m=None):
        k = dom.on if m is None else dom.on & m
        region[k & (region == 0)] = r

    c = L.CORE
    ru = c['u']
    half = L.SGU
    # ---- primary ---------------------------------------------------------------
    P = Domain(D['primary'])
    on |= P.on
    cold_top = box(half - 2.9, 14.6, half - 0.2, 15.6)
    hot_top = box(half + 0.2, 14.6, half + 2.9, 15.6)
    fp = P.solve([(cold_top, 1), (hot_top, -1)])
    put(A, 0, P, fp, 'primary')
    mark(P, REG['primary'])
    core = (abs(U - ru) < c['r']) & (Y > c['y0']) & (Y < c['y1'])
    heat = np.where(core & P.on, 1.0, 0)
    heat /= heat.sum()
    pin = [(cold_top, 0.0)]
    for n, val in (('poolup', 1), ('pooldown', 0), ('drain', 0), ('inject', 0), ('pressline', 0), ('relief', 1)):
        if n in pipes:
            q = pipes[n]
            far = S.pipe_poly(q).difference(box(ru - 6, 0, ru + 5.6, 21.2))
            pin.append((far, val))
    pin.append((S.vessel_poly(next(v for v in st['vessels'] if v['name'] == 'press')), 0))
    gp = np.clip(P.carry(fp, heat, pin, diff=0.03), 0, 1.02)
    g[P.on] = gp[P.on]
    # a standby pipe is a body of water of its own; g is how far along it one is, 0 at the reactor
    for n in ('poolup', 'pooldown', 'drain', 'inject', 'suck', 'pressline'):
        if n not in pipes:
            continue
        q = pipes[n]
        m = (cover(S.pipe_poly(q).buffer(0.12)) > 0.02) & P.on & (U > ru + 4.45)
        region[m] = REG['inject' if n == 'suck' else n]
        ln = LineString(S.rounded(q['pts'], q['bend']))
        a = shapely.line_locate_point(ln, shapely.points(U[m], Y[m]), normalized=True)
        # the short branch down into the sump hangs on the cold end of its pipe
        g[m] = 1 if n == 'suck' else a if n == 'poolup' else 1 - a
    if kind == 'active':  # the end that stands in the tank is part of the tank
        region[(region == REG['inject']) & (U > L.TANK['u0'])] = REG['store']
    for n in pipes:  # the tubes of the control rods, above the lid
        if n.startswith('rod'):
            m = (cover(S.pipe_poly(pipes[n]).buffer(0.06)) > 0.02) & P.on & (Y > 20.95)
            region[m] = REG['rod']
            g[m] = 1
    # the pressurised tank and its pipe have a flow of their own, which ends where the reactor's water begins
    tk = S.vessel_poly(next(v for v in st['vessels'] if v['name'] == 'press'))
    m = (cover(tk.buffer(0.12)) > 0.02) & P.on
    region[m] = REG['press']
    g[m] = 0.5
    a = L.PRESS[kind]
    PT = Domain(unary_union([tk, S.pipe_poly(pipes['pressline'])]))
    e = pipes['pressline']['pts'][-1]
    f = PT.solve([(box(a['u'] - 2, a['y1'] - 3.2, a['u'] + 2, a['y1'] - 2.2), 1), (box(e[0], e[1] - 0.4, e[0] + 0.3, e[1] + 0.4), -1)])
    pu, pv = PT.cell(f)
    m = PT.on & ((region == REG['press']) | (region == REG['pressline']))
    A[0][m], A[1][m] = pu[m], pv[m]
    peak['press'] = float(np.percentile(np.hypot(pu, pv)[m], 99.5))
    upper = box(ru - 4.1, 12.6, ru + 4.1, 20.0)
    if kind == 'passive':
        up, dn = pipes['poolup'], pipes['pooldown']
        f = P.solve([(box(dn['pts'][0][0] - 0.6, 23.2, dn['pts'][0][0] + 0.6, 24.0), 1), (box(84.0, 29, 84.4, 30.2), -1)])
        put(A, 2, P, f, 'loop')
        st_d = Domain(unary_union([D['store'], S.pipe_poly(pipes['drain']), D['primary']]))
        p = L.POOL
        f = st_d.solve([(box(p['u0'], p['level'] - 1.2, p['u1'], p['level']), 1), (upper, -1)])
        put(B, 0, st_d, f, 'aux')
    else:
        k = L.TANK
        st_d = Domain(unary_union([D['store'], D['primary']]))
        f = st_d.solve([(box(k['u0'], k['level'] - 1.2, k['u1'], k['level']), 1), (upper, -1)])
        put(B, 0, st_d, f, 'aux')
    rl = pipes['relief']
    f = P.solve([(box(ru - 2.7, 11.6, ru + 2.7, 14), 1), (box(rl['pts'][1][0] - 0.5, 24, rl['pts'][1][0] + 0.5, 24.6), -1)])
    put(B, 2, P, f, 'relief')
    # ---- the store: pool or tank ----------------------------------------------------
    SD = Domain(D['store'])
    on |= SD.on
    mark(SD, REG['store'])
    g[SD.on] = 0.5
    cu = 86.0 if kind == 'passive' else 87.5
    f = SD.solve(force=(np.zeros((H, W)), np.exp(-(((U - cu) / 1.1) ** 2))))
    put(B, 2, SD, f, 'store')
    # ---- secondary: water side, then steam side -----------------------------------------
    sg, cd = L.SG_LEVEL, L.COND['level']
    sec = D['secondary']
    FW = Domain(
        unary_union(
            [sec.intersection(box(half - 8, 15, half + 8, sg)), S.pipe_poly(pipes['feed']), sec.intersection(box(26, 0, 39, cd))]
        ).intersection(unary_union([box(half - 4.2, 15, 80, sg), S.pipe_poly(pipes['feed']), box(26, 0, 39, cd)]))
    )
    f = FW.solve([(box(28.8, 1.1, 36.5, 2.4), 1), (box(half - 4, sg - 0.7, half + 4, sg), -1)])
    put(A, 0, FW, f, 'feed')
    on |= FW.on
    mark(FW, REG['sgwater'], U > half - 4.6)
    mark(FW, REG['condenser'], U < 37.8)
    mark(FW, REG['feed'])
    h2 = np.where((U > half - 3.1) & (U < half + 3.1) & (Y > 16.2) & (Y < 25), 1.0, 0) * FW.on
    h2 /= h2.sum()
    gs = np.clip(
        FW.carry(
            f,
            h2 * 1.0,
            [(box(28, 1, 38, 2.4), 0.0), (S.pipe_poly(pipes['feed']).intersection(box(36, 0, half - 3.6, 30)), 0.0)],
            diff=0.5,
        ),
        0,
        1,
    )
    gs /= max(gs[(Y > 26) & FW.on & (U > 55)].mean(), 0.1)
    g[FW.on] = np.clip(gs, 0, 1)[FW.on]
    ST = Domain(
        unary_union(
            [
                sec.intersection(box(half - 8, sg, half + 8, 40)),
                S.pipe_poly(pipes['steam']),
                S.turbine_poly(),
                S.pipe_poly(pipes['exhaust']),
                sec.intersection(box(26, cd, 39, 11)),
            ]
        )
    )
    f = ST.solve([(box(half - 4, sg, half + 4, sg + 0.8), 1), (box(28.8, 3.2, 37.4, 7.6), -1)])
    put(A, 0, ST, f, 'steam')
    on |= ST.on
    mark(ST, REG['condenser'], (Y < 9.7) & (U < 40))
    mark(ST, REG['steam'])
    g[ST.on] = np.where(Y < 13, 0.35, np.where(U < 41.2, np.clip((U - 28) / 12, 0.35, 1), 1))[ST.on]
    for n in ('vent', 'fill', 'ctvent'):  # steam that leaves over the roof; water out of a hose; the building's own vent
        if n in pipes:
            q = pipes[n]
            VT = Domain(S.pipe_poly(q))
            a, b = q['pts'][0], q['pts'][-1]
            tip = lambda p, y0, y1: box(p[0] - 0.5, y0, p[0] + 0.5, y1)
            top = (b[1], b[1] + 0.4) if n == 'fill' else (b[1] - 0.4, b[1])  # the hose pipe ends downwards
            f = VT.solve([(tip(a, a[1] - 0.4, a[1] + 0.4), 1), (tip(b, *top), -1)])
            vu, vv = VT.cell(f)
            m = VT.on & (region == 0)
            A[0][m], A[1][m] = vu[m], vv[m]
            region[m] = REG[n]
            g[m] = 0.5
            on |= VT.on
    if 'auxsteam' in pipes:  # the steam pump: steam down through its wheel and away into the depth, water up and into the feed pipe
        x = L.AUX
        for n, src, sink in (
            ('auxsteam', box(x['u'] - 0.3, 23.0, x['u'] + 0.3, 23.4), box(x['u'] - 1.1, 15.6, x['u'] + 1.1, 16.4)),
            ('auxwater', box(x['u'] - 0.36, x['low'], x['u'] + 0.36, x['low'] + 0.5), box(46.6, x['out'] - 0.3, 46.95, x['out'] + 0.3)),
        ):
            VT = Domain(D[n])
            vu, vv = VT.cell(VT.solve([(src, 1), (sink, -1)]))
            m = VT.on & (region == 0)
            A[0][m], A[1][m] = vu[m], vv[m]
            region[m] = REG[n]
            g[m] = 0.5
            on |= VT.on
    # ---- the sea --------------------------------------------------------------------------
    sea = unary_union([q for q in D['sea'].geoms])
    SE = Domain(sea.intersection(unary_union([box(-1, -20, L.QUAY[0] + 0.01, L.SEA_Y), box(L.QUAY[0], -20, 45, 12)])))
    on |= SE.on
    cc = L.COND
    m = cc['mid']
    x0, x1 = cc['u0'] + cc['box'], cc['u1'] - cc['box']
    f = SE.solve(
        [
            (box(0, -16.6, 0.4, -10), 1),
            (box(x0 - 0.5, 2.8, x0, m - 0.2), -1),
            (box(x1, 2.8, x1 + 0.5, m - 0.3), 1),
            (box(x1, m + 0.3, x1 + 0.5, 7.8), -1),
            (box(x0 - 0.5, m + 0.2, x0, 7.8), 1),
            (box(0, -9, 0.4, -5.2), -1),
        ]
    )
    put(A, 0, SE, f, 'sea')
    mark(SE, REG['sea'])
    dec = np.where(U < L.QUAY[0], 0.0022, 0.0)
    gs = SE.carry(
        f,
        None,
        [(box(0, -16.6, 0.4, -10), 0), (box(x1, 2.8, x1 + 0.5, m - 0.3), 0.5), (box(x0 - 0.5, m + 0.2, x0, 7.8), 1)],
        diff=0.02,
        decay=dec,
    )
    g[SE.on] = np.clip(gs, 0, 1)[SE.on]
    # above the calm sea level the cell still belongs to the sea, for waves
    AB = Domain(sea.intersection(box(-1, L.SEA_Y, L.QUAY[0], 9.5)))
    mark(AB, REG['sea'])
    # ---- gases ------------------------------------------------------------------------------
    CT = Domain(D['ctmt'])
    mark(CT, REG['ctmt'])
    hot = 85.6 if kind == 'passive' else ru + 2.6
    y0 = 31 if kind == 'passive' else 22
    f = CT.solve(
        force=(np.zeros((H, W)), np.exp(-(((U - hot) / 3.2) ** 2)) * (Y > y0) - 0.55 * np.exp(-(((U - (L.CX - 15)) / 3) ** 2)))
    )
    put(A, 0, CT, f, 'ctmt')
    on |= CT.on
    g[CT.on] = 0.5
    if kind == 'passive':
        AI = Domain(D['air'], 1e-9)  # a long way through a narrow gap
        mark(AI, REG['air'])
        on |= AI.on
        k = L.CTMT['passive']
        f = AI.solve(
            [
                (box(L.CX - k['go'], 38, L.CX - k['go'] + 0.4, 42), 0.5),
                (box(L.CX + k['go'] - 0.4, 38, L.CX + k['go'], 42), 0.5),
                (box(L.CX - 3.4, 59, L.CX + 3.4, 59.8), -1),
            ]
        )
        put(A, 0, AI, f, 'air')
        r = abs(U - L.CX)
        g[AI.on] = np.where((r > k['baffle']) & (Y < 41.5), 0, np.clip((Y - 2) / 45, 0, 1))[AI.on]
        RF = Domain(D['roof'])
        mark(RF, REG['spray'], abs(U - L.CX) < 3.9)
        mark(RF, REG['roof'])
        on |= RF.on
        t = k['tank']
        for s_ in (1, -1):  # each half of the tank has a pipe of its own
            HF = Domain(D['roof'].intersection(box(L.CX, 40, 98, 62) if s_ > 0 else box(40, 40, L.CX, 62)))
            c0 = L.CX + s_ * (t[0] + t[1]) / 2
            mx = L.CX + s_ * 1.6
            f = HF.solve([(box(c0 - 3.5, t[3] - 1.4, c0 + 3.5, t[3] - 0.6), 1), (box(mx - 0.4, 48.5, mx + 0.4, 48.8), -1)])
            put(A, 0, HF, f, 'roof')
        for n in ('gutter', 'spout'):
            GD = Domain(D[n])
            mark(GD, REG[n])
            on |= GD.on
            g[GD.on] = 0.5
    for n in ('cellar', 'hall'):
        CE = Domain(D[n])
        mark(CE, REG[n])
        on |= CE.on
    # ---- pack -----------------------------------------------------------------------------------
    allg = unary_union([v for v in D.values()])
    im = raster(allg.difference(D['ctmt']))
    dist = cv2.distanceTransform(im, cv2.DIST_L2, 5)[SS // 2 :: SS, SS // 2 :: SS] * HX / SS
    dc = cv2.distanceTransform(raster(D['ctmt']), cv2.DIST_L2, 5)[SS // 2 :: SS, SS // 2 :: SS] * HX / SS
    out_ = cv2.distanceTransform(1 - np.maximum(im, raster(D['ctmt'])), cv2.DIST_L2, 5)[SS // 2 :: SS, SS // 2 :: SS] * HX / SS
    dist = np.where(region == REG['ctmt'], dc, dist)
    dist = np.where(dist > 0, dist, -out_)  # signed: negative in the walls
    scale = {}

    def enc(T, name):
        for ch in (0, 2):
            s = float(np.abs(T[ch : ch + 2]).max()) or 1.0
            scale[name + str(ch)] = s
            for i in (ch, ch + 1):
                T[i] = spread(T[i], T_on[name, ch], 3)
        o = np.stack([np.sign(T[i]) * np.sqrt(np.minimum(np.abs(T[i]) / scale[name + str(i // 2 * 2)], 1)) for i in range(4)], -1)
        return np.round(o * 127).astype(np.int8)

    T_on = {('A', 0): region > 0, ('A', 2): region > 0, ('B', 0): region > 0, ('B', 2): region > 0}
    a8, b8 = enc(A, 'A'), enc(B, 'B')
    g = spread(g, region > 0, 6)
    # a region id must not be filtered; the walls take their nearest neighbour's
    far, near = cv2.distanceTransformWithLabels((region == 0).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    own = np.zeros(near.max() + 1, region.dtype)
    own[near[region > 0]] = region[region > 0]
    rr = np.where((region == 0) & (far <= 6), own[near], region)
    m8 = (
        np.stack([rr, np.clip(128 + dist * 63.5, 0, 255), np.clip(g, 0, 1) * 255, np.where(region > 0, 255, 0)], -1)
        .round()
        .astype(np.uint8)
    )
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
    out = os.path.join(root, 'assets', 'world')
    os.makedirs(out, exist_ok=True)
    raw = a8.tobytes() + b8.tobytes() + m8.tobytes()
    with open(os.path.join(out, f'field_{kind}.bin.gz'), 'wb') as fo:
        fo.write(gzip.compress(raw, 9, mtime=0))
    meta = dict(w=W, h=H, cell=HX, u0=L.WIN['u0'], y0=L.WIN['y0'], scale=scale, peak=peak, regions=REG)
    with open(os.path.join(out, f'field_{kind}.json'), 'w') as fo:
        json.dump(meta, fo, indent=1)
    print(
        kind,
        f'{time.time() - t0:.1f}s',
        {k: round(v, 3) for k, v in peak.items()},
        os.path.getsize(os.path.join(out, f'field_{kind}.bin.gz')) // 1024,
        'KB',
    )
    if png:
        sp_ = (
            np.sqrt(np.hypot(A[0], A[1]) / scale['A0'])
            + np.sqrt(np.hypot(A[2], A[3]) / scale['A2'])
            + np.sqrt(np.hypot(B[0], B[1]) / scale['B0'])
        )
        rgb = np.stack([sp_, g * (region > 0), dist / 3 * (region > 0)], -1)
        cv2.imwrite(png, (np.clip(rgb[::-1, :, ::-1], 0, 1) * 255).astype(np.uint8))


if __name__ == '__main__':
    build(sys.argv[1], sys.argv[sys.argv.index('--png') + 1] if '--png' in sys.argv else None)
