import type { PartialPose } from '../../../../character/rig/pose';
import { GUARD } from '../guard';
import type { Flight } from '../../../../character/motion/move-set';
import { createMove, type Move } from '../../../../character/motion/track';
import { FEELS_THE_FLOOR, footAt, takeOffSpeed, trunkOf, trunkSpeed } from '../../../../character/motion/flight';
import { JUMP as TIMES } from '../timing';
import { TUCKED } from './stances';

const trunkAt = trunkOf(GUARD);

const { dipped: DIPPED, leaves: OFF_THE_FLOOR, touches: TOUCHDOWN, rises: RISE } = TIMES;
const TOP = (OFF_THE_FLOOR + TOUCHDOWN) / 2;
/** When his knees have taken all of his weight, and when he stands in his guard again. */
const ABSORBED = TOUCHDOWN + 0.075;
/** When a jump has carried him all the way: his weight is over his feet a moment after they are down. */
const OVER_HIS_FEET = TOUCHDOWN + 0.03;
const DURATION = TOUCHDOWN + 0.21;
const TAKE_OFF_SPEED = takeOffSpeed(RISE, TOUCHDOWN - OFF_THE_FLOOR);

/** A jump that lands him `distance` metres further forward, or back when it is negative. */
function createJump(distance: number): Move {
  const drift = distance / (OVER_HIS_FEET - DIPPED);
  const lean = 0.22 * Math.sign(distance) * Math.min(1, Math.abs(distance) / 0.5);
  const along = (time: number) => drift * (time - DIPPED);
  const { footL, footR, torsoTurn, hipsTurn, upperArmR, headTurn, footTurnL, footTurnR } = GUARD;
  const onFloor = { footL, footR } satisfies PartialPose;
  const landed = { footL: footAt(footL, 0, distance), footR: footAt(footR, 0, distance) } satisfies PartialPose;
  return createMove(GUARD, DURATION, [
    // A twitch down into his ankles is all the warning he gives; his bulk follows late.
    { time: DIPPED, pose: { ...trunkAt(0.935, 0) }, speed: trunkSpeed(0, drift * 0.4) },
    { time: OFF_THE_FLOOR - 0.01, pose: onFloor },
    { time: OFF_THE_FLOOR, pose: {
      ...trunkAt(0.975, along(OFF_THE_FLOOR), 0.26), hipsTurn: [0.06 + lean * 0.5, hipsTurn[1], 0], torsoTurn: [0.2 + lean * 0.3, torsoTurn[1], 0.02], headTurn: [-0.12 - lean * 0.7, headTurn[1], 0],
      footTurnL: [0.6, footTurnL[1], 0.05], footTurnR: [0.75, footTurnR[1], 0],
    }, speed: trunkSpeed(TAKE_OFF_SPEED, drift) },
    // Knees come up under him.
    { time: TOP, pose: {
      ...trunkAt(0.975 + RISE, along(TOP), 0.46), hipsTurn: TUCKED.hipsTurn, torsoTurn: [TUCKED.torsoTurn[0], torsoTurn[1], 0.02], headTurn: TUCKED.headTurn,
      footL: footAt(footL, RISE + 0.17, along(TOP) - 0.01), footR: footAt(footR, RISE + 0.13, along(TOP) - 0.02), upperArmR: [upperArmR[0], upperArmR[1] + 0.08, upperArmR[2]],
      footTurnL: [0.25, footTurnL[1], 0.1], footTurnR: [0.6, footTurnR[1], -0.05],
    }, speed: { ...trunkSpeed(0, drift), footL: [0, 0, drift], footR: [0, 0, drift] } },
    // Toes find the floor first, then his heels and all his weight.
    { time: TOUCHDOWN, pose: {
      footL: footAt(footL, 0.012, distance), footR: footAt(footR, 0.012, distance), ...trunkAt(0.975, along(TOUCHDOWN), 0.26), hipsTurn: [0.05 - lean * 0.3, hipsTurn[1], 0], torsoTurn: [0.14 - lean * 0.2, torsoTurn[1], 0.02], headTurn: [-0.08, headTurn[1], 0],
      footTurnL: [0.3, footTurnL[1], 0.06], footTurnR: [0.45, footTurnR[1], -0.03],
    }, speed: { ...trunkSpeed(-TAKE_OFF_SPEED, drift * 0.8), footL: [0, -0.7, 0], footR: [0, -0.7, 0] } },
    { time: TOUCHDOWN + 0.033, pose: landed },
    { time: TOUCHDOWN + 0.05, pose: { footTurnL: [0, footTurnL[1], 0.12] } },
    { time: ABSORBED, pose: {
      ...trunkAt(0.8, distance, 0.48), hipsTurn: [0.18, hipsTurn[1], 0], torsoTurn: [0.3, torsoTurn[1], 0.02], headTurn: [-0.2, headTurn[1], 0], face: [0.6, 0.1, 0],
      upperArmR: [upperArmR[0] - 0.1, upperArmR[1] - 0.12, upperArmR[2]], footTurnL: [0, footTurnL[1], 0.14], footTurnR: [0.2, footTurnR[1], -0.08],
    } },
  ], distance);
}

export const JUMP: Flight = { create: createJump, reach: { held: { forward: TIMES.forward, back: TIMES.back }, free: 0 }, lands: TOUCHDOWN + FEELS_THE_FLOOR, rises: RISE };
