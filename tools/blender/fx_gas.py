# Simulates one gas effect with Mantaflow and renders it with Cycles.
#
#   blender -b --factory-startup -t 14 -P tools/blender/fx_gas.py -- <steam|smoke|blast|fire>
#       --work <dir> [--stage sim|render|all] [--res 128] [--frames 1-64 | 10,20] [--px 512] [--spp 96]
#
# sim     bakes the gas into <dir>/<name>/cache and saves <dir>/<name>/scene.blend
# render  writes one <dir>/<name>/px/f####.npy per frame: float16 [H, W, 5]
#         0 key light from the upper left   1 key light from the upper right
#         2 sky fill                        3 self emission      4 opacity
#         (0..3 are premultiplied by opacity, linear, row 0 at the top)
# tools/blender/fx_pack.py turns those frames into the atlas.
#
# The loops are periodic by construction: every emitter moves and breathes on sines whose
# periods divide the loop, and a plume forgets its past once it has blown out of the box,
# so after a warm-up the gas repeats itself and the packer only has to hide a small residue.
import bpy, sys, os, math, argparse, time, random
import numpy as np

LOOP = 64

FX = {
    # box: width, depth, height of the domain. res: cells along the height, twice that where noise > 0
    # view: width of the picture. (Mantaflow's noise tears a narrow source apart, so the plumes take their detail from the grid)
    'steam': dict(
        box=(3.0, 2.4, 4.0), view=1.8, res=136, noise=0.0, warm=112, tail=19,
        alpha=0.0, beta=2.4, vorticity=0.28, dissolve=50, cfl=3.0, time_scale=1.1,
        emit=dict(kind='SMOKE', r=0.11, n=6, spread=0.07, wob=0.05, rise=2.2, side=0.9, temp=1.0, density=1.0),
        shade=dict(k=240.0, cut=0.06, cut_top=0.25, melt=(0.36, 1.06, 0.06), albedo=0.985, g=0.1), bounces=10),
    'smoke': dict(
        box=(3.0, 2.4, 4.0), view=2.2, res=136, noise=0.0, warm=112, tail=24,
        alpha=0.0, beta=2.2, vorticity=0.38, dissolve=95, cfl=3.0, time_scale=1.0,
        emit=dict(kind='SMOKE', r=0.17, n=8, spread=0.13, wob=0.07, rise=2.0, side=0.8, temp=1.0, density=1.0),
        shade=dict(k=320.0, cut=0.05, cut_top=0.3, melt=(0.42, 1.08, 0.16), albedo=0.88, g=0.0), bounces=8),
    'fire': dict(
        box=(3.4, 2.2, 3.4), view=2.8, res=112, noise=0.5, warm=48, tail=18, spp=48,
        alpha=0.0, beta=2.6, vorticity=0.25, dissolve=20, cfl=3.0, time_scale=1.1,
        emit=dict(kind='BOTH', r=0.14, n=10, spread=0.56, wob=0.09, rise=0.8, side=1.1, temp=1.0, density=0.05, fuel=0.75),
        burn=dict(rate=0.95, smoke=0.30, vort=1.0, ignition=1.5, tmax=2.6),
        shade=dict(k=16.0, cut=0.0, melt=(0.55, 1.0, 0.08), albedo=0.55, g=0.0, emit=60.0, kf=16.0), bounces=4),
    'blast': dict(
        box=(5.0, 5.0, 5.0), res=112, noise=1.0, warm=2, tail=0,
        alpha=0.0, beta=2.4, vorticity=0.35, dissolve=110, cfl=3.0, time_scale=0.8,
        emit=dict(kind='BLAST', r=0.30, temp=1.0, density=1.0, fuel=2.2, speed=1.5),
        burn=dict(rate=0.55, smoke=1.5, vort=0.8, ignition=1.4, tmax=2.8),
        shade=dict(k=80.0, cut=0.0, fade=(41, 72, 0.12), albedo=0.86, g=0.0, emit=90.0, kf=30.0), bounces=8),
}


def args():
    argv = sys.argv[sys.argv.index('--') + 1:]
    p = argparse.ArgumentParser()
    p.add_argument('name', choices=list(FX))
    p.add_argument('--work', required=True)
    p.add_argument('--stage', default='all')
    p.add_argument('--res', type=int, default=0)
    p.add_argument('--frames', default='')
    p.add_argument('--px', type=int, default=512)
    p.add_argument('--spp', type=int, default=0, help='samples; 96, or what the effect asks for')
    p.add_argument('--px-dir', default='px')
    p.add_argument('--end', type=int, default=0)
    p.add_argument('--set', action='append', default=[], help='override, for tuning: beta=2 emit.r=0.2')
    return p.parse_args(argv)


