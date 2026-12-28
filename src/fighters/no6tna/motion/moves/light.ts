import { additionTo, leansInto, type Act } from '../../../../character/motion/act';
import { createLunge } from '../../../../character/motion/lunge';
import { atPace, atTempo } from '../../../../character/motion/pace';
import { strikesFrom } from '../../../../character/motion/range';
import type { Combination } from '../../../../character/motion/move-set';
import { createMove, throughTheChain, type Key } from '../../../../character/motion/track';
import type { PartialPose, Pose } from '../../../../character/rig/pose';
import { GUARD } from '../guard';
import { LAST_LIGHT, LIGHT } from '../timing';
import { CROUCHED, TUCKED } from './stances';

/** A quick straight into the other man's face with his free hand: hips through, shoulder up by his chin, and the fist last. */
export const LIGHT_REACH: Pose = {
  ...GUARD,
  hips: [0.01, 0.955, 0.043],
  hipsTurn: [0, -0.06, 0],
  torsoTurn: [0.12, 0.62, -0.03],
  neckTurn: [0.04, -0.22, 0],
  headTurn: [0, -0.28, 0.02],
  shoulderR: [0.13, 0.2, 0],
  upperArmR: [0.99, 0.24, 0.69],
  forearmR: [0.16, -0.95, 0],
  handR: [0, 0, 0],
  shoulderL: [0.06, -0.04, 0],
  wristL: [0.21, 1.33, 0.3],
  footTurnR: [0.4, -0.42, 0.1],
  face: [0.45, 0, 0],
};

/** Under the other man's guard into his belly: he dips to it, and his hips and shoulder go in behind a bent arm. */
export const BODY_REACH: Pose = {
  ...GUARD,
  hips: [0.03, 0.865, 0.1],
  hipsTurn: [0.1, -0.14, 0.04],
  torsoTurn: [0.33, 0.56, 0.1],
  neckTurn: [-0.08, -0.26, -0.04],
  headTurn: [-0.22, -0.28, -0.04],
  shoulderR: [0.02, 0.2, 0],
  upperArmR: [1.02, -0.17, 0.9],
  forearmR: [0.6, 0.35, 0],
  handR: [0, 0, 0],
  shoulderL: [0.08, 0.02, 0],
  wristL: [0.14, 1.36, 0.375],
  footTurnR: [0.5, -0.42, 0.1],
  face: [0.5, 0, 0],
};

/** Round the other man's guard into the side of his jaw: his elbow is as high as his fist, and all of him turns with it. */
export const HOOK_REACH: Pose = {
  ...GUARD,
  hips: [0.03, 0.96, 0.09],
  hipsTurn: [0.02, -0.02, -0.03],
  torsoTurn: [0.09, 0.63, 0.06],
  neckTurn: [0.04, -0.42, 0.02],
  headTurn: [0, -0.46, 0.06],
  shoulderR: [0.17, 0.25, 0],
  upperArmR: [0.66, 0.51, -0.3],
  forearmR: [0.85, -1.23, 0],
  handR: [0, 0, 0],
  shoulderL: [0.05, -0.08, 0],
  wristL: [0.24, 1.3, 0.24],
  footTurnR: [0.6, -0.2, 0.12],
  face: [0.6, 0, 0],
};

/** The same from down there, at the other man's belt. */
export const LOW_LIGHT_REACH: Pose = {
  ...CROUCHED,
  hips: [0.01, 0.6, 0.04],
  hipsTurn: [0.22, -0.12, 0],
  torsoTurn: [0.38, 0.36, 0],
  neckTurn: [-0.14, -0.04, 0],
  headTurn: [-0.26, -0.14, 0],
  shoulderR: [0.1, 0.18, 0],
  upperArmR: [1.38, 0.3, 0.72],
  forearmR: [0.24, -0.9, 0],
  handR: [0, 0, 0],
  shoulderL: [0.08, -0.02, 0],
  wristL: [0.18, 1.02, 0.42],
  face: [0.45, 0, 0],
};

/** Down on whoever is under him. */
export const AIRBORNE_LIGHT_REACH: Pose = {
  ...TUCKED,
  hips: [0, 1.27, 0.14],
  hipsTurn: [0.2, -0.05, 0],
  torsoTurn: [0.4, 0.7, 0],
  neckTurn: [0.04, -0.24, 0],
  headTurn: [0.02, -0.28, 0],
  shoulderR: [0.04, 0.24, 0],
  upperArmR: [1.02, -0.3, 0.65],
  forearmR: [0.14, -0.9, 0],
  handR: [0, 0, 0],
  shoulderL: [0.08, 0.04, 0],
  wristL: [0.23, 1.53, 0.59],
  face: [0.45, 0, 0],
};

