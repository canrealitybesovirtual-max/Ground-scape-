// The visual theme, shared by the PC post pass and (in VR) the end of every material's shader:
// exposure -> ACES tone map -> grain -> Bayer 4x4 dither onto the reference palette + red accent.
import * as THREE from 'three';

// Palette sampled from the owner's reference photo (dark navy -> fog lavender -> white) + one red accent.
const PAL = ['#0a0d18', '#1f2433', '#4a5068', '#9a9cb4', '#e6e4ee'];
const ACC = ['#2a1416', '#b0544a', '#e3b2a8'];
const v3 = h => new THREE.Color().setStyle(h, THREE.LinearSRGBColorSpace); // stored as authored: written straight to the screen

export const LOOK = {
  uExp: { value: 1 }, uFrame: { value: 0 }, uXR: { value: 0 }, uVig: { value: 0 },
  uFB: { value: new THREE.Vector2(1, 1) },   // VR: framebuffer size (both eyes side by side)
  uPal: { value: PAL.map(v3) }, uAcc: { value: ACC.map(v3) },
};

export const LOOK_GLSL = /* glsl */`
uniform float uExp, uFrame, uXR, uVig; uniform vec2 uFB; uniform vec3 uPal[5], uAcc[3];
float lkBayer(vec2 p){
  int i=int(mod(p.x,4.))+int(mod(p.y,4.))*4; float m[16];
  m[0]=0.;m[1]=8.;m[2]=2.;m[3]=10.;m[4]=12.;m[5]=4.;m[6]=14.;m[7]=6.;
  m[8]=3.;m[9]=11.;m[10]=1.;m[11]=9.;m[12]=15.;m[13]=7.;m[14]=13.;m[15]=5.;
  for(int k=0;k<16;k++) if(k==i) return (m[k]+.5)/16.;
  return .5;
}
float lkHash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
// lin: linear scene radiance; px: dither cell; vig: 0..1 darkening from the screen edge
vec3 lookQuant(vec3 lin, vec2 px, float vig){
  vec3 x=lin*uExp; vec3 c=pow(clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.),vec3(1./2.2));
  float mx=max(c.r,max(c.g,c.b)), mn=min(c.r,min(c.g,c.b));
  float lum=dot(c,vec3(.2126,.7152,.0722))*(1.-vig);
  lum+=(lkHash(px+floor(uFrame/3.)*17.)-.5)*.035;
  float th=lkBayer(px);
  if(mx-mn>.22 && c.r>c.g*1.35){ float v=clamp(lum*2.2,0.,1.)*2.; float i=floor(v); if(v-i>th) i+=1.; return i<.5?uAcc[0]:i<1.5?uAcc[1]:uAcc[2]; }
  float v=clamp(lum,0.,1.)*4.; float i=floor(v); if(v-i>th) i+=1.;
  return i<.5?uPal[0]:i<1.5?uPal[1]:i<2.5?uPal[2]:i<3.5?uPal[3]:uPal[4];
}`;

// VR: appended to every material so the headset shows the same look. Dither cells are 2x2 eye pixels,
// locked to the eye (they do not swim). Comfort vignette per eye while moving or turning with the stick.
export const LOOK_XR_TAIL = /* glsl */`
if(uXR>.5){
  vec2 eye=vec2(mod(gl_FragCoord.x,uFB.x*.5)/(uFB.x*.5), gl_FragCoord.y/uFB.y)-.5;
  float vig=max(.45*smoothstep(.3,.7,length(eye)), uVig*smoothstep(.18,.42,length(eye)));
  gl_FragColor.rgb=lookQuant(gl_FragColor.rgb, floor(gl_FragCoord.xy/2.), vig);
}`;