def frame_list(cfg, spec):
    """Simulation frames to render. A loop needs its own period and the tail that cross-fades into it."""
    if spec:
        out = []
        for part in spec.split(','):
            a, _, b = part.partition('-')
            out += range(int(a), int(b or a) + 1)
        return out
    first = cfg['warm'] + 1
    return list(range(first, first + LOOP + cfg['tail']))


# --------------------------------------------------------------------------- simulation
def flow(ob, kind, density, temp, fuel=0.0, behaviour='INFLOW'):
    m = ob.modifiers.new('Fluid', 'FLUID')
    m.fluid_type = 'FLOW'
    f = m.flow_settings
    f.flow_type, f.flow_behavior, f.flow_source = kind, behaviour, 'MESH'
    f.density, f.temperature, f.fuel_amount = density, temp, fuel
    f.use_initial_velocity = True
    f.velocity_factor = 0.0
    f.surface_distance = 0.6
    f.volume_density = 1.0
    f.subframes = 2
    return f


def ball(name, r, at, seg=24):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=r, location=at)
    o = bpy.context.object
    o.name = name
    o.hide_render = True
    return o


def sines(rng, n, amp, kmax):
    """A periodic signal: a few harmonics of the loop with random phases."""
    parts = [(rng.randint(1, kmax), rng.uniform(0, math.tau), rng.uniform(0.5, 1.0)) for _ in range(n)]
    norm = sum(p[2] for p in parts)
    return lambda f: amp * sum(a * math.sin(math.tau * k * f / LOOP + ph) for k, ph, a in parts) / norm


def key(target, path, frame, index=-1):
    target.keyframe_insert(path, frame=frame, index=index)


def periodic_emitters(cfg, last):
    e = cfg['emit']
    rng = random.Random(7)
    floor = cfg['box'][2] * 0.045
    fire = e['kind'] == 'BOTH'
    n = e['n']
    for i in range(n):
        if fire:
            u = (i + 0.5) / n * 2 - 1
            base = (u * e['spread'], rng.uniform(-0.28, 0.28), floor)
            r = e['r'] * rng.uniform(0.65, 1.0) * (1.15 - 0.45 * abs(u))
        elif i == 0:
            base, r = (0, 0, floor), e['r']
        else:
            a = i / (n - 1) * math.tau + rng.uniform(-0.3, 0.3)
            base = (e['spread'] * math.cos(a), e['spread'] * math.sin(a), floor)
            r = e['r'] * rng.uniform(0.45, 0.7)
        o = ball('emit%d' % i, r, base, 20)
        o.scale.z = 0.5
        f = flow(o, e['kind'], e['density'], e['temp'], e.get('fuel', 0.0))
        x, y = sines(rng, 3, e['wob'], 4), sines(rng, 3, e['wob'], 4)
        vx, vy = sines(rng, 3, e['side'], 5), sines(rng, 3, e['side'], 5)
        vz = sines(rng, 3, 0.75, 6)
        fuel = sines(rng, 3, 0.7, 6)
        for fr in range(0, last + 2):
            o.location = (base[0] + x(fr), base[1] + y(fr), base[2])
            key(o, 'location', fr)
            f.velocity_coord = (vx(fr), vy(fr), e['rise'] * (1.0 + vz(fr)))
            key(f, 'velocity_coord', fr)
            if fire:
                f.fuel_amount = e['fuel'] * max(0.0, 1.0 + fuel(fr))
                key(f, 'fuel_amount', fr)


