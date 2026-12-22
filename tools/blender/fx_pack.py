# Packs the frames of tools/blender/fx_gas.py into an 8x8 flipbook and writes its line of the manifest.
#
#   py -3 tools/blender/fx_pack.py <steam|smoke|blast|fire> --work <dir> --out assets/fx [--preview <dir>]
#
# R  brightness under a key light from the upper left      (linear light, stored sRGB-encoded)
# G  brightness under a key light from the upper right     (same)
# B  heat: self emission, 0 cold to 1 hottest              (same)
# A  opacity, straight; the colour is carried on under the transparent pixels
import argparse, glob, json, os, re, sys
import cv2
import numpy as np
from PIL import Image

N, CELL = 8, 256
FX = {
    # fill: share of the sky light mixed in both keys so a shaded side is never black
    # edge: soft window at the cell border (left/right, top, bottom), fractions of the cell
    'steam': dict(loop=True, fps=16, fill=0.10, edge=(0.07, 0.07, 0.035), tall=32),
    'smoke': dict(loop=True, fps=14, fill=0.08, edge=(0.07, 0.07, 0.035), tall=40),
    'fire':  dict(loop=True, fps=24, fill=0.05, edge=(0.07, 0.07, 0.035), tall=10, heat=0.92, quality=81),
    'blast': dict(loop=False, fps=17, fill=0.08, edge=(0.06, 0.10, 0.045), tall=110, heat=0.95, out=12),
}
ANCHOR_Y = {'steam': 0.045, 'smoke': 0.045, 'fire': 0.045, 'blast': 0.07}

ap = argparse.ArgumentParser()
ap.add_argument('name', choices=list(FX))
ap.add_argument('--work', required=True)
ap.add_argument('--out', required=True)
ap.add_argument('--preview', default='')
ap.add_argument('--quality', type=int, default=0, help='WebP quality; 85, or what the effect asks for')
ap.add_argument('--alpha-quality', type=int, default=0, help='the same for alpha; 90')
a = ap.parse_args()
cfg = FX[a.name]


def smooth(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - 0.055)


def unsrgb(x):
    return np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4)


# ------------------------------------------------------------------ frames, premultiplied, 256 px
files = sorted(glob.glob(os.path.join(a.work, a.name, 'px', 'f*.npy')))
if len(files) < N * N:
    sys.exit('only %d frames in %s' % (len(files), a.work))
src = np.stack([np.load(f).astype(np.float32) for f in files])
aspect = src.shape[2] / src.shape[1]
small = np.stack([np.dstack([cv2.resize(f[..., k], (CELL, CELL), interpolation=cv2.INTER_AREA) for k in range(5)]) for f in src])
total = N * N
tail = len(small) - total
seq = small[:total].copy()
if cfg['loop']:
    for i in range(tail):                      # the run goes on past the loop and melts into its start
        w = smooth((i + 0.5) / tail)
        m = small[i] * w + small[total + i] * (1 - w)
        # two unlike billows averaged are flatter than either: give the light and shade its contrast back
        al = np.maximum(m[..., 4], 1e-3)
        for k in range(3):
            c = m[..., k] / al
            soft = cv2.GaussianBlur(m[..., k], (0, 0), 6) / np.maximum(cv2.GaussianBlur(m[..., 4], (0, 0), 6), 1e-3)
            m[..., k] = np.maximum(soft + (c - soft) / np.sqrt(w * w + (1 - w) ** 2), 0) * m[..., 4]
        seq[i] = m

yy, xx = (np.arange(CELL) + 0.5) / CELL, (np.arange(CELL) + 0.5) / CELL
side, top, bottom = cfg['edge']
win = smooth(np.minimum(xx, 1 - xx) / side - 0.12)[None, :] * smooth(yy / top - 0.12)[:, None]
if bottom:
    win = win * smooth((1 - yy) / bottom - 0.05)[:, None]
seq *= win[None, ..., None]
if cfg.get('out'):                             # a one shot ends on nothing
    k = np.arange(total)
    seq *= (1 - smooth((k - (total - 1 - cfg['out'])) / cfg['out']))[:, None, None, None]

L, R, F, E, A = [seq[..., k] for k in range(5)]
key = [L + cfg['fill'] * F, R + cfg['fill'] * F]
solid = A > 0.4
scale = 0.96 / np.percentile(np.concatenate([(k / np.maximum(A, 1e-3))[solid] for k in key]), 99.7)
key = [k * scale for k in key]

