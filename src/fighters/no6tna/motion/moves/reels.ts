import { add } from '../../../../geometry/vec';
import type { Pose } from '../../../../character/rig/pose';
import { caughtUp, knocked, staggering, withHandOnChest, OUT_OF_BREATH, type Knock, type Reel, type Reels } from '../../../../character/motion/reel';
import { footsteps } from '../../../../character/motion/courses';
import { courseThrough, createRecoil } from '../../../../character/motion/track';
import { GUARD } from '../guard';
import { FALLS } from './falls';
import { KNOCKOUTS } from './knockouts';
import { lowBodyHeavy, lowHeadHeavy } from './low-reels';
import { SHUT_REELS } from './shut';
import { CROUCHED } from './stances';

/*
 * He is light and loose: a blow goes right through him, from his head down to his heels, and throws him further. Written, like
 * every pose, for a man who guards with his left.
 */


const SNAPPED: Knock = {
  straight: { headTurn: [-0.5, 0, 0], neckTurn: [-0.26, 0, 0], face: [1.1, 1, 0] },
  across: { headTurn: [0, 0.6, -0.14], neckTurn: [0, 0.28, -0.22] },
  down: { headTurn: [0.5, 0, 0], neckTurn: [0.3, 0, 0] },
};
const WHIPPED: Knock = {
  straight: { hipsTurn: [-0.05, 0, 0], torsoTurn: [-0.2, 0, 0], shoulderL: [0.08, -0.06, 0], shoulderR: [0.08, -0.1, 0], upperArmR: [-0.15, 0.12, 0] },
  across: { torsoTurn: [0, 0.22, -0.12] },
  down: { torsoTurn: [0.2, 0, 0] },
};

/** His head whips back on a loose neck and takes his shoulders along, and he skips back half a step. */
const headLight = (base: Pose): Reel => ({
  push: 0.15,
  create: (travel, way) => withHandOnChest(base, createRecoil(base, 0.3, [
    { time: 0.045, pose: knocked(base, SNAPPED, way) },
    { time: 0.08, pose: { ...knocked(base, WHIPPED, way), hips: add(base.hips, [0, -0.02, travel * 0.6]) } },
    // It bobs forward once before it is steady again.
    { time: 0.2, pose: { headTurn: add(base.headTurn, [0.07, 0, 0]), face: [0.4, 0.2, 0] } },
  ], travel, staggering(base, travel, [
    { foot: 'footR', from: 0.015, to: 0.115, share: 1, lift: 0.03 }, { foot: 'footL', from: 0.1, to: 0.22, share: 1, lift: 0.03 },
  ])), courseThrough([[0, [0, 0, 0]], [0.06, [0.03, 0.02, 0.02]], [0.3, [0, 0, 0]]])),
});

const FLUNG: Knock = {
  straight: { headTurn: [-0.6, 0, 0], neckTurn: [-0.42, 0, 0], face: [1.3, 1, 0] },
  across: { headTurn: [0, 0.75, -0.2], neckTurn: [0, 0.36, -0.34] },
  down: { headTurn: [0.7, 0, 0], neckTurn: [0.42, 0, 0] },
};
const ARCHED: Knock = {
  straight: { hipsTurn: [-0.2, 0, 0], torsoTurn: [-0.46, 0, 0], shoulderL: [0.1, -0.2, 0], shoulderR: [0.12, -0.25, 0], upperArmR: [-1.35, 0.35, -0.2], forearmR: [-1.05, 0, 0], openR: [0.7, 0, 0] },
  across: { hipsTurn: [0, 0.2, -0.05], torsoTurn: [0, 0.3, -0.26] },
  down: { hipsTurn: [0.35, 0, 0], torsoTurn: [0.85, 0, 0] },
};

