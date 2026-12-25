import type { Vec3 } from '../../../../geometry/sdf';
import { addPose, type PartialPose, type Pose } from '../../../../character/rig/pose';
import { additionTo, type Act } from '../../../../character/motion/act';
import { GUARD } from '../guard';
import { createMove, type Key, type Move } from '../../../../character/motion/track';
import { footAt, riseOver, takeOffSpeed, trunkOf, trunkSpeed } from '../../../../character/motion/flight';

/** How far a split leap carries him, in metres. */
export const LEAP_FORWARD = 1.4;

const trunkAt = trunkOf(GUARD);

const DIPPED = 0.022;
const OFF_THE_FLOOR = 0.07;
const OPEN = 0.24;
const TOP = 0.33;
const CLOSING = 0.42;
const TOUCHDOWN = 0.585;
const ABSORBED = 0.675;
const DURATION = 0.82;
/** From here on the front foot carries him and he may stay down instead of getting up. */
export const LEAP_LANDED = TOUCHDOWN + 0.045;

const TAKE_OFF_SPEED = takeOffSpeed(TOUCHDOWN - OFF_THE_FLOOR);
const RISE = riseOver(TOUCHDOWN - OFF_THE_FLOOR);

/** Where his feet are from his hips in the split: legs straight and all but level, toes in line with them. */
const SPLIT_FEET = { footL: [0.09, -0.21, 1.0], footR: [-0.09, -0.123, -1.02] } satisfies PartialPose;
const SPLIT_TURNS = { footTurnL: [0.42, -0.05, 0], footTurnR: [2.98, -0.12, 0] } satisfies PartialPose;
/** Pelvis tipped forwards to let the back leg up, chest lifted against it, eyes ahead. */
const SPLIT_TRUNK = {
  hipsTurn: [0.24, GUARD.hipsTurn[1], 0], torsoTurn: [-0.24, GUARD.torsoTurn[1], 0],
  neckTurn: [0.02, GUARD.neckTurn[1], 0], headTurn: [-0.12, GUARD.headTurn[1], 0], face: [0.7, 0, 0],
} satisfies PartialPose;

/**
 * A split leap from rhythmic gymnastics that lands him `distance` metres further forward. He drives off the back foot while the
 * front leg swings up ahead of him, opens into the split over the top, and comes down through the front foot.
 */
export function createLeap(distance: number): Move {
  const drift = distance / (ABSORBED - DIPPED);
  const along = (time: number) => drift * (time - DIPPED);
  const { footL, footR, footTurnL, footTurnR, hipsTurn, torsoTurn, neckTurn, headTurn } = GUARD;
  const trunk = createMove(GUARD, DURATION, [
    { time: DIPPED, pose: trunkAt(0.915, 0), speed: trunkSpeed(0, drift * 0.4) },
    { time: OFF_THE_FLOOR, pose: { ...trunkAt(0.985, along(OFF_THE_FLOOR)), hipsTurn: [0.1, hipsTurn[1], 0], torsoTurn: [0.02, torsoTurn[1], 0] }, speed: trunkSpeed(TAKE_OFF_SPEED, drift) },
    { time: OPEN, pose: SPLIT_TRUNK },
    { time: TOP, pose: trunkAt(0.985 + RISE, along(TOP)), speed: trunkSpeed(0, drift) },
    { time: CLOSING, pose: SPLIT_TRUNK },
    { time: TOUCHDOWN, pose: { ...trunkAt(0.92, along(TOUCHDOWN), 0.2), hipsTurn: [0.12, hipsTurn[1], 0], torsoTurn: [0.06, torsoTurn[1], 0], neckTurn, headTurn: [-0.1, headTurn[1], 0] }, speed: trunkSpeed(-TAKE_OFF_SPEED, drift * 0.8) },
    // All of him arrives on one bent leg, then the other foot takes its share.
    { time: ABSORBED, pose: { ...trunkAt(0.775, distance + 0.02, 0.5), hipsTurn: [0.2, hipsTurn[1], 0], torsoTurn: [0.3, torsoTurn[1], 0.02], headTurn: [-0.2, headTurn[1], 0], face: [0.6, 0.1, 0] } },
  ], distance);

  /** The split, carried along by his hips as they pass through `time`. */
  const splitAt = (time: number, open: number): Key => {
    const [before, now, after] = [time - 1e-3, time, time + 1e-3].map((t) => trunk.sample(t).hips) as [Vec3, Vec3, Vec3];
    const speed: Vec3 = [0, (after[1] - before[1]) / 2e-3, (after[2] - before[2]) / 2e-3];
    const foot = ([x, height, z]: Vec3): Vec3 => [x, now[1] + height - (1 - open) * 0.5, now[2] + z * open];
    return { time, pose: { footL: foot(SPLIT_FEET.footL), footR: foot(SPLIT_FEET.footR), ...SPLIT_TURNS }, speed: { footL: speed, footR: speed } };
  };
  const legs = createMove(GUARD, DURATION, [
    { time: 0.012, pose: { footL } },
    { time: OFF_THE_FLOOR - 0.006, pose: { footR, footTurnR: [0.85, -0.6, 0] } },
    { time: OFF_THE_FLOOR + 0.02, pose: { footL: footAt(footL, 0.3, along(OFF_THE_FLOOR) + 0.25), footTurnL: [0.35, -0.12, 0] } },
    { time: OFF_THE_FLOOR + 0.05, pose: { footTurnR: [1.5, -0.4, 0] } },
    splitAt(OPEN, 0.9),
    splitAt(TOP, 1.04),
    splitAt(CLOSING, 0.97),
    { time: TOUCHDOWN, pose: { footL: footAt(footL, 0.012, distance), footTurnL: [0.3, -0.12, 0.04], footR: footAt(footR, 0.3, distance - 0.28), footTurnR: [1.35, -0.6, 0] }, speed: { footL: [0, -0.7, 0] } },
    { time: TOUCHDOWN + 0.033, pose: { footL: footAt(footL, 0, distance) } },
    { time: TOUCHDOWN + 0.05, pose: { footTurnL: [0, footTurnL[1], 0.12] } },
    { time: ABSORBED + 0.03, pose: { footR: footAt(footR, 0, distance), footTurnR: [0.4, footTurnR[1], -0.08] } },
  ], distance);

  return {
    duration: DURATION,
    travel: distance,
    sample: (time) => {
      const { footL, footR, footTurnL, footTurnR } = legs.sample(time);
      return { ...trunk.sample(time), footL, footR, footTurnL, footTurnR };
    },
  };
}