heat = np.zeros_like(A)
if 'heat' in cfg:
    # heat: where the hottest percent of the flame lands on the ramp
    hot = np.percentile((E / np.maximum(A, 1e-3))[(E > 0.02 * E.max()) & (A > 0.3)], 99)
    heat = 1 - np.exp(-np.maximum(E, 0) / hot * -np.log(1 - cfg['heat']))
    A = 1 - (1 - A) * (1 - 0.75 * heat)        # a flame hides what is behind it

prem = np.stack([key[0], key[1], heat], -1)


def carry(rgb, al):
    """Straight colour everywhere: where there is no gas, the colour of the nearest gas."""
    out = rgb / np.maximum(al, 1e-4)[..., None]
    trust = smooth(al[..., None] / np.array([0.03, 0.03, 0.35], np.float32))      # a flame is hot to its very edge
    fill, got = np.zeros_like(rgb), np.zeros(al.shape + (1,), np.float32)
    for s in (1.5, 4, 10, 25, 60):
        c = cv2.GaussianBlur(rgb, (0, 0), s)
        w = cv2.GaussianBlur(al, (0, 0), s)[..., None]
        ok = np.clip(w / 0.004, 0, 1) * (1 - got)
        fill += ok * c / np.maximum(w, 1e-6)
        got += ok
    fill = np.where(got > 1e-3, fill / np.maximum(got, 1e-3), 0)
    return out * trust + fill * (1 - trust)


cells = np.zeros((total, CELL, CELL, 4), np.float32)
for i in range(total):
    cells[i, ..., :3] = srgb(np.clip(carry(prem[i], A[i]), 0, 1))
    cells[i, ..., 3] = np.clip(A[i], 0, 1)
if 'heat' not in cfg:
    cells[..., 2] = 0
rng = np.random.default_rng(1)
dither = rng.random((total, CELL, CELL, 1)) - 0.5
q = np.clip(cells * 255 + dither * np.array([0.6, 0.6, 0.0, 0.0]) + 0.5, 0, 255).astype(np.uint8)
q[..., 3][cells[..., 3] < 0.002] = 0
atlas = q.reshape(N, N, CELL, CELL, 4).transpose(0, 2, 1, 3, 4).reshape(N * CELL, N * CELL, 4)
os.makedirs(a.out, exist_ok=True)
path = os.path.join(a.out, a.name + '.webp')
Image.fromarray(atlas, 'RGBA').save(path, 'WEBP', quality=a.quality or cfg.get('quality', 85), alpha_quality=a.alpha_quality or cfg.get('alpha_quality', 90), method=6,
                                    exact=True, use_sharp_yuv=True)
mb = os.path.getsize(path) / 1e6

mpath = os.path.join(a.out, 'fx.json')
man = json.load(open(mpath)) if os.path.exists(mpath) else {}
man['_about'] = (
    'Flipbooks of Mantaflow gas rendered in Cycles. Frame 0 is the top left cell, then row by row. '
    'R brightness under a key light from the upper left, G from the upper right, B heat (0 cold, 1 hottest), A straight opacity. '
    'Load without premultiplying and as sRGB (the three colours are stored sRGB-encoded linear values, alpha is linear). '
    'colour = (R * left + G * right + 0.5 * (R + G) * sky) * (1 - B) * tint + ramp(B); blend it with A. Blend neighbouring frames. '
    'aspect: width over height of the picture in a cell. anchor: the source in the cell, from its left and bottom edges. '
    'size: a natural width and height of the cell in metres. '
    'glow: the light each frame gives off, 0 to 1, for a lamp or a bloom that follows it.')
man[a.name] = dict(file=a.name + '.webp', cols=N, rows=N, frames=total, fps=cfg['fps'], loop=cfg['loop'],
                   aspect=round(aspect, 4), anchor=[0.5, ANCHOR_Y[a.name]], size=[round(cfg['tall'] * aspect, 1), cfg['tall']], heat='heat' in cfg)
if 'heat' in cfg:
    glow = (heat * np.maximum(heat, 0)).mean((1, 2))
    man[a.name]['glow'] = [round(float(g), 3) for g in glow / glow.max()]
text = json.dumps(man, indent=1)
text = re.sub(r'\[[^\[\]{}]*\]', lambda m: ' '.join(m.group().split()).replace('[ ', '[').replace(' ]', ']'), text)
open(mpath + '.tmp', 'w', newline='\n').write(text + '\n')
os.replace(mpath + '.tmp', mpath)