/** He is bent over backwards with his free arm flung out, and runs back under himself in three quick steps. */
const headHeavy: Reel = {
  push: 0.62,
  create: (travel, way) => withHandOnChest(GUARD, createRecoil(GUARD, 0.6, [
    { time: 0.055, pose: { ...knocked(GUARD, FLUNG, way), ...OUT_OF_BREATH } },
    { time: 0.115, pose: { ...knocked(GUARD, ARCHED, way), hips: add(GUARD.hips, [0, -0.015, travel * 0.3]) } },
    { time: 0.21, pose: { headTurn: [GUARD.headTurn[0] + 0.3 * way[2], GUARD.headTurn[1] + 0.3 * way[0], 0], neckTurn: [GUARD.neckTurn[0] + 0.12 * way[2], GUARD.neckTurn[1], 0] } },
    { time: 0.3, pose: { hips: add(GUARD.hips, [0, -0.085, travel * 0.85]), face: [0.7, 0.35, 0] } },
    { time: 0.38, pose: { hipsTurn: add(GUARD.hipsTurn, [0.1, 0, 0]), torsoTurn: add(GUARD.torsoTurn, [0.16, 0, 0]), headTurn: add(GUARD.headTurn, [0.08, 0, 0]), upperArmR: add(GUARD.upperArmR, [-0.3, 0.05, 0]), forearmR: add(GUARD.forearmR, [-0.35, 0, 0]), mouth: [0, 0, 0], openR: [0, 0, 0] } },
    { time: 0.44, pose: { hips: add(GUARD.hips, [0, -0.03, travel]) } },
  ], travel, caughtUp(GUARD, travel, [
    { foot: 'footR', from: 0.03, to: 0.15, share: 0.75, lift: 0.06 }, { foot: 'footL', from: 0.13, to: 0.28, share: 1, lift: 0.07 },
    { foot: 'footR', from: 0.26, to: 0.4, share: 1, lift: 0.045 },
  ])), courseThrough([[0, [0, 0, 0]], [0.1, [0.12, 0.06, 0.04]], [0.3, [0.04, -0.03, 0]], [0.6, [0, 0, 0]]])),
};

const FLINCHED: Knock = {
  straight: { hips: [0, 0.004, -0.085], hipsTurn: [0.16, 0, 0], torsoTurn: [0.32, 0, 0], neckTurn: [0.08, 0, 0], headTurn: [-0.05, 0, 0], shoulderL: [0.1, 0.16, 0], shoulderR: [0.14, 0.18, 0], face: [1.1, 0.8, 0], mouth: [0, 0.7, 0] },
  across: { torsoTurn: [0, 0.16, -0.14], hipsTurn: [0, 0.1, 0] },
};

/** He jackknifes off the fist and hops back on his toes. */
const bodyLight = (base: Pose): Reel => ({
  push: 0.15,
  create: (travel, way) => withHandOnChest(base, createRecoil(base, 0.3, [
    { time: 0.055, pose: knocked(base, FLINCHED, way) },
    { time: 0.08, pose: { upperArmR: add(base.upperArmR, [-0.1, -0.2, 0]) } },
    { time: 0.17, pose: { face: [0.5, 0.2, 0], mouth: [0, 0.2, 0] } },
  ], travel, staggering(base, travel, [
    { foot: 'footR', from: 0.02, to: 0.12, share: 1, lift: 0.03 }, { foot: 'footL', from: 0.09, to: 0.21, share: 1, lift: 0.03 },
  ])), courseThrough([[0, [0, 0, 0]], [0.06, [0.075, -0.02, 0.05]], [0.3, [0, 0, 0]]])),
});

/** His front foot is knocked back under him, he pitches over it and hops on the other until he has it back. `gives` is how far he goes down over it. */
const legsLight = (base: Pose, gives: number): Reel => ({
  push: 0.12,
  create: (travel, way) => {
    const [x, y, z] = base.footL;
    return withHandOnChest(base, createRecoil(base, 0.35, [
      { time: 0.06, pose: { footTurnL: add(base.footTurnL, [0.75, 0, 0.3 * way[0]]), face: [1.1, 0.8, 0], mouth: [0, 0.6, 0] } },
      { time: 0.09, pose: {
        hips: add(base.hips, [0.01, -0.09 * gives, 0.045 + travel * 0.3]), hipsTurn: add(base.hipsTurn, [0.18 * gives, -0.16, -0.1]), torsoTurn: add(base.torsoTurn, [0.2 * gives, 0, 0.05]),
        headTurn: add(base.headTurn, [0.18, 0, 0]), shoulderL: add(base.shoulderL, [0.1, 0, 0]), upperArmR: add(base.upperArmR, [-0.7, 0.25, 0]), forearmR: add(base.forearmR, [-0.7, 0, 0]), openR: [0.5, 0, 0],
      } },
      { time: 0.2, pose: { footTurnL: add(base.footTurnL, [0.4, 0, 0]), hips: add(base.hips, [0, -0.035 * gives, travel]), face: [0.5, 0.2, 0], mouth: [0, 0.2, 0], openR: [0, 0, 0] } },
    ], travel, {
      footR: staggering(base, travel, [{ foot: 'footR', from: 0.09, to: 0.2, share: 1, lift: 0.035 }]).footR,
      footL: footsteps(base.footL, [{ from: 0, to: 0.13, at: [x + 0.1 * way[0], y + 0.05, z - 0.2 + travel * 0.5], lift: 0.1 }, { from: 0.15, to: 0.31, at: [x, y, z + travel], lift: 0.03 }]),
    }), courseThrough([[0, [0, 0, 0]], [0.05, [0.06, 0.03, 0.06]], [0.35, [0, 0, 0]]]));
  },
});

