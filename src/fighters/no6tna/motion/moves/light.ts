import { additionTo, leansInto, type Act } from '../../../../character/motion/act';
import { createLunge } from '../../../../character/motion/lunge';
import { strikesFrom } from '../../../../character/motion/range';
import { createMove, throughTheChain, type Key } from '../../../../character/motion/track';
import type { PartialPose, Pose } from '../../../../character/rig/pose';
import { GUARD } from '../guard';
import { CROUCHED, TUCKED } from './stances';

/** A quick straight into the other man's face with his free hand: hips through, shoulder up by his chin, and the fist last. */
export const LIGHT_REACH: Pose = {
  ...GUARD,
  hips: [0.01, 0.962, 0.055],
  hipsTurn: [0, -0.06, 0],
  torsoTurn: [0.12, 0.62, -0.03],
  neckTurn: [0.04, -0.22, 0],
  headTurn: [0, -0.28, 0.02],
  shoulderR: [0.13, 0.2, 0],
  upperArmR: [0.99, 0.32, 0.75],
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
  hips: [0, 1.29, 0],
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
const [HIPS_THROUGH, LINK] = [0.087, 0.004];
const DURATION = 0.3;

const punchFrom = (base: Pose, reach: Pose, onTheWay: readonly Key[] = []) => {
  const cocked: PartialPose = { hipsTurn: [base.hipsTurn[0], base.hipsTurn[1] - 0.06, base.hipsTurn[2]] };
  return additionTo(base, createMove(base, DURATION, [{ time: COCKED, pose: cocked }, ...throughTheChain(HIPS_THROUGH, LINK, reach), ...onTheWay].sort((a, b) => a.time - b.time)));
};

/** From his cheek to the other man's face and back, his fist stays on its own side of the other's guard. */
const ON_ITS_SIDE: readonly Key[] = [
  { time: 0.043, pose: { upperArmR: [1.11, -0.195, 0.615], forearmR: [1.475, 0.275, 0] } },
  { time: 0.066, pose: { upperArmR: [0.955, 0.11, 0.64], forearmR: [1.015, -0.525, 0] } },
  { time: 0.152, pose: { upperArmR: [1.115, 0.505, 0.635], forearmR: [0.34, -0.77, 0] } },
];

const LUNGE = { thrown: 0.085, lands: 0.09, leaves: 0.13, over: DURATION, hips: 0.14, foot: 0.15, heel: 0.12 };
const LOW_LUNGE = { ...LUNGE, thrown: 0.088, lands: 0.1, hips: 0.08, foot: 0.09, heel: 0 };

export const LIGHT: Act = {
  standing: punchFrom(GUARD, LIGHT_REACH, ON_ITS_SIDE),
  low: punchFrom(CROUCHED, LOW_LIGHT_REACH),
  airborne: punchFrom(TUCKED, AIRBORNE_LIGHT_REACH),
  footwork: { standing: leansInto(createLunge(GUARD, LUNGE), LUNGE.hips, strikesFrom('light', 'standing') - LUNGE.hips), low: leansInto(createLunge(CROUCHED, LOW_LUNGE), LOW_LUNGE.hips, strikesFrom('light', 'low') - LOW_LUNGE.hips) },
};
