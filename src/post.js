// Look layer: low-res render, exposure + tone map, Bayer 4x4 dither onto the reference palette,
// faint grain, vignette, rounded frame. Everything before this runs in physical light units.
import * as THREE from 'three';

// Palette sampled from the owner's reference photo (dark navy -> fog lavender -> white) + one red accent.
const PAL = ['#0a0d18', '#1f2433', '#4a5068', '#9a9cb4', '#e6e4ee'];
const ACC = ['#2a1416', '#b0544a', '#e3b2a8'];
const v3 = h => new THREE.Color().setStyle(h, THREE.LinearSRGBColorSpace); // stored as authored: written straight to the screen

const FS = /* glsl */`
precision highp float;
uniform sampler2D tScene;
uniform vec2 res;          // low-res render size
uniform float exposure, time, frame;
uniform vec3 pal[5], acc[3];
varying vec2 vUv;
float bayer(vec2 p){
  int x=int(mod(p.x,4.)),y=int(mod(p.y,4.));
  int i=x+y*4; float m[16];
  m[0]=0.;m[1]=8.;m[2]=2.;m[3]=10.;m[4]=12.;m[5]=4.;m[6]=14.;m[7]=6.;
  m[8]=3.;m[9]=11.;m[10]=1.;m[11]=9.;m[12]=15.;m[13]=7.;m[14]=13.;m[15]=5.;
  for(int k=0;k<16;k++) if(k==i) return (m[k]+.5)/16.;
  return .5;
}
float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){
  vec2 px=floor(vUv*res), uv=(px+.5)/res;
  // rounded frame like the reference
  float k=res.y/360.; vec2 q=abs(px+.5-res*.5)-(res*.5-vec2(7.*k)); float rad=13.*k;
  float frameD=length(max(q+rad,0.))-rad;
  if(frameD>0.){ gl_FragColor=vec4(.02,.024,.03,1.); return; }
  vec3 c=texture2D(tScene,uv).rgb*exposure;
  c=pow(aces(c),vec3(1./2.2));
  float mx=max(c.r,max(c.g,c.b)), mn=min(c.r,min(c.g,c.b));
  float lum=dot(c,vec3(.2126,.7152,.0722));
  vec2 d=uv-.5; d.x*=res.x/res.y*.62;
  lum*=mix(1.,.55,smoothstep(.25,.75,length(d)));
  lum+=(hash(px+floor(frame/3.)*17.)-.5)*.035;
  float th=bayer(px);
  if(mx-mn>.22 && c.r>c.g*1.35){ // red accent ramp
    float v=clamp(lum*2.2,0.,1.)*2.; float i=floor(v); if(v-i>th) i+=1.;
    gl_FragColor=vec4(i<.5?acc[0]:i<1.5?acc[1]:acc[2],1.); return;
  }
  float v=clamp(lum,0.,1.)*4.; float i=floor(v); if(v-i>th) i+=1.;
  vec3 o=i<.5?pal[0]:i<1.5?pal[1]:i<2.5?pal[2]:i<3.5?pal[3]:pal[4];
  gl_FragColor=vec4(o,1.);
}`;

// Render lines: more lines = smaller pixels, more detail. ?lines=360 gives the chunkier original.
const LINES = Math.min(1080, Math.max(240, +new URLSearchParams(location.search).get('lines') || 540));
export function makePost(renderer) {
  const rt = new THREE.WebGLRenderTarget(640, 360, { type: THREE.HalfFloatType, samples: 0 });
  rt.texture.minFilter = rt.texture.magFilter = THREE.NearestFilter;
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      tScene: { value: rt.texture }, res: { value: new THREE.Vector2(640, 360) },
      exposure: { value: 1 }, time: { value: 0 }, frame: { value: 0 },
      pal: { value: PAL.map(v3) }, acc: { value: ACC.map(v3) },
    },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: FS, depthTest: false, depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false;
  const scene = new THREE.Scene(); scene.add(quad);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  let frame = 0;
  function resize(w, h) { // keep 360 lines, width follows the window shape
    const H = LINES, W = Math.round(H * w / h);
    rt.setSize(W, H); mat.uniforms.res.value.set(W, H);
  }
  function render(sceneW, camW, exposure) {
    renderer.setRenderTarget(rt); renderer.render(sceneW, camW);
    renderer.setRenderTarget(null);
    mat.uniforms.exposure.value = exposure; mat.uniforms.frame.value = frame++;
    renderer.render(scene, cam);
  }
  return { resize, render, lines: LINES };
}
