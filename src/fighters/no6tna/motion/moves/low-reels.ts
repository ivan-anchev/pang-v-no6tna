import { flungLegs } from '../../../../character/motion/fall';
import { knocked, staggering, withHandOnChest, type Knock, type Reel } from '../../../../character/motion/reel';
import { courseThrough, createRecoil } from '../../../../character/motion/track';
import type { Vec3 } from '../../../../geometry/sdf';
import { CROUCHED } from './stances';

/*
 * Down on his toes there is nothing to hold him: a good blow to the head bowls him over backwards with a leg in the air, and one
 * to the body lifts him off both feet and sends him back like a kicked chair.
 */

const [, HIPS_AT, HIPS_BACK] = CROUCHED.hips;
/** His hips, so far above where he crouches, and so far ahead of there. */
const hipsAt = (higher: number, ahead: number): Vec3 => [0, HIPS_AT + higher, HIPS_BACK + ahead];

const BOWLED_OVER: Knock = {
  straight: { headTurn: [-0.55, 0, 0], neckTurn: [-0.42, 0, 0], hipsTurn: [-0.35, 0, 0], torsoTurn: [-0.45, 0, 0], shoulderL: [0.1, -0.2, 0], shoulderR: [0.12, -0.25, 0], face: [1.3, 1, 0], mouth: [0, 0.5, 0] },
  across: { headTurn: [0, 0.75, -0.2], neckTurn: [0, 0.36, -0.34], torsoTurn: [0, 0.3, -0.15] },
  down: { headTurn: [0.7, 0, 0], neckTurn: [0.42, 0, 0], torsoTurn: [0.35, 0, 0] },
};

/** He goes over backwards onto his free hand, his lead foot kicked up, and springs back onto it. */
export const lowHeadHeavy: Reel = {
  push: 0.45,
  create: (travel, way) => {
    const { footL: [x, y, z], footTurnL } = CROUCHED;
    const tipped = { hips: hipsAt(-0.1, travel * 0.6 - 0.14), hipsTurn: [-0.55, -0.25 + way[0] * 0.25, 0] as Vec3 };
    const caught = { hips: hipsAt(-0.345, travel - 0.28), hipsTurn: [-0.55, -0.15 + way[0] * 0.25, 0] as Vec3 };
    const flung = (trunk: typeof tipped, raise: number, bend: number) => {
      const { footL, footTurnL: turn } = flungLegs(trunk, { L: [raise, bend, 0.1], R: [0, 0, 0] });
      return { footL, footTurnL: turn };
    };
    return withHandOnChest(CROUCHED, createRecoil(CROUCHED, 0.6, [
      { time: 0.055, pose: knocked(CROUCHED, BOWLED_OVER, way) },
      { time: 0.14, pose: { ...tipped, ...flung(tipped, 1.45, 0.75), torsoTurn: [-0.2, 0, 0], kick: [1, 0, 0], upperArmR: [-0.3, -0.6, 0.1], forearmR: [0.4, 0.3, 0], openR: [1, 0, 0] } },
      { time: 0.24, pose: { ...caught, ...flung(caught, 1.75, 0.95), torsoTurn: [0.15, 0, 0], neckTurn: [0.1, 0.1, 0], headTurn: [0.05, 0.1, 0], kick: [1, 0, 0], upperArmR: [-0.3, -1.05, 0.1], forearmR: [0.1, 0.3, 0], shoulderL: CROUCHED.shoulderL, shoulderR: CROUCHED.shoulderR, face: [0.8, 0.4, 0], mouth: [0, 0.2, 0] } },
      { time: 0.39, pose: { hips: hipsAt(-0.12, travel - 0.05), hipsTurn: [0.1, -0.4, 0], torsoTurn: [0.45, -0.1, 0], footL: [x, y, z + travel], footTurnL, kick: [0, 0, 0], upperArmR: [0.35, -0.65, 0.2], forearmR: [0.9, 0.4, 0], openR: [0.4, 0, 0] } },
    ], travel, { footR: staggering(CROUCHED, travel, [{ foot: 'footR', from: 0.03, to: 0.16, share: 1, lift: 0.05 }]).footR }),
    courseThrough([[0, [0, 0, 0]], [0.1, [0.12, 0.05, 0.02]], [0.3, [0.04, -0.02, 0]], [0.6, [0, 0, 0]]]));
  },
};

const SHUT: Knock = {
  straight: { hipsTurn: [0.3, 0, 0], torsoTurn: [0.2, 0, 0], neckTurn: [0.4, 0, 0], headTurn: [0.45, 0, 0], shoulderL: [0.1, 0.25, 0], shoulderR: [0.1, 0.28, 0], face: [1.4, 1, 0], mouth: [0, 1, 0.3], footTurnL: [0.5, 0, 0], footTurnR: [0.35, 0, 0] },
  across: { torsoTurn: [0, 0.2, -0.18], hipsTurn: [0, 0.14, 0] },
};

/** His seat shoots up and back, his feet skip after it, and he comes down on his toes, his free arm flung out to keep him up. */
export const lowBodyHeavy: Reel = {
  push: 0.45,
  create: (travel, way) => withHandOnChest(CROUCHED, createRecoil(CROUCHED, 0.65, [
    { time: 0.08, pose: { ...knocked(CROUCHED, SHUT, way), hips: hipsAt(0.15, -0.12 + travel * 0.3), upperArmR: [0.3, -0.6, 0.2] } },
    { time: 0.19, pose: { hips: hipsAt(0.14, travel * 0.85 - 0.06), hipsTurn: [0.6, -0.45, 0], mouth: [0, 0.8, 0] } },
    { time: 0.32, pose: { hips: hipsAt(-0.19, travel - 0.02), hipsTurn: [0.4, -0.45, 0], torsoTurn: [0.55, -0.1, 0], neckTurn: [0.1, 0.25, 0], headTurn: [0, 0.15, 0], upperArmR: [0.05, -0.6, 0.2], forearmR: [0.1, 0.3, 0], openR: [0.8, 0, 0], shoulderR: [-0.2, 0.1, 0], footTurnL: [0.3, 0, 0.2], footTurnR: CROUCHED.footTurnR, face: [0.9, 0.4, 0] } },
    { time: 0.46, pose: { hips: hipsAt(-0.05, travel), headTurn: [-0.2, 0.2, 0], upperArmR: [0.8, -0.45, 0.3], forearmR: [1.1, 0.5, 0], openR: [0.3, 0, 0] } },
  ], travel, staggering(CROUCHED, travel, [
    { foot: 'footR', from: 0.05, to: 0.2, share: 1, lift: 0.08 }, { foot: 'footL', from: 0.08, to: 0.25, share: 1, lift: 0.08 },
  ])), courseThrough([[0, [0, 0, 0]], [0.09, [0.05, -0.06, 0.03]], [0.32, [0.06, 0.08, 0.03]], [0.65, [0, 0, 0]]])),
};
