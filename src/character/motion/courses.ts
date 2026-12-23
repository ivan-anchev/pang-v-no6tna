import type { Vec3 } from '../../geometry/sdf';

/** Where one channel of a pose is at each moment, for movements better described by a formula than by keys. */
export type Course = (time: number) => Vec3;

export interface Step {
  from: number;
  to: number;
  /** Where the foot comes down. */
  at: Vec3;
  /** How high it is carried, in metres. */
  lift: number;
}

/** A foot that stands still except for some steps. Each is one sweep: it leaves the floor before it travels and has arrived before it is down. */
export function footsteps(start: Vec3, steps: readonly Step[]): Course {
  return (time) => {
    let stands = start;
    for (const { from, to, at, lift } of steps) {
      if (time <= from) break;
      if (time < to) {
        const share = (time - from) / (to - from);
        const gone = share ** 3 * (10 - 15 * share + 6 * share ** 2);
        const along = (axis: 0 | 1 | 2) => stands[axis] + (at[axis] - stands[axis]) * gone;
        return [along(0), along(1) + lift * 16 * (share * (1 - share)) ** 2, along(2)];
      }
      stands = at;
    }
    return stands;
  };
}
