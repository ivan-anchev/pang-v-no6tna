import { BIND_JOINTS, type Side } from '../character/rig/skeleton';
import type { Vec3 } from '../geometry/sdf';
import type { Man } from './men';

/** The soles of the two of them on the floor, for tests. */

const SIDES = ['L', 'R'] as const satisfies readonly Side[];

/** The ends of his sole on the stage. */
export const heelOf = (man: Man, side: Side): Vec3 => man.onStage(`foot${side}`, [BIND_JOINTS[`toes${side}`][0], 0, -0.075]);
export const ballOf = (man: Man, side: Side): Vec3 => man.onStage(`toes${side}`, [BIND_JOINTS[`toes${side}`][0], 0, 0.11]);

/** Metres an end of a sole may be off the floor and still touch it. */
const TOUCHES = 0.002;

/** The furthest any of those ends of his soles slides while it is on the floor, picture by picture. */
export function slides(man: Man, ends: readonly ((man: Man, side: Side) => Vec3)[] = [heelOf, ballOf]) {
  const put = new Map<string, Vec3>();
  let furthest = 0;
  return {
    see: () => SIDES.forEach((side) => ends.forEach((endOf) => {
      const [key, at] = [`${side} ${endOf.name}`, endOf(man, side)];
      if (at[1] > TOUCHES) return void put.delete(key);
      const from = put.get(key) ?? at;
      put.set(key, from);
      furthest = Math.max(furthest, Math.hypot(at[0] - from[0], at[2] - from[2]));
    })),
    get furthest() { return furthest; },
  };
}
