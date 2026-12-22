"""Denoises the baked layers and packs them for the app.
py -3 tools/world/lightmaps.py <kind>  ->  assets/world/<kind>_{I,L}_{day,aux}.webp
Encoding: stored = sqrt(irradiance / 3). aux = lamps, glow, fire in R, G, B."""

import os, sys
import cv2, numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
BK = os.path.join(ROOT, 'build', 'bake')
OUT = os.path.join(ROOT, 'assets', 'world')
kind = sys.argv[1]


def load(layer, k, size=None):
    p = os.path.join(BK, f'{kind}_{layer}_{k}.npy')
    if not os.path.exists(p):
        return None
    a = np.load(p).astype(np.float32)[:, :, :3]
    a = np.nan_to_num(a)
    if size and a.shape[0] != size:
        a = cv2.resize(a, (size, size), interpolation=cv2.INTER_LINEAR)
    return np.maximum(a, 0)


def clean(a, amount):
    """An edge-keeping blur in perceptual space: noise goes, shadow lines stay."""
    e = np.log1p(a * 6).astype(np.float32)
    m = cv2.medianBlur(e, 3)
    e = np.where(np.abs(e - m) > 0.35, m, e)
    for s, r in ((3, amount), (5, amount * 0.7)):
        e = cv2.bilateralFilter(e, s * 2 + 1, r, s)
    return np.expm1(e) / 6


def save(a, name):
    im = np.round(np.sqrt(np.clip(a / 3, 0, 1)) * 255).astype(np.uint8)[::-1]
    Image.fromarray(im).save(os.path.join(OUT, name), quality=90, method=6)
    print(name, os.path.getsize(os.path.join(OUT, name)) // 1024, 'KB')


for k in ('I', 'L'):
    day = load('day', k)
    n = day.shape[0]
    save(clean(day, 0.16), f'{kind}_{k}_day.webp')
    ch = []
    for l in ('lamps', 'glow', 'fire'):
        a = load(l, k, n)
        ch.append(np.zeros((n, n), np.float32) if a is None else clean(a, 0.2).mean(2))
    save(np.stack(ch, -1), f'{kind}_{k}_aux.webp')
