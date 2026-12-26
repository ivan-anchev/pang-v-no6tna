import { FEELS_THE_FLOOR, footAt, takeOffSpeed, trunkOf, trunkSpeed } from '../../../../character/motion/flight';
import type { Flight } from '../../../../character/motion/move-set';
import { createMove, type Move } from '../../../../character/motion/track';
import { GUARD } from '../guard';
import { JUMP as TIMES } from '../timing';
import { TUCKED } from './stances';

const trunkAt = trunkOf(GUARD);

const { dipped: DIPPED, leaves: OFF_THE_FLOOR, touches: TOUCHDOWN, rises: RISE } = TIMES;
const TOP = (OFF_THE_FLOOR + TOUCHDOWN) / 2;
/** When his knees have taken all of his weight, and when he stands in his guard again. */
const ABSORBED = TOUCHDOWN + 0.07;
/** When a jump has carried him all the way: his weight is over his feet a moment after they are down. */
const OVER_HIS_FEET = TOUCHDOWN + 0.03;
const DURATION = TOUCHDOWN + 0.19;
const TAKE_OFF_SPEED = takeOffSpeed(RISE, TOUCHDOWN - OFF_THE_FLOOR);

/** Straight off his toes, his lead knee snapped up under him and the other foot left behind, and down on his toes again. */
function createJump(distance: number): Move {
  const drift = distance / (OVER_HIS_FEET - DIPPED);
  const lean = 0.16 * Math.sign(distance) * Math.min(1, Math.abs(distance) / 0.5);
  const along = (time: number) => drift * (time - DIPPED);
  const { footL, footR, torsoTurn, hipsTurn, upperArmR, headTurn, footTurnL, footTurnR } = GUARD;
  return createMove(GUARD, DURATION, [
    { time: DIPPED, pose: trunkAt(0.93, 0), speed: trunkSpeed(0, drift * 0.4) },
    { time: OFF_THE_FLOOR - 0.01, pose: { footL, footR } },
    { time: OFF_THE_FLOOR, pose: {
      ...trunkAt(0.985, along(OFF_THE_FLOOR), 0.1), hipsTurn: [0.02 + lean * 0.5, hipsTurn[1], 0], torsoTurn: [0.08 + lean * 0.3, torsoTurn[1], 0.02], headTurn: [-0.04 - lean * 0.7, headTurn[1], headTurn[2]],
      footTurnL: [0.75, footTurnL[1], 0.05], footTurnR: [0.8, footTurnR[1], 0],
    }, speed: trunkSpeed(TAKE_OFF_SPEED, drift) },
    { time: (OFF_THE_FLOOR + TOP) / 2, pose: { upperArmR: [upperArmR[0] - 0.1, upperArmR[1] + 0.2, upperArmR[2]] } },
    { time: TOP, pose: {
      ...trunkAt(0.995 + RISE, along(TOP), 0.3), hipsTurn: TUCKED.hipsTurn, torsoTurn: TUCKED.torsoTurn, headTurn: TUCKED.headTurn,
      footL: footAt(footL, RISE + 0.26, along(TOP) - 0.08), footR: footAt(footR, RISE + 0.1, along(TOP) - 0.03), footTurnL: TUCKED.footTurnL, footTurnR: TUCKED.footTurnR,
    }, speed: { ...trunkSpeed(0, drift), footL: [0, 0, drift], footR: [0, 0, drift] } },
    { time: TOUCHDOWN, pose: {
      footL: footAt(footL, 0.012, distance), footR: footAt(footR, 0.012, distance), ...trunkAt(0.985, along(TOUCHDOWN), 0.1), hipsTurn: [0.02 - lean * 0.3, hipsTurn[1], 0], torsoTurn: [0.08 - lean * 0.2, torsoTurn[1], 0.02], headTurn: [-0.04, headTurn[1], headTurn[2]],
      footTurnL: [0.55, footTurnL[1], 0.06], footTurnR: [0.7, footTurnR[1], -0.03],
    }, speed: { ...trunkSpeed(-TAKE_OFF_SPEED, drift * 0.8), footL: [0, -0.7, 0], footR: [0, -0.7, 0] } },
    { time: TOUCHDOWN + 0.033, pose: { footL: footAt(footL, 0, distance), footR: footAt(footR, 0, distance) } },
    // He gives in his knees and never quite puts his heels down.
    { time: ABSORBED, pose: {
      ...trunkAt(0.85, distance, 0.26), hipsTurn: [0.09, hipsTurn[1], 0], torsoTurn: [0.17, torsoTurn[1], 0.02], headTurn: [-0.1, headTurn[1], headTurn[2]],
      upperArmR: [upperArmR[0], upperArmR[1] - 0.12, upperArmR[2]], footTurnL: [0.16, footTurnL[1], 0.12], footTurnR: [0.42, footTurnR[1], -0.06],
    } },
  ], distance);
}

export const JUMP: Flight = { create: createJump, reach: { held: { forward: TIMES.forward, back: TIMES.back }, free: 0 }, lands: TOUCHDOWN + FEELS_THE_FLOOR, rises: RISE };
