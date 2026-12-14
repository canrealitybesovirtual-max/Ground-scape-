# Restyles CC0 Poly Haven PBR scans for Ground-scape: colour 1024 px, 40 % desaturated (the night palette);
# normal (OpenGL) 1024 px; roughness 512 px. Output assets/tex/<name>_d / _n / _r.jpg.
# Usage: python3 tools/prep_textures.py <dir with the Poly Haven 1k jpg downloads>
import sys, os
from PIL import Image, ImageEnhance
src = sys.argv[1]; out = os.path.join(os.path.dirname(__file__), '..', 'assets', 'tex')
SETS = {   # Poly Haven id -> game name
  'forest_ground_04': 'ground', 'rock_face_03': 'rock', 'gravel_road': 'gravel', 'muddy_tracks': 'mud',
  'concrete_wall_007': 'concrete', 'pine_bark': 'bark',
  'wood_planks_grey': 'planks', 'rusty_corrugated_iron': 'iron', 'hessian_380': 'canvas', 'rusty_painted_metal': 'metal',
}
for pid, name in SETS.items():
    if not os.path.exists(os.path.join(src, f'{pid}_diff_1k.jpg')): continue   # only the sets downloaded this run
    d = Image.open(os.path.join(src, f'{pid}_diff_1k.jpg')).convert('RGB').resize((1024, 1024), Image.LANCZOS)
    ImageEnhance.Color(d).enhance(0.6).save(os.path.join(out, f'{name}_d.jpg'), quality=86)
    Image.open(os.path.join(src, f'{pid}_nor_gl_1k.jpg')).convert('RGB').resize((1024, 1024), Image.LANCZOS).save(os.path.join(out, f'{name}_n.jpg'), quality=90)
    Image.open(os.path.join(src, f'{pid}_rough_1k.jpg')).convert('L').resize((512, 512), Image.LANCZOS).save(os.path.join(out, f'{name}_r.jpg'), quality=88)
    print(name)
