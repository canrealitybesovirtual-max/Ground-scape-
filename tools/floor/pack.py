# from the rays of bake.cjs to the constant FLOOR of game.html: python3 pack.py floor.json floor.txt [floor.png]
# A floor is what one can walk onto from the street in steps of at most 25 cm, so tops of benches, planters and boxes are left out. Under houses and things the nearest floor beside them is taken.
import json, sys, zlib, base64
from collections import deque
import numpy as np
N = 880; R = json.load(open(sys.argv[1])); C = [None] * (N * N); T = np.full(N * N, -32768, int)
for r in R:
    if len(r) > 1: T[r[0]] = r[1]; C[r[0]] = sorted(set(r[2:])) # candidates in cm
F = np.full(N * N, -32768, int); Q = deque()
def near(i):
    y, x = divmod(i, N)
    if x: yield i - 1
    if x < N - 1: yield i + 1
    if y: yield i - N
    if y < N - 1: yield i + N
# start where only one thing lies close to the height map: open street
for i in range(N * N):
    c = C[i]
    if c and len(c) == 1 and -5 <= c[0] - T[i] <= 12: F[i] = c[0]; Q.append(i)
print('start', len(Q))
while Q:
    i = Q.popleft()
    for j in near(i):
        if F[j] != -32768 or not C[j]: continue
        k = [c for c in C[j] if abs(c - F[i]) <= 25]
        if k: F[j] = min(k, key=lambda c: abs(c - F[i])) if len(k) > 1 else k[0]; Q.append(j)
known = F != -32768; print('floor found', known.mean())
G = F.reshape(N, N).astype(float); G[G == -32768] = np.nan
# one value to a metre: the highest floor of the four (pavement rather than road at a kerb)
with np.errstate(all='ignore'):
    import warnings; warnings.simplefilter('ignore'); M = np.nanmax(G.reshape(N // 2, 2, N // 2, 2), axis=(1, 3))
t = T.reshape(N, N)[::2, ::2]; Q = deque(); n = N // 2; D = np.where(np.isnan(M), 99, 0)
for y, x in zip(*np.where(D == 0)): Q.append((y, x))
while Q: # spread into houses and things, 3 m deep; further in nobody looks, there the line just goes on
    y, x = Q.popleft()
    if D[y, x] >= 3: continue
    for a, b in ((y, x - 1), (y, x + 1), (y - 1, x), (y + 1, x)):
        if 0 <= a < n and 0 <= b < n and D[a, b] == 99: D[a, b] = D[y, x] + 1; M[a, b] = M[y, x]; Q.append((a, b))
for y in range(n):
    for x in range(1, n):
        if np.isnan(M[y, x]): M[y, x] = M[y, x - 1]
M = np.nan_to_num(M, nan=100.); print('heights m', np.percentile(M, [0, 1, 50, 99, 100]) / 100)
V = np.clip(np.round((M / 100 + 1) * 25), 0, 255).astype(int) # one step = 4 cm, 0 = -1 m
L = np.zeros_like(V); L[:, 1:] = V[:, :-1]; A = np.zeros_like(V); A[1:] = V[:-1]; B = np.zeros_like(V); B[1:, 1:] = V[:-1, :-1]
U = (V - np.maximum(np.minimum(L, A), np.minimum(np.maximum(L, A), L + A - B)) & 255).astype(np.uint8) # what is left when each dot is guessed from the one on the left, above, and above left
z = zlib.compressobj(9, zlib.DEFLATED, -15, 9); b = z.compress(U.tobytes()) + z.flush(); s = base64.b64encode(b).decode(); open(sys.argv[2], 'w').write(s); print('bytes', len(b), 'text', len(s))
if len(sys.argv) > 3:
    from PIL import Image; Image.fromarray(V.astype(np.uint8)).save(sys.argv[3])
