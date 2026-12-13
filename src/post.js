// Look layer: low-res render, exposure + tone map, Bayer 4x4 dither onto the reference palette,
// faint grain, vignette, rounded frame. Everything before this runs in physical light units.
import * as THREE from 'three';
import { LOOK, LOOK_GLSL } from './look.js';

const FS = /* glsl */`
precision highp float;
uniform sampler2D tScene;
uniform vec2 res;          // low-res render size
varying vec2 vUv;
${LOOK_GLSL}
void main(){
  vec2 px=floor(vUv*res), uv=(px+.5)/res;
  float k=res.y/360.; vec2 q=abs(px+.5-res*.5)-(res*.5-vec2(7.*k)); float rad=13.*k;   // rounded frame like the reference
  if(length(max(q+rad,0.))-rad>0.){ gl_FragColor=vec4(.02,.024,.03,1.); return; }
  vec2 d=uv-.5; d.x*=res.x/res.y*.62;
  gl_FragColor=vec4(lookQuant(texture2D(tScene,uv).rgb, px, .45*smoothstep(.25,.75,length(d))),1.);
}`;

// Render lines: more lines = smaller pixels, more detail. ?lines=360 gives the chunkier original.
const LINES = Math.min(1080, Math.max(240, +new URLSearchParams(location.search).get('lines') || 540));
export function makePost(renderer) {
  const rt = new THREE.WebGLRenderTarget(640, 360, { type: THREE.HalfFloatType, samples: 0 });
  rt.texture.minFilter = rt.texture.magFilter = THREE.NearestFilter;
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      tScene: { value: rt.texture }, res: { value: new THREE.Vector2(640, 360) }, ...LOOK,
    },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: FS, depthTest: false, depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false;
  const scene = new THREE.Scene(); scene.add(quad);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  function resize(w, h) { // keep 360 lines, width follows the window shape
    const H = LINES, W = Math.round(H * w / h);
    rt.setSize(W, H); mat.uniforms.res.value.set(W, H);
  }
  function render(sceneW, camW) {
    renderer.setRenderTarget(rt); renderer.render(sceneW, camW);
    renderer.setRenderTarget(null);
    renderer.render(scene, cam);
  }
  return { resize, render, lines: LINES };
}
