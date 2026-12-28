import type { Vec3 } from '../../../../geometry/sdf';
import { add } from '../../../../geometry/vec';
import type { Pose } from '../../../../character/rig/pose';
import { caughtUp, knocked, staggering, withHandOnChest, OUT_OF_BREATH, type Knock, type Reel, type Reels } from '../../../../character/motion/reel';
import { courseThrough, createRecoil } from '../../../../character/motion/track';
import { GUARD } from '../guard';
import { FALLS } from './falls';
import { KNOCKOUTS } from './knockouts';
import { lowBodyHeavy, lowHeadHeavy } from './low-reels';
import { SHUT_REELS } from './shut';
import { CROUCHED } from './stances';

/*
 * He is heavy: a blow has to be a good one to move him, his bulk goes late and comes back late, and his hands stay up.
 */


const JOLTED: Knock = {
  straight: { headTurn: [-0.36, 0, 0], neckTurn: [-0.2, 0, 0], face: [1.1, 1, 0] },
  across: { headTurn: [0, 0.5, -0.1], neckTurn: [0, 0.22, -0.18] },
  down: { headTurn: [0.4, 0, 0], neckTurn: [0.25, 0, 0] },
};
const SHOULDERS_FOLLOW: Knock = {
  straight: { torsoTurn: [-0.13, 0, 0], shoulderL: [0.1, 0, 0], shoulderR: [0.1, 0, 0] },
  across: { torsoTurn: [0, 0.16, -0.08] },
  down: { torsoTurn: [0.12, 0, 0] },
};

/** His head snaps away and his shoulders go after it. The rest of him hardly notices. */
const headLight = (base: Pose): Reel => ({
  push: 0.1,
  create: (travel, way) => withHandOnChest(base, createRecoil(base, 0.3, [
    { time: 0.05, pose: knocked(base, JOLTED, way) },
    { time: 0.085, pose: { ...knocked(base, SHOULDERS_FOLLOW, way), hips: add(base.hips, [0, -0.012, travel * 0.55 - 0.012]) } },
    { time: 0.16, pose: { face: [0.7, 0.3, 0] } },
  ], travel, staggering(base, travel, [
    { foot: 'footR', from: 0.02, to: 0.13, share: 1, lift: 0.018 }, { foot: 'footL', from: 0.12, to: 0.24, share: 1, lift: 0.018 },
  ])), courseThrough([[0, [0, 0, 0]], [0.07, [0, 0.03, -0.03]], [0.3, [0, 0, 0]]])),
});

const KNOCKED_BACK: Knock = {
  straight: { headTurn: [-0.5, 0, 0], neckTurn: [-0.34, 0, 0], face: [1.3, 1, 0] },
  across: { headTurn: [0, 0.62, -0.16], neckTurn: [0, 0.3, -0.3] },
  down: { headTurn: [0.62, 0, 0], neckTurn: [0.4, 0, 0] },
};
const THROWN_OPEN: Knock = {
  straight: { hipsTurn: [-0.12, 0, 0], torsoTurn: [-0.36, 0, 0], shoulderL: [0.16, -0.16, 0], shoulderR: [0.16, -0.1, 0], upperArmR: [-0.65, 0.18, -0.1], forearmR: [-0.5, 0, 0] },
  across: { hipsTurn: [0, 0.14, -0.04], torsoTurn: [0, 0.22, -0.2] },
  down: { hipsTurn: [0.2, 0, 0], torsoTurn: [0.55, 0, 0] },
};

