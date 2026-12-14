"""Repaints the An-12 texture atlas (texture.png, 2048 px) as a Soviet VTA An-12BP: all-over light grey,
the Antonov Design Bureau titles, Ukrainian flags and blue cheatline painted out, red stars with white borders
on both sides of the fin (fin UVs from make_an12_wreck.mjs), weathered (panel grime, exhaust staining).
Usage: python3 tools/an12_livery.py texture.png uv.json out.jpg"""
import sys, json, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

src, uvj, out = sys.argv[1:4]
im = Image.open(src).convert('RGB'); W, H = im.size; S = W / 1024
a = np.asarray(im).astype(np.float32) / 255
r, g, b = a[..., 0], a[..., 1], a[..., 2]
mx, mn = a.max(-1), a.min(-1)
sat = (mx - mn) / np.maximum(mx, 1e-3)
yy, xx = np.mgrid[0:H, 0:W]
# the airframe skins (side views, wings, fins); not the flat colour tiles, wheel and prop disc at the bottom and right
skin = ~((yy > 892 * S) | ((xx > 893 * S) & (yy > 543 * S)))
# markings to paint out: blue or yellow ink on the skin (titles, flags, cheatline, belly blue), not the dark window wells
ink = skin & (sat > .16) & (mx > .12)
mask = Image.fromarray((ink * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5))
m = np.asarray(mask) > 0
# fill under the ink from the unmarked skin round it (normalised blur, a few widths)
fill = a.copy()
w = (~m & skin).astype(np.float32)
for rad in (6, 14, 30, 60):
    k = Image.fromarray((w * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(rad * S))
    kw = np.asarray(k).astype(np.float32) / 255
    acc = np.stack([np.asarray(Image.fromarray((a[..., c] * w * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(rad * S))).astype(np.float32) / 255 for c in range(3)], -1)
    est = acc / np.maximum(kw[..., None], 1e-4)
    take = m & (kw > .05) & (fill is not None)
    fill[take] = est[take]
    m = m & ~(kw > .05)
a2 = np.where(ink[..., None] | (np.asarray(mask)[..., None] > 0), fill, a)
# all-over grey: brightness kept, colour replaced by a slightly blue-green Soviet aluminium grey
lum = (a2 * [.3, .59, .11]).sum(-1)
grey = np.array([.56, .58, .58]) / .75   # weathered grey paint, ~0.25 linear albedo like the world's other painted steel
a3 = np.where(skin[..., None], np.clip(lum[..., None] * grey, 0, 1), a2)
# weathering: low-frequency grime and streaks running aft-down on the side views
rng = np.random.default_rng(7)
def noise(sc):
    n = rng.random((H // sc + 2, W // sc + 2)).astype(np.float32)
    return np.asarray(Image.fromarray((n * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)).astype(np.float32) / 255
grime = noise(int(48 * S)) * .6 + noise(int(12 * S)) * .3 + noise(int(3 * S)) * .1
streak = np.asarray(Image.fromarray((noise(int(4 * S)) * 255).astype(np.uint8)).resize((W, H // 8)).resize((W, H), Image.BICUBIC)).astype(np.float32) / 255
k = .78 + .2 * grime + .06 * (streak - .5)
a3 = np.where(skin[..., None], np.clip(a3 * k[..., None], 0, 1), a3)
out_im = Image.fromarray((a3 * 255).astype(np.uint8))
# red stars with a white border on the fin, both sides (1.3 m across)
d = ImageDraw.Draw(out_im)
for side, f in json.load(open(uvj)).items():
    cx, cy, R = f['u'] * W, f['v'] * H, .65 * f['perM'] * W
    def star(rad, col):
        pts = [(cx + rad * (1 if i % 2 == 0 else .38) * math.sin(i * math.pi / 5), cy - rad * (1 if i % 2 == 0 else .38) * math.cos(i * math.pi / 5)) for i in range(10)]
        d.polygon(pts, fill=col)
    star(R * 1.16, (226, 224, 214)); star(R, (150, 28, 24))
out_im = out_im.resize((1024, 1024), Image.LANCZOS)
out_im.save(out, quality=88)
