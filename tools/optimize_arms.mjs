// fps arms (DJMaesen, CC-BY 4.0): spec-gloss -> metal-rough, textures 1024 JPEG (normal 1024), unused UV sets dropped
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { metalRough, prune, dedup, textureCompress } from '@gltf-transform/functions'; import sharp from 'sharp';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(process.argv[2]);
await doc.transform(metalRough());
for (const p of doc.getRoot().listMeshes().flatMap(m => m.listPrimitives())) for (const a of ['TEXCOORD_1', 'TEXCOORD_2']) if (p.getAttribute(a)) p.setAttribute(a, null);
for (const m of doc.getRoot().listMaterials()) { m.getOcclusionTextureInfo()?.setTexCoord(0); console.log('mat', m.getName(), !!m.getBaseColorTexture(), !!m.getMetallicRoughnessTexture(), m.getRoughnessFactor(), m.getMetallicFactor()); }
for (const e of doc.getRoot().listExtensionsUsed()) if (/specular|ior/.test(e.extensionName)) e.dispose();   // the game's material reads colour, normal, roughness, AO
await doc.transform(prune(), dedup(), textureCompress({ encoder: sharp, targetFormat: 'jpeg', resize: [1024, 1024], quality: 88 }));
await io.write(process.argv[3], doc);
