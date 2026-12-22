"""Packs the CC0 Poly Haven maps and the sky for the app.
py -3 tools/world/textures.py <folder with the downloads>
Colour maps are made neutral in brightness, so the app can tint them; normal.xy,
roughness and occlusion go into one image: R,G = normal, B = roughness."""

import os, sys
from concurrent.futures import ProcessPoolExecutor
import cv2, numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
OUT = os.path.join(ROOT, 'assets', 'tex')
SRC = sys.argv[1] if len(sys.argv) > 1 else ''
SET = dict(
    concrete=('concrete_layers_02', 1024),
    concrete_in=('concrete_wall_008', 1024),
    concrete_cut=('gravel_embedded_concrete', 1024),
    floor=('concrete_floor_worn_001', 1024),
    cladding=('corrugated_iron_02', 512),
    rock=('cliff_side', 1024),
    soil=('excavated_soil_wall', 1024),
    grass=('rocky_terrain_02', 1024),
    cliff=('aerial_rocks_02', 1024),
    sand=('damp_beach_sand', 512),
    asphalt=('clean_asphalt', 512),
    grating=('metal_plate', 512),
)


def one(k):
    n, s = SET[k]
    rd = lambda x: cv2.resize(cv2.imread(f'{SRC}/{n}_{x}.jpg'), (s, s), interpolation=cv2.INTER_AREA)
    Image.fromarray(rd('diff')[:, :, ::-1]).save(f'{OUT}/{k}_c.webp', quality=82, method=6)
    nor, arm = rd('nor'), rd('arm')
    Image.fromarray(np.stack([nor[:, :, 2], nor[:, :, 1], arm[:, :, 1]], -1)).save(f'{OUT}/{k}_n.webp', quality=84, method=6)
    return k, os.path.getsize(f'{OUT}/{k}_c.webp') // 1024, os.path.getsize(f'{OUT}/{k}_n.webp') // 1024


def sky():
    # Blender looks a direction up at u = .5 - atan2(y, x) / 2pi, the app at .5 + atan2(x, -z) / 2pi: a quarter turn apart
    a = np.load(os.path.join(ROOT, 'build', 'sky.npy')).astype(np.float32)[:, :, ::-1]
    a = np.roll(a, a.shape[1] // 4, 1)
    w = a.shape[1]
    h = a.shape[0]
    top = a[round(h * 0.215) : round(h * 0.506), round(w * 0.28) : round(w * 0.72)]
    Image.fromarray((np.clip(top / 1.6, 0, 1) ** 0.5 * 255).round().astype(np.uint8)).save(
        f'{OUT}/sky.webp', quality=84, method=6
    )
    env = cv2.resize(a, (512, 256), interpolation=cv2.INTER_AREA)
    env[132:] = env[132:] * 0.25 + np.array([0.10, 0.12, 0.13])
    m = np.clip(env.max(2, keepdims=True), 1e-4, 60)
    e = np.ceil(np.log2(m) + 0)
    Image.fromarray((np.clip(env / 60, 0, 1) ** 0.25 * 255).round().astype(np.uint8)).save(f'{OUT}/env.png')
    return 'sky', os.path.getsize(f'{OUT}/sky.webp') // 1024, os.path.getsize(f'{OUT}/env.png') // 1024


def steel():
    """Rolled steel: long soft streaks in the roughness, a whisper of relief."""
    r = np.random.default_rng(3)
    n = 512
    a = r.standard_normal((n, n)).astype(np.float32)
    w = lambda x, sx, sy: cv2.GaussianBlur(np.tile(x, (3, 3)), (0, 0), sigmaX=sx, sigmaY=sy)[n : 2 * n, n : 2 * n]
    f = w(a, 30, 1.2)
    f /= f.std()
    g = w(r.standard_normal((n, n)).astype(np.float32), 14, 14)
    g /= g.std()
    h = f * 0.5 + g * 0.6
    gx = np.roll(f, -1, 1) - np.roll(f, 1, 1)
    gy = np.roll(f, -1, 0) - np.roll(f, 1, 0)
    Image.fromarray(
        np.stack([np.clip(128 + gx * 9, 0, 255), np.clip(128 + gy * 9, 0, 255), np.clip(128 + h * 26, 0, 255)], -1).astype(
            np.uint8
        )
    ).save(f'{OUT}/steel_n.webp', quality=88, method=6)
    c = np.clip(214 + h * 9, 0, 255)
    Image.fromarray(np.stack([c, c, c], -1).astype(np.uint8)).save(f'{OUT}/steel_c.webp', quality=82, method=6)
    return 'steel', 0, 0


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    with ProcessPoolExecutor(4) as ex:
        fs = [ex.submit(sky), ex.submit(steel)] + [ex.submit(one, k) for k in SET]
        for f in fs:
            print(*f.result(), 'KB')
