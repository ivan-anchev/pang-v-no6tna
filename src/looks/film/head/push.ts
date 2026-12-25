import type { Vec3 } from '../../../geometry/sdf';
import type { Clay } from './clay';

/** One press of a thumb into a face, in head space and centimetres. Off the middle it is done on both sides. */
export interface Push {
  at: Vec3;
  /** How far it is felt along each axis. */
  reach: Vec3;
  /** Which way it moves what is there. */
  by: Vec3;
}

/** Presses a face into shape, all of it at once. */
export function press(clay: Clay, pushes: readonly Push[]): void {
  const all = pushes.flatMap(onBothSides);
  for (let i = 0; i < clay.count; i++) {
    const place = clay.place(i);
    for (const { at, reach, by } of all) {
      const share = Math.exp(-place.reduce((sum, value, axis) => sum + ((value - at[axis]!) / reach[axis]!) ** 2, 0));
      for (let axis = 0; axis < 3; axis++) clay.at[i * 3 + axis]! += share * by[axis]!;
    }
  }
}

function onBothSides(push: Push): Push[] {
  const { at, reach, by } = push;
  return at[0] === 0 ? [push] : [push, { at: [-at[0], at[1], at[2]], reach, by: [-by[0], by[1], by[2]] }];
}
