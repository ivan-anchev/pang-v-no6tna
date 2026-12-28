import { dot, max, mix, sRGBTransferEOTF, sRGBTransferOETF, vec3, vec4 } from 'three/tsl';
import type { Node } from 'three/webgpu';

const EXPOSURE = 0.85;
/** How much of each colour's light the other two dyes take up. It is what turns the brightest colours pale. */
const SPILL = 0.06;
const LUMINANCE = vec3(0.2126, 0.7152, 0.0722);

/** The S along which each colour goes: `(a·x² + b·x) / (c·x² + d·x + e)`. */
const CURVE = { a: 2.51, b: 0.03, c: 2.43, d: 0.59, e: 0.14 };
/** Light brighter than this all comes out as good as white, so there is no telling from a colour how bright it was. */
const WHITE = 4;
/** Light this bright is halfway to the brightest there is in a blend. */
const HALFWAY = 0.5;
/** How near to that a blend gets, so that there is still light to be got out of it. */
const BRIGHTEST = 0.999;

/** Turns light into colours for the screen as a camera does: each colour on its own along an S, dark parts deep and bright ones rolling off towards white. */
export function develop(light: Node<'vec4'>): Node<'vec4'> {
  const exposed = max(light.rgb, 0).mul(EXPOSURE);
  const caught = mix(exposed, vec3(dot(exposed, LUMINANCE)), SPILL);
  const print = caught.mul(caught.mul(CURVE.a).add(CURVE.b)).div(caught.mul(caught.mul(CURVE.c).add(CURVE.d)).add(CURVE.e)).clamp(0, 1);
  return vec4(sRGBTransferOETF(print) as Node<'vec3'>, 1);
}

/** The same colours in a form that `undeveloped` gets the light out of again: besides them, how many times brighter than white it was. Mixing these mixes light as it looks. */
export function developedToGoBack(light: Node<'vec4'>): Node<'vec4'> {
  const brighter = max(light.r, light.g, light.b).div(WHITE).max(1).toVar();
  return vec4(develop(vec4(light.rgb.div(brighter), 1)).rgb, brighter);
}

/** The light in what `developedToGoBack` made. */
export function undeveloped(colour: Node<'vec4'>): Node<'vec4'> {
  const print = (sRGBTransferEOTF(colour.rgb) as Node<'vec3'>).toVar();
  // The S backwards, which is where a parabola meets zero.
  const [square, line] = [print.mul(CURVE.c).sub(CURVE.a), print.mul(CURVE.d).sub(CURVE.b)];
  const caught = line.add(line.mul(line).sub(square.mul(print).mul(4 * CURVE.e)).sqrt()).div(square.mul(-2)).toVar();
  return vec4(caught.sub(dot(caught, LUMINANCE).mul(SPILL)).div((1 - SPILL) * EXPOSURE).max(0).mul(colour.a), 1);
}

/** Light in a form that mixes nearly as it looks, however bright it is, and that takes no more than three numbers. */
export const toBlend = (light: Node<'vec3'>): Node<'vec3'> => light.div(light.add(HALFWAY)).sqrt();

/** The light in what `toBlend` made. */
export function blended(colour: Node<'vec3'>): Node<'vec3'> {
  const share = colour.clamp(0, BRIGHTEST).pow2().toVar();
  return share.mul(HALFWAY).div(share.oneMinus());
}
