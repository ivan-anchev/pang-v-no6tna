import { knocked, staggering, withHandOnChest, type Knock, type Reel } from '../../../../character/motion/reel';
import { courseThrough, createRecoil } from '../../../../character/motion/track';
import type { Vec3 } from '../../../../geometry/sdf';
import { CROUCHED } from './stances';

/*
 * Hit in his crouch he has nowhere to go but down: a good blow to the head sits him down, and one to the body puts a
 * knee and a fist on the floor.
 */

const [, HIPS_AT, HIPS_BACK] = CROUCHED.hips;
/** His hips, so far below where he crouches, and so far ahead of there. */
const hipsAt = (lower: number, ahead: number): Vec3 => [0, HIPS_AT - lower, HIPS_BACK + ahead];

const KNOCKED_BACK: Knock = {
  straight: { headTurn: [-0.45, 0, 0], neckTurn: [-0.34, 0, 0], hipsTurn: [-0.2, 0, 0], torsoTurn: [-0.2, 0, 0], shoulderL: [0.14, -0.1, 0], shoulderR: [0.14, -0.1, 0], face: [1.3, 1, 0], mouth: [0, 0.5, 0] },
  across: { headTurn: [0, 0.62, -0.16], neckTurn: [0, 0.3, -0.3], torsoTurn: [0, 0.2, -0.1] },
  down: { headTurn: [0.62, 0, 0], neckTurn: [0.4, 0, 0], torsoTurn: [0.2, 0, 0] },
};

/** He sits down behind his heels, catches himself on his free hand and pushes himself up again. */
export const lowHeadHeavy: Reel = {
  push: 0.34,
  create: (travel, way) => withHandOnChest(CROUCHED, createRecoil(CROUCHED, 0.6, [
    { time: 0.065, pose: knocked(CROUCHED, KNOCKED_BACK, way) },
    { time: 0.17, pose: { hips: hipsAt(0.17, travel * 0.7 - 0.18), hipsTurn: [-0.3, -0.3 + way[0] * 0.2, 0], torsoTurn: [0, 0, 0], upperArmR: [-0.3, -1, 0.1], forearmR: [0.5, 0.2, 0], openR: [0.9, 0, 0] } },
    { time: 0.26, pose: { hips: hipsAt(0.385, travel - 0.3), hipsTurn: [-0.35, -0.25 + way[0] * 0.2, 0], torsoTurn: [0.2, 0, 0], neckTurn: [0.1, 0.25, 0], headTurn: [0, 0.2, 0], upperArmR: [-0.4, -1.15, 0.1], forearmR: [0.1, 0.2, 0], shoulderL: CROUCHED.shoulderL, shoulderR: CROUCHED.shoulderR, face: [0.9, 0.5, 0], mouth: [0, 0.2, 0] } },
    { time: 0.42, pose: { hips: hipsAt(0.16, travel - 0.08), hipsTurn: [0.15, -0.4, 0], torsoTurn: [0.42, -0.1, 0], upperArmR: [0.1, -1.15, 0.2], forearmR: [0.7, 0.4, 0], openR: [0.3, 0, 0] } },
  ], travel, staggering(CROUCHED, travel, [
    { foot: 'footR', from: 0.04, to: 0.18, share: 1, lift: 0.03 }, { foot: 'footL', from: 0.17, to: 0.33, share: 1, lift: 0.04 },
  ])), courseThrough([[0, [0, 0, 0]], [0.12, [0.08, -0.02, 0.02]], [0.3, [0.07, -0.14, 0.05]], [0.6, [0, 0, 0]]])),
};

const DRIVEN_IN: Knock = {
  straight: { hipsTurn: [0.1, 0, 0], torsoTurn: [0.24, 0, 0], neckTurn: [0.35, 0, 0], headTurn: [0.4, 0, 0], shoulderL: [0.16, 0.2, 0], shoulderR: [0.16, 0.2, 0], face: [1.4, 1, 0], mouth: [0, 1, 0.35] },
  across: { torsoTurn: [0, 0.14, -0.14], hipsTurn: [0, 0.08, 0] },
};

/** The wind goes out of him: down on one knee, head hanging, and his free fist on the floor to hold him up. */
export const lowBodyHeavy: Reel = {
  push: 0.3,
  create: (travel, way) => withHandOnChest(CROUCHED, createRecoil(CROUCHED, 0.65, [
    { time: 0.085, pose: { ...knocked(CROUCHED, DRIVEN_IN, way), hips: hipsAt(0.07, -0.12 + travel * 0.3) } },
    { time: 0.22, pose: { hips: hipsAt(0.2, travel + 0.03), hipsTurn: [0.4, -0.4, 0], upperArmR: [1.35, -0.95, 0.3], forearmR: [0.12, 0.3, 0], shoulderR: [-0.2, 0.15, 0], mouth: [0, 0.8, 0] } },
    { time: 0.36, pose: { hips: hipsAt(0.215, travel + 0.03), hipsTurn: [0.42, -0.4, 0.1], torsoTurn: [0.6, -0.1, 0.1], neckTurn: [0.2, 0.2, 0], headTurn: [0.15, 0.1, 0], upperArmR: [1.35, -0.95, 0.3], forearmR: [0.1, 0.3, 0], shoulderR: [-0.3, 0.2, 0], face: [1.1, 0.5, 0] } },
    { time: 0.5, pose: { hips: hipsAt(0.07, travel + 0.01), headTurn: [-0.15, 0.2, 0] } },
  ], travel, {
    ...staggering(CROUCHED, travel, [{ foot: 'footR', from: 0.06, to: 0.2, share: 1, lift: 0.03 }, { foot: 'footL', from: 0.18, to: 0.32, share: 1, lift: 0.03 }]),
    footTurnR: courseThrough([[0, CROUCHED.footTurnR], [0.22, [1.05, -0.5, 0]], [0.36, [1.05, -0.5, 0]], [0.65, CROUCHED.footTurnR]]),
  }), courseThrough([[0, [0, 0, 0]], [0.1, [0.05, -0.1, 0.02]], [0.36, [0.08, -0.18, 0.04]], [0.65, [0, 0, 0]]])),
};
