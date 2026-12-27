"""Light baking. blender -b --factory-startup -P tools/blender/bake.py -- <step> <kind> [size samples]

  ready <kind>          joins the built parts, sorts faces, unwraps the light maps -> build/<kind>_ready.blend
  day|lamps|glow|fire <kind> size samples     bakes one layer -> build/bake/<kind>_<layer>_{I,L}.npy and _V.npy
  mesh <kind>           writes assets/world/<kind>.bin.gz + .json, every vertex and its baked light

Layers are irradiance without colour, so the app can mix them live: daylight
fades with the hour, the lamps go out with the power, the melt lights the room.
"""

import gzip, json, math, os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
BK = os.path.join(ROOT, 'build', 'bake')
os.makedirs(BK, exist_ok=True)
import bmesh, bpy, numpy as np
from mathutils import Matrix, Vector
from build import gpu
from kit import ALBEDO, UVN, join, mat, reset

SUN = Vector((-0.50, -0.60, 0.62)).normalized()  # towards the sun: over the viewer's left shoulder
PARTS = ['nuclear', 'shell', 'hall', 'coast']
D = json.load(open(os.path.join(ROOT, 'build', 'layout.json')))


def unify():
    seen = {}
    for m in list(bpy.data.materials):
        k = m.name.split('.')[0]
        if k in seen:
            m.user_remap(seen[k])
            bpy.data.materials.remove(m)
        else:
            seen[k] = m
    for k, m in seen.items():
        m.name = k


def always_hidden(n):
    """No camera the app allows can see a face with this normal."""
    for yaw in range(-62, 63, 31):
        for p in (-10, 0, 20, 45, 72):
            y, q = math.radians(yaw), math.radians(p)
            if n.x * math.sin(y) * math.cos(q) - n.y * math.cos(y) * math.cos(q) + n.z * math.sin(q) > 0.02:
                return False
    return True


def ready(kind):
    reset()
    L = {'I': [], 'L': [], 'V': [], 'dyn': []}
    for part in PARTS:
        with bpy.data.libraries.load(os.path.join(ROOT, 'build', f'{kind}_{part}.blend')) as (src, dst):
            dst.objects = src.objects
        for o in dst.objects:
            if not o or o.type != 'MESH':
                continue
            bpy.context.scene.collection.objects.link(o)
            nm = o.name.split('.')[0]
            if nm.startswith(('imp_', 'rotor', 'dyn_')):
                L['dyn'].append(o)
                continue
            L['V' if nm.endswith('_V') else 'L' if part == 'coast' else 'I'].append(o)
    unify()
    s = -1 if kind == 'active' else 1
    objs = {}
    for k in ('I', 'L', 'V'):
        objs[k] = join('G_' + k, L[k])
    for o in list(objs.values()) + L['dyn']:
        if s < 0:
            o.data.transform(Matrix.Diagonal((-1, 1, 1, 1)))
            o.data.flip_normals()
            o.location.x *= -1
    # what no camera can see still casts shadows, but costs neither atlas nor download
    hid = []
    for k in ('I', 'L', 'V'):
        o = objs[k]
        b = bmesh.new()
        b.from_mesh(o.data)
        f = [x for x in b.faces if always_hidden(x.normal)]
        h = b.copy()
        keep = {x.index for x in f}
        bmesh.ops.delete(h, geom=[x for x in h.faces if x.index not in keep], context='FACES')
        me = o.data.copy()
        h.to_mesh(me)
        h.free()
        q = bpy.data.objects.new('H_' + k, me)
        bpy.context.scene.collection.objects.link(q)
        hid.append(q)
        n0 = len(b.faces)
        bmesh.ops.delete(b, geom=f, context='FACES')
        b.to_mesh(o.data)
        print(k, 'faces', n0, '->', len(b.faces))
        b.free()
    for k in ('I', 'L'):
        o = objs[k]
        lm = o.data.uv_layers.new(name='LM')
        o.data.uv_layers.active = lm
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(
            angle_limit=math.radians(60),
            island_margin=0.0008 if k == 'I' else 0.0006,
            area_weight=0.2,
            correct_aspect=True,
            scale_to_bounds=False,
        )
        bpy.ops.object.mode_set(mode='OBJECT')
        lm = o.data.uv_layers['LM']
        uv = np.empty(len(lm.data) * 2, np.float32)
        lm.data.foreach_get('uv', uv)
        uv = uv.reshape(-1, 2)
        tri = [uv[list(p.loop_indices)] for p in o.data.polygons]
        used = sum(abs(np.dot(t[:, 0], np.roll(t[:, 1], 1)) - np.dot(t[:, 1], np.roll(t[:, 0], 1))) / 2 for t in tri)
        print(k, 'uv', uv.min(0), uv.max(0), 'atlas used', round(float(used), 3))
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'build', f'{kind}_ready.blend'), compress=True)


