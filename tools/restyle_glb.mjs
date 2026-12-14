// Restyles a realistic CC0 GLB for Ground-scape: weld, drop unwanted parts (doors, glass) so
// buildings can be entered, simplify to a PSX budget, textures to <=512 px desaturated.
// Usage: node tools/restyle_glb.mjs in.glb out.glb --ratio 0.3 --err .002 --tex 512 --drop "door|glass" [--alpha 1] [--double 1]
// Needs: @gltf-transform/core, functions, extensions, meshoptimizer, sharp, draco3dgltf.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplify, dedup, prune, textureCompress, unpartition } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import draco3d from 'draco3dgltf';

const [, , inp, out, ...rest] = process.argv;
const opt = { ratio: 1, tex: 512, drop: '', err: .002 };
for (let i = 0; i < rest.length; i += 2) opt[rest[i].slice(2)] = rest[i + 1];
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(), 'draco3d.encoder': await draco3d.createEncoderModule() });
const doc = await io.read(inp);
if (opt.drop) {
  const re = new RegExp(opt.drop, 'i');
  for (const mesh of doc.getRoot().listMeshes())
    for (const prim of mesh.listPrimitives()) { const m = prim.getMaterial(); if (re.test(mesh.getName()) || (m && re.test(m.getName()))) prim.dispose(); }
  for (const node of doc.getRoot().listNodes()) if (re.test(node.getName())) node.dispose();
}
// props are solid: no alpha (also lets the textures go to JPEG)
for (const m of doc.getRoot().listMaterials()) { if (!opt.alpha) m.setAlphaMode('OPAQUE'); if (opt.double) m.setDoubleSided(true); }
// desaturate base colour textures only (the post shader does the palette; keep real luminance); normal / roughness maps untouched
const base = new Set(doc.getRoot().listMaterials().map(m => m.getBaseColorTexture()).filter(Boolean));
for (const t of base) {
  const img = t.getImage(); if (!img) continue;
  const buf = await sharp(Buffer.from(img)).modulate({ saturation: .55 }).png().toBuffer();
  t.setImage(new Uint8Array(buf)).setMimeType('image/png');
}
await doc.transform(dedup(), weld(),
  ...(+opt.ratio < 1 ? [simplify({ simplifier: MeshoptSimplifier, ratio: +opt.ratio, error: +opt.err })] : []),
  textureCompress({ encoder: sharp, targetFormat: 'jpeg', resize: [+opt.tex, +opt.tex] }),
  prune(), unpartition());
// plain glTF out: no Draco (no decoder needed in game), no PBR extras the game ignores
for (const ext of doc.getRoot().listExtensionsUsed())
  if (/draco|ior|specular|transmission|clearcoat|sheen|volume/i.test(ext.extensionName)) ext.dispose();
await io.write(out, doc);
let tris = 0; for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) tris += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3;
console.log(out, 'triangles', Math.round(tris));
