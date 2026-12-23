import type { Vec3 } from '../../../geometry/sdf';
import type { PartialPose } from '../../rig/pose';
import { GUARD } from '../guard';
import { createMove, type Move } from '../track';
import { TUCKED } from './stances';

/** How far a jump with a walk key held carries him, in metres. */
export const JUMP_FORWARD = 0.62;
export const JUMP_BACK = -0.5;

const LOADED = 0.13;
const OFF_THE_FLOOR = 0.24;
const TOP = 0.42;
const TOUCHDOWN = 0.6;
const ABSORBED = 0.7;
const DURATION = 0.88;

/** Metres a second upwards as he leaves the floor. He weighs too much for more, and falls as fast as anyone. */
const TAKE_OFF_SPEED = 1.75;
const FLIGHT = TOUCHDOWN - OFF_THE_FLOOR;
/** Height gained by a body that leaves at that speed and lands at it again. */
const RISE = 0.3125 * TAKE_OFF_SPEED * FLIGHT;

/** His hips and the hand he guards with, which goes wherever they do. */
function trunkAt(height: number, along: number): PartialPose {
  const { hips, wristL } = GUARD;
  return { hips: [hips[0], height, hips[2] + along], wristL: [wristL[0], wristL[1] + height - hips[1], wristL[2] + along] };
}

const trunkSpeed = (up: number, along: number): PartialPose => ({ hips: [0, up, along], wristL: [0, up, along] });
const footAt = ([x, , z]: Vec3, height: number, along: number): Vec3 => [x, height, z + along];

/** A jump that lands him `distance` metres further forward, or back when it is negative. */
export function createJump(distance: number): Move {
  const drift = distance / (ABSORBED - LOADED);
  const lean = 0.22 * Math.sign(distance) * Math.min(1, Math.abs(distance) / 0.5);
  const along = (time: number) => drift * (time - LOADED);
  const { footL, footR, torsoTurn, hipsTurn, upperArmR, headTurn, footTurnL, footTurnR } = GUARD;
  const onFloor = { footL, footR } satisfies PartialPose;
  const landed = { footL: footAt(footL, 0, distance), footR: footAt(footR, 0, distance) } satisfies PartialPose;
  return createMove(GUARD, DURATION, [
    // Sinks into both legs, chest dropping over his knees.
    { time: LOADED, pose: {
      ...trunkAt(0.77, 0), hipsTurn: [0.2, hipsTurn[1], 0], torsoTurn: [0.3 + lean * 0.3, torsoTurn[1], 0.02], headTurn: [-0.2, headTurn[1], 0],
      upperArmR: [upperArmR[0] - 0.25, upperArmR[1] - 0.1, upperArmR[2]], footTurnL: [0.02, footTurnL[1], 0.12], footTurnR: [0.25, footTurnR[1], -0.06],
    }, speed: trunkSpeed(0, drift * 0.4) },
    // Straightens onto his toes and leaves the floor.
    { time: OFF_THE_FLOOR - 0.02, pose: onFloor },
    { time: OFF_THE_FLOOR, pose: {
      ...trunkAt(1.0, along(OFF_THE_FLOOR)), hipsTurn: [0.02 + lean * 0.6, hipsTurn[1], 0], torsoTurn: [0.06 + lean * 0.4, torsoTurn[1], 0.02], headTurn: [-0.08 - lean * 0.9, headTurn[1], 0],
      upperArmR: [upperArmR[0] + 0.05, upperArmR[1] + 0.12, upperArmR[2]], footTurnL: [0.75, footTurnL[1], 0.05], footTurnR: [0.85, footTurnR[1], 0],
    }, speed: trunkSpeed(TAKE_OFF_SPEED, drift) },
    // Knees come up under him.
    { time: TOP, pose: {
      ...trunkAt(1.0 + RISE, along(TOP)), hipsTurn: TUCKED.hipsTurn, torsoTurn: [TUCKED.torsoTurn[0], torsoTurn[1], 0.02], headTurn: TUCKED.headTurn,
      footL: footAt(footL, RISE + 0.18, along(TOP) - 0.01), footR: footAt(footR, RISE + 0.14, along(TOP) - 0.02), upperArmR,
      footTurnL: [0.25, footTurnL[1], 0.1], footTurnR: [0.6, footTurnR[1], -0.05],
    }, speed: { ...trunkSpeed(0, drift), footL: [0, 0, drift], footR: [0, 0, drift] } },
    // Toes find the floor first, then his heels and all his weight.
    { time: TOUCHDOWN, pose: {
      footL: footAt(footL, 0.012, distance), footR: footAt(footR, 0.012, distance), ...trunkAt(0.985, along(TOUCHDOWN)), hipsTurn: [0.05 - lean * 0.3, hipsTurn[1], 0], torsoTurn: [0.14 - lean * 0.2, torsoTurn[1], 0.02], headTurn: [-0.08, headTurn[1], 0],
      footTurnL: [0.3, footTurnL[1], 0.06], footTurnR: [0.45, footTurnR[1], -0.03],
    }, speed: { ...trunkSpeed(-TAKE_OFF_SPEED, drift * 0.8), footL: [0, -0.7, 0], footR: [0, -0.7, 0] } },
    { time: TOUCHDOWN + 0.04, pose: landed },
    { time: TOUCHDOWN + 0.07, pose: { footTurnL: [0, footTurnL[1], 0.12] } },
    { time: ABSORBED, pose: {
      ...trunkAt(0.775, distance), hipsTurn: [0.18, hipsTurn[1], 0], torsoTurn: [0.32, torsoTurn[1], 0.02], headTurn: [-0.2, headTurn[1], 0],
      upperArmR: [upperArmR[0] - 0.1, upperArmR[1] - 0.12, upperArmR[2]], footTurnL: [0, footTurnL[1], 0.14], footTurnR: [0.2, footTurnR[1], -0.08],
    } },
  ], distance);
}