/** His head and chest are thrown back, his bulk pulls him after them, and two steps have to catch it. */
const headHeavy: Reel = {
  push: 0.42,
  create: (travel, way) => withHandOnChest(GUARD, createRecoil(GUARD, 0.6, [
    { time: 0.065, pose: { ...knocked(GUARD, KNOCKED_BACK, way), ...OUT_OF_BREATH } },
    { time: 0.13, pose: { ...knocked(GUARD, THROWN_OPEN, way), hips: add(GUARD.hips, [0, -0.01, travel * 0.38]) } },
    { time: 0.2, pose: { headTurn: [GUARD.headTurn[0] - 0.22 * -way[2], GUARD.headTurn[1] + 0.25 * way[0], GUARD.headTurn[2]] } },
    // He sinks onto the foot that catches him, chin coming down again, and rocks up into his guard.
    { time: 0.33, pose: { hips: add(GUARD.hips, [0, -0.055, travel * 0.92]), hipsTurn: [GUARD.hipsTurn[0] + 0.08, GUARD.hipsTurn[1], 0], face: [0.8, 0.45, 0] } },
    { time: 0.4, pose: { torsoTurn: [GUARD.torsoTurn[0] + 0.12, GUARD.torsoTurn[1], GUARD.torsoTurn[2]], headTurn: [GUARD.headTurn[0] + 0.1, GUARD.headTurn[1], 0], neckTurn: [GUARD.neckTurn[0] + 0.04, GUARD.neckTurn[1], 0], mouth: [0, 0, 0] } },
  ], travel, caughtUp(GUARD, travel, [
    { foot: 'footR', from: 0.05, to: 0.2, share: 1.12, lift: 0.045 }, { foot: 'footL', from: 0.16, to: 0.32, share: 1, lift: 0.04 },
    { foot: 'footR', from: 0.38, to: 0.5, share: 1, lift: 0.02 },
  ])), courseThrough([[0, [0, 0, 0]], [0.12, [0.09, -0.02, -0.03]], [0.3, [0.03, -0.05, 0]], [0.6, [0, 0, 0]]])),
};

const WINCED: Knock = {
  straight: { hips: [0, -0.03, -0.05], hipsTurn: [0.12, 0, 0], torsoTurn: [0.26, 0, 0], neckTurn: [0.1, 0, 0], headTurn: [-0.04, 0, 0], shoulderL: [0.17, 0.2, 0], shoulderR: [0.17, 0.2, 0], face: [1.1, 0.8, 0], mouth: [0, 0.7, 0] },
  across: { torsoTurn: [0, 0.16, -0.14], hipsTurn: [0, 0.1, 0] },
};
const ELBOWS_IN: Vec3 = [1.5, -0.95, 0.4];

/** His belly goes in, his shoulders jump up round his neck and his elbows close over the place. */
const bodyLight = (base: Pose): Reel => ({
  push: 0.06,
  create: (travel, way) => withHandOnChest(base, createRecoil(base, 0.3, [
    { time: 0.06, pose: knocked(base, WINCED, way) },
    { time: 0.09, pose: { upperArmR: ELBOWS_IN } },
    { time: 0.17, pose: { face: [0.7, 0.3, 0], mouth: [0, 0.3, 0] } },
  ], travel, staggering(base, travel, [
    { foot: 'footR', from: 0.03, to: 0.14, share: 1, lift: 0.018 }, { foot: 'footL', from: 0.13, to: 0.25, share: 1, lift: 0.018 },
  ])), courseThrough([[0, [0, 0, 0]], [0.08, [0, -0.08, -0.04]], [0.3, [0, 0, 0]]])),
});

/** His front knee gives inwards under him, all his weight drops onto it, and he has to heave himself off it again. */
const legsLight = (base: Pose, sinks: number): Reel => ({
  push: 0.08,
  create: (travel, way) => withHandOnChest(base, createRecoil(base, 0.35, [
    { time: 0.05, pose: { footTurnL: add(base.footTurnL, [0.4, -0.2, 0.42 * way[2] + 0.5 * way[0]]), face: [1.1, 0.8, 0], mouth: [0, 0.6, 0] } },
    { time: 0.1, pose: {
      hips: add(base.hips, [0.035, -sinks, 0.03 + travel * 0.3]), hipsTurn: add(base.hipsTurn, [0.12, -0.12, -0.15]), torsoTurn: add(base.torsoTurn, [0.16, 0, 0.06]),
      headTurn: add(base.headTurn, [0.16, 0, 0]), shoulderL: add(base.shoulderL, [0.12, 0, 0]), upperArmR: add(base.upperArmR, [-0.35, -0.25, 0]), forearmR: add(base.forearmR, [-0.5, 0, 0]),
    } },
    { time: 0.19, pose: { footTurnL: add(base.footTurnL, [0.2, -0.1, 0.2 * way[2] + 0.2 * way[0]]), hips: add(base.hips, [0.02, -sinks * 0.7, travel * 0.8]), face: [0.7, 0.3, 0], mouth: [0, 0.2, 0] } },
  ], travel, staggering(base, travel, [
    { foot: 'footR', from: 0.08, to: 0.2, share: 1, lift: 0.018 }, { foot: 'footL', from: 0.2, to: 0.31, share: 1, lift: 0.018 },
  ])), courseThrough([[0, [0, 0, 0]], [0.1, [0.02, -0.05, 0.02]], [0.35, [0, 0, 0]]])),
});

