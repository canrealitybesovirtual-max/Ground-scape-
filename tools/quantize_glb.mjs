// Last pass for a heavy GLB: drop tangents, quantize vertex data (KHR_mesh_quantization). Usage: node tools/quantize_glb.mjs in.glb out.glb
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { quantize, prune } from '@gltf-transform/functions'; import draco3d from 'draco3dgltf';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule(), 'draco3d.encoder': await draco3d.createEncoderModule() });
const d = await io.read(process.argv[2]); for (const p of d.getRoot().listMeshes().flatMap(m => m.listPrimitives())) p.setAttribute('TANGENT', null);
await d.transform(quantize(), prune()); await io.write(process.argv[3], d);
