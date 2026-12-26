import { combinePoses, mapPose, type Pose } from '../rig/pose';
import type { Stride } from './stride';
import type { Move } from './track';

/** The ways his legs can hold him up. What his upper body does has a version for each. */
export type Stance = 'standing' | 'low' | 'airborne';

/** What an act adds, moment by moment, to the pose his legs hold him in. */
export interface Addition {
  duration: number;
  /** When a blow has lost its weight, in seconds, if his fist goes on out after that. */
  spentBy?: number;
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
  /** How far off the other man is best for what he strikes with, in metres. He steps in by no more than is missing. */
  strikesFrom: number;
  /** How it goes as he follows up on a blow that has just landed: up to `metres` further forward, where he stays, as the other man has been knocked back. */
  followsUp?: { create: (distance: number, stays: number) => Move; metres: number };
  /** How far he gives way to make that room when the other is nearer, in metres. */
  givesWay: number;
}

/** Steps he sees through, which leave him `metres` further forward. Held back, he strikes where he stands. */
export const stepsInto = (create: Stride['create'], metres: number, strikesFrom: number, givesWay = 0): Footwork => (
  { create, reach: { held: { forward: metres, back: 0 }, free: metres }, seenThrough: true, strikesFrom, givesWay }
);

/** How far he goes after a man he has just hit, in metres. */
const GOES_AFTER = 0.4;

/** Goes with something quick, unless his legs are taking him elsewhere: he throws his weight up to `metres` forward and is back where he stood. */
export const leansInto = (create: (distance: number, stays?: number) => Move, metres: number, strikesFrom: number): Footwork => (
  { create, reach: { held: { forward: metres, back: metres }, free: metres }, seenThrough: false, strikesFrom, givesWay: 0, followsUp: { create, metres: GOES_AFTER } }
);

/** Something his upper body does, as what it adds to the pose each stance holds him in, with the steps that go with it. */
export type Act = Record<Stance, Addition> & {
  /** How long before he lands he has to start it to do it in the air, in seconds. Later than that, he does it once he is down. Without it, any moment will do. */
  airTime?: number;
  footwork?: Partial<Record<Exclude<Stance, 'airborne'>, Footwork>>;
};
