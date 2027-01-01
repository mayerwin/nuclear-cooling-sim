# Blows the active station's concrete dome apart: Voronoi shards, a Bullet rigid body run, one gzipped binary (dome.bin.gz) and its map (dome.json).
#
#   blender -b --factory-startup -P tools/blender/fx_dome.py -- --out assets/fx [--work <dir>] [--seed 7]
#
# World frame of the app: metres, y up, the station cut on z = 0 with the kept half at z <= 0.
# A point of the dome is (d, s): d a unit direction (y >= 0, z <= 0), s the depth through the
# concrete, 0 on the inner face and 1 on the outer one. Every crack is a great circle between two
# seeds, warped by one continuous noise field of (d, s), so neighbours share their faces exactly and
# the dome is whole until it moves.
# Blender's frame is z up: (x, y, z) here is (x, -z, y) there.
#
# The pieces fall on the station as it is built (coast.height, layout.json): the hall's roof, the yard, the
# quay, the sea bed, the hill. A flat disc for the ground once left stones hanging over the inlet.
# Run fx_rest.py afterwards: two pieces wedge behind the pipes, where a picture shows them floating, and it bends their fall.
import bpy, sys, os, math, gzip, json, argparse, time
import numpy as np
from mathutils import Quaternion, Vector

SPRING = 37.0
INNER = np.array([19.6, 13.0, 19.6])
OUTER = np.array([21.6, 15.0, 21.6])
FPS, FRAMES, FREE = 30, 240, 10
AXIS = 71.0                             # the station's own u is AXIS - x: the active one is the mirror image
SEG, ROWS = 0.48, 4                     # crack resolution along an edge (m), rows through the thickness
FLAG = dict(outer=0, broken=1, inner=2, section=3)

p = argparse.ArgumentParser()
p.add_argument('--out', required=True)
p.add_argument('--work', default='')
p.add_argument('--seed', type=int, default=7)
A = p.parse_args(sys.argv[sys.argv.index('--') + 1:])
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import coast
LAY = json.load(open(os.path.join(HERE, '..', '..', 'assets', 'world', 'layout.json')))
rng = np.random.default_rng(A.seed)


def unit(v):
    return v / np.linalg.norm(v, axis=-1, keepdims=True)


# ---------------------------------------------------------------- noise (value noise, 3 components)
_perm = np.random.default_rng(99).random((4096, 3)) * 2 - 1


def _hash(i):
    i = i.astype(np.int64)
    return (i[..., 0] * 73856093 ^ i[..., 1] * 19349663 ^ i[..., 2] * 83492791) & 4095


def noise(q):
    i = np.floor(q)
    f = q - i
    f = f * f * (3 - 2 * f)
    out = 0
    for c in range(8):
        o = np.array([c & 1, c >> 1 & 1, c >> 2 & 1])
        w = np.prod(np.where(o, f, 1 - f), -1)
        out = out + w[..., None] * _perm[_hash(i + o)]
    return out


def surface(d, s):
    """World position of (d, s)."""
    ax = INNER + (OUTER - INNER) * np.asarray(s)[..., None]
    return d * ax + np.array([0, SPRING, 0])


def warp(d, s, section, rough=1.0):
    """The crack field: long bends, then the bite of the aggregate, vanishing on the cut and the springline."""
    q = surface(d, s)
    w = noise(q * 0.45) * 0.42 + rough * (noise(q * 1.3 + 17) * 0.24 + noise(q * 3.1 + 41) * 0.11)
    w = w / 21.0
    keep_z = np.clip(-d[..., 2] / 0.06, 0, 1)
    keep_y = np.clip(d[..., 1] / 0.06, 0, 1)
    w[..., 2] *= keep_z
    w[..., 1] *= keep_y
    out = d + w
    out[..., 2] = np.where(d[..., 2] > -1e-7, 0.0, np.minimum(out[..., 2], 0.0))
    out[..., 1] = np.where(d[..., 1] < 1e-7, 0.0, np.maximum(out[..., 1], 0.0))
    return unit(out)


