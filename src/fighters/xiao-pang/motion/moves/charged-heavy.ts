import type { PartialPose, Pose } from '../../../../character/rig/pose';
import type { Act } from '../../../../character/motion/act';
import {
  AIRBORNE_HEAVY_RAISED, FOOTWORK, HEAVY_DOWN, HEAVY_HOME, HEAVY_SPENT, HEAVY_THROUGH, HEAVY_WINDUP, LOW_HEAVY_RISEN, LOW_HEAVY_WINDUP, OVERHAND, UPPERCUT,
  hammeredDown, overTheTop, upUnderTheChin,
} from './heavy';

/*
 * His heavies with a drag of smoke behind them. They pass where the others do on their way to the other man, at the same moments, so that they
 * land when and where those do. He turns further away before that, and more of him goes on further after it.
 */

/** His back all but to the other man, the arm drawn out as far behind him as it goes. */
const WOUND_RIGHT_UP: Pose = {
  ...HEAVY_WINDUP,
  hips: [-0.04, 0.9, -0.12],
  hipsTurn: [-0.03, -1.05, 0.02],
  torsoTurn: [0.02, -0.64, 0.12],
  neckTurn: [0.1, 0.66, -0.04],
  headTurn: [-0.1, 0.62, 0],
  shoulderR: [0.1, -0.12, 0],
  face: [0.8, 0, 0],
};
/** Bent double over his front leg, his back heel in the air and the fist past his other knee. */
const RIGHT_THROUGH: PartialPose = {
  ...HEAVY_THROUGH,
  hips: [0.05, 0.82, 0.175],
  hipsTurn: [0.36, 0.48, -0.05],
  torsoTurn: [0.66, 0.62, -0.06],
  neckTurn: [-0.04, -0.36, 0.05],
  headTurn: [-0.46, -0.46, 0.08],
  shoulderL: [0.04, -0.16, 0],
  shoulderR: [0.06, 0.22, 0],
  wristL: [0.31, 1.05, 0.43],
  upperArmR: [0.6, -0.55, 0.5],
  forearmR: [1.55, -0.7, 0],
  footTurnR: [0.95, -0.15, 0.2],
};
const ALL_SPENT: PartialPose = { ...HEAVY_SPENT, hips: [0.04, 0.815, 0.18], hipsTurn: [0.36, 0.42, 0], torsoTurn: [0.68, 0.56, 0], upperArmR: [0.5, -0.7, 0.3], forearmR: [1.8, -0.45, 0] };

/** Down on his haunches, turned away over the back leg. */
const COILED: Pose = {
  ...LOW_HEAVY_WINDUP,
  hips: [-0.04, 0.545, -0.11],
  hipsTurn: [0.28, -0.9, 0.02],
  torsoTurn: [0.42, -0.47, 0.11],
  neckTurn: [-0.12, 0.58, 0],
  headTurn: [-0.32, 0.55, 0],
  face: [0.8, 0, 0],
};
/** Up on his toes and leaning back from it, the shoulder by his ear. */
const UP_ON_HIS_TOES: PartialPose = {
  ...LOW_HEAVY_RISEN,
  hips: [-0.09, 0.935, 0.09],
  hipsTurn: [-0.12, 0.58, -0.03],
  torsoTurn: [-0.24, 0.72, -0.06],
  neckTurn: [0.02, -0.48, 0.03],
  headTurn: [-0.08, -0.45, 0.05],
  shoulderR: [0.42, 0.15, 0],
};

const REARED_BACK: Pose = { ...AIRBORNE_HEAVY_RAISED, hipsTurn: [-0.07, -0.77, 0], torsoTurn: [-0.04, -0.37, 0.07], neckTurn: [0.08, 0.55, 0], headTurn: [0.08, 0.55, 0], face: [0.8, 0, 0] };

export const CHARGED_HEAVY: Act = {
  standing: overTheTop({ windup: WOUND_RIGHT_UP, down: HEAVY_DOWN, through: RIGHT_THROUGH, spent: ALL_SPENT, home: HEAVY_HOME }, { ...OVERHAND, through: 0.485, spent: 0.61, home: 0.725 }),
  low: upUnderTheChin(COILED, { ...UPPERCUT, leaves: 0.54, folded: 0.77 }, [{ time: 0.53, pose: UP_ON_HIS_TOES }]),
  airborne: hammeredDown(REARED_BACK),
  footwork: FOOTWORK,
};