/** How far a body blow folds him and lets him down. */
const FOLDS = { hips: -0.07, turn: 0.36, bend: 0.68, elbow: -0.25 };

/** The blow lifts his heels and shuts him like a knife, and he goes back bent double, his free arm round his belly. */
const bodyHeavy: Reel = {
  push: 0.58,
  create: (travel, way) => {
    const { hips, turn, bend, elbow } = FOLDS;
    const folded: Knock = {
      straight: {
        hipsTurn: [turn, 0, 0], torsoTurn: [bend, 0, 0], neckTurn: [0.18, 0, 0], headTurn: [0.2, 0, 0], shoulderL: [0.05, 0.25, 0], shoulderR: [0.05, 0.28, 0],
        upperArmR: [-0.25, elbow, -0.1], forearmR: [-0.35, 0, 0], face: [1.4, 1, 0], mouth: [0, 1, 0.3],
        footTurnL: [0.35, 0, 0], footTurnR: [0.3, 0, 0],
      },
      across: { torsoTurn: [0, 0.2, -0.18], hipsTurn: [0, 0.14, 0] },
    };
    return withHandOnChest(GUARD, createRecoil(GUARD, 0.65, [
      { time: 0.085, pose: { ...knocked(GUARD, folded, way), hips: add(GUARD.hips, [0, 0.012, -0.14 + travel * 0.12]) } },
      { time: 0.2, pose: { hips: add(GUARD.hips, [0, hips, travel * 0.62 - 0.05]), mouth: [0, 0.8, 0], footTurnL: GUARD.footTurnL, footTurnR: GUARD.footTurnR } },
      { time: 0.3, pose: { hipsTurn: add(GUARD.hipsTurn, [turn * 0.6, 0, 0]), torsoTurn: add(GUARD.torsoTurn, [bend * 0.8, 0, 0]), headTurn: add(GUARD.headTurn, [-0.12, 0, 0]), upperArmR: add(GUARD.upperArmR, [-0.25, elbow * 0.8, -0.1]), face: [1, 0.5, 0] } },
      { time: 0.38, pose: { hips: add(GUARD.hips, [0, hips * 0.6, travel]) } },
    ], travel, caughtUp(GUARD, travel, [
      { foot: 'footR', from: 0.05, to: 0.18, share: 0.85, lift: 0.045 }, { foot: 'footL', from: 0.15, to: 0.31, share: 1, lift: 0.045 },
      { foot: 'footR', from: 0.3, to: 0.42, share: 1, lift: 0.025 },
    ])), courseThrough([[0, [0, 0, 0]], [0.09, [0.06, -0.09, 0.06]], [0.3, [0.05, -0.12, 0.03]], [0.65, [0, 0, 0]]]));
  },
};

export const REELS: Reels = {
  'head-light': { standing: headLight(GUARD), low: headLight(CROUCHED) },
  'head-heavy': { standing: headHeavy, low: lowHeadHeavy },
  'body-light': { standing: bodyLight(GUARD), low: bodyLight(CROUCHED) },
  'body-heavy': { standing: bodyHeavy, low: lowBodyHeavy },
  'legs-light': { standing: legsLight(GUARD, 1), low: legsLight(CROUCHED, 0.4) },
  ...SHUT_REELS,
  ...FALLS,
  ...KNOCKOUTS,
};