# ---------------------------------------------------------------- seeds and cells
def cell_size(d):
    """Shard size in metres: small at the crown, where the blast is, large at the springline."""
    t = np.clip(d[..., 1], 0, 1)
    return 5.0 - 2.7 * t ** 1.3


def seeds():
    c = rng.normal(size=(60000, 3))
    c = unit(c * [1, 1, 1])
    c[:, 1], c[:, 2] = abs(c[:, 1]), -abs(c[:, 2])
    # equal chance per square metre of the real, flattened dome
    keep = []
    pos = surface(c, np.ones(len(c)))
    r = cell_size(c) * 0.80
    for i in range(len(c)):
        if len(keep):
            k = np.array(keep)
            if (np.linalg.norm(pos[k] - pos[i], axis=1) < np.minimum(r[k], r[i])).any():
                continue
        keep.append(i)
    return c[keep]


def clip(poly, n):
    """Spherical polygon cut by the half space n.d >= 0 (a great circle)."""
    out = []
    side = poly @ n
    for i in range(len(poly)):
        j = (i + 1) % len(poly)
        a, b, sa, sb = poly[i], poly[j], side[i], side[j]
        if sa >= -1e-9:
            out.append(a)
        if (sa > 1e-9 and sb < -1e-9) or (sa < -1e-9 and sb > 1e-9):
            out.append(unit(a + (b - a) * sa / (sa - sb)))
    return np.array(out)


def cells(sd):
    lune = np.array([[1, 0, 0], [0, 0, -1], [-1, 0, 0], [0, 1, 0]], float)   # counter-clockwise from outside
    out = []
    for i, s in enumerate(sd):
        poly = lune
        for j in np.argsort(((sd - s) ** 2).sum(1))[1:40]:
            poly = clip(poly, s - sd[j])
        # drop the vertices that merely repeat
        poly = np.array([v for k, v in enumerate(poly) if np.linalg.norm(v - poly[k - 1]) > 1e-6])
        out.append(poly)
    return out


# ---------------------------------------------------------------- one shard's mesh
def boundary(poly):
    """The outline resampled, corners kept. A shared edge is walked the same way from both sides."""
    pts, tag = [], []
    for i in range(len(poly)):
        a, b = poly[i], poly[(i + 1) % len(poly)]
        flat = 'section' if abs(a[2]) < 1e-7 and abs(b[2]) < 1e-7 else 'broken'
        n = max(1, int(round(np.linalg.norm(a - b) * 20.6 / SEG)))
        swap = tuple(np.round(a, 6)) > tuple(np.round(b, 6))
        lo, hi = (b, a) if swap else (a, b)
        t = np.arange(n + 1) / n
        line = unit(lo + (hi - lo) * t[:, None])
        if swap:
            line = line[::-1]
        pts += list(line[:-1])
        tag += [flat] * n
    return np.array(pts), tag


def ellipsoid_normal(d, s):
    ax = INNER + (OUTER - INNER) * np.asarray(s)[..., None]
    return unit(d / ax)


