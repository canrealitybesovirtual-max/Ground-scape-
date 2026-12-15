# Packs the ground's layer sets into two atlases so the terrain shader stays within 16 fragment textures
# (with the shadow maps). Tiles left to right: turf (clearings), duff (forest floor), rock (slopes), each
# 1024 px wide with 64 px of its own wrapped edge on both sides, so mipmaps never bleed into the next tile.
#   groundatlas_d.jpg: colour (sRGB)    groundatlas_n.jpg: R, G = normal x, y (OpenGL); B = roughness
# Inputs: assets/tex/{turf,duff,rock}_{d,n,r}.jpg (tools/prep_textures.py). Usage: python3 tools/make_ground_atlas.py
import os
from PIL import Image
T = os.path.join(os.path.dirname(__file__), '..', 'assets', 'tex'); S, P = 1024, 64
D = Image.new('RGB', (3 * (S + 2 * P), S)); N = Image.new('RGB', (3 * (S + 2 * P), S))
def padded(im):
    w = Image.new(im.mode, (S + 2 * P, S)); w.paste(im, (P, 0)); w.paste(im.crop((S - P, 0, S, S)), (0, 0)); w.paste(im.crop((0, 0, P, S)), (S + P, 0)); return w
for k, name in enumerate(['turf', 'duff', 'rock']):
    d = Image.open(os.path.join(T, f'{name}_d.jpg')).convert('RGB').resize((S, S), Image.LANCZOS)
    n = Image.open(os.path.join(T, f'{name}_n.jpg')).convert('RGB').resize((S, S), Image.LANCZOS)
    r = Image.open(os.path.join(T, f'{name}_r.jpg')).convert('L').resize((S, S), Image.LANCZOS)
    nr, ng, _ = n.split(); x = k * (S + 2 * P)
    D.paste(padded(d), (x, 0)); N.paste(padded(Image.merge('RGB', (nr, ng, r))), (x, 0))
D.save(os.path.join(T, 'groundatlas_d.jpg'), quality=86); N.save(os.path.join(T, 'groundatlas_n.jpg'), quality=92)
print('ok', D.size)
