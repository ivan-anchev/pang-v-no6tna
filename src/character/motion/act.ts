import { combinePoses, mapPose, type Pose } from '../rig/pose';
import type { Move } from './track';

/** The ways his legs can hold him up. What his upper body does has a version for each. */
export type Stance = 'standing' | 'low' | 'airborne';

/** What a move adds, moment by moment, to the pose it starts and ends in. It never moves his feet: those belong to his legs. */
export interface Addition {
  duration: number;
  sample: (time: number) => Pose;
}

export function additionTo(base: Pose, { duration, sample }: Move): Addition {
  return {
    duration,
    sample: (time) => mapPose(combinePoses([sample(time), base], (at, from) => at - from), (added, channel) =>
      channel === 'footL' || channel === 'footR' ? [0, 0, 0] : added),
  };
}

/** Something his upper body does, as what it adds to the pose each stance holds him in. */
export type Act = Record<Stance, Addition> & {
  /** The steps that go with it when his feet have nothing else to do. */
  footwork?: Move;
};