def shard(poly):
    """Vertices, normals, flags, depth, triangles: closed, outward, world space."""
    ring, tag = boundary(poly)
    n = len(ring)
    V, N, F, S, T = [], [], [], [], []

    def add(v, nn, f, s):
        base = sum(len(x) for x in V)
        V.append(v); N.append(nn); F.append(np.full(len(v), FLAG[f])); S.append(np.full(len(v), s) if np.isscalar(s) else s)
        return base

    for s, face, sign in ((1.0, 'outer', 1), (0.0, 'inner', -1)):
        edge = warp(ring, np.full(n, s), tag)
        c = unit(edge.mean(0))
        rows = [edge] + [unit(c + (edge - c) * k) for k in (0.66, 0.33)] + [c[None]]
        rows[1:3] = [r[::1] for r in rows[1:3]]
        b = [add(surface(r, np.full(len(r), s)), sign * ellipsoid_normal(r, np.full(len(r), s)), face, s) for r in rows]
        for k in range(2):
            for i in range(n):
                j = (i + 1) % n
                q = [b[k] + i, b[k] + j, b[k + 1] + j, b[k + 1] + i]
                T.extend([(q[0], q[1], q[2]), (q[0], q[2], q[3])] if sign > 0 else [(q[0], q[2], q[1]), (q[0], q[3], q[2])])
        for i in range(n):
            j = (i + 1) % n
            T.append((b[2] + i, b[2] + j, b[3]) if sign > 0 else (b[2] + j, b[2] + i, b[3]))

    # the sides, one strip per run of edges with the same tag, normals from the strip itself
    svals = np.linspace(1, 0, ROWS + 1)
    grid = np.stack([surface(warp(ring, np.full(n, s), tag), np.full(n, s)) for s in svals])     # rows, n, 3
    corner = [i for i in range(n) if tag[i] != tag[i - 1]] or [0]
    for c0, start in enumerate(corner):
        end = corner[(c0 + 1) % len(corner)]
        idx = [start]
        while True:
            idx.append((idx[-1] + 1) % n)
            if idx[-1] == end:
                break
        g = grid[:, idx]
        m = g.shape[1]
        tri, nor = [], np.zeros_like(g).reshape(-1, 3)
        flat = g.reshape(-1, 3)
        for r in range(ROWS):
            for i in range(m - 1):
                a, b, c, d = r * m + i, r * m + i + 1, (r + 1) * m + i + 1, (r + 1) * m + i
                quad = [(a, d, c), (a, c, b)] if (r + i) % 2 else [(a, d, b), (b, d, c)]
                for t in quad:
                    fn = np.cross(flat[t[1]] - flat[t[0]], flat[t[2]] - flat[t[0]])
                    for k in t:
                        nor[k] += fn
                    tri.append(t)
        if len(corner) == 1:                                  # a closed loop: weld the seam's normals
            for r in range(ROWS + 1):
                nor[r * m] = nor[r * m + m - 1] = nor[r * m] + nor[r * m + m - 1]
        base = add(flat, unit(nor + 1e-12), tag[start], np.repeat(svals, m))
        T.extend(tuple(base + k for k in t) for t in tri)
    return np.concatenate(V), np.concatenate(N), np.concatenate(F), np.concatenate(S), np.array(T)


def volume_centre(v, t):
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]
    vol = np.einsum('ij,ij->i', a, np.cross(b, c)) / 6
    return ((a + b + c) / 4 * vol[:, None]).sum(0) / vol.sum(), vol.sum()


# ---------------------------------------------------------------- the blast
def to_b(v):
    v = np.asarray(v)
    return np.stack([v[..., 0], -v[..., 2], v[..., 1]], -1)


def from_b(v):
    v = np.asarray(v)
    return np.stack([v[..., 0], v[..., 2], -v[..., 1]], -1)


def add_mesh(name, v, t):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(x) for x in v], [], [tuple(int(k) for k in x) for x in t])
    me.update()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def body(o, kind, shape, **kw):
    bpy.context.view_layer.objects.active = o
    for x in bpy.context.selected_objects:
        x.select_set(False)
    o.select_set(True)
    bpy.ops.rigidbody.object_add(type=kind)
    rb = o.rigid_body
    rb.collision_shape = shape
    for k, v in kw.items():
        setattr(rb, k, v)
    return rb


