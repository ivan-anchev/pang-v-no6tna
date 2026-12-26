import { clamp, type Vec3 } from '../../geometry/sdf';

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

/** A foot in the middle of a step: where it is, and how fast it goes, in metres a second. */
export interface OnItsWay {
  at: Vec3;
  speed: Vec3;
}

/** A foot that stands still except for some steps. Each is one sweep: it leaves the floor before it travels and has arrived before it is down. One that is on its way already goes on into the first of them. */
export function footsteps(start: Vec3 | OnItsWay, steps: readonly Step[]): Course {
  const [first, ...rest] = steps;
  if (!first || !isOnItsWay(start)) return steppingFrom(start as Vec3, steps);
  const [lands, then] = [landing(start, first), steppingFrom(first.at, rest)];
  return (time) => (time < first.to ? lands(time) : then(time));
}

const isOnItsWay = (start: Vec3 | OnItsWay): start is OnItsWay => 'speed' in start;

/** At this many times its average speed or more a foot would get past where it comes down, and have to come back. */
export const MOST_HURRIED = 2.5;

/** From where a foot is in the air to where it comes down, out of the speed it has. */
function landing({ at: from, speed }: OnItsWay, { to, at, lift }: Step): Course {
  const carries = (axis: 0 | 1 | 2) => withoutPassing(at[axis] - from[axis], speed[axis] * to);
  // Upwards it may go as fast as it likes.
  const kept = [carries(0), Math.max(speed[1] * to, MOST_HURRIED * (at[1] - from[1])), carries(2)];
  return (time) => {
    const share = time / to;
    const [gone, going] = [share ** 3 * (10 - 15 * share + 6 * share ** 2), share - 6 * share ** 3 + 8 * share ** 4 - 3 * share ** 5];
    const along = (axis: 0 | 1 | 2) => from[axis] + (at[axis] - from[axis]) * gone + kept[axis]! * going;
    return [along(0), along(1) + lift * 16 * (share * (1 - share)) ** 2, along(2)];
  };
}

/** As much of what a speed would carry it as leaves it short of `distance`. */
const withoutPassing = (distance: number, carries: number): number => clamp(carries, Math.min(0, MOST_HURRIED * distance), Math.max(0, MOST_HURRIED * distance));

function steppingFrom(start: Vec3, steps: readonly Step[]): Course {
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
