// The flashlight is a tactical LED light (~1000 lm class): settings cycled on its tail switch. Real LED numbers:
// HIGH 1000 lm / ~12 000 cd, MEDIUM 400 lm, LOW 60 lm (ANSI FL1); red and green filters for night work, which
// leave the eyes' night adaptation mostly as it was (rods barely see red). Drain is relative to the old 300 lm cells.
import * as THREE from 'three';

export const LED = [
  { name: 'HIGH', cd: 12000, color: 0xeef3ff, drain: 2.2, white: true },    // cool white ~6000 K
  { name: 'MEDIUM', cd: 4500, color: 0xf2f4ff, drain: 1, white: true },
  { name: 'LOW', cd: 800, color: 0xfff1dc, drain: .25, white: true },       // warmer at low current
  { name: 'RED', cd: 1800, color: 0xff2412, drain: .3, white: false },       // ~625 nm
  { name: 'GREEN', cd: 2600, color: 0x3cff6a, drain: .35, white: false },    // ~525 nm: the eye's most sensitive colour
];
export const BEAM_ANGLE = THREE.MathUtils.degToRad(34);   // spill edge (half angle); the hotspot is ~7 degrees
const SAG = new THREE.Color(0xffa648);   // the cells running flat: the LED dims and its white turns warm
export function ledColor(mode, cell, out) { out.setHex(LED[mode].color); if (LED[mode].white && cell < 1) out.lerp(SAG, (1 - cell) * .8); return out; }

// the beam pattern: a hot centre from the reflector (~7 degrees), a corona with the faint rings of a smooth-reflector
// LED, and a soft spill falling to the edge of the cone. Worked out in the light loop of every material (the
// flashlights are the spot lights with exactly this cone), not with SpotLight.map: a map per light puts the ground
// shader over the 16 textures most GPUs allow, and it then does not draw at all.
export const VM = { value: 1 };
export function viewmodel(m) { const f = m.onBeforeCompile; m.defines = { ...m.defines, VIEWMODEL: 1 }; m.onBeforeCompile = (sh, r) => { f.call(m, sh, r); sh.uniforms.uVM = VM; }; return m; }
const COS = Math.cos(BEAM_ANGLE).toFixed(7), TAN = Math.tan(BEAM_ANGLE).toFixed(7);
const OLD = 'return smoothstep( coneCosine, penumbraCosine, angleCosine );', CH = THREE.ShaderChunk.lights_pars_begin;
if (!CH.includes(OLD)) console.warn('led.js: three changed getSpotAttenuation, the flashlights are plain cones');
THREE.ShaderChunk.lights_pars_begin = '#ifdef VIEWMODEL\nuniform float uVM;\n#endif\n' + CH.replace(OLD, `if ( abs( coneCosine - ${COS} ) < 1e-5 ) {
    if ( angleCosine <= coneCosine ) return 0.;
    float r = sqrt( max( 0., 1. - angleCosine * angleCosine ) ) / angleCosine / ${TAN};   // 0 centre .. 1 cone edge
    float b = exp( - r * r / .04 ) + .3 * exp( - r * r / .2025 ) + .1 * pow( 1. - min( r, 1. ), .6 );
    #ifdef VIEWMODEL
     b = min( b, .15 ) * uVM;
    #endif
    return min( 1., b * ( 1. + .06 * sin( r * 70. ) * exp( - r * 3. ) ) ) * min( 1., ( 1. - r ) * 12. );
  }
  ${OLD}`);
