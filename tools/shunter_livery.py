"""Repaints the Dr14 texture (1024 px) as a Soviet industrial shunter: the VR red body in faded dark green,
the cream stripes kept as faded yellow, the VR logos, running numbers and small stencils painted out.
Usage: python3 tools/shunter_livery.py base.webp out.png"""
import sys
import numpy as np
from PIL import Image, ImageFilter

src, out = sys.argv[1:3]
im = Image.open(src).convert('RGB'); W, H = im.size; S = W / 1024
a = np.asarray(im).astype(np.float32) / 255
r, g, b = a[..., 0], a[..., 1], a[..., 2]
red = (r > .25) & (r > g * 1.45) & (r > b * 1.45)
# logos, numbers and stencils (UV boxes on the 1024 atlas): what is not red paint there becomes red paint first
boxes = [(428, 880, 485, 900), (428, 917, 516, 942), (528, 908, 556, 924), (686, 880, 742, 900), (696, 917, 782, 942), (950, 906, 972, 924),
         (558, 824, 584, 840), (594, 824, 615, 840), (16, 962, 42, 981), (56, 962, 82, 981), (44, 982, 58, 992), (74, 882, 98, 908)]
mask = np.zeros((H, W), bool)
for x0, y0, x1, y1 in boxes: mask[int(y0 * S):int(y1 * S), int(x0 * S):int(x1 * S)] = True
w = (red & ~mask).astype(np.float32)   # inside the boxes everything is repainted from the paint round them
fill = a.copy(); todo = mask.copy()
for rad in (4, 10, 24):
    kw = np.asarray(Image.fromarray((w * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(rad * S))).astype(np.float32) / 255
    acc = np.stack([np.asarray(Image.fromarray((a[..., c] * w * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(rad * S))).astype(np.float32) / 255 for c in range(3)], -1)
    est = acc / np.maximum(kw[..., None], 1e-4); take = todo & (kw > .05); fill[take] = est[take]; todo &= ~take
a = np.where(mask[..., None], fill, a); red |= mask
# red paint -> faded dark green, its own light and dark (dirt, wear, panel shading) kept
lum = (a * [.3, .59, .11]).sum(-1)
ref = np.median(lum[red])
green = np.array([.22, .29, .22])   # Soviet locomotive green, faded
a = np.where(red[..., None], np.clip(green * (lum / ref)[..., None], 0, 1), a)
# cream stripes -> faded signal yellow
cream = (r > .6) & (g > .5) & (b > .35) & (r - b > .12) & ~red
a = np.where(cream[..., None], np.clip(a * [.9, .84, .6], 0, 1), a)
Image.fromarray((a * 255).astype(np.uint8)).save(out)