def ring_mesh(r0, r1, y0, y1, n=96):
    """A closed ring (or a disc when r0 is 0) in Blender's frame."""
    a = np.arange(n) / n * math.tau
    c = np.stack([np.cos(a), np.sin(a)], -1)
    v = np.concatenate([np.c_[c * r, np.full(n, y)] for r, y in ((r0, y1), (r1, y1), (r1, y0), (r0, y0))])
    t = []
    for k in range(4):
        for i in range(n):
            j = (i + 1) % n
            q = [k * n + i, ((k + 1) % 4) * n + i, ((k + 1) % 4) * n + j, k * n + j]
            t += [(q[0], q[1], q[2]), (q[0], q[2], q[3])]
    return v, t


def site(ground):
    """What the pieces can land on, in the station's own u, height y and depth d."""
    H, Q = LAY['HALL'], LAY['QUAY']
    n = [0]

    def block(u0, u1, y0, y1, d0, d1):
        n[0] += 1
        v = [(AXIS - u, d, y) for u in (u1, u0) for d in (d0, d1) for y in (y0, y1)]
        t = [(0, 1, 3), (0, 3, 2), (4, 6, 7), (4, 7, 5), (0, 4, 5), (0, 5, 1), (2, 3, 7), (2, 7, 6), (0, 2, 6), (0, 6, 4), (1, 5, 7), (1, 7, 3)]
        body(add_mesh('block%d' % n[0], v, t), 'PASSIVE', 'CONVEX_HULL', **ground)

    def drum(u, r, y0, y1):
        a = np.arange(28) / 28 * math.tau
        v = [(AXIS - u + r * math.cos(q), r * math.sin(q), y) for y in (y0, y1) for q in a]
        t = [(0, i, i + 1) for i in range(1, 27)] + [(28, 28 + i, 29 + i) for i in range(1, 27)]
        n[0] += 1
        body(add_mesh('drum%d' % n[0], v, t), 'PASSIVE', 'CONVEX_HULL', **ground)

    us, ds = np.arange(-60, 201, 1.5), np.r_[-3, np.arange(0, 131, 1.5)]
    # (the reactor's own floor lies four metres lower than the yard: see 'wall' and the block below it)
    level = lambda u, d: LAY['BED_Y'] + 0.4 if abs(u) < Q[1] - 0.5 else -7 if math.hypot(u - AXIS, d) < 20.6 else coast.height(u, d)
    v = [(AXIS - u, d, level(u, max(d, 0))) for d in ds for u in us]
    m = len(us)
    t = []
    for j in range(len(ds) - 1):
        for i in range(m - 1):
            a, b, c, e = j * m + i, j * m + i + 1, (j + 1) * m + i + 1, (j + 1) * m + i
            t += [(a, c, b), (a, e, c)]
    body(add_mesh('land', v, t), 'PASSIVE', 'MESH', **ground)
    for s in (1, -1):                                                        # both quays: the inlet lies between them
        a, b = sorted((s * Q[0], s * (Q[1] + 0.6)))
        block(a, b, LAY['BED_Y'], 0, -3, 62)
        a, b = sorted((s * 12.4, s * 13.9))
        block(a, b, -1, LAY['SEAWALL_TOP'], -3, 62)
    block(H['u0'] - 0.3, H['u1'] + 0.3, 0, H['y1'], -3, 23)                    # the turbine hall and its roof
    block(H['u1'] + 0.2, 50, 0, H['y1'], -3, 23)                              # nothing gets stuck in the gap between the two buildings
    block(50, 66, 0, 9.5, 38, 50)
    block(74, 88, 0, 6.4, 39, 48)
    block(19.6, 37, 0, 4.4, 24.4, 28.4)                                      # transformers
    drum(LAY['CORE']['u'], 4.75, 1.0, 21.4)                                  # inside: reactor, boiler, the two tanks
    boiler = LAY['SGU']
    drum(boiler, 4.6, 12, 32.8)

    def hull(rings):
        """Rings of points (u, y, d), one convex body: what is round on top lets a piece slide off."""
        v = [(AXIS - u, d, y) for ring in rings for u, y, d in ring]
        k = len(rings[0])
        t = [(i, (i + 1) % k, k + i) for i in range(k)]
        n[0] += 1
        body(add_mesh('hull%d' % n[0], v, t), 'PASSIVE', 'CONVEX_HULL', **ground)

    turn = np.arange(20) / 20 * math.tau
    lying = lambda u, y, r: [(u, y + r * math.sin(q), r * math.cos(q)) for q in turn]
    level_ring = lambda u, y, r: [(u + r * math.cos(q), y, r * math.sin(q)) for q in turn]
    hull([level_ring(boiler, y, r) for y, r in ((32.7, 4.6), (34.0, 4.1), (35.1, 2.6), (35.75, 0.6))])
    # the pipes as they are drawn: a piece of the roof once came to rest inside the steam pipe over the boiler
    for q in LAY['active']['pipes']:
        r = q['r'] + q['t'] + 0.05
        for (u0, y0), (u1, y1) in zip(q['pts'], q['pts'][1:]):
            if min(u0, u1) < 50 or max(u0, u1) > 92:
                continue
            if y0 == y1:
                hull([lying(u, y0, r) for u in sorted((u0, u1))])
            else:
                drum(u0, r, min(y0, y1), max(y0, y1))
    k = LAY['PRESS']['active']
    drum(k['u'], 2.4, k['y0'] - 0.3, k['y1'] + 0.3)
    k = LAY['TANK']
    block(k['u0'] - 0.3, k['u1'] + 0.3, -4, k['y1'] + 0.9, 0, k['z'] + 0.3)
    # the crane has come down with the roof and leans on the wall: src/render/extras.js has the same numbers
    t, w = 1.08, 17.6
    c, s = math.cos(t), math.sin(t)
    for d in (5.4, 8.0):
        v = [(AXIS - (80.9 + a * c - b * s), dd, 12.6 + a * s + b * c) for a in (-w, w) for dd in (d, d + 0.75) for b in (-0.9, 0.7)]
        q = [(0, 1, 3), (0, 3, 2), (4, 6, 7), (4, 7, 5), (0, 4, 5), (0, 5, 1), (2, 3, 7), (2, 7, 6), (0, 2, 6), (0, 6, 4), (1, 5, 7), (1, 7, 3)]
        n[0] += 1
        body(add_mesh('crane%d' % n[0], v, q), 'PASSIVE', 'CONVEX_HULL', **ground)