def blast_emitters(cfg, last):
    """Hydrogen under a roof: a flat burning charge that jumps upward, jets that tear out through the
    weak places, and a ring of dust thrown sideways off the roof edge."""
    e = cfg['emit']
    rng = random.Random(11)
    floor = cfg['box'][2] * 0.07

    def burst(o, f, vel, t0, t1, fuel, dens):
        for fr in range(0, last + 2):
            on = t0 <= fr <= t1
            k = max(0.0, 1.0 - (fr - t0) / max(1, t1 - t0 + 1)) if on else 0.0
            f.use_inflow = on
            key(f, 'use_inflow', fr)
            f.velocity_coord = tuple(v * e['speed'] * (0.35 + 0.65 * k) for v in vel)
            key(f, 'velocity_coord', fr)
            f.fuel_amount = fuel * k
            key(f, 'fuel_amount', fr)
            f.density = dens
            key(f, 'density', fr)

    core = ball('core', e['r'], (0, 0, floor), 24)
    core.scale = (1.1, 1.1, 0.75)
    burst(core, flow(core, 'BOTH', 1.0, 1.0, e['fuel']), (0, 0, 9.0), 1, 7, e['fuel'], 0.8)
    for i in range(9):
        a = i / 9 * math.tau + rng.uniform(-0.3, 0.3)
        out = rng.uniform(1.2, 3.6)
        up = rng.uniform(4.0, 9.0)
        at = (0.34 * math.cos(a), 0.34 * math.sin(a), floor)
        o = ball('jet%d' % i, rng.uniform(0.08, 0.15), at, 16)
        burst(o, flow(o, 'BOTH', 1.0, 1.0, 1.0), (out * math.cos(a), out * math.sin(a), up),
              1, rng.randint(4, 9), 1.3, 1.0)
    for i in range(12):
        a = i / 12 * math.tau + rng.uniform(-0.2, 0.2)
        s = rng.uniform(2.5, 4.6)
        at = (0.46 * math.cos(a), 0.46 * math.sin(a), floor * 0.8)
        o = ball('dust%d' % i, rng.uniform(0.09, 0.16), at, 16)
        burst(o, flow(o, 'SMOKE', 1.0, 0.15), (s * math.cos(a), s * math.sin(a), rng.uniform(0.4, 1.6)),
              2, rng.randint(9, 16), 0.0, 0.8)


def simulate(name, cfg, a, root):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    last = a.end or (cfg['warm'] + LOOP + cfg['tail'])
    sc.frame_start, sc.frame_end = 1, last
    sc.render.fps = 24
    w, d, h = cfg['box']
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, h / 2))
    dom = bpy.context.object
    dom.name = 'gas'
    dom.scale = (w, d, h)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    m = dom.modifiers.new('Fluid', 'FLUID')
    m.fluid_type = 'DOMAIN'
    s = m.domain_settings
    s.domain_type = 'GAS'
    s.resolution_max = a.res or cfg['res']
    s.time_scale, s.cfl_condition = cfg['time_scale'], cfg['cfl']
    s.timesteps_min, s.timesteps_max = 1, 4
    s.alpha, s.beta, s.vorticity = cfg['alpha'], cfg['beta'], cfg['vorticity']
    if cfg['dissolve']:
        s.use_dissolve_smoke, s.use_dissolve_smoke_log, s.dissolve_speed = True, True, cfg['dissolve']
    if 'burn' in cfg:
        b = cfg['burn']
        s.burning_rate, s.flame_smoke, s.flame_vorticity = b['rate'], b['smoke'], b['vort']
        s.flame_ignition, s.flame_max_temp = b['ignition'], b['tmax']
    s.use_noise = cfg['noise'] > 0
    if cfg['noise']:
        s.noise_scale, s.noise_strength, s.noise_pos_scale, s.noise_time_anim = 2, cfg['noise'], cfg['noise_pos'], 0.0
    s.use_adaptive_domain = False
    s.cache_type = 'ALL'
    s.cache_data_format = s.cache_noise_format = 'OPENVDB'
    s.cache_frame_start, s.cache_frame_end = 1, last
    s.cache_directory = os.path.join(root, 'cache')
    (blast_emitters if name == 'blast' else periodic_emitters)(cfg, last)
    blend = os.path.join(root, 'scene.blend')
    bpy.ops.wm.save_as_mainfile(filepath=blend)
    t = time.time()
    dom = bpy.data.objects['gas']
    with bpy.context.temp_override(object=dom, active_object=dom, selected_objects=[dom], scene=bpy.context.scene):
        bpy.ops.fluid.bake_all()
    print('FX sim %s res %d: %d frames in %.0f s' % (name, s.resolution_max, last, time.time() - t), flush=True)
    bpy.ops.wm.save_as_mainfile(filepath=blend)