def lights(layer, kind):
    s = bpy.context.scene
    w = bpy.data.worlds.new('w')
    s.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs[1].default_value = 0
    sg = -1 if kind == 'active' else 1
    ru = D['CORE']['u']

    def lamp(p, e, size=0.5, typ='POINT', to=None, col=(1, 1, 1)):
        l = bpy.data.lights.new('l', typ)
        l.energy = e
        l.color = col
        if typ == 'POINT':
            l.shadow_soft_size = size
        else:
            l.size = size
        o = bpy.data.objects.new('l', l)
        s.collection.objects.link(o)
        o.location = p
        if to is not None:
            o.rotation_euler = Vector(to).to_track_quat('-Z', 'Y').to_euler()

    if layer == 'day':
        n = w.node_tree.nodes
        e = n.new('ShaderNodeTexEnvironment')
        e.image = bpy.data.images.load(os.path.join(ROOT, 'build', 'sky_bake.hdr'))
        w.node_tree.links.new(e.outputs[0], bg.inputs[0])
        bg.inputs[1].default_value = 1.0
        l = bpy.data.lights.new('sun', 'SUN')
        l.energy = 5.2
        l.angle = math.radians(0.8)
        l.color = (1, 0.93, 0.82)
        o = bpy.data.objects.new('sun', l)
        s.collection.objects.link(o)
        o.rotation_euler = SUN.to_track_quat('Z', 'Y').to_euler()
    if layer == 'lamps':
        o = bpy.data.objects['G_V']
        me = o.data
        li = me.materials.find('lamp')
        b = bmesh.new()
        b.from_mesh(me)
        fs = [f for f in b.faces if f.material_index == li]
        seen = set()
        k = 0
        for f in fs:
            if f in seen:
                continue
            st = [f]
            isl = []
            seen.add(f)
            while st:
                x = st.pop()
                isl.append(x)
                for e in x.edges:
                    for y in e.link_faces:
                        if y not in seen:
                            seen.add(y)
                            st.append(y)
            big = max(isl, key=lambda x: x.calc_area())
            c = sum((x.calc_center_median() for x in isl), Vector()) / len(isl)
            nrm = big.normal.copy()
            if abs(nrm.z) > 0.5:
                nrm = Vector((0, 0, -1))
            elif math.hypot(c.x - sg * D['CX'], c.y) < 22:
                nrm = Vector((sg * D['CX'] - c.x, -c.y, -4)).normalized()
            lamp(c + nrm * 0.25, 520 if abs(nrm.z) < 0.9 else 420, 0.9, 'AREA', nrm)
            k += 1
        b.free()
        print('lamps', k)
    if layer == 'glow':
        for p, e in (
            ((sg * ru, -1.2, -2.2), 1500),
            ((sg * (ru + 1.6), -0.6, -2.6), 700),
            ((sg * (ru - 1.6), -0.6, -2.6), 700),
            ((sg * ru, -1.6, 8), 900),
        ):
            lamp(p, e, 0.8)
    if layer == 'fire':
        for p, e in (((sg * 34.5, 1.2, -4.4), 700), ((sg * 38.5, 1.6, -4.8), 500), ((sg * 31, 7.5, -2.5), 260)):
            lamp(p, e, 0.6)


