"""The one description of the station, in metres.

Everything is laid out on a single plane, the CUT (z = 0). `u` runs outward
from the middle of the sea inlet, `y` is up, the plant's grade is y = 0. The
active station is this layout mirrored (x = -u), the passive one is x = +u.

Both the Blender steel (tools/blender/build.py) and the fluid domains
(tools/world/fields.py) are made from the same cavities, so the picture and
the flow can never disagree. The rule that keeps every joint clean:

    steel = union(all outsides) - union(all cavities)

A pipe is a centreline and a bore; a vessel is the profile of its CAVITY.
`py -3 tools/world/layout.py` writes build/layout.json for Blender.
"""

import json
import math
import os

# ---- levels ---------------------------------------------------------------
SEA_Y = -5.0
GRADE = 0.0
BED_Y = -17.0
WORLD_BOTTOM = -21.0
QUAY = (12.6, 15.0)  # the quay wall, sea side to land side
SEAWALL_TOP = 3.0
WIN = dict(u0=0.0, y0=-20.0, w=98.0, h=80.0)  # the window the fluid field covers

# ---- buildings ------------------------------------------------------------
HALL = dict(u0=15.6, u1=48.4, y1=27.0, wall=0.5, deck=11.2)
BASEMENT = dict(u0=29.0, u1=45.0, y0=-8.2, y1=-1.2)  # the diesels live here
PUMPROOM = dict(u0=24.0, u1=28.2, y0=-15.4, y1=-10.4)  # the sea pump's motor
DOOR = dict(y1=3.4, d=3.2)  # the hall's gate to the quay: the way a wave comes in
SHAFT = dict(u0=24.3, u1=25.7, d=1.8)  # the ladder down to the pump room
HATCH = dict(u0=43.3, u1=44.4, d=1.7)  # the ladder down to the engines
SUMP = dict(u0=82.9, u1=85.3, y0=-5.6, d=2.2)  # where the emergency pump can drink from the floor
VENT = 46.9  # the pipe that lets the boiler's steam out over the roof
CX = 71.0  # the containment's axis
FLOOR = -4.0  # its floor
SPRING = 37.0
CTMT = {
    'active': dict(ri=19.6, ro=21.6, hi=13.0, ho=15.0),
    'passive': dict(
        ri=18.2,
        shell=0.35,
        hi=10.5,  # the steel shell
        baffle=19.35,
        gi=20.5,
        go=21.9,  # air baffle, shield wall
        inlet=(38.7, 41.2),
        lid=41.35,  # the air guide hangs from the wall ABOVE the inlets, so that the air has to go down first
        gutter=(16.85, 18.2, 37.85, 38.6),  # catches what runs down the inside of the steel
        spout=(17.3, 32.7),
        roof_y=42.5,
        roof_t=52.0,
        tank=(4.7, 12.8, 52.6, 57.2),
        chimney=3.4,
        top=59.0,
    ),
}

CORE = dict(u=74.5, y0=4.6, y1=11.6, r=2.75, barrel=(2.98, 3.2), ledge=12.5, plate=4.05)
SGU = 60.0
TUBESHEET = (15.6, 16.2)
SG_LEVEL = 27.6
POOL = dict(u0=82.5, u1=88.7, y0=22.0, y1=33.0, level=31.6)
TANK = dict(u0=85.8, u1=89.9, y0=-3.4, y1=5.2, z=3.4, level=4.5)
PRESS = {'active': dict(u=86.9, y0=13.2, y1=21.2, r=2.1), 'passive': dict(u=85.4, y0=-1.5, y1=5.2, r=2.1)}  # the pressurised tanks
AUX = dict(
    u=44.75, out=13.2, valve=20.6, exit=16.0, turn=5.5, low=4.7, lip=2.0,
)  # the upright pump on the boiler's own steam: its shaft, where its water leaves, its steam valve, where the used steam
# leaves, and the bend by which its water comes out of the depth of the hall
TURB = dict(y=16.4, u0=28.0, u1=41.5)
GEN = dict(u0=17.6, u1=25.6, r=2.9)
COND = dict(u0=26.6, u1=39.6, y0=1.0, y1=9.6, box=1.7, mid=4.7, level=2.6)


def dome(r, h, y, n=24):
    """The upper quarter of an ellipse, from the springline to the crown."""
    return [(r * math.cos(a), y + h * math.sin(a)) for a in [math.pi / 2 * i / n for i in range(n + 1)]]


