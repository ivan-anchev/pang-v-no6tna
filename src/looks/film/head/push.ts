import type { Vec3 } from '../../../geometry/sdf';
import type { Clay } from './clay';

/** One press of a thumb into a face, in head space and centimetres. Off the middle it is done on both sides. */
export interface Push {
  at: Vec3;
  /** How far it is felt, all round or along each axis. */
  reach: number | Vec3;
  /** Felt just as much almost all the way out, instead of less and less. */
  firm?: boolean;
  /** Which way it moves what is there. */
  by?: Vec3;
  /** How much bigger it makes what is there, along each axis: 0 leaves it as it is. */
  grow?: number | Vec3;
}

const each = (value: number | Vec3): Vec3 => (typeof value === 'number' ? [value, value, value] : value);

/** Presses a face into shape, all of it at once. What moves a place that grew has that much further to go. */
export function press(clay: Clay, pushes: readonly Push[]): void {
  const all = pushes.flatMap(mirrored);
  for (let i = 0; i < clay.count; i++) {
    const place = clay.place(i);
    const [moved, grown] = [[0, 0, 0], [0, 0, 0]];
    for (const { at, reach, firm, by, grow } of all) {
      const away = place.reduce((sum, value, axis) => sum + ((value - at[axis]!) / reach[axis]!) ** 2, 0);
      const share = Math.exp(-(firm ? away * away : away));
      if (share < 1e-3) continue;
      for (let axis = 0; axis < 3; axis++) {
        moved[axis]! += share * (by[axis]! + grow[axis]! * (place[axis]! - at[axis]!));
        grown[axis]! += share * grow[axis]!;
      }
    }
    for (let axis = 0; axis < 3; axis++) {
      clay.at[i * 3 + axis]! += moved[axis]!;
      for (const move of clay.moves) move[i * 3 + axis]! *= 1 + grown[axis]!;
    }
  }
}

function mirrored({ at, reach, by = [0, 0, 0], grow = 0, firm = false }: Push): { at: Vec3; reach: Vec3; firm: boolean; by: Vec3; grow: Vec3 }[] {
  const push = { at, reach: each(reach), firm, by, grow: each(grow) };
  if (at[0] === 0) return [push];
  return [push, { ...push, at: [-at[0], at[1], at[2]], by: [-by[0], by[1], by[2]] }];
}