/** How far a body blow folds him and lets him down. */
const FOLDS = { hips: -0.1, turn: 0.26, bend: 0.62, elbow: -0.3 };

/** He folds over the fist, the wind goes out of him, and he totters back with his arms round his belly before he straightens up. */
const bodyHeavy: Reel = {
  push: 0.4,
  create: (travel, way) => {
    const { hips, turn, bend, elbow } = FOLDS;
    const folded: Knock = {
      straight: {
        hipsTurn: [turn, 0, 0], torsoTurn: [bend, 0, 0], neckTurn: [0.12, 0, 0], headTurn: [0.12, 0, 0], shoulderL: [0.06, 0.2, 0], shoulderR: [0.06, 0.2, 0],
        upperArmR: [-0.12, elbow, -0.1], forearmR: [-0.3, 0, 0], face: [1.4, 1, 0], mouth: [0, 1, 0.35],
      },
      across: { torsoTurn: [0, 0.12, -0.14], hipsTurn: [0, 0.08, 0] },
    };
    return withHandOnChest(GUARD, createRecoil(GUARD, 0.65, [
      { time: 0.085, pose: { ...knocked(GUARD, folded, way), hips: add(GUARD.hips, [0, hips * 0.5, -0.1 + travel * 0.12]) } },
      { time: 0.2, pose: { hips: add(GUARD.hips, [0, hips, travel * 0.55 - 0.05]), mouth: [0, 0.8, 0] } },
      { time: 0.29, pose: { torsoTurn: [GUARD.torsoTurn[0] + bend * 0.85, GUARD.torsoTurn[1], GUARD.torsoTurn[2]], headTurn: [GUARD.headTurn[0] - 0.1, GUARD.headTurn[1], 0], upperArmR: [GUARD.upperArmR[0] - 0.12, GUARD.upperArmR[1] + elbow * 0.87, GUARD.upperArmR[2]], face: [1.1, 0.5, 0], hipsTurn: [GUARD.hipsTurn[0] + turn * 0.7, GUARD.hipsTurn[1], 0] } },
      { time: 0.38, pose: { hips: add(GUARD.hips, [0, hips * 0.6, travel]) } },
    ], travel, caughtUp(GUARD, travel, [
      { foot: 'footR', from: 0.07, to: 0.21, share: 1.05, lift: 0.03 }, { foot: 'footL', from: 0.16, to: 0.33, share: 1, lift: 0.03 },
    ])), courseThrough([[0, [0, 0, 0]], [0.1, [0.02, -0.11, 0.02]], [0.3, [0.01, -0.12, -0.01]], [0.65, [0, 0, 0]]]));
  },
};

export const REELS: Reels = {
  'head-light': { standing: headLight(GUARD), low: headLight(CROUCHED) },
  'head-heavy': { standing: headHeavy, low: lowHeadHeavy },
  'body-light': { standing: bodyLight(GUARD), low: bodyLight(CROUCHED) },
  'body-heavy': { standing: bodyHeavy, low: lowBodyHeavy },
  'legs-light': { standing: legsLight(GUARD, 0.1), low: legsLight(CROUCHED, 0.1) },
  ...SHUT_REELS,
  ...FALLS,
  ...KNOCKOUTS,
};
