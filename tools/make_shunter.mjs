// The depot's narrow-gauge shunter (assets/models/shunter.glb) from "Industrial train Dr14" by Simon Pasi
// (CC-BY 4.0, ASSETS.md): a centre-cab, two-bogie diesel shunter. The Dr14 is a 1524 mm broad-gauge engine
// (14.0 x 3.2 x 4.7 m); a 750 mm Soviet logging-line shunter of the same layout (TU2 class) is smaller, so it is
// scaled to 0.8 (11.2 x 2.56 x 3.76 m) and its running gear (everything under the frame: wheels, bogie frames,
// tank) is drawn in so the wheels stand on 750 mm track. The red Finnish livery is repainted separately
// (tools/shunter_livery.py) and passed in. Wheels bottom at y = 0.28 (railheads 0.23 above the shed pad, the
// model root sits 0.05 below the pad). Length along z.
// Usage: node tools/make_shunter.mjs dr14.glb base.png out.glb     Needs: @gltf-transform/*, meshoptimizer
import fs from 'fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { quantize, prune, textureCompress } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';

const [, , inp, base, out] = process.argv;
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(inp);
const LEN = 14, K = .8, GAUGE = .75, Y0 = .28;
const half0 = 1.524 / 2 + .0, half1 = GAUGE / 2 / K, D = half0 - half1;   // how far each side of the running gear moves in (model metres)
const C = .6, kC = (C - D) / C;   // inside |x| < C (axles) the gear is squeezed, outside it moves in rigidly (wheels keep their width)
const X1 = 1.33, X2 = 1.42, Y1 = .98, Y2 = 1.05;   // the gear's outline: under the frame, inside the body sides
for (const node of doc.getRoot().listNodes()) {
  const mesh = node.getMesh(); if (!mesh) continue;
  const M = node.getWorldMatrix();
  for (const p of mesh.listPrimitives()) {
    const P = p.getAttribute('POSITION'), N = p.getAttribute('NORMAL'), np = new Float32Array(P.getCount() * 3), nn = new Float32Array(P.getCount() * 3);
    for (let i = 0; i < P.getCount(); i++) {
      const a = P.getElement(i, []);
      let x = (M[0] * a[0] + M[4] * a[1] + M[8] * a[2] + M[12]) * LEN, y = (M[1] * a[0] + M[5] * a[1] + M[9] * a[2] + M[13]) * LEN, z = (M[2] * a[0] + M[6] * a[1] + M[10] * a[2] + M[14]) * LEN;
      const ax = Math.abs(x), wx = ax < X1 ? 1 : ax > X2 ? 0 : (X2 - ax) / (X2 - X1), wy = y < Y1 ? 1 : y > Y2 ? 0 : (Y2 - y) / (Y2 - Y1), w = wx * wy;
      if (w > 0) { const nx = ax < C ? ax * kC : ax - D; x = Math.sign(x) * (ax + (nx - ax) * w); }
      np.set([x * K, y * K + Y0, z * K], i * 3);
      const n = N.getElement(i, []), tx = M[0] * n[0] + M[4] * n[1] + M[8] * n[2], ty = M[1] * n[0] + M[5] * n[1] + M[9] * n[2], tz = M[2] * n[0] + M[6] * n[1] + M[10] * n[2], l = Math.hypot(tx, ty, tz) || 1;
      nn.set([tx / l, ty / l, tz / l], i * 3);
    }
    P.setArray(np).setNormalized(false); N.setArray(nn).setNormalized(false);
    if (P.getComponentType() !== 5126) { p.setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(np).setBuffer(P.getBuffer())); p.setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(nn).setBuffer(N.getBuffer())); }
    p.setAttribute('TANGENT', null);
  }
  node.setMatrix([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  let par = node.getParentNode(); while (par) { par.setMatrix([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); par = par.getParentNode(); }
}
const m = doc.getRoot().listMaterials()[0];
m.getBaseColorTexture().setImage(fs.readFileSync(base)).setMimeType('image/png');
m.setOcclusionTexture(null);
for (const ext of doc.getRoot().listExtensionsUsed()) if (/meshopt/i.test(ext.extensionName)) ext.dispose();
await doc.transform(textureCompress({ encoder: sharp, targetFormat: 'jpeg', resize: [1024, 1024] }), quantize(), prune());
await io.write(out, doc);
console.log('wrote', out);