const squaredUp = ([pitch, , roll]: Vec3, yaw: number): Vec3 => [pitch, yaw, roll];
/** Squared up to where he is going, right arm long ahead of him, left arm long behind his shoulder with the IQOS upright in it. */
const ARMS_LONG = {
  hipsTurn: squaredUp(GUARD.hipsTurn, -0.16), torsoTurn: squaredUp(GUARD.torsoTurn, 0.12), neckTurn: squaredUp(GUARD.neckTurn, 0.02), headTurn: squaredUp(GUARD.headTurn, 0.02),
  shoulderL: [0.12, -0.25, 0], wristL: [0.62, 1.56, -0.36], elbowL: [0.3, -1, 0.2], knucklesL: [0.7, 0.12, -0.7], backL: [-0.7, 0, -0.7],
  shoulderR: [0.04, 0.12, 0], upperArmR: [1.42, 0.16, 0.7], forearmR: [0.12, -0.9, 0], handR: [0, 0, 0], openR: [1, 0, 0],
} satisfies PartialPose;
/** The left hand goes round his shoulder on its way out and back, never through it. */
const ROUND_THE_SHOULDER = { wristL: [0.6, 1.42, 0.26], elbowL: [0.6, -1, -0.2], knucklesL: [0.8, 0.4, 0.45], backL: [0.45, 0, -0.8] } satisfies PartialPose;

const OPENING = additionTo(GUARD, createMove(GUARD, 0.7, [
  { time: 0.13, pose: ROUND_THE_SHOULDER },
  { time: OPEN, pose: ARMS_LONG },
  { time: CLOSING, pose: ARMS_LONG },
  { time: 0.55, pose: ROUND_THE_SHOULDER },
]));

/** What his arms do in a leap when they have nothing better to do. */
export const OPEN_ARMS: Act = { standing: OPENING, low: OPENING, airborne: OPENING };

function onTheSpotAt(time: number): Pose {
  const leaping = createLeap(0).sample(time);
  return addPose(leaping, OPENING.sample(time, leaping));
}
/** On his way up, front knee high and the back leg just off the floor. */
export const LEAPING_UP = onTheSpotAt(0.16);
/** His back foot halfway from pointing down to pointing away behind him. */
export const OPENING_OUT = onTheSpotAt(0.22);
/** The split at the top of a leap. */
export const SPLIT = onTheSpotAt(TOP);