def bake(layer, kind, size, spp, first=True):
    if first:
        bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT, 'build', f'{kind}_ready.blend'))
    for o in [o for o in bpy.data.objects if o.type == 'LIGHT']:
        bpy.data.objects.remove(o, do_unlink=True)
    s = gpu()
    s.cycles.samples = spp
    s.cycles.max_bounces = 6
    s.cycles.diffuse_bounces = 5
    s.cycles.sample_clamp_indirect = 8
    s.cycles.use_denoising = False
    s.render.bake.use_pass_direct = s.render.bake.use_pass_indirect = True
    s.render.bake.use_pass_color = False
    s.render.bake.margin = 6
    lights(layer, kind)
    for o in bpy.data.objects:  # what comes and goes throws no shadow that stays
        if o.name.startswith('dyn_'):
            o.hide_render = True
    m = bpy.data.materials.get('glass')
    for k in ('I', 'L', 'V'):
        t = time.time()
        o = bpy.data.objects['G_' + k]
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        if k == 'V':
            a = o.data.color_attributes.get('bake') or o.data.color_attributes.new('bake', 'FLOAT_COLOR', 'CORNER')
            o.data.color_attributes.active_color = a
            s.cycles.samples = max(64, spp)
            bpy.ops.object.bake(type='DIFFUSE', target='VERTEX_COLORS')
            v = np.empty(len(a.data) * 4, np.float32)
            a.data.foreach_get('color', v)
            np.save(os.path.join(BK, f'{kind}_{layer}_V.npy'), v.reshape(-1, 4)[:, :3].astype(np.float16))
            print('V', f'{time.time() - t:.0f}s')
            continue
        if k == 'L' and layer in ('glow', 'fire'):
            continue
        [bpy.data.images.remove(i) for i in list(bpy.data.images) if i.name.startswith('bk')]
        im = bpy.data.images.new('bk', size, size, alpha=True, float_buffer=True)
        im.colorspace_settings.name = 'Non-Color'
        for mt in o.data.materials:
            n = mt.node_tree.nodes
            [n.remove(q) for q in list(n) if q.bl_idname in ('ShaderNodeTexImage', 'ShaderNodeUVMap')]
            x = n.new('ShaderNodeTexImage')
            x.image = im
            u = n.new('ShaderNodeUVMap')
            u.uv_map = 'LM'
            mt.node_tree.links.new(u.outputs[0], x.inputs[0])
            n.active = x
        o.data.uv_layers.active = o.data.uv_layers['LM']
        bpy.ops.object.bake(type='DIFFUSE', target='IMAGE_TEXTURES', margin=6)
        v = np.empty(size * size * 4, np.float32)
        im.pixels.foreach_get(v)
        np.save(os.path.join(BK, f'{kind}_{layer}_{k}.npy'), v.reshape(size, size, 4).astype(np.float16))
        print(k, f'{time.time() - t:.0f}s')


