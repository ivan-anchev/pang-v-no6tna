import { combinePoses, mapPose, type Pose } from '../rig/pose';
import type { Stride } from './stride';
import type { Move } from './track';

/** The ways his legs can hold him up. What his upper body does has a version for each. */
export type Stance = 'standing' | 'low' | 'airborne';

/** What an act adds, moment by moment, to the pose his legs hold him in. */
export interface Addition {
  duration: number;
  /** `carried` is that pose. Only what throws a leg in the air has to know it: everything else leaves his feet to his legs. */
  sample: (time: number, carried: Pose) => Pose;
}

/** What a move adds to the pose it starts and ends in. */
export function additionTo(base: Pose, { duration, sample }: Move): Addition {
  return {
    duration,
    sample: (time) => mapPose(combinePoses([sample(time), base], (at, from) => at - from), (added, channel) =>
      channel === 'footL' || channel === 'footR' ? [0, 0, 0] : added),
  };
}

/** Adds nothing for a while, as his legs do it all. */
export const nothingFor = (duration: number): Addition => ({ duration, sample: (_, carried) => mapPose(carried, () => [0, 0, 0]) });

/** What his legs do to go with an act. */
export interface Footwork extends Stride {
  /** Whether they see it through whatever else is asked of them, as in a kick. Otherwise it is only for when they have nothing better to do. */
  seenThrough: boolean;
}

/** Steps he sees through, which leave him `metres` further forward. Held back, he strikes where he stands. */
export const stepsInto = (create: Stride['create'], metres: number): Footwork => ({ create, reach: { held: { forward: metres, back: 0 }, free: metres }, seenThrough: true });

/** Goes with something quick, unless his legs are taking him elsewhere, and leaves him where he stood. */
export const onTheSpot = (move: Move): Footwork => ({ create: () => move, reach: { held: { forward: 0, back: 0 }, free: 0 }, seenThrough: false });

/** Something his upper body does, as what it adds to the pose each stance holds him in, with the steps that go with it. */
export type Act = Record<Stance, Addition> & {
  /** How long before he lands he has to start it to do it in the air, in seconds. Later than that, he does it once he is down. Without it, any moment will do. */
  airTime?: number;
  footwork?: Partial<Record<Exclude<Stance, 'airborne'>, Footwork>>;
};
