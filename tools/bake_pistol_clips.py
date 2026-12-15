# FPS pistol reload clips (Cransh, CC-BY 4.0) -> our pistol holder frame (barrel -z, up +y, origin at the grip):
# per frame the gun's move relative to the eye, and the left hand's and the magazine's moves relative to the gun,
# each as a change from the clip's first frame: [dx, dy, dz, qx, qy, qz, qw] (m, quaternion)
import json, numpy as np, sys
from scipy.spatial.transform import Rotation as Rot
d = json.load(open('raw.json')); M = lambda a: np.array(a).reshape(4, 4).T
f = np.array([.001, .014, .048]); f /= np.linalg.norm(f)                      # barrel: the slide's run
u = np.array([0., 1., 0.]); u -= f * (u @ f); u /= np.linalg.norm(u)      # up: the gun bone's y, square to the barrel (the grip is raked)
r = np.cross(f, u); C = np.array([r, u, -f])                                   # source gun frame -> ours
def pack(dp, dR): q = Rot.from_matrix(C @ dR @ C.T).as_quat(); return [round(float(x), 4) for x in list(C @ dp) + list(q)]
out = {}
for src, name in [('FPS_Pistol_Reload_easy', 'reload'), ('FPS_Pistol_Reload_full', 'reloadEmpty')]:
    c = d['clips'][src]; fr = c['fr']; G0, L0, M0 = M(fr[0]['g']), M(fr[0]['l']), M(fr[0]['m'])
    rows = []
    for F in fr:
        G = np.linalg.inv(G0) @ M(F['g']); L, Mg = M(F['l']), M(F['m'])
        rows.append({ 'g': pack(G[:3, 3], G[:3, :3]), 'l': pack(L[:3, 3] - L0[:3, 3], L[:3, :3] @ L0[:3, :3].T), 'm': pack(Mg[:3, 3] - M0[:3, 3], Mg[:3, :3] @ M0[:3, :3].T) })
    out[name] = { 'dur': round(c['dur'], 4), 'fps': 30, 'frames': rows }
json.dump(out, open(sys.argv[1], 'w'), separators=(',', ':'))
