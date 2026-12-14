// Sloppy simplify for primitives meshoptimizer cannot reduce normally (track chains: thousands of separate links).
// Usage: node tools/sloppy_glb.mjs in.glb out.glb [ratio .15] [min triangles 1500]
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { prune, weld, compactPrimitive } from '@gltf-transform/functions';
import { MeshoptSimplifier as S } from 'meshoptimizer'; import draco3d from 'draco3dgltf';
await S.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule(), 'draco3d.encoder': await draco3d.createEncoderModule() });
const [, , inp, out, ratio = .15, min = 1500] = process.argv; const d = await io.read(inp);
for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
  const idx = p.getIndices(); if (!idx || idx.getCount() / 3 < +min) continue;
  const pos = p.getAttribute('POSITION'), ia = new Uint32Array(idx.getArray());
  const [r] = S.simplifySloppy(ia, Float32Array.from(pos.getArray()), 3, null, Math.floor(ia.length * +ratio / 3) * 3, .02);
  idx.setArray(new Uint32Array(r)); compactPrimitive(p);
}
await d.transform(prune()); await io.write(out, d);
