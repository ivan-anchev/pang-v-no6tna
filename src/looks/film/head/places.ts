import type { Vec3 } from '../../../geometry/sdf';

/** Where things are on a face, the same on both men, as their heads are fitted from one model. In head space, in centimetres. */

/** Brows and lashes come in one bundle. */
export const isBrow = ([, y]: Vec3): boolean => y > 0.78;

/** The roots of the upper lashes lie in a bow above the lower ones. */
export function isUpperLash([x, y]: Vec3): boolean {
  const aside = Math.abs(x) - 3.08;
  return y < 0.75 && y > -0.2 - 0.06 * aside * aside;
}