def simulate(shards, centre, volume, stays, push, frames=FRAMES, landed=None):
    global rng
    rng = np.random.default_rng(A.seed + 1)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.fps = FPS
    sc.frame_start, sc.frame_end = 1, FRAMES + 1
    sc.gravity = (0, 0, -9.81)
    bpy.ops.rigidbody.world_add()
    w = sc.rigidbody_world
    w.substeps_per_frame, w.solver_iterations, w.use_split_impulse = 16, 30, True
    w.point_cache.frame_start, w.point_cache.frame_end = 1, FRAMES + 1

    ground = dict(friction=0.9, restitution=0.05, use_margin=True, collision_margin=0.0)
    site(ground)
    body(add_mesh('wall', *ring_mesh(INNER[0], OUTER[0], -4, SPRING)), 'PASSIVE', 'MESH', **ground)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, -9))
    o = bpy.context.object
    o.scale = (44, 44, 10)
    body(o, 'PASSIVE', 'BOX', **ground)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -5.02, 40))      # nothing crosses the cut
    o = bpy.context.object
    o.scale = (400, 10, 160)
    body(o, 'PASSIVE', 'BOX', friction=0.0, restitution=0.0)

    obs = []
    launch, start = np.zeros((len(shards), 3)), np.zeros(len(shards), int)
    for i, (v, n, f, s, t) in enumerate(shards):
        o = add_mesh('s%03d' % i, to_b(v - centre[i]) * 0.9, t)          # hulls of jagged neighbours would overlap
        o.location = to_b(centre[i])
        o.rotation_mode = 'QUATERNION'
        rb = body(o, 'PASSIVE' if stays[i] else 'ACTIVE', 'CONVEX_HULL',
                  friction=0.85, restitution=0.04, use_margin=True, collision_margin=0.0)
        obs.append(o)
        if stays[i]:
            continue
        rb.mass = volume[i] * 2400
        rb.linear_damping, rb.angular_damping = 0.02, 0.12
        rb.use_deactivation, rb.deactivate_linear_velocity, rb.deactivate_angular_velocity = True, 0.35, 0.5
        crown = np.clip((centre[i][1] - 42) / 9, 0, 1)
        out = np.array([centre[i][0], 0, centre[i][2]])
        r0 = np.linalg.norm(out)
        out = out / r0 + rng.normal(size=3) * [0.18, 0, 0.18] * (1 + 2 * crown)
        out[2] = min(out[2], -0.05)
        out /= np.linalg.norm(out)
        up = rng.uniform(2.2, 3.4 + 1.4 * crown)                                 # all are down by 4 s
        lip = (up + math.sqrt(up ** 2 + 19.6 * max(0.3, centre[i][1] - 44.5))) / 9.81   # time to fall to the standing ring
        fast = max(5.5, (24 - r0) / lip) * rng.uniform(1.0, 1.5)                  # enough to clear it
        if crown > 0.45 and rng.random() < 0.28:                                  # some just drop in
            fast = rng.uniform(0.3, 2.0)
        vel = out * min(fast, 17) + [0, up, 0] + push[i]
        launch[i] = vel
        spin = rng.normal(size=3) * rng.uniform(0.5, 2.2)
        wait = int(round(np.linalg.norm(centre[i] - [0, 51, -3]) * 0.16 + rng.uniform(0, 1.4)))   # the crack runs down
        f0 = start[i] = 1 + wait
        # The first third of a second is ballistic, off the solver: pieces that still interlock would be
        # shot out by it. Bullet then takes each body's speed from its last kinematic step.
        rb.kinematic = True
        rb.keyframe_insert('kinematic', frame=f0 + FREE)
        rb.kinematic = False
        rb.keyframe_insert('kinematic', frame=f0 + FREE + 1)
        for fr in [1] + list(range(f0, f0 + FREE + 1)):
            t = max(0, fr - f0) / FPS
            o.location = to_b(centre[i] + vel * t + np.array([0, -4.905, 0]) * t * t)
            o.rotation_quaternion = Quaternion(Vector(to_b(spin)), np.linalg.norm(spin) * t)
            o.keyframe_insert('location', frame=fr)
            o.keyframe_insert('rotation_quaternion', frame=fr)
        if landed is not None:                                                   # rubble does not roll like a die
            for fr, lin, ang in ((1, 0.02, 0.12), (landed[i], 0.02, 0.12), (landed[i] + 3, 0.85, 0.97), (landed[i] + 15, 0.9995, 0.99999)):
                rb.linear_damping, rb.angular_damping = lin, ang
                rb.keyframe_insert('linear_damping', frame=fr)
                rb.keyframe_insert('angular_damping', frame=fr)
        act = o.animation_data.action
        curves = act.fcurves if hasattr(act, 'fcurves') else [c for l in act.layers for st in l.strips for b in st.channelbags for c in b.fcurves]
        for c in curves:
            for k in c.keyframe_points:
                k.interpolation = 'LINEAR' if 'kinematic' not in c.data_path else 'CONSTANT'
    P = np.zeros((FRAMES, len(shards), 3), np.float32)
    Q = np.zeros((FRAMES, len(shards), 4), np.float32)
    t = time.time()
    for fr in range(frames):
        sc.frame_set(fr + 1)
        dg = bpy.context.evaluated_depsgraph_get()
        for i, o in enumerate(obs):
            loc, rot, _ = o.evaluated_get(dg).matrix_world.decompose()
            P[fr, i] = from_b(loc)
            v = from_b(rot.axis * 1.0) if rot.angle else np.zeros(3)
            Q[fr, i] = [*(np.array(v) * math.sin(rot.angle / 2)), math.cos(rot.angle / 2)]
    print('FX dome: rigid bodies in %.0f s' % (time.time() - t), flush=True)
    for i in range(len(shards)):                        # one hemisphere, so frames can be blended
        for fr in range(1, frames):
            if Q[fr, i] @ Q[fr - 1, i] < 0:
                Q[fr, i] *= -1
    if A.work:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(os.path.abspath(A.work), 'dome.blend'))
    return P, Q, launch, start


