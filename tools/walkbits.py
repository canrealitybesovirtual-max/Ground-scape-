"""Writes the table of walkable places into game.html (const WALKS.z): 1 m cells of the square in street axes, one bit each, street level first, then
everything above 3 m (platforms, decks). Input: the result of the flood fill (walkmap.cjs: cells [i, j, height, x, z, parent]).
python3 tools/walkbits.py walkmap.json game.html"""
import base64, json, re, sys, zlib
cells = json.load(open(sys.argv[1]))['cells']; N = 440; A = [bytearray(N * N // 8) for _ in range(2)]
for i, j, y, *_ in cells:
    a, b = i + 220, j + 220
    if 0 <= a < N and 0 <= b < N: k = b * N + a; A[y >= 3][k >> 3] |= 1 << (k & 7)
c = zlib.compressobj(9, zlib.DEFLATED, -15); z = base64.b64encode(c.compress(bytes(A[0] + A[1])) + c.flush()).decode()
f = sys.argv[2]; s = open(f, encoding='utf-8', newline='').read(); s, n = re.subn(r"(const WALKS = \{ z: ')[^']*'", lambda m: m[1] + z + "'", s); assert n == 1
open(f, 'w', encoding='utf-8', newline='').write(s); print(len(z), 'characters,', [sum(bin(x).count('1') for x in a) for a in A], 'cells')
