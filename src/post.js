// Look layer (PC): scene render, exposure + tone map + palette grade + film grain (look.js), a slight
// fisheye lens bend toward the edges with a touch of edge colour fringe, vignette, rounded frame.
// Everything before this runs in physical light units.
import * as THREE from 'three';
import { LOOK, LOOK_GLSL } from './look.js';

const FS = /* glsl */`
precision highp float;
uniform sampler2D tScene;
uniform vec2 res;          // low-res render size
varying vec2 vUv;
${LOOK_GLSL}
uniform float uLens;
void main(){
  vec2 px=vUv*res;
  float k=res.y/360.; vec2 q=abs(px-res*.5)-(res*.5-vec2(7.*k)); float rad=13.*k;   // rounded frame like the reference
  if(length(max(q+rad,0.))-rad>0.){ gl_FragColor=vec4(.02,.024,.03,1.); return; }
  // barrel (fisheye) bend: straight in the middle, bowing toward the edges
  vec2 c=vUv-.5, a=vec2(res.x/res.y,1.); float r2=dot(c*a,c*a);
  vec2 uv=.5+c*(1.-uLens*r2)/(1.-uLens*.35);
  vec2 ca=c*r2*.004;   // slight colour fringe at the edges, like a cheap wide lens (after the grade)
  vec2 d=c; d.x*=res.x/res.y*.62; float vig=.45*smoothstep(.25,.75,length(d)); vec2 g=floor(px);
  vec3 m=lookGrade(texture2D(tScene,uv).rgb, g, vig);
  gl_FragColor=vec4(lookGrade(texture2D(tScene,uv+ca).rgb, g, vig).r, m.g, lookGrade(texture2D(tScene,uv-ca).rgb, g, vig).b, 1.);
}`;

// Render lines: default follows the window (sharp); ?lines=540 or 360 for a softer, older look.
const LQ = +new URLSearchParams(location.search).get('lines'), LINES = LQ ? Math.min(1440, Math.max(240, LQ)) : 0;
export function makePost(renderer) {
  const rt = new THREE.WebGLRenderTarget(640, 360, { type: THREE.HalfFloatType, samples: 4 });   // MSAA: smooth edges, alpha-to-coverage on foliage
  rt.texture.minFilter = rt.texture.magFilter = THREE.LinearFilter;   // the lens bend resamples smoothly
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      tScene: { value: rt.texture }, res: { value: new THREE.Vector2(640, 360) }, uLens: { value: .12 }, ...LOOK,
    },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: FS, depthTest: false, depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false;
  const scene = new THREE.Scene(); scene.add(quad);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  function resize(w, h) {
    const H = LINES || Math.min(1440, h), W = Math.round(H * w / h); out.lines = H;
    rt.setSize(W, H); mat.uniforms.res.value.set(W, H);
  }
  function render(sceneW, camW) {
    renderer.setRenderTarget(rt); renderer.render(sceneW, camW);
    renderer.setRenderTarget(null);
    renderer.render(scene, cam);
  }
  const out = { resize, render, lines: LINES || 720 };
  return out;
}