# ---------------------------------------------------------------- main
sd = seeds()
polys = cells(sd)
shards = [shard(q) for q in polys]
cv = [volume_centre(v, t) for v, n, f, s, t in shards]
centre = np.array([c[0] for c in cv])
volume = np.array([c[1] for c in cv])
stays = np.array([q[:, 1].min() < 1e-6 for q in polys]) | (centre[:, 1] < SPRING + 4.4)      # the lowest third holds
print('FX dome: %d shards, %d stay, volume %.0f m3 (%.2f to %.1f each)' % (
    len(shards), stays.sum(), volume.sum(), volume.min(), volume.max()), flush=True)
# Pieces that still overlap when Bullet takes over are pushed apart in one step. That push is what their
# launch was missing: give it to them from the start and go again.
push = np.zeros((len(shards), 3))
for turn in range(9):
    P, Q, launch, start = simulate(shards, centre, volume, stays, push, FREE + 14)
    fix = np.zeros_like(push)
    for i in np.flatnonzero(~stays):
        k = start[i] + FREE                                     # index of the second free frame
        t = (FREE + 1) / FPS
        fix[i] = P[k, i] - (centre[i] + launch[i] * t + np.array([0, -4.905, 0]) * t * t)
    print('FX dome: worst push at release %.2f m, mean %.2f m' % (np.linalg.norm(fix, axis=1).max(), np.linalg.norm(fix, axis=1).mean()), flush=True)
    if turn < 8:
        push += fix * FPS / FREE * [1.0, 0.7, 1.0]
