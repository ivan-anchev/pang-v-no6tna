import type { Vec3 } from '../../../../geometry/sdf';
import { footsteps } from '../../../../character/motion/courses';
import { withAllOfHim, type SpecialBlow } from '../../../../character/motion/special';
import type { Planted } from '../../../../character/motion/stride';
import { ThrownLeg, guardOnChest } from '../../../../character/motion/thrown-leg';
import { courseThrough, createMove, type Move } from '../../../../character/motion/track';
import { further } from '../../../../character/rig/pose-space';
import { GUARD } from '../guard';
import { LUNGING_KICK as TEMPO } from '../timing';

/*
 * A long, low push off his back foot onto the front one, and the back leg goes straight on past it, sole first, into the other man's belly.
 * His hips turn side on for it and he leans away behind it, so that he is one line from his heel to his head. The kick to the head goes up and
 * round. This one goes straight ahead.
 */

/** When his front foot is down from the long step, when his knee is up, when the sole is there, when the knee has come back, when the foot is down behind him, and when he is back in his guard, in seconds, as it is drawn. */
export const LUNGES = { treads: 0.17, chambers: 0.205, hits: 0.3, leaves: 0.36, folds: 0.46, sets: 0.6, over: 0.75 };

/** Drawn up under him, thrust straight out from his hip, and home the same way. */
const SOLE_FIRST = new ThrownLeg([
  { time: 0.09, share: 0, ankle: [-0.04, -0.7, -0.42], turn: [0.7, -0.6, 0] },
  { time: LUNGES.chambers, share: 1, ankle: [-0.02, -0.2, 0.26], turn: [0.2, 0.25, 0] },
  { time: LUNGES.hits, share: 1, ankle: [0.03, 0.13, 0.83], turn: [-0.1, 0.6, 0] },
  { time: LUNGES.leaves, share: 1, ankle: [0.03, 0.12, 0.835], turn: [-0.1, 0.62, 0] },
  { time: LUNGES.folds, share: 1, ankle: [-0.04, -0.22, 0.3], turn: [0.2, 0.2, 0] },
  { time: LUNGES.sets - 0.02, share: 0, ankle: [-0.05, -0.75, -0.25], turn: [0.4, -0.6, 0] },
]);

const lunging = (distance: number, planted: Planted = {}): Move => {
  const { hips: [x, height, z], footL, footR } = GUARD;
  const at = (share: number, up: number, ahead = 0): Vec3 => [x, height + up, z + ahead + share * distance];
  const trunk = createMove(GUARD, LUNGES.over, [
    { time: 0.05, pose: { hips: at(0.08, -0.07, 0.02), hipsTurn: [0.1, -0.45, 0], torsoTurn: [0.3, -0.18, -0.04], footTurnR: [0.45, -0.6, 0] } },
    { time: LUNGES.treads, pose: { hips: at(0.78, -0.12, 0.02), hipsTurn: [0.04, 0.05, -0.05], torsoTurn: [0.16, -0.05, -0.08], neckTurn: [0.08, 0.1, 0], headTurn: [-0.16, 0, 0], footTurnL: [0, 0.2, 0.05], upperArmR: [0.8, -0.8, 0.4], forearmR: [1.4, 0.5, 0], face: [0.6, 0, 0] } },
    { time: LUNGES.chambers, pose: { hips: at(0.9, -0.12, 0.06), hipsTurn: [-0.08, 0.4, -0.12], torsoTurn: [0.02, 0, -0.14], footTurnL: [0.05, 0.45, 0.05] } },
    { time: LUNGES.hits, pose: { hips: at(1, -0.1, 0.3), hipsTurn: [-0.3, 0.9, -0.3], torsoTurn: [-0.15, 0, -0.25], neckTurn: [0.18, -0.4, 0.12], headTurn: [0.02, -0.42, 0.14], shoulderR: [0, -0.1, 0], upperArmR: [-0.35, -1.1, 0.1], forearmR: [0.5, 0.2, 0], footTurnL: [0.12, 1, 0.02], face: [1, 0.1, 0] } },
    { time: LUNGES.leaves, pose: { hips: at(1, -0.1, 0.32), hipsTurn: [-0.3, 0.94, -0.3], torsoTurn: [-0.13, 0, -0.24], footTurnL: [0.12, 1.05, 0.02] } },
    { time: LUNGES.folds, pose: { hips: at(1, -0.09, 0.16), hipsTurn: [-0.06, 0.35, -0.1], torsoTurn: [0.08, -0.05, -0.12], neckTurn: [0.1, 0, 0.04], headTurn: [-0.1, 0, 0.04], upperArmR: [0.5, -0.9, 0.4], forearmR: [1.2, 0.5, 0], footTurnL: [0.05, 0.5, 0.05], face: [0.4, 0, 0] } },
    { time: LUNGES.sets, pose: { hips: at(1, -0.06, 0.02), hipsTurn: [0.06, -0.4, 0], torsoTurn: [0.28, -0.15, -0.06], footTurnL: [0.04, -0.05, 0.05] } },
  ], distance, {
    footL: footsteps(planted.footL ?? footL, [{ from: 0.02, to: LUNGES.treads, at: further(footL, distance), lift: 0.05 }]),
    footR: footsteps(planted.footR ?? footR, [{ from: 0.16, to: 0.5, at: further(footR, distance), lift: 0 }]),
  });
  const tucked = courseThrough([[0.05, [0, 0, 0]], [LUNGES.chambers, [-0.03, 0.03, 0.01]], [LUNGES.leaves, [-0.04, 0, 0.015]], [LUNGES.sets, [0, 0, 0]]]);
  return { ...trunk, sample: (time) => SOLE_FIRST.throwIn(guardOnChest(trunk.sample(time), GUARD, tucked(time)), time) };
};

export const LUNGING_KICK: SpecialBlow = {
  name: 'lunging-kick', called: 'Lunging kick', strikesWith: 'leg', height: 'high',
  strikes: { from: 0.225, until: LUNGES.leaves, furthest: 0.32 },
  act: withAllOfHim(TEMPO, LUNGES.over, lunging),
};
