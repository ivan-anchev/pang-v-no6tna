import { lerp, smoothstep } from '../../geometry/sdf';
import { blend } from '../../geometry/vec';
import { addPose, combinePoses, mapPose, type Channel, type Pose } from '../rig/pose';
import type { Planted, Stride } from './stride';
import type { Move } from './track';

/** The ways his legs can hold him up. What his upper body does has a version for each. */
export type Stance = 'standing' | 'low' | 'airborne';

/** What an act adds, moment by moment, to the pose his legs hold him in. */
export interface Addition {
  duration: number;
  /** When a blow gets to where it is thrown at, in seconds. The rest of it is what he needs to get over it, however soon it lands. */
  lands?: number;
  /** When it has lost its weight, in seconds, if his fist goes on out after that. */
  spentBy?: number;
  /** From when on he is free for anything else, in seconds, if that is before it is over. */
  freeFrom?: number;
  /** `carried` is that pose, and `untilLanding` how many seconds he is still in the air. Only what throws a leg there has to know them: everything else leaves his feet to his legs. */
  sample: (time: number, carried: Pose, untilLanding: number) => Pose;
}

/** What is left of a blow that has landed: he goes on from the moment `from` of it, gets `runsOn` seconds further while it holds them both, and is through with it `takes` seconds after that. */
export interface WayBack {
  from: number;
  runsOn: number;
  takes: number;
  /** How long he takes to be back up to his pace, in seconds. */
  getsGoing: number;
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

/**
 * What a walk leaves of how far a punch throws his hips, and how far his chest goes after it instead, in radians: up over his hips, that a
 * walk forward has got ahead of it, or out over them as they go the other way. `forHips` is how much more it goes for every metre they don't.
 */
const ON_A_WALK = { forward: { hips: 0.4, chest: 0.02, forHips: 0 }, back: { hips: 0, chest: 0.1, forHips: 2 } };
/** How much of that his head makes up for, and how high above the bend the hand is he guards with, in metres. */
const LEANS = { headLevels: 0.7, handAboveBend: 0.32 };

/** What a walk swings from side to side, which would have his fist go past where it is thrown at. His hips it takes down and aside as well. */
const SWINGS: ReadonlySet<Channel> = new Set(['hipsTurn', 'torsoTurn', 'headTurn', 'shoulderR', 'upperArmR', 'forearmR']);

/** A pose of a walk with him holding himself above his legs as he does in his `guard`, for a `share` of it from 0 to 1. */
export const steadied = (walking: Pose, guard: Pose, share: number): Pose => mapPose(walking, (value, channel) => {
  if (channel === 'hips') return [lerp(value[0], guard.hips[0], share), lerp(value[1], guard.hips[1], share), value[2]];
  return SWINGS.has(channel) ? blend(value, guard[channel], share) : value;
});

/** How far out a punch is, from 0 to 1 as it lands. */
export const outIn = ({ duration, lands = duration / 2 }: Pick<Addition, 'duration' | 'lands'>, time: number): number => smoothstep(0, lands, time) * (1 - smoothstep(lands, duration, time));

/** A punch on a walk, which goes on under it as if there were none. */
export function onAWalk(punch: Addition, way: 'forward' | 'back'): Addition {
  const { hips, chest, forHips } = ON_A_WALK[way];
  return {
    ...punch,
    sample: (time, ...at) => {
      const thrown = punch.sample(time, ...at);
      const [aside, up, ahead] = thrown.hips;
      const tip = chest * outIn(punch, time) + forHips * ahead;
      return addPose({ ...thrown, hips: [aside, up, hips * ahead] }, { torsoTurn: [tip, 0, 0], headTurn: [-tip * LEANS.headLevels, 0, 0], wristL: [0, 0, tip * LEANS.handAboveBend] });
    },
  };
}

/** What his legs do to go with an act. */
export interface Footwork extends Stride {
  /** The same from wherever a walk has put his feet down. */
  create: (distance: number, planted?: Planted) => Move;
  /** Whether they see it through whatever else is asked of them, as in a kick. Otherwise it is only for when they have nothing better to do. */
  seenThrough: boolean;
  /** Whether he comes up out of a crouch for it. */
  standsUp?: boolean;
  /** How far off the other man is best for what he strikes with, in metres. He steps in by no more than is missing, and never away from him. */
  strikesFrom: number;
  /** How it goes as he follows up on a blow that has just landed: up to `metres` further forward, where he stays, as the other man has been knocked back. */
  followsUp?: { create: (distance: number, stays: number) => Move; metres: number };
}

/** Steps he sees through, which leave him `metres` further forward. Held back, he strikes where he stands. */
export const stepsInto = (create: Footwork['create'], metres: number, strikesFrom: number): Footwork => (
  { create, reach: { held: { forward: metres, back: 0 }, free: metres }, seenThrough: true, strikesFrom }
);

/** How far he goes after a man he has just hit, in metres. */
const GOES_AFTER = 0.4;

/** Goes with something quick, unless his legs are taking him elsewhere: he throws his weight up to `metres` forward and is back where he stood. */
export const leansInto = (create: (distance: number, stays?: number) => Move, metres: number, strikesFrom: number): Footwork => (
  { create: (distance) => create(distance), reach: { held: { forward: metres, back: metres }, free: metres }, seenThrough: false, strikesFrom, followsUp: { create, metres: GOES_AFTER } }
);

/** Something his upper body does, as what it adds to the pose each stance holds him in, with the steps that go with it. */
export type Act = Record<Stance, Addition> & {
  /** How long before he lands he has to start it to do it in the air, in seconds. Later than that, he does it once he is down. Without it, any moment will do. */
  airTime?: number;
  footwork?: Partial<Record<Exclude<Stance, 'airborne'>, Footwork>>;
};
