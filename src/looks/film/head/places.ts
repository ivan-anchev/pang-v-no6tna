import { smoothstep, type Vec3 } from '../../../geometry/sdf';

/** Where things are on a face, the same on both men, as their heads are fitted from one model. In head space, in centimetres. */

/** Brows and lashes come in one bundle. A brow is thickest in the middle and thins out towards both ends. */
export function browCover([x, y]: Vec3): number {
  const aside = Math.abs(x);
  return y < 0.78 ? 0 : smoothstep(0.9, 2.4, aside) * smoothstep(5.9, 4.2, aside);
}

/** The roots of the upper lashes lie in a bow above the lower ones. */
export function upperLashCover([x, y]: Vec3): number {
  const aside = Math.abs(x) - 3.08;
  return y < 0.75 && y > -0.2 - 0.06 * aside * aside ? 1 : 0;
}
