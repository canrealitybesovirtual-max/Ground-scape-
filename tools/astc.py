"""Packs the big pictures for phones as ASTC (stays compressed on the graphics chip: about 1/6 of the memory).
python3 tools/astc.py   needs: pip install astc-encoder-py pillow numpy. Reads data2/pics.js, more.js, hd-*.js and the room packs, writes data2/astc/*.bin (gzip) and data2/pics0.js."""
import json, gzip, base64, io, re, os, sys, numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
from astc_encoder import *
Image.MAX_IMAGE_PIXELS = None
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); D = os.path.join(R, 'data2'); OUT = os.path.join(D, 'astc'); os.makedirs(OUT, exist_ok=True)
def load(n):
    s = open(f'{D}/{n}.js', encoding='utf8').read(); o = json.loads(s[s.index('=') + 1:s.rindex('}') + 1])
    return json.loads(gzip.decompress(base64.b64decode(o['t'])) if o.get('z') else o['t']) if isinstance(o.get('t'), str) else o
img = lambda b: np.array(Image.open(io.BytesIO(base64.b64decode(b))).convert('RGBA'))
def enc(a, b, s=1):
    c = ASTCContext(ASTCConfig(ASTCProfile.LDR_SRGB if s else ASTCProfile.LDR, b, b, quality=90), threads=1); h, w = a.shape[:2]; a = np.ascontiguousarray(a)
    return c.compress(ASTCImage(ASTCType.U8, w, h, 1, data=a.tobytes()), ASTCSwizzle())
lin = np.where(np.arange(256) / 255 <= .04045, np.arange(256) / 255 / 12.92, ((np.arange(256) / 255 + .055) / 1.055) ** 2.4).astype(np.float32)
def srgb(x): return np.where(x <= .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - .055)
def half(f): # next smaller copy, averaged in linear light like the graphics chip does; odd edges are weighted
    for ax in (0, 1):
        n = f.shape[ax]
        if n == 1: continue
        m = n // 2; f = np.moveaxis(f, ax, 0)
        if n % 2 == 0: f = (f[0::2] + f[1::2]) / 2
        else: k = np.arange(m, dtype=np.float32)[:, None, None]; f = (f[0:2 * m:2] * (m - k) + f[1:2 * m:2] * m + f[2:2 * m + 1:2] * (k + 1)) / n
        f = np.moveaxis(f, 0, ax)
    return f
def mips(a, s=1):
    if not s: # numbers as they are
        f = a.astype(np.float32); out = [a]
        while max(f.shape[:2]) > 1: f = half(f); out.append(np.rint(f).clip(0, 255).astype(np.uint8))
        return out
    f = np.dstack([lin[a[..., :3]], a[..., 3:].astype(np.float32) / 255]); out = [a]
    while max(f.shape[:2]) > 1:
        f = half(f); out.append(np.dstack([np.rint(srgb(f[..., :3]) * 255), np.rint(f[..., 3:] * 255)]).clip(0, 255).astype(np.uint8))
    return out
idx = {}
ROOMS = [a for a in sys.argv[1:] if a.startswith('room:')] # room:seven = only that room again
if 'people' in sys.argv or 'atlas' in sys.argv or ROOMS: # only the people / only the full-size lettering again, keep the rest
    q = open(f'{D}/pics0.js').read(); idx = json.loads(q[q.index('=') + 1:q.rindex('}') + 1])['astc']
only = 'people' in sys.argv or 'atlas' in sys.argv or bool(ROOMS); pool = ThreadPoolExecutor(int(os.environ.get('J', '2')))
def put(name, layers, b, flip, own=None, s=1): # layers: list of pictures (several = array); own: ready made smaller copies
    L = [[x[::-1] if flip else x for x in (own or mips(a, s))] for a in layers]; n = len(L[0]); M = []
    for m in range(n): M.append(b''.join(pool.map(lambda l: enc(l[m], b, s), L)))
    raw = b''.join(M); z = gzip.compress(raw, 9); open(f'{OUT}/{name}.bin', 'wb').write(z); h, w = L[0][0].shape[:2]
    idx[name] = dict(w=w, h=h, b=b, m=[len(x) for x in M], **({'n': len(L)} if len(L) > 1 else {})); print(name, w, h, 'x%d' % len(L), 'block', b, 'raw %.2f MB file %.2f MB' % (len(raw) / 1e6, len(z) / 1e6), flush=True)
