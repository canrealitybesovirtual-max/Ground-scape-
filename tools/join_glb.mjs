// Merge a restyled GLB to few draws (palette, flatten, join), centre it on its base, dark glass for white-baked
// panes, weathered paint (faded, dirty). Usage: node tools/join_glb.mjs in.glb out.glb
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { flatten, join, dedup, prune, palette, weld, center } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf'; import sharp from 'sharp';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule(), 'draco3d.encoder': await draco3d.createEncoderModule() });
const d = await io.read(process.argv[2]);
for (const m of d.getRoot().listMaterials()) if (/freshnel|glass|^mesh$/i.test(m.getName())) m.setBaseColorFactor([.04, .045, .05, 1]).setBaseColorTexture(null).setRoughnessFactor(.15);   // cab glass: dark, dusty
for (const m of d.getRoot().listMaterials()) {   // glass baked as plain white textures: dark glass
  const t = m.getBaseColorTexture(); if (!t) continue;
  const { data } = await sharp(Buffer.from(t.getImage())).removeAlpha().greyscale().raw().toBuffer({ resolveWithObject: true });
  let lit = 0, white = 0; for (const v of data) if (v > 40) { lit++; if (v > 225) white++; }   // black = unused UV space
  if (lit > data.length * .1 && white > lit * .9) { console.log('glass', m.getName()); m.setBaseColorTexture(null).setBaseColorFactor([.04, .045, .05, 1]).setRoughnessFactor(.15); }
}
await d.transform(center({ pivot: 'below' }), dedup(), palette({ min: 2 }), dedup(), flatten(), join(), weld(), prune());
for (const m of d.getRoot().listMaterials()) { const c = m.getBaseColorFactor(); (/freshnel|glass/i.test(m.getName()) ? m.setBaseColorFactor([.02, .022, .025, 1]).setBaseColorTexture(null) : m.setBaseColorFactor([c[0] * .5, c[1] * .45, c[2] * .38, c[3]])).setRoughnessFactor(Math.max(m.getRoughnessFactor(), .85)).setMetallicFactor(Math.min(m.getMetallicFactor(), .3)); }   // weathered: faded, dirty paint
await io.write(process.argv[3], d);
console.log('meshes', d.getRoot().listMeshes().length, 'prims', d.getRoot().listMeshes().reduce((a, m) => a + m.listPrimitives().length, 0), 'mats', d.getRoot().listMaterials().length);
