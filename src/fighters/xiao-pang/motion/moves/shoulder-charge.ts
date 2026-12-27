import type { Vec3 } from '../../../../geometry/sdf';
import { footsteps } from '../../../../character/motion/courses';
import { withAllOfHim, type SpecialBlow } from '../../../../character/motion/special';
import type { Planted } from '../../../../character/motion/stride';
import { createMove, type Move } from '../../../../character/motion/track';
import type { PartialPose } from '../../../../character/rig/pose';
import { further } from '../../../../character/rig/pose-space';
import { GUARD } from '../guard';
import { SHOULDER_CHARGE as TEMPO } from '../timing';

/*
 * He drops his weight, tucks his chin and goes in with his free shoulder and the whole belly behind it: a long step with the front foot,
 * the back one drawn up behind it, and another, that he hits with. Nothing about it is quick, and nothing about it stops.
 */

/** When he has sunk, when his first step is down, when he drives off it, when he is in the other man, when all of him has gone in after it, when he has gathered himself, and when he is back in his guard, in seconds, as it is drawn. */
export const CHARGES = { sets: 0.11, treads: 0.215, drives: 0.32, hits: 0.43, through: 0.53, gathers: 0.76, over: 1.03 };
/** How much of his way the first of the two steps takes him. */
const FIRST_STEP = 0.55;
/** How far his weight goes in beyond where he ends up standing, in metres: two men never stand near enough for a shoulder. */
const GOES_IN = 0.42;

/** The free arm folded in front of his belly and clear of it, behind the shoulder he goes in with, whichever foot is in front. */
const FOLDED = { openR: [0, 0, 1], upperArmR: [1.3, -0.5, -0.35], forearmR: [1.6, 0.2, 0], handR: [0, 0.1, 0] } satisfies PartialPose;
/** The hand with the stick low by his hip, out of the way, where his hips are at `hips`. */
const kept = ([, y, z]: Vec3): PartialPose => ({ shoulderL: [-0.1, -0.2, 0], wristL: [0.42, y + 0.113, z - 0.15], elbowL: [0.3, -1, -1], knucklesL: [-0.2, -0.3, 0.9], backL: [0.9, 0, 0.2] });

const charging = (distance: number, planted: Planted = {}): Move => {
  const { footL, footR } = GUARD;
  const first = distance * FIRST_STEP;
  const [sunk, trodden, driving, hitting, through]: Vec3[] = [
    [-0.02, 0.85, -0.09], [0, 0.83, first + 0.05], [0.01, 0.84, first + (distance - first) * 0.45 + 0.17], [0.02, 0.825, distance + GOES_IN], [0.02, 0.825, distance + GOES_IN + 0.06],
  ];
  return createMove(GUARD, CHARGES.over, [
    // Down into his knees, the shoulder starting to come round, and his chin behind it.
    { time: CHARGES.sets, pose: { hips: sunk, hipsTurn: [0.16, -0.2, 0.02], torsoTurn: [0.42, 0.1, 0.03], neckTurn: [0.2, 0.05, 0], headTurn: [-0.24, 0.1, 0], shoulderR: [0.1, 0.18, 0], upperArmR: [1.45, -0.62, 0.1], forearmR: [1.85, 0.5, 0], shoulderL: [0.03, 0, 0], wristL: [0.35, 1.08, 0.26], elbowL: [0.4, -0.9, -0.7], knucklesL: [-0.2, 0.1, 0.9], backL: [0.9, 0, 0.2], face: [0.5, 0, 0] } },
    { time: CHARGES.treads, pose: { hips: trodden, hipsTurn: [0.24, 0.2, 0.1], torsoTurn: [0.4, 0.42, 0.14], neckTurn: [0, -0.3, -0.04], headTurn: [-0.14, -0.24, -0.06], shoulderR: [0.2, 0.22, 0], ...FOLDED, ...kept(trodden), footTurnR: [0.4, -0.5, 0], face: [0.9, 0, 0] } },
    { time: CHARGES.drives, pose: { hips: driving, hipsTurn: [0.24, 0.42, 0.18], torsoTurn: [0.38, 0.55, 0.24], neckTurn: [-0.02, -0.4, -0.18], headTurn: [-0.1, -0.36, -0.2], shoulderR: [0.24, 0.24, 0], ...FOLDED, ...kept(driving), footTurnR: [0.35, -0.45, 0] } },
    { time: CHARGES.hits, pose: { hips: hitting, hipsTurn: [0.24, 0.58, 0.24], torsoTurn: [0.36, 0.66, 0.3], neckTurn: [0.02, -0.46, -0.4], headTurn: [-0.04, -0.44, -0.36], shoulderR: [0.28, 0.26, 0], ...FOLDED, ...kept(hitting), footTurnL: [0, -0.05, 0.06], footTurnR: [0.7, -0.3, 0.05], face: [1.3, 0.3, 0], mouth: [0, 0.4, 0] } },
    // The belly goes on in behind the shoulder and lifts the other man out of its way.
    { time: CHARGES.through, pose: { hips: through, hipsTurn: [0.16, 0.62, 0.2], torsoTurn: [0.3, 0.68, 0.28], neckTurn: [0.04, -0.46, -0.42], headTurn: [-0.04, -0.44, -0.38], shoulderR: [0.32, 0.2, 0], ...FOLDED, ...kept(through), footTurnR: [0.75, -0.3, 0.05], face: [1.1, 0.2, 0] } },
    { time: CHARGES.gathers, pose: { openR: [0, 0, 0], hips: [0, 0.885, distance + 0.1], hipsTurn: [0.14, -0.12, 0.02], torsoTurn: [0.4, 0.05, -0.05], neckTurn: [0.14, 0, 0], headTurn: [-0.3, 0.05, 0.02], shoulderR: [0.08, 0.16, 0], upperArmR: [1.5, -0.62, 0.2], forearmR: [1.9, 0.5, 0], shoulderL: [0.06, 0.05, 0], wristL: [0.25, 1.14, distance + 0.46], elbowL: [0.4, -1, -0.4], knucklesL: [-0.15, 0.3, 0.9], backL: [0.92, -0.05, 0.22], footTurnR: [0.3, -0.7, 0], face: [0.4, 0.1, 0], mouth: [0, 0.2, 0] } },
  ], distance, {
    footL: footsteps(planted.footL ?? footL, [
      { from: 0.04, to: CHARGES.treads - 0.005, at: further(footL, first + 0.06), lift: 0.07 },
      { from: 0.29, to: CHARGES.hits - 0.015, at: further(footL, distance + 0.43), lift: 0.06 },
      { from: 0.66, to: 0.88, at: further(footL, distance), lift: 0.035 },
    ]),
    footR: footsteps(planted.footR ?? footR, [
      { from: 0.15, to: 0.29, at: further(footR, first + 0.36), lift: 0.04 },
      { from: 0.355, to: 0.52, at: further(footR, distance + 0.2), lift: 0.09 },
      { from: 0.8, to: 0.96, at: further(footR, distance), lift: 0.025 },
    ]),
  });
};

/** From when he is on his way in until he gets there the first blow he takes hurts him, and that is all it does. */
export const SHOULDER_CHARGE: SpecialBlow = {
  name: 'shoulder-charge', called: 'Shoulder charge', strikesWith: 'shoulder', height: 'high',
  strikes: { from: 0.33, until: CHARGES.through, furthest: CHARGES.through },
  shrugsOff: { from: 0.05, until: CHARGES.hits },
  act: withAllOfHim(TEMPO, CHARGES.over, charging),
};