P, Q, launch, start = simulate(shards, centre, volume, stays, push)
hit = np.diff(P[..., 1], 2, axis=0) * FPS * FPS > 25                # the frame each shard first strikes something low
low = P[1:-1, :, 1] < 34                                             # below the standing ring: ground, roof or sea bed
low &= np.arange(1, FRAMES - 1)[:, None] > start + FREE + 4
# Inside, a piece may strike the boiler or the crane on its way down: it has landed when it falls no further.
fall = P[1:-1, :, 1] - np.minimum.accumulate(P[::-1, :, 1], axis=0)[::-1][1:-1]
low &= (fall < 1.5) | (np.hypot(P[-1, :, 0], P[-1, :, 2]) > 21.6)
landed = np.where((hit & low).any(0), (hit & low).argmax(0) + 2, FRAMES)
P, Q, launch, start = simulate(shards, centre, volume, stays, push, FRAMES, landed)

# The run ends at rest: what still creeps in the last half second is eased to a stop.
p0, q0 = P.copy(), Q.copy()
for fr in range(FRAMES - 16, FRAMES):
    w = max(0.0, (FRAMES - 1 - fr) / 16)
    for i in np.flatnonzero(landed < FRAMES - 20):
        P[fr, i] = P[fr - 1, i] + w * (p0[fr, i] - p0[fr - 1, i])
        q = Q[fr - 1, i] + w * (q0[fr, i] - q0[fr - 1, i])
        Q[fr, i] = q / np.linalg.norm(q)