# --------------------------------------------------------------------------- render
def gas_material(cfg, suffix):
    sh, w, h = cfg['shade'], cfg.get('view', cfg['box'][0]), cfg['box'][2]
    mat = bpy.data.materials.new('gas')
    mat.use_nodes = True
    mat.cycles.volume_interpolation = 'CUBIC'
    t = mat.node_tree
    t.nodes.clear()

    def node(kind, *ins, **props):
        n = t.nodes.new('ShaderNode' + kind)
        for key_, v in props.items():
            setattr(n, key_, v)
        for i, v in enumerate(ins):
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            elif v is not None:
                t.links.new(v, n.inputs[i])
        return n

    def calc(op, x, y, clamp=False):
        return node('Math', x, y, operation=op, use_clamp=clamp).outputs[0]

    where = node('NewGeometry').outputs['Position']
    x, _, z = node('SeparateXYZ', where).outputs
    # The thinnest haze is dropped, so the billows have an edge; less of it higher up, where the gas has thinned.
    cut = node('MapRange', z, 0.0, h, sh['cut'], sh['cut'] * sh.get('cut_top', 1.0)).outputs[0]
    k = float(sh['k'])
    if 'melt' in sh:
        # The plume comes apart before the top of the picture: eaten away from its thin places, under a
        # ragged dome instead of a line.
        lo, hi, bite = sh['melt']
        bow = calc('MULTIPLY', calc('POWER', calc('ABSOLUTE', calc('DIVIDE', x, w / 2), 0.0), 2.0), 0.16)
        rag = node('TexNoise', where, None, 1.6, 2.0)
        rag = calc('MULTIPLY', calc('SUBTRACT', rag.outputs[0], 0.5), 0.45)
        q = calc('ADD', calc('ADD', calc('DIVIDE', z, h), bow), rag)
        gone = node('MapRange', q, lo, hi, 0.0, 1.0, interpolation_type='SMOOTHSTEP').outputs[0]
        cut = calc('ADD', cut, calc('MULTIPLY', gone, bite))
        k = calc('MULTIPLY', calc('POWER', calc('SUBTRACT', 1.0, gone), 4.0), k)
    if 'fade' in sh:
        # A one shot thins out as it ends, its thin places first; render() sets the age of each frame.
        age = node('Value', name='age').outputs[0]
        cut = calc('ADD', cut, calc('MULTIPLY', age, sh['fade'][2]))
        k = calc('MULTIPLY', calc('POWER', calc('SUBTRACT', 1.0, age), 3.0), k)
    density = node('Attribute', attribute_name='density' + suffix).outputs['Fac']
    thick = calc('MULTIPLY', calc('SUBTRACT', density, cut, clamp=True), k)

    vol = node('VolumePrincipled')
    vol.inputs['Color'].default_value = (sh['albedo'],) * 3 + (1,)
    vol.inputs['Anisotropy'].default_value = sh['g']
    vol.inputs['Density Attribute'].default_value = ''
    vol.inputs['Temperature Attribute'].default_value = ''
    vol.inputs['Blackbody Intensity'].default_value = 0
    if 'emit' in sh:
        # A flame is opaque to itself and brightest where it is hottest, so its folds read.
        flame = node('Attribute', attribute_name='flame' + suffix).outputs['Fac']
        vol.inputs['Emission Color'].default_value = (1, 1, 1, 1)
        t.links.new(calc('MULTIPLY', calc('POWER', flame, 2.2), sh['emit']), vol.inputs['Emission Strength'])
        thick = calc('ADD', thick, calc('MULTIPLY', flame, sh['kf']))
    t.links.new(thick, vol.inputs['Density'])
    t.links.new(vol.outputs[0], node('OutputMaterial').inputs['Volume'])
    return mat


