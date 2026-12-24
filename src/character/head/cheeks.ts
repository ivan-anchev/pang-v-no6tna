import type { Node } from 'three/webgpu';
import { abs, smoothstep } from 'three/tsl';

/** How freely his face gives at a point in head space, from 0 to 1: most on the cheeks and jowls, not at all at his lips, nose and eyes. */
export function cheekShare({ x, y, z }: Node<'vec3'>): Node<'float'> {
  const besideTheMouth = smoothstep(1.5, 5, abs(x));
  const belowTheEyes = smoothstep(-5, -1.5, y).oneMinus();
  const aboveTheNeck = smoothstep(-14, -9.5, y);
  return besideTheMouth.mul(belowTheEyes).mul(aboveTheNeck).mul(smoothstep(-1, 5, z));
}
