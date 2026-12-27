import type { Vec3 } from '../../../../geometry/sdf';
import { flungLegs } from '../../../../character/motion/fall';
import { OUT_OF_BREATH } from '../../../../character/motion/reel';
import type { Key } from '../../../../character/motion/track';
import type { PartialPose } from '../../../../character/rig/pose';
import { GUARD } from '../guard';
import { TURNS, lyingAt } from './lying';

/*
 * How a blow that finds him on his feet has him off them, up to when his back is on the floor.
 */

/** When his back hits the floor as he is knocked flat off his feet, in seconds. */
export const FLAT_BY = 0.5;

/** Knocked down on his feet: his head and shoulders are thrown back and he topples after them over his heels like a tree. Nothing lifts him, and his legs only leave the floor once he is most of the way down. */
export function toppling(travel: number, way: Vec3): { keys: Key[]; turned: number } {
  const turned = way[0] * TURNS;
  const [x, , z] = GUARD.hips;
  const { footR: [rx, , rz], footTurnR: [, heading] } = GUARD;
  const ends = lyingAt(travel, turned, 0)[2];
  const at = (share: number, height: number): Vec3 => [x - turned * 0.3 * share, height, z + (ends - z) * share];
  /** How fast his hips go down, and how much of their way back they are on in a second. */
  const falls = (down: number, back: number) => ({ hips: [0, -down, (ends - z) * back] }) satisfies PartialPose;
  const rocks = { hips: at(0.1, 0.93), hipsTurn: [-0.22, -0.46 + turned * 0.3, 0] } satisfies PartialPose;
  const topples = { hips: at(0.36, 0.81), hipsTurn: [-0.62, -0.3 + turned * 0.6, 0] } satisfies PartialPose;
  const drops = { hips: at(0.72, 0.5), hipsTurn: [-1.15, turned - 0.1, 0] } satisfies PartialPose;
  const front = flungLegs(topples, { L: [0.6, 0.35, 0.12], R: [0, 0, 0] });
  return { turned, keys: [
    { time: 0.05, pose: { neckTurn: [0.1 + 0.34 * way[2], 0.24 + 0.3 * way[0], 0], headTurn: [-0.2 + 0.5 * way[2], 0.26 + 0.4 * way[0], 0], face: [1.3, 1, 0], ...OUT_OF_BREATH } },
    { time: 0.13, speed: falls(0.45, 1.3), pose: { ...rocks, torsoTurn: [-0.24, -0.1, 0], footL: [GUARD.footL[0], 0.095, GUARD.footL[2]], footTurnL: [-0.2, GUARD.footTurnL[1], 0.05], shoulderR: [0.1, -0.2, 0], upperArmR: [0.5, -0.1, 0.6], forearmR: [0.8, 0.4, 0], openR: [0.9, 0, 0] } },
    { time: 0.27, speed: falls(1.6, 2.4), pose: { ...topples, footL: front.footL!, footTurnL: front.footTurnL!, footR: [rx, 0.03, rz], footTurnR: [-0.12, heading, -0.1], torsoTurn: [-0.26, 0, 0], neckTurn: [0.05, 0.05, 0], headTurn: [0, 0.05, 0], kick: [0.9, 0, 0.6], upperArmR: [0.15, 0.05, 0.4], forearmR: [0.5, 0.4, 0] } },
    { time: 0.4, speed: falls(2.9, 2.9), pose: { ...drops, ...flungLegs(drops, { L: [0.7, 0.3, 0.14], R: [0.4, 0.5, 0.14] }), torsoTurn: [-0.12, 0, 0], neckTurn: [0.24, 0, 0], headTurn: [0.18, 0, 0], kick: [1, 1, 1], upperArmR: [0, -0.3, 0.3], forearmR: [0.4, 0.45, 0] } },
  ] };
}
