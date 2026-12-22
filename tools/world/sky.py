"""Prepares the sky: turns the HDRI so its sun stands where the bake's sun does,
takes the sun out for the bake (a lamp does it better), and writes the app's copies.
py -3 tools/world/sky.py <sky_8k.hdr>"""

import os, sys
import numpy as np, cv2

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
im = cv2.imread(sys.argv[1], cv2.IMREAD_UNCHANGED).astype(np.float32)
h, w = im.shape[:2]
lum = im.mean(2)
y, x = np.unravel_index(cv2.GaussianBlur(np.minimum(lum, 5e4), (0, 0), 6).argmax(), lum.shape)
print('sun at', x / w, y / h, 'peak', lum.max())
# Blender: u = .5 - atan2(y, x)/2pi ... the direction (-.50, -.60) of the bake's sun
want = (0.5 + np.arctan2(-0.60, -0.50) / (2 * np.pi) * -1) % 1
im = np.roll(im, int(round(want * w - x)), 1)
print('want', want)
half = h // 2
wt = np.cos(np.linspace(-np.pi / 2, 0, half))[:, None]
m = (np.minimum(im[:half], 8 * np.median(lum[:half])).mean(2) * wt).sum() / (
    wt.sum() * w
)  # mean brightness of the sky without its sun
im *= 0.62 / m
print('scale', 0.62 / m)
bake = np.minimum(im, 4.0)
bake[half:] = np.array([0.16, 0.13, 0.10]) * 0.6  # the ground half: a dull sea bounce
cv2.imwrite(os.path.join(ROOT, 'build', 'sky_bake.hdr'), cv2.resize(bake, (2048, 1024), interpolation=cv2.INTER_AREA))
np.save(os.path.join(ROOT, 'build', 'sky.npy'), np.minimum(im, 60).astype(np.float16))