def bowl(r, h, y, n=24):
    """The lower quarter, from the nadir up to the rim at height y."""
    return [(r * math.sin(a), y - h * math.cos(a)) for a in [math.pi / 2 * i / n for i in range(n + 1)]]


def smooth(a, b, n=10):
    out = []
    for i in range(n + 1):
        t = i / n
        s = t * t * (3 - 2 * t)
        out.append((a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * t))
    return out


def station(kind):
    P = []  # pipes
    V = []  # vessels of revolution about a vertical axis
    B = []  # box cavities

    def pipe(name, pts, r, sys, circuit, t=0.16, bend=None, paint='steel'):
        P.append(
            dict(
                name=name,
                pts=[list(p) for p in pts],
                r=r,
                t=t,
                sys=sys,
                circuit=circuit,
                bend=bend if bend else max(1.9 * r, 1.0),
                paint=paint,
            )
        )

    # ---- the reactor --------------------------------------------------------
    ru = CORE['u']
    V.append(dict(name='rpv', u=ru, t=0.55, sys='primary', profile=bowl(4.2, 3.4, 4.9) + dome(4.2, 3.9, 17.1)))
    # ---- the steam generator: reactor water below the tube sheet, the second
    #      circuit above it, and never the two shall mix -----------------------
    V.append(
        dict(name='sghead', u=SGU, t=0.45, sys='primary', profile=bowl(3.1, 3.5, 15.5) + [(3.1, TUBESHEET[0]), (0, TUBESHEET[0])])
    )
    V.append(
        dict(
            name='sg',
            u=SGU,
            t=0.4,
            sys='secondary',
            profile=[(0, TUBESHEET[1]), (3.1, TUBESHEET[1]), (3.1, 23.6)]
            + smooth((3.1, 24.0), (4.15, 26.6))
            + dome(4.15, 2.9, 32.4),
        )
    )

    # ---- primary loop -------------------------------------------------------
    pipe('hotleg', [(SGU + 1.9, 14.2), (ru - 3.6, 14.2)], 1.05, 'primary', 'primary', t=0.2)
    pipe(
        'coldleg',
        [(58.5, 13.6), (58.5, 4.3), (65.0, 4.3), (65.0, 9.4), (ru - 3.6, 9.4)],
        1.0,
        'primary',
        'primary',
        t=0.2,
        bend=1.7,
    )
    pipe('relief', [(ru + 2.6, 18.4), (ru + 2.6, 24.6)], 0.42, 'primary', 'relief', t=0.12)
    for i in range(4):  # the control rods go through the lid in tubes of their own, full of the reactor's water
        u = ru + (i - 2) * 1.05
        pipe(f'rod{i}', [(u, 19.9), (u, 27.9)], 0.15, 'primary', 'rod', t=0.11)

    # ---- secondary: steam up and over, water back -------------------------------
    pipe(
        'steam',
        [(SGU, 34.2), (SGU, 37.4), (54.2, 37.4), (54.2, 23.4), (39.4, 23.4), (39.4, 17.6)],
        0.8,
        'secondary',
        'steam',
        t=0.13,
        bend=1.7,
        paint='lagging',
    )
    pipe('exhaust', [(31.2, 14.0), (31.2, 8.4)], 2.1, 'secondary', 'steam', t=0.18)
    pipe('vent', [(VENT, 23.5), (VENT, 29.6)], 0.34, 'secondary', 'vent', t=0.11)
    pipe(
        'feed',
        # it goes up along the wall: in the active station the steam pump stands beside it
        [(36.6, 1.75), (45.4, 1.75), (45.4, 3.75), (46.95, 3.75), (46.95, 18.9), (SGU - 2.4, 18.9)],
        0.62,
        'secondary',
        'feed',
        t=0.12,
        bend=1.2,
        paint='green',
    )
    c = COND
    B.append(
        dict(
            name='condenser',
            u0=c['u0'] + c['box'] + 0.25,
            u1=c['u1'] - c['box'] - 0.25,
            y0=c['y0'],
            y1=c['y1'],
            z=4.6,
            t=0.22,
            r=0.6,
            sys='secondary',
        )
    )

    # ---- the sea: in low and cold, out high and warm ---------------------------
    B.append(
        dict(
            name='boxin', u0=c['u0'], u1=c['u0'] + c['box'], y0=c['y0'] + 1.7, y1=c['mid'] - 0.12, z=3.6, t=0.22, r=0.3, sys='sea'
        )
    )
    B.append(
        dict(
            name='boxout',
            u0=c['u0'],
            u1=c['u0'] + c['box'],
            y0=c['mid'] + 0.12,
            y1=c['y1'] - 1.7,
            z=3.6,
            t=0.22,
            r=0.3,
            sys='sea',
        )
    )
    B.append(
        dict(
            name='boxturn', u0=c['u1'] - c['box'], u1=c['u1'], y0=c['y0'] + 1.7, y1=c['y1'] - 1.7, z=3.6, t=0.22, r=0.3, sys='sea'
        )
    )
    pipe(
        'intake',
        [(QUAY[0] - 0.6, -12.9), (22.2, -12.9), (22.2, 3.6), (c['u0'] + 0.8, 3.6)],
        1.0,
        'sea',
        'sea',
        t=0.2,
        bend=1.8,
        paint='blue',
    )
    pipe(
        'outfall',
        [(c['u0'] + 0.8, 6.4), (18.4, 6.4), (18.4, -7.4), (QUAY[0] - 0.6, -7.4)],
        0.95,
        'sea',
        'sea',
        t=0.2,
        bend=1.8,
        paint='blue',
    )

    if kind == 'passive':
        p = POOL
        B.append(
            dict(name='pool', u0=p['u0'], u1=p['u1'], y0=p['y0'], y1=p['y1'], z=9.0, t=0.7, r=0.0, sys='concrete', open=True)
        )
        pipe('poolup', [(ru + 3.6, 14.2), (80.6, 14.2), (80.6, 29.6), (84.4, 29.6)], 0.6, 'primary', 'pool', t=0.13, bend=1.2)
        pipe('pooldown', [(86.9, 24.0), (86.9, 6.6), (ru + 3.6, 6.6)], 0.6, 'primary', 'pool', t=0.13, bend=1.2)
        pipe('drain', [(83.7, 22.6), (83.7, 10.4), (ru + 3.6, 10.4)], 0.55, 'primary', 'drain', t=0.13, bend=1.1)
    else:
        k = TANK
        B.append(dict(name='tank', u0=k['u0'], u1=k['u1'], y0=k['y0'], y1=k['y1'], z=k['z'], t=0.3, r=0.4, sys='primary', open=True))
        pipe(
            'inject',
            [(k['u0'] + 0.6, -2.3), (82.4, -2.3), (82.4, 8.8), (ru + 3.6, 8.8)],
            0.6,
            'primary',
            'inject',
            t=0.13,
            bend=0.9,
            paint='green',
        )
        pipe('suck', [(84.9, -5.3), (84.9, -2.1)], 0.36, 'primary', 'inject', t=0.11, paint='green')
        # the last way out for the pressure in the building
        pipe('ctvent', [(90.3, 31.0), (94.0, 31.0), (94.0, 34.6)], 0.42, 'vent', 'ctvent', t=0.12, bend=0.95)
        # the pump on the boiler's own steam: steam falls through a wheel, and a screw on the same shaft lifts water
        x = AUX['u']
        pipe('auxsteam', [(x, 23.4), (x, 18.3)], 0.3, 'aux', 'auxsteam', t=0.1, paint='lagging')
        V.append(
            dict(name='auxturb', u=x, t=0.14, sys='aux', profile=[(0, 15.55), (0.98, 15.55), (1.12, 15.7), (1.12, 16.42), (1.02, 16.58), (0.84, 17.75), (0.62, 18.16), (0.34, 18.42), (0, 18.42)])
        )
        pipe('auxsuck', [(x, AUX['low']), (x, 11.9)], 0.36, 'aux', 'auxwater', t=0.1, paint='green')
        V.append(dict(name='auxpump', u=x, t=0.14, sys='aux', profile=[(0, 11.72), (0.36, 11.72), (0.52, 11.9), (0.86, 12.3), (0.86, 13.2), (0.74, 13.55), (0.5, 13.72), (0, 13.72)]))
        pipe('auxout', [(x + 0.5, AUX['out']), (46.95, AUX['out'])], 0.3, 'aux', 'auxwater', t=0.1, paint='green')
        # what a fire engine can be coupled to: through the wall and into the tank
        pipe('fill', [(93.9, 1.3), (93.9, 7.5), (88.4, 7.5), (88.4, 6.2)], 0.26, 'fill', 'fill', t=0.1, bend=0.8, paint='red')
    # ---- the pressurised tank: nitrogen on top pushes its water in as soon as the reactor loses its pressure ---
    a = PRESS[kind]
    k = a['r'] * 0.62
    V.append(dict(name='press', u=a['u'], t=0.24, sys='primary', profile=bowl(a['r'], k, a['y0'] + k) + dome(a['r'], k, a['y1'] - k)))
    if kind == 'passive':
        way = [(a['u'], a['y0'] + 0.4), (a['u'], -2.95), (81.3, -2.95), (81.3, 4.65), (ru + 3.6, 4.65)]
    else:
        way = [(a['u'], a['y0'] + 0.4), (a['u'], 11.3), (ru + 3.6, 11.3)]
    pipe('pressline', way, 0.42, 'primary', 'press', t=0.13, bend=0.9)
    if kind == 'passive':
        # out of the roof tank, through its floor, over the crown of the steel shell: one pipe on each side
        for n, s in (('spray1', 1), ('spray2', -1)):
            pipe(n, [(CX + s * 5.9, 53.0), (CX + s * 5.9, 49.35), (CX + s * 1.6, 49.35), (CX + s * 1.6, 48.5)], 0.36, 'roof', 'roof', t=0.13, bend=0.8, paint='green')
    # ---- pumps: a propeller in the straight, a shaft through the elbow, a motor ---
    pumps = [
        dict(name='rcp', u=61.8, y=4.3, r=1.0, dir=1, motor=(66.6, 69.0), mr=1.0),
        dict(name='seapump', u=18.6, y=-12.9, r=1.0, dir=1, motor=(24.6, 27.6), mr=1.1),
        dict(name='feedpump', u=42.6, y=1.75, r=0.62, dir=1, motor=(46.5, 48.0), mr=0.62),
    ]
    if kind == 'active':
        pumps.append(dict(name='injpump', u=84.2, y=-2.3, r=0.6, dir=-1, motor=(78.9, 81.1), mr=0.72))
    # the bore swells into a casing round each impeller
    for m in pumps:
        for p in P:
            if p['name'] == dict(rcp='coldleg', seapump='intake', feedpump='feed', injpump='inject')[m['name']]:
                p['case'] = [m['u'], m['y'], m['r']]
    return dict(kind=kind, pipes=P, vessels=V, boxes=B, pumps=pumps)