/** When his hips are through, and how long each further link of the arm takes after the one before. */
const [HIPS_THROUGH, LINK] = [0.087, 0.004];

const punchFrom = (base: Pose, reach: Pose, onTheWay: readonly Key[] = []) => {
  const cocked: PartialPose = { hipsTurn: [base.hipsTurn[0], base.hipsTurn[1] - 0.06, base.hipsTurn[2]] };
  return { lands: LIGHT.lands, ...additionTo(base, createMove(base, LIGHT.over, [{ time: LIGHT.cocked, pose: cocked }, ...throughTheChain(HIPS_THROUGH, LINK, reach), ...onTheWay].sort((a, b) => a.time - b.time))) };
};

/** From his cheek to the other man's face and back, his fist stays on its own side of the other's guard. */
const ON_ITS_SIDE: readonly Key[] = [
  { time: 0.043, pose: { upperArmR: [1.02, -0.305, 0.535], forearmR: [1.535, 0.26, 0] } },
  { time: 0.066, pose: { upperArmR: [0.955, 0.04, 0.64], forearmR: [1.015, -0.525, 0] } },
  { time: 0.152, pose: { upperArmR: [1.1, 0.12, 0.64], forearmR: [0.5, -0.6, 0] } },
];

const LUNGE = { thrown: 0.085, lands: 0.09, leaves: 0.13, over: LIGHT.over, hips: 0.14, foot: 0.15, heel: 0.12 };
const LOW_LUNGE = { ...LUNGE, thrown: 0.088, lands: 0.1, hips: 0.08, foot: 0.09, heel: 0 };

/** Down past his own ribs first, so that it goes in below the other man's elbows, and home the same way. */
const UNDER_HIS_GUARD: readonly Key[] = [
  { time: 0.045, pose: { upperArmR: [1.41, -0.73, 0.21], forearmR: [1.6, 0.41, 0] } },
  { time: 0.068, pose: { upperArmR: [1.21, -0.32, 0.51], forearmR: [1.05, 0.46, 0] } },
  { time: 0.18, pose: { upperArmR: [0.89, -0.81, 0.69], forearmR: [1.29, 0.53, 0] } },
];

/** Folded until it is past the other's hands, with the elbow coming up behind it. */
const ROUND_HIS_GUARD: readonly Key[] = [
  { time: 0.045, pose: { upperArmR: [0.86, -0.3, 0.3], forearmR: [1.62, 0.01, 0] } },
  { time: 0.068, pose: { upperArmR: [0.54, 0.16, 0.01], forearmR: [1.47, -0.58, 0] } },
  { time: 0.18, pose: { upperArmR: [1.11, 0.14, 0.3], forearmR: [1.57, -0.26, 0] } },
];

const STRAIGHT: Act = {
  standing: punchFrom(GUARD, LIGHT_REACH, ON_ITS_SIDE),
  low: punchFrom(CROUCHED, LOW_LIGHT_REACH),
  airborne: punchFrom(TUCKED, AIRBORNE_LIGHT_REACH),
  footwork: { standing: leansInto(createLunge(GUARD, LUNGE), LUNGE.hips, strikesFrom('light', 'standing') - LUNGE.hips), low: leansInto(createLunge(CROUCHED, LOW_LUNGE), LOW_LUNGE.hips, strikesFrom('light', 'low') - LOW_LUNGE.hips) },
};

/** A straight at his face, one to the body as his guard goes up, and a hook as it comes down. Only on his feet: elsewhere they are all the same. */
export const LIGHTS: Combination = [
  STRAIGHT,
  { ...STRAIGHT, standing: punchFrom(GUARD, BODY_REACH, UNDER_HIS_GUARD) },
  {
    ...STRAIGHT,
    standing: atTempo(LAST_LIGHT, punchFrom(GUARD, HOOK_REACH, ROUND_HIS_GUARD)),
    footwork: { ...STRAIGHT.footwork, standing: leansInto((...how) => atPace(LAST_LIGHT.pace, createLunge(GUARD, LUNGE)(...how)), LUNGE.hips, strikesFrom('light', 'standing') - LUNGE.hips) },
  },
];