# ------------------------------------------------------------------ measures, on the file as it will be read
back = np.asarray(Image.open(path).convert('RGBA')).astype(np.float32) / 255
bc = back.reshape(N, CELL, N, CELL, 4).transpose(0, 2, 1, 3, 4).reshape(total, CELL, CELL, 4)
pm = bc[..., :3] * bc[..., 3:]
step = np.abs(np.diff(pm, axis=0)).mean((1, 2, 3))
al = bc[..., 3]
border = max(al[:, 0].max(), al[:, :, 0].max(), al[:, :, -1].max())
print('FX pack %s: %.2f MB, aspect %.3f, tail %d' % (a.name, mb, aspect, tail))
print('  border alpha max %.3f (bottom row %.3f), codec error rgb %.4f alpha %.4f' % (
    border, al[:, -1].max(), np.abs(back - atlas / 255.0)[..., :3][atlas[..., 3] > 25].mean(), np.abs(back - atlas / 255.0)[..., 3].mean()))
if cfg['loop']:
    seam = np.abs(pm[0] - pm[-1]).mean()
    raw = 0 if not tail else np.abs(small[total:] - small[:tail])[..., [0, 1, 4]].mean() / np.abs(np.diff(small, axis=0))[..., [0, 1, 4]].mean()
    print('  seam %.4f against a mean step of %.4f (max %.4f); one period later the gas differs by %.1f steps' % (seam, step.mean(), step.max(), raw))

# ------------------------------------------------------------------ previews
if a.preview:
    os.makedirs(a.preview, exist_ok=True)
    lin = unsrgb(bc[..., :3])

    def ramp(h):
        """Black body colours by temperature: dull red, orange, yellow, near white."""
        k = np.array([0, 0.15, 0.4, 0.7, 1.0])
        c = np.array([[0, 0, 0], [0.25, 0.02, 0.0], [1.3, 0.28, 0.02], [2.6, 1.15, 0.22], [4.2, 3.0, 1.5]])
        return np.stack([np.interp(h, k, c[:, i]) for i in range(3)], -1)

    def tone(x):
        return srgb(1 - np.exp(-np.maximum(x, 0) * 1.25))

    dirt = {'smoke': 0.16, 'blast': 0.42, 'fire': 0.12}.get(a.name, 1.0)
    looks = {
        'dark': (np.array([0.010, 0.014, 0.028]), np.array([0.40, 0.46, 0.62]), np.array([0.05, 0.05, 0.07]), np.array([0.05, 0.06, 0.10])),
        'light': (np.array([0.42, 0.58, 0.80]), np.array([1.15, 1.08, 0.96]), np.array([0.22, 0.26, 0.34]), np.array([0.32, 0.38, 0.48])),
    }

    def comp(i, look, up=1):
        bg, kl, kr, sky = looks[look]
        c, al_ = lin[i], bc[i, ..., 3:]
        if up > 1:
            c = np.clip(cv2.resize(c, None, fx=up, fy=up, interpolation=cv2.INTER_LINEAR), 0, 1)
            al_ = cv2.resize(al_, None, fx=up, fy=up, interpolation=cv2.INTER_LINEAR)[..., None]
        col = dirt * (c[..., :1] * kl + c[..., 1:2] * kr + 0.5 * (c[..., :1] + c[..., 1:2]) * sky) * (1 - c[..., 2:3]) + ramp(c[..., 2])
        return tone(col * al_ + bg * (1 - al_))

    def save(im, name):
        p = os.path.join(a.preview, name)
        Image.fromarray((np.clip(im, 0, 1) * 255).astype(np.uint8)).save(p, quality=92)
        print('  ' + p)

    for look in looks:
        rows = [np.concatenate([comp(r * N + c, look) for c in range(N)], 1) for r in range(N)]
        im = np.concatenate(rows, 0)
        save(cv2.resize(im, (1600, 1600), interpolation=cv2.INTER_AREA), '%s_%s.jpg' % (a.name, look))
    hero = [0, 2, 5, 12] if a.name == 'blast' else [0, 20, 40, 63]
    big = [np.concatenate([cv2.resize(comp(i, lk, 3), (int(560 * min(1.0, aspect)), 560)) for i in hero], 1) for lk in looks]
    save(np.concatenate(big, 0), '%s_close.jpg' % a.name)
    chan = [np.concatenate([np.repeat(bc[i, ..., k:k + 1], 3, -1) for k in range(4)], 1) for i in (hero[1], hero[2])]
    save(np.concatenate(chan, 0), '%s_channels.jpg' % a.name)
    if cfg['loop']:                            # across the seam
        save(np.concatenate([np.concatenate([comp(i % total, lk) for i in (61, 62, 63, 64, 65, 66)], 1) for lk in looks], 0), '%s_seam.jpg' % a.name)
