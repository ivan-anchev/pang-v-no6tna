import { additionTo, onTheSpot, type Act } from '../../../../character/motion/act';
import { createLunge } from '../../../../character/motion/lunge';
import { createMove, throughTheChain } from '../../../../character/motion/track';
import type { PartialPose, Pose } from '../../../../character/rig/pose';
import { GUARD } from '../guard';
import { CROUCHED, TUCKED } from './stances';

/** A quick straight with his free hand: hips through, shoulder up by his chin, and the fist last. */
export const LIGHT_REACH: Pose = {
  ...GUARD,
  hips: [0.01, 0.958, 0.055],
  hipsTurn: [0, -0.06, 0],
  torsoTurn: [0.1, 0.6, -0.03],
  neckTurn: [0.04, -0.22, 0],
  headTurn: [0, -0.28, 0.02],
  shoulderR: [0.13, 0.2, 0],
  upperArmR: [1.22, 0.05, 0.75],
  forearmR: [0.2, -0.95, 0],
  handR: [0, 0, 0],
  shoulderL: [0.06, -0.04, 0],
  wristL: [0.21, 1.33, 0.3],
  footTurnR: [0.63, -0.42, 0.1],
  face: [0.45, 0, 0],
};

/** The same from down there, at the other man's belt. */
export const LOW_LIGHT_REACH: Pose = {
  ...CROUCHED,
  hips: [0.01, 0.6, 0.01],
  hipsTurn: [0.22, -0.12, 0],
  torsoTurn: [0.38, 0.36, 0],
  neckTurn: [-0.14, -0.04, 0],
  headTurn: [-0.26, -0.14, 0],
  shoulderR: [0.1, 0.18, 0],
  upperArmR: [1.38, 0.24, 0.72],
  forearmR: [0.24, -0.9, 0],
  handR: [0, 0, 0],
  shoulderL: [0.08, -0.02, 0],
  wristL: [0.18, 1.02, 0.42],
  face: [0.45, 0, 0],
};

/** Down on whoever is under him. */
export const AIRBORNE_LIGHT_REACH: Pose = {
  ...TUCKED,
  hips: [0, 1.29, -0.01],
  hipsTurn: [0.14, -0.1, 0],
  torsoTurn: [0.34, 0.7, 0],
  neckTurn: [0.06, -0.24, 0],
  headTurn: [0.04, -0.28, 0],
  shoulderR: [0.04, 0.2, 0],
  upperArmR: [1.02, -0.3, 0.65],
  forearmR: [0.24, -0.9, 0],
  handR: [0, 0, 0],
  shoulderL: [0.08, 0.04, 0],
  wristL: [0.2, 1.62, 0.44],
  face: [0.45, 0, 0],
};

const COCKED = 0.03;
/** When his hips are through, and how long each further link of the arm takes after the one before. */
const [HIPS_THROUGH, LINK] = [0.076, 0.0075];
const DURATION = 0.3;

const punchFrom = (base: Pose, reach: Pose) => {
  const cocked: PartialPose = { hipsTurn: [base.hipsTurn[0], base.hipsTurn[1] - 0.06, base.hipsTurn[2]], upperArmR: [base.upperArmR[0] - 0.05, base.upperArmR[1] - 0.05, base.upperArmR[2]] };
  return additionTo(base, createMove(base, DURATION, [{ time: COCKED, pose: cocked }, ...throughTheChain(HIPS_THROUGH, LINK, reach)]));
};

const LUNGE = { thrown: 0.088, lands: 0.1, leaves: 0.13, over: DURATION, hips: 0.245, foot: 0.27, heel: 0.22 };
const LOW_LUNGE = { ...LUNGE, hips: 0.143, foot: 0.17, heel: 0 };

export const LIGHT: Act = {
  standing: punchFrom(GUARD, LIGHT_REACH),
  low: punchFrom(CROUCHED, LOW_LIGHT_REACH),
  airborne: punchFrom(TUCKED, AIRBORNE_LIGHT_REACH),
  footwork: { standing: onTheSpot(createLunge(GUARD, LUNGE)), low: onTheSpot(createLunge(CROUCHED, LOW_LUNGE)) },
};
