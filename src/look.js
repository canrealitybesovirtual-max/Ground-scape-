// The visual theme, shared by the PC post pass and (in VR) the end of every material's shader:
// exposure -> ACES tone map -> smooth grade onto the reference palette (+ red accent) -> fine film grain.
// No dither pattern (owner's call): the palette is a continuous colour ramp.
import * as THREE from 'three';

// Palette sampled from the owner's reference photo (dark navy -> fog lavender -> white) + one red accent.
const PAL = ['#0a0d18', '#1f2433', '#4a5068', '#9a9cb4', '#e6e4ee'];
const ACC = ['#2a1416', '#b0544a', '#e3b2a8'];
const v3 = h => new THREE.Color().setStyle(h, THREE.LinearSRGBColorSpace); // stored as authored: written straight to the screen

export const LOOK = {
  uExp: { value: 1 }, uFrame: { value: 0 }, uXR: { value: 0 }, uVig: { value: 0 }, uLed: { value: 0 },
  uFB: { value: new THREE.Vector2(1, 1) },   // VR: framebuffer size (both eyes side by side)
  uPal: { value: PAL.map(v3) }, uAcc: { value: ACC.map(v3) },
};

export const LOOK_GLSL = /* glsl */`
uniform float uExp, uFrame, uXR, uVig, uLed; uniform vec2 uFB; uniform vec3 uPal[5], uAcc[3];
float lkHash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
vec3 lkRamp(vec3 p0, vec3 p1, vec3 p2, vec3 p3, vec3 p4, float v){   // v 0..1 through 5 stops
  v=clamp(v,0.,1.)*3.9999; float t=fract(v);   // 3.9999: full white stays white (at 4.0 fract wrapped to the 4th stop: speckle on lit surfaces)
  vec3 a=v<1.?p0:v<2.?p1:v<3.?p2:p3, b=v<1.?p1:v<2.?p2:v<3.?p3:p4;
  return mix(a,b,t);
}
// lin: linear scene radiance; px: pixel (grain seed); vig: 0..1 darkening toward the screen edge
vec3 lookGrade(vec3 lin, vec2 px, float vig){
  vec3 x=lin*uExp; vec3 c=pow(clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.),vec3(1./2.2));
  float mx=max(c.r,max(c.g,c.b)), mn=min(c.r,min(c.g,c.b));
  float lum=dot(c,vec3(.2126,.7152,.0722))*(1.-vig);
  // film grain: fine, moving every frame, strongest in the mid-tones like real stock
  float g=(lkHash(px+fract(uFrame*.137)*91.7)+lkHash(px*1.37+fract(uFrame*.311)*53.1)-1.)*.5;
  lum=max(0.,lum+g*.045*(.35+lum*(1.-lum)*2.6));
  vec3 grade=lkRamp(uPal[0],uPal[1],uPal[2],uPal[3],uPal[4],lum);
  float lm=max(max(lin.r,lin.g),max(lin.b,1e-6)); vec3 h=lin/lm;
  float led=uLed*max((1.-smoothstep(.06,.16,max(h.g,h.b)))*step(.999,h.r), (1.-smoothstep(.2,.4,max(h.r,h.b)))*step(.999,h.g));
  float red=smoothstep(.3,.45,mx-mn)*smoothstep(2.6,3.4,c.r/max(c.g,.01))*smoothstep(2.6,3.4,c.r/max(c.b,.01))*(1.-led);
  vec3 acc=lum<.5?mix(uAcc[0],uAcc[1],lum*2.):mix(uAcc[1],uAcc[2],(lum-.5)*2.);
  vec3 col=max(pow(h,vec3(1./2.2))*mx*(1.-vig)*.92,uPal[0]);
  return mix(mix(grade,acc,red),col,led*.85);
}`;

// VR: appended to every material so the headset shows the same look (grade + grain, no lens bend: a
// warped view in a headset makes people sick). Comfort vignette per eye while moving or turning with the stick.
export const LOOK_XR_TAIL = /* glsl */`
if(uXR>.5){
  vec2 eye=vec2(mod(gl_FragCoord.x,uFB.x*.5)/(uFB.x*.5), gl_FragCoord.y/uFB.y)-.5;
  float vig=max(.45*smoothstep(.3,.7,length(eye)), uVig*smoothstep(.18,.42,length(eye)));
  gl_FragColor.rgb=lookGrade(gl_FragColor.rgb, gl_FragCoord.xy, vig);
}`;
