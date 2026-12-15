// Water: still ponds and the lake (wind ripples), and the creek (ripples carried downstream by the current).
// - Surface: a tileable ripple normal map made here from a capillary/gravity wave spectrum (random integer wave
//   vectors, slope amplitude ~ k^-0.5), sampled twice at different scales and drifts.
// - Light: dark tannin-stained boreal water, Fresnel (water n 1.33: F0 0.02) reflection of the night sky that the
//   forest edge cuts off near the horizon, the moon and every lamp/flashlight as sharp glints from the ripples.
// - Depth: the final heightfield as a texture, so shallows show the bed (Beer-Lambert) and the shore line is soft.
import * as THREE from 'three';
import { heightTexture, EXT, STEP, N } from './terrain.js';

function rippleNormals(S = 256) {
  let s = 1234567; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const W = [];
  for (let i = 0; i < 56; i++) {
    let kx, ky, k; do { kx = Math.round((rnd() * 2 - 1) * 22); ky = Math.round((rnd() * 2 - 1) * 22); k = Math.hypot(kx, ky); } while (k < 2 || k > 22);
    W.push([kx, ky, Math.pow(k, -1.5) * (.6 + .8 * rnd()), rnd() * 6.2832]);   // height ~ k^-1.5 -> slope ~ k^-0.5
  }
  const sx = new Float32Array(S * S), sy = new Float32Array(S * S); let m = 0;
  for (const [kx, ky, a, ph] of W) for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const c = Math.cos(6.2832 * (kx * i + ky * j) / S + ph) * a * 6.2832; sx[j * S + i] += c * kx; sy[j * S + i] += c * ky;
  }
  for (let i = 0; i < S * S; i++) m = Math.max(m, Math.abs(sx[i]), Math.abs(sy[i]));
  const d = new Uint8Array(S * S * 4);
  for (let i = 0; i < S * S; i++) { d[i * 4] = 128 + 127 * sx[i] / m; d[i * 4 + 1] = 128 + 127 * sy[i] / m; d[i * 4 + 2] = 255; d[i * 4 + 3] = 255; }   // slopes, -1..1 of the peak
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}

let NRM = null, HT = null;
// onBeforeCompile hook (world.js wraps it in the shared look shader); flow: the creek
export function waterPatch(flow) {
  NRM ??= rippleNormals(); HT ??= heightTexture();
  return sh => {
    Object.assign(sh.uniforms, { wN: { value: NRM }, wH: { value: HT }, wHS: { value: new THREE.Vector3(EXT, STEP, N) } });
    sh.vertexShader = `varying vec3 vWP;${flow ? ' attribute vec2 aFlow; varying vec2 vFl;' : ''}\n` + sh.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.)).xyz;${flow ? ' vFl = aFlow;' : ''}`);
    sh.fragmentShader = `varying vec3 vWP;${flow ? ' varying vec2 vFl;' : ''} uniform sampler2D wN, wH; uniform vec3 wHS, uWind; uniform float uTime;
vec2 wSl(vec2 uv) { return texture2D(wN, uv).xy * 2. - 1.; }
` + sh.fragmentShader
      .replace('#include <normal_fragment_maps>', flow ? `
 vec2 fd = length(vFl) > .01 ? normalize(vFl) : vec2(0., 1.), fs = vec2(fd.y, -fd.x), q = vec2(dot(vWP.xz, fs), dot(vWP.xz, fd));   // metres across / along the current
 vec2 nq = wSl((q - vec2(0., uTime * .5)) / 2.6) * .42 + wSl((q * vec2(1.6, 1.) + vec2(.37, -uTime * .68)) / 1.3) * .3;   // stretched along the flow, the small chop runs faster
 vec2 sl = fs * nq.x + fd * nq.y;
 vec3 wn = normalize(vec3(-sl.x, 1., -sl.y)); normal = normalize((viewMatrix * vec4(wn, 0.)).xyz);` : `
 float wk = .22 + .3 * clamp(uWind.z / 7., 0., 1.);   // wind ruffles the open water
 vec2 sl = (wSl((vWP.xz + uWind.xy * uTime * .04) / 4.7) * .6 + wSl((vWP.xz - vec2(uTime * .031, -uTime * .017)) / 1.9 + .41) * .4) * wk;
 vec3 wn = normalize(vec3(-sl.x, 1., -sl.y)); normal = normalize((viewMatrix * vec4(wn, 0.)).xyz);`)
      .replace('#include <color_fragment>', `#include <color_fragment>
 float wDep = vWP.y - texture2D(wH, ((vWP.xz + wHS.x) / wHS.y + .5) / wHS.z).r;   // water over the bed under this pixel
 diffuseColor.a = 1. - exp(-max(0., wDep) * 2.4);   // tannin water: the bed fades out by ~1 m`)
      .replace('#include <opaque_fragment>', `
 vec3 wV = normalize(cameraPosition - vWP), wR = reflect(-wV, wn); float wF = .02 + .98 * pow(1. - clamp(dot(wn, wV), 0., 1.), 5.);
 #ifdef USE_FOG
 outgoingLight += wF * fogColor * mix(.07, 1., smoothstep(.05, .3, wR.y));   // the sky, cut off low down by the dark treeline
 #endif
 gl_FragColor = vec4(outgoingLight, mix(diffuseColor.a, 1., wF));`);
  };
}

export function waterMaterial() {
  // tannin-brown body (boreal creeks and bog pools), glassy surface: roughness only for the ripples' sub-pixel spread
  return new THREE.MeshStandardMaterial({ color: 0x2a2114, roughness: .14, metalness: 0, transparent: true, side: THREE.DoubleSide });
}