# lettering (signs, labels, food): full size from data2/hd-*.js in 8x8 blocks, about the memory of half size in 5x5
if 'people' not in sys.argv and not ROOMS:
    for k, n in (('kit', 'kit'), ('store', 'store_a'), ('ramen', 'ramen_a'), ('hall', 'hall_a')): put(n, [img(load('hd-' + k)['a'])], 8, k == 'kit')
P = load('pics'); T = P['tex']; W = load('more')['WEAR_D']; page = open(f'{R}/game.html', encoding='utf8').read()
lit = re.search(r'const LITTER68 = \{ pic: "([^"]+)"', page).group(1)
strip = lambda a, s=512: [a[i:i + s] for i in range(0, a.shape[0], s)]
for n, b, f in [] if only else [('signs', 5, 1), ('fac', 5, 1), ('tower', 5, 1), ('block', 5, 1), ('veh', 5, 0), ('sky_day', 6, 0), ('sky_dusk', 6, 0)]: put(n, [img(T[n])], b, f)
if not only: put('surf', strip(img(T['surf'])) + [img(lit)[:512, :512]], 6, 0)
w = img(W['img']) if not only else np.zeros((4, 4, 4), np.uint8); w = np.array(Image.fromarray(w).resize((int(w.shape[1] * .75), int(w.shape[0] * .75)), Image.LANCZOS)); w = np.dstack([np.rint(w[..., :3] * (w[..., 3:] / 255)).astype(np.uint8), w[..., 3]]); only or put('wear', [w], 6, 1, s=0) # colour already multiplied by alpha
only or put('leaf2', [None], 6, 1, own=[img(x) for x in P['leaf'][0]])
import glob
for f in sorted(glob.glob(f'{D}/*-??????????.js')): # rooms made with tools/rooms
    n = os.path.basename(f)[:-3]; k = n[:-11]
    if k in ('store', 'ramen', 'hall', 'sound') or (only and 'room:' + k not in ROOMS): continue
    d = load(n); put(k + '_a', [img(d['a'])], 8, 0); put(k + '_m', strip(img(d['m'])), 6, 0)
for n in () if only else ('store-9a7bbdde61', 'ramen-bbd65113aa', 'hall-f1d28855e4'):
    d = load(n); k = n.split('-')[0]; put(k + '_m', strip(img(d['m'])), 6, 0)
import glob, zlib, struct
for f in [] if 'atlas' in sys.argv or ROOMS else sorted(glob.glob(f'{D}/people_*.js')): # clothes, faces, hair: colour, dents, shine
    k = os.path.basename(f)[7:-3]; d = load('people_' + k)
    if not isinstance(d, str): continue
    b = zlib.decompress(base64.b64decode(d), -15); l = struct.unpack('<I', b[:4])[0]; h = json.loads(b[4:4 + l]); b = b[4 + l:]
    for m, (o, z) in h.get('img', {}).items(): put(f'p_{k}_{m}', [np.array(Image.open(io.BytesIO(b[o:o + z])).convert('RGBA'))], 5 if m != 'orm' else 6, 0, s=1 if m in ('col', 'hair') else 0)
tex = {k: v for k, v in T.items() if k not in idx and k != 'lm'}
open(f'{D}/pics0.js', 'w').write('__D2["pics0.json"]=' + json.dumps(dict(tex=tex, leaf=[None, P['leaf'][1]], astc=idx), separators=(',', ':')) + ';')
print('files %.1f MB' % (sum(os.path.getsize(f'{OUT}/{n}.bin') for n in idx) / 1e6), 'on the chip %.1f MB' % (sum(sum(v['m']) for v in idx.values()) / 1e6))