def mesh(kind):
    """Positions as int16 over the bounding box, normals int8, UVs uint16 over their own range, one draw range per material."""
    bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT, 'build', f'{kind}_ready.blend'))
    blobs = []
    off = [0]
    J = dict(kind=kind, groups=[])

    def put(a):
        a = np.ascontiguousarray(a)
        pad = (-off[0]) % 4
        if pad:
            blobs.append(b'\0' * pad)
            off[0] += pad
        o = off[0]
        b = a.tobytes()
        blobs.append(b)
        off[0] += len(b)
        return o

    names = ['G_I', 'G_L', 'G_V'] + [o.name for o in bpy.data.objects if o.name.startswith(('imp_', 'rotor', 'dyn_'))]
    for nm in names:
        o = bpy.data.objects[nm]
        me = o.data
        me.calc_loop_triangles()
        nt = len(me.loop_triangles)
        nl = len(me.loops)
        tl = np.empty(nt * 3, np.int32)
        me.loop_triangles.foreach_get('loops', tl)
        mi = np.empty(nt, np.int32)
        me.loop_triangles.foreach_get('material_index', mi)
        vi = np.empty(nl, np.int32)
        me.loops.foreach_get('vertex_index', vi)
        co = np.empty(len(me.vertices) * 3, np.float32)
        me.vertices.foreach_get('co', co)
        co = co.reshape(-1, 3)[vi]
        no = np.empty(nl * 3, np.float32)
        me.corner_normals.foreach_get('vector', no)
        no = no.reshape(-1, 3)
        uv = np.empty(nl * 2, np.float32)
        me.uv_layers[UVN].data.foreach_get('uv', uv)
        uv = uv.reshape(-1, 2)
        P = np.stack([co[:, 0], co[:, 2], -co[:, 1]], 1)
        N = np.stack([no[:, 0], no[:, 2], -no[:, 1]], 1)
        lo, hi = P.min(0), P.max(0)
        q = np.round((P - lo) / np.maximum(hi - lo, 1e-6) * 65535).astype(np.uint16)
        ulo = uv.min(0)
        usz = np.maximum(uv.max(0) - ulo, 1e-6)
        cols = [
            q,
            np.round(N * 127).astype(np.int8).view(np.uint8).astype(np.uint16),
            np.round((uv - ulo) / usz * 65535).astype(np.uint16),
        ]
        lay = ['pos', 'nor', 'uv']
        if nm in ('G_I', 'G_L'):
            l = np.empty(nl * 2, np.float32)
            me.uv_layers['LM'].data.foreach_get('uv', l)
            cols.append(np.round(np.clip(l.reshape(-1, 2), 0, 1) * 65535).astype(np.uint16))
            lay.append('lm')
        if nm == 'G_V':
            day = np.load(os.path.join(BK, f'{kind}_day_V.npy')).astype(np.float32)
            aux = np.stack(
                [np.load(os.path.join(BK, f'{kind}_{k}_V.npy')).astype(np.float32).mean(1) for k in ('lamps', 'glow', 'fire')], 1
            )
            enc = lambda x: np.round(np.sqrt(np.clip(x / 3, 0, 1)) * 255).astype(np.uint16)
            cols += [enc(day), enc(aux)]
            lay += ['day', 'aux']
        row = np.concatenate(cols, 1)
        g = dict(
            name=nm,
            lo=lo.tolist(),
            hi=hi.tolist(),
            uvw=[*ulo.tolist(), *usz.tolist()],
            origin=[o.location.x, o.location.z, -o.location.y],
            draws=[],
        )
        order = np.argsort(mi, kind='stable')
        tl = tl.reshape(-1, 3)[order]
        mi = mi[order]
        used = tl.reshape(-1)
        uniq, inv = np.unique(row[used], axis=0, return_inverse=True)
        idx = inv.reshape(-1).astype(np.uint32)
        # number the vertices in the order they are first used: better for the cache and for gzip
        first = np.full(len(uniq), len(idx), np.int64)
        np.minimum.at(first, idx, np.arange(len(idx)))
        rank = np.argsort(first, kind='stable')
        new = np.empty_like(rank)
        new[rank] = np.arange(len(rank))
        uniq = uniq[rank]
        idx = new[idx].astype(np.uint32)
        c = 0
        g['n'] = len(uniq)
        g['index'] = [put(idx), len(idx)]
        for k, a in zip(lay, cols):
            w = a.shape[1]
            x = uniq[:, c : c + w]
            c += w
            if k in ('nor', 'day', 'aux'):
                x = np.concatenate([x, np.zeros((len(x), 1), x.dtype)], 1).astype(np.uint8)
            if k == 'pos':
                x = np.concatenate([x, np.zeros((len(x), 1), x.dtype)], 1)
            g[k] = put(x)
        for m in np.unique(mi):
            r = np.nonzero(mi == m)[0]
            g['draws'].append([me.materials[int(m)].name, int(r[0]) * 3, len(r) * 3])
        J['groups'].append(g)
        print(nm, nt, 'tris', len(uniq), 'verts')
    out = os.path.join(ROOT, 'assets', 'world')
    os.makedirs(out, exist_ok=True)
    z = gzip.compress(b''.join(blobs), 9, mtime=0)
    open(os.path.join(out, f'{kind}.bin.gz'), 'wb').write(z)
    json.dump(J, open(os.path.join(out, f'{kind}.json'), 'w'))
    print('MESH', kind, len(z) // 1024, 'KB')


if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1 :]
    t = time.time()
    if a[0] == 'ready':
        ready(a[1])
    elif a[0] == 'mesh':
        mesh(a[1])
    elif a[0] == 'all':  # one process for every layer: Blender and OptiX start once
        for i, l in enumerate(a[2].split(',')):
            n, q, r = l.split(':')
            u = time.time()
            bake(n, a[1], int(q), int(r), i == 0)
            print('LAYER', n, f'{time.time() - u:.0f}s')
    else:
        bake(a[0], a[1], int(a[2]), int(a[3]))
    print('DONE', *a, f'{time.time() - t:.0f}s')
