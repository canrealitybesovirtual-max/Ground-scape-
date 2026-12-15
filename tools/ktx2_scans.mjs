// Scan textures (assets/tex/*.jpg) -> assets/tex/vr/*.ktx2 for headsets (world.js vrTextures): UASTC with Zstd
// and mips, GPU-compressed, about a quarter of the memory. Colour maps sRGB, normal maps in normal-map mode,
// y flipped to match the JPGs' flipY. Writes index.json (the list the game preloads).
// usage: npm i ktx2-encoder sharp && node tools/ktx2_scans.mjs assets/tex assets/tex/vr
import { encodeToKTX2 } from 'ktx2-encoder';
import sharp from 'sharp'; import fs from 'fs'; import path from 'path';
const [, , src, dst, only] = process.argv; fs.mkdirSync(dst, { recursive: true });
const dec = async b => { const { data, info } = await sharp(b).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { width: info.width, height: info.height, data: new Uint8Array(data) }; };
const names = [];
for (const f of fs.readdirSync(src).filter(f => f.endsWith('.jpg') && (!only || f.includes(only)))) {
  const kind = f.replace('.jpg', '').split('_').pop(), t0 = Date.now();
  const out = await encodeToKTX2(new Uint8Array(fs.readFileSync(path.join(src, f))), { imageDecoder: dec, isUASTC: true, needSupercompression: true, enableRDO: kind !== 'n', rdoQualityLevel: 2,
    uastcLDRQualityLevel: 2, isNormalMap: kind === 'n', isPerceptual: kind === 'd', isSetKTX2SRGBTransferFunc: kind === 'd', generateMipmap: true, isYFlip: true });
  fs.writeFileSync(path.join(dst, f.replace('.jpg', '.ktx2')), out);
  names.push(f.replace('.jpg', ''));
  console.log(f, (fs.statSync(path.join(src, f)).size / 1024) | 0, '->', (out.length / 1024) | 0, 'KB', Date.now() - t0, 'ms');
}
if (!only) fs.writeFileSync(path.join(dst, 'index.json'), JSON.stringify(names));