def casing(c, extra=0.0, n=20):
    """(u, radius) along a pump's casing: the pipe's bore at both ends, half as wide again in the middle."""
    u, y, r = c
    out = []
    for i in range(n + 1):
        t = 2 * i / n - 1
        s = min(1, (1 - abs(t)) / 0.62)
        s = s * s * (3 - 2 * s)
        out.append((u + 1.5 * r * t, r * (1 + 0.52 * s) + extra))
    return out


def all_layout():
    keys = [
        'SEA_Y',
        'GRADE',
        'BED_Y',
        'WORLD_BOTTOM',
        'QUAY',
        'SEAWALL_TOP',
        'WIN',
        'HALL',
        'BASEMENT',
        'PUMPROOM',
        'DOOR',
        'SHAFT',
        'HATCH',
        'SUMP',
        'VENT',
        'CX',
        'FLOOR',
        'SPRING',
        'CTMT',
        'CORE',
        'SGU',
        'TUBESHEET',
        'SG_LEVEL',
        'POOL',
        'TANK',
        'PRESS',
        'AUX',
        'TURB',
        'GEN',
        'COND',
    ]
    out = {k: globals()[k] for k in keys}
    out['active'] = station('active')
    out['passive'] = station('passive')
    return out


if __name__ == '__main__':
    here = os.path.dirname(os.path.abspath(__file__))
    out = os.path.join(here, '..', '..', 'build')
    os.makedirs(out, exist_ok=True)
    import section

    data = all_layout()
    for kind in ('active', 'passive'):
        data[kind]['ground'] = section.ground(kind)
        for v in data[kind]['vessels']:
            v['outer'] = section.half(v)
        for p in data[kind]['pipes']:
            p['line'] = section.rounded(p['pts'], p['bend'])
    with open(os.path.join(out, 'layout.json'), 'w') as f:
        json.dump(data, f)
    print('build/layout.json written')