def setup_render(cfg, a):
    sc = bpy.context.scene
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'OPTIX'
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == 'OPTIX'
    sc.render.engine = 'CYCLES'
    c = sc.cycles
    c.device = 'GPU'
    c.samples, c.use_adaptive_sampling, c.use_denoising = a.spp or cfg.get('spp', 96), False, False
    c.max_bounces = c.volume_bounces = cfg['bounces']
    c.volume_biased = True
    c.volume_step_rate = 1.0
    c.volume_max_steps = 512
    c.sample_clamp_indirect = 8.0
    sc.render.use_persistent_data = True
    sc.render.film_transparent = True
    sc.view_settings.view_transform = 'Standard'
    w, h = cfg.get('view', cfg['box'][0]), cfg['box'][2]
    sc.render.resolution_percentage = 100
    sc.render.resolution_y = a.px
    sc.render.resolution_x = int(round(a.px * w / h / 2)) * 2
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam)
    cam.data.type = 'ORTHO'
    cam.data.sensor_fit = 'VERTICAL'
    cam.data.ortho_scale = h
    cam.location = (0, -20, h / 2)
    cam.rotation_euler = (math.pi / 2, 0, 0)
    sc.camera = cam
    vl = sc.view_layers[0]
    for g in 'LRFE':
        vl.lightgroups.add(name=g)
    from mathutils import Vector
    for g, x in (('L', -1), ('R', 1)):
        li = bpy.data.lights.new('key' + g, 'SUN')
        li.energy, li.angle = 3.0, math.radians(6)
        o = bpy.data.objects.new('key' + g, li)
        sc.collection.objects.link(o)
        o.rotation_euler = Vector((-x * 0.80, 0.26, -0.66)).to_track_quat('-Z', 'Y').to_euler()
        o.lightgroup = g
    world = bpy.data.worlds.new('sky')
    sc.world = world
    world.use_nodes = True
    bg = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs[0].default_value = (1, 1, 1, 1)
    bg.inputs[1].default_value = 1.0
    world.lightgroup = 'F'
    # the baked grids are read straight from the cache, so a bake that was cut short still renders
    gas = bpy.data.volumes.new('gas')
    o = bpy.data.objects.new('gas', gas)
    sc.collection.objects.link(o)
    o.location = (-cfg['box'][0] / 2, -cfg['box'][1] / 2, 0)
    o.lightgroup = 'E'
    gas.materials.append(gas_material(cfg, '_noise' if cfg['noise'] else ''))
    im = sc.render.image_settings
    im.media_type = 'MULTI_LAYER_IMAGE'
    im.file_format = 'OPEN_EXR_MULTILAYER'
    im.color_depth = '16'
    im.exr_codec = 'ZIP'


def exr_to_npy(path, out):
    import OpenImageIO as oiio
    buf = oiio.ImageInput.open(path)
    names, px, part = [], [], 0
    while buf.seek_subimage(part, 0):   # one part per pass
        spec = buf.spec()
        names += list(spec.channelnames)
        px.append(buf.read_image(part, 0, 0, spec.nchannels, 'float').reshape(spec.height, spec.width, -1))
        part += 1
    buf.close()
    px = np.concatenate(px, -1)

    def pick(tag, ch):
        for i, n in enumerate(names):
            if tag in n and n.endswith('.' + ch):
                return px[..., i]
        raise KeyError((tag, ch, names))
    lay = [(pick('Combined_' + g, 'R') + pick('Combined_' + g, 'G') + pick('Combined_' + g, 'B')) / 3 for g in 'LRFE']
    alpha = next(px[..., i] for i, n in enumerate(names) if n.endswith('Combined.A'))
    np.save(out, np.stack(lay + [alpha], -1).astype(np.float16))


def render(name, cfg, a, root):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    setup_render(cfg, a)
    sc = bpy.context.scene
    gas = bpy.data.volumes['gas']
    kind = 'noise' if cfg['noise'] else 'data'
    px = os.path.join(root, a.px_dir)
    os.makedirs(px, exist_ok=True)
    t = time.time()
    fr = frame_list(cfg, a.frames)
    for f in fr:
        grid = os.path.join(root, 'cache', kind, 'fluid_%s_%04d.vdb' % (kind, f))
        if not os.path.exists(grid):
            print('FX no frame %d' % f, flush=True)
            continue
        gas.filepath = grid
        gas.grids.load()
        if 'fade' in cfg['shade']:
            start, end, _ = cfg['shade']['fade']
            age = gas.materials[0].node_tree.nodes['age'].outputs[0]
            age.default_value = min(1.0, max(0.0, (f - start) / (end - start)))
        bpy.context.view_layer.update()
        tmp = os.path.join(root, 'tmp_%d.exr' % os.getpid())
        sc.render.filepath = tmp
        bpy.ops.render.render(write_still=True)
        exr_to_npy(tmp, os.path.join(px, 'f%04d.npy' % f))
        os.remove(tmp)
    print('FX render %s: %d frames in %.0f s' % (name, len(fr), time.time() - t), flush=True)


a = args()
cfg = dict(dict(noise=1.0, noise_pos=2.0), **FX[a.name])
for kv in a.set:
    path, v = kv.split('=')
    *head, leaf = path.split('.')
    at = cfg
    for h in head:
        at = at[h]
    at[leaf] = type(at[leaf])(float(v)) if not isinstance(at[leaf], str) else v
root = os.path.join(os.path.abspath(a.work), a.name)
os.makedirs(root, exist_ok=True)
os.chdir(os.path.abspath(a.work))           # Mantaflow leaves waveletNoiseTile.bin wherever it runs
if a.stage in ('sim', 'all'):
    simulate(a.name, cfg, a, root)
if a.stage in ('render', 'all'):
    render(a.name, cfg, a, root)
