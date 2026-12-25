import { dot, max, mix, sRGBTransferOETF, vec3, vec4 } from 'three/tsl';
import type { Node } from 'three/webgpu';

const EXPOSURE = 0.85;
/** How much of each colour's light the other two dyes take up. It is what turns the brightest colours pale. */
const SPILL = 0.06;
const LUMINANCE = vec3(0.2126, 0.7152, 0.0722);

/** Turns light into colours for the screen as a camera does: each colour on its own along an S, dark parts deep and bright ones rolling off towards white. */
export function develop(light: Node<'vec4'>): Node<'vec4'> {
  const exposed = max(light.rgb, 0).mul(EXPOSURE);
  const caught = mix(exposed, vec3(dot(exposed, LUMINANCE)), SPILL);
  const print = caught.mul(caught.mul(2.51).add(0.03)).div(caught.mul(caught.mul(2.43).add(0.59)).add(0.14)).clamp(0, 1);
  return vec4(sRGBTransferOETF(print) as Node<'vec3'>, 1);
}