nv = sum(len(s[0]) for s in shards)
pos = np.concatenate([s[0] - centre[i] for i, s in enumerate(shards)]).astype('<f4')
nor = np.zeros((nv, 4), np.int8)
nor[:, :3] = np.clip(np.round(np.concatenate([s[1] for s in shards]) * 127), -127, 127)
meta = np.zeros((nv, 4), np.uint8)
meta[:, 0] = np.concatenate([np.full(len(s[0]), i) for i, s in enumerate(shards)])
meta[:, 1] = np.concatenate([s[2] for s in shards])
meta[:, 2] = np.round(np.concatenate([s[3] for s in shards]) * 255)
at = np.cumsum([0] + [len(s[0]) for s in shards])
idx = np.concatenate([s[4] + at[i] for i, s in enumerate(shards)])
idx = idx.astype('<u2' if nv < 65536 else '<u4')

blob, layout = b'', {}
for name, arr, note in (
        ('position', pos, 'vertex, relative to the centre of its shard'),
        ('normal', nor, 'normalised signed bytes, w unused'),
        ('meta', meta, 'x shard index, y flag, z depth through the concrete (0 inner face, 255 outer face), w unused'),
        ('index', idx, 'triangles, counter-clockwise from outside'),
        ('shardPosition', P.astype('<f4'), 'frame by frame, all shards in each: centre of the shard in the world'),
        ('shardQuaternion', np.round(np.clip(Q, -1, 1) * 32767).astype('<i2'), 'same order, xyzw, normalised signed shorts')):
    blob += b'\0' * (-len(blob) % 4)
    layout[name] = dict(offset=len(blob), type=arr.dtype.name, shape=list(arr.shape), note=note)
    blob += arr.tobytes()
os.makedirs(A.out, exist_ok=True)
packed = gzip.compress(blob, 9, mtime=0)                             # the page unpacks it itself
open(os.path.join(A.out, 'dome.bin.gz'), 'wb').write(packed)
json.dump(dict(
    file='dome.bin.gz', packed='gzip', bytes=len(blob),                # bytes and offsets are of the unpacked data
    endian='little', units='m', up='y', fps=FPS, frames=FRAMES,
    shards=len(shards), vertices=nv, triangles=len(idx), flags=FLAG,
    stays=[int(i) for i in np.flatnonzero(stays)],
    transform='world = rotate(quaternion[frame][shard], position) + shardPosition[frame][shard]; frame 0 is the whole dome',
    rest='position + shardPosition[0][shard] is the point in the whole dome: use it for concrete texture coordinates',
    layout=layout), open(os.path.join(A.out, 'dome.json'), 'w', newline='\n'), indent=1)

r = np.hypot(P[-1, :, 0], P[-1, :, 2])
move = np.linalg.norm(P[-1] - P[-16], axis=1) * 2
print('FX dome: %d verts, %d tris, %.2f MB, %.2f packed' % (nv, len(idx), len(blob) / 1e6, len(packed) / 1e6))
u, d = AXIS - P[-1, :, 0], -P[-1, :, 2]
where = np.where(abs(u) < 12.4, 'sea', np.where((u > 15) & (u < 49) & (d < 23.5), 'hall', np.where(np.hypot(u - AXIS, d) < 21.6, 'inside', 'yard')))
print('FX dome: come to rest:', {k: int(((where == k) & ~stays).sum()) for k in ('sea', 'hall', 'inside', 'yard')},
      'lowest %.1f, on the hall at %s' % (P[-1, :, 1].min(), np.round(P[-1, (where == 'hall') & ~stays, 1], 1)))
print('FX dome: end: %d outside r 22, %d inside, max r %.0f, still moving (>0.3 m/s): %d, max %.1f m/s, z>0: %d' % (
    ((r > 21.6) & ~stays).sum(), ((r <= 21.6) & ~stays).sum(), r.max(), (move > 0.3).sum(), move.max(), (P[-1, :, 2] > 0).sum()), flush=True)
