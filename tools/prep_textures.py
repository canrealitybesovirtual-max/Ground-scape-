# Restyles CC0 Poly Haven scans for Ground-scape: 256 px (PSX texel density), slight desaturation.
# Usage: python3 tools/prep_textures.py <download dir>
import sys, os
from PIL import Image, ImageEnhance
src = sys.argv[1]; out = os.path.join(os.path.dirname(__file__), '..', 'assets', 'tex')
jobs = {  # source file -> output name, size
  'fir_tree_01_bark_diff_1k.jpg': ('bark.jpg', 256),
  'forest_ground_04_diff_1k.jpg': ('ground.jpg', 256),
  'brown_mud_leaves_01_diff_1k.jpg': ('ground2.jpg', 256),
}
for f, (o, s) in jobs.items():
    im = Image.open(os.path.join(src, f)).convert('RGB').resize((s, s), Image.LANCZOS)
    im = ImageEnhance.Color(im).enhance(0.6)
    im.save(os.path.join(out, o), quality=88)
    print(o)
