import { additionTo, leansInto, type Act } from '../../../../character/motion/act';
import { createLunge } from '../../../../character/motion/lunge';
import type { Combination } from '../../../../character/motion/move-set';
import { atPace, atTempo } from '../../../../character/motion/pace';
import { strikesFrom } from '../../../../character/motion/range';
import { createMove, throughTheChain, type Key } from '../../../../character/motion/track';
import type { PartialPose, Pose } from '../../../../character/rig/pose';
import { GUARD } from '../guard';
import { LAST_LIGHT, LIGHT } from '../timing';
import { CROUCHED, TUCKED } from './stances';

/** A straight right into the other man's face: his shoulder turns in behind it, his back stays up, and his left hand stays home. */
export const LIGHT_REACH: Pose = {
  ...GUARD,
  hips: [0.01, 0.955, 0.035],
  hipsTurn: [0.03, -0.05, 0],
  torsoTurn: [0.2, 0.6, 0],
  neckTurn: [0, -0.18, 0],
  headTurn: [-0.1, -0.25, 0],
  shoulderR: [0.02, 0.16, 0],
  upperArmR: [0.94, 0.34, 0.57],
  forearmR: [0.33, -0.9, 0],
  handR: [0, 0, 0],
  shoulderL: [0.09, 0.01, 0],
  wristL: [0.14, 1.35, 0.375],
  footTurnR: [0.45, -0.5, 0.1],
  face: [0.6, 0, 0],
};

/** Under the other man's guard into his belly: he sinks into his knees and puts his weight behind a bent arm. */
export const BODY_REACH: Pose = {
  ...GUARD,
  hips: [0.03, 0.845, 0.12],
  hipsTurn: [0.12, -0.08, 0.03],
  torsoTurn: [0.37, 0.49, 0.05],
  neckTurn: [-0.1, -0.24, -0.03],
  headTurn: [-0.26, -0.26, -0.03],
  shoulderR: [0, 0.17, 0],
  upperArmR: [1, -0.16, 0.9],
  forearmR: [0.65, 0.44, 0],
  handR: [0, 0, 0],
  shoulderL: [0.1, 0.05, 0],
  wristL: [0.12, 1.32, 0.425],
  footTurnR: [0.55, -0.45, 0.1],
  face: [0.65, 0, 0],
};

/** Round the other man's guard into the side of his jaw, short and level, with all of his back in it. */
export const HOOK_REACH: Pose = {
  ...GUARD,
  hips: [0.03, 0.96, 0.1],
  hipsTurn: [0.05, -0.02, -0.02],
  torsoTurn: [0.11, 0.74, 0],
  neckTurn: [0.02, -0.38, 0],
  headTurn: [-0.05, -0.42, 0.04],
  shoulderR: [0.1, 0.21, 0],
  upperArmR: [0.47, 0.51, -0.16],
  forearmR: [0.89, -1.3, 0],
  handR: [0, 0, 0],
  shoulderL: [0.08, -0.04, 0],
  wristL: [0.2, 1.31, 0.3],
  footTurnR: [0.6, -0.25, 0.12],
  face: [0.75, 0, 0],
};

/** Down behind his guard he drives the fist straight out at belt height, chest over his front knee. */
export const LOW_LIGHT_REACH: Pose = {
  ...CROUCHED,
  hips: [0.01, 0.6, 0.04],
  hipsTurn: [0.32, -0.15, 0],
  torsoTurn: [0.46, 0.42, 0],
  neckTurn: [-0.16, -0.12, 0],
  headTurn: [-0.32, -0.14, 0],
  shoulderR: [0.02, 0.16, 0],
  upperArmR: [1.27, 0.42, 0.7],
  forearmR: [0.3, -0.9, 0],
  handR: [0, 0, 0],
  shoulderL: [0.1, -0.02, 0],
  wristL: [0.17, 1.0, 0.44],
  face: [0.6, 0, 0],
};

/** In the air his right goes straight down at whoever is under him. */
export const AIRBORNE_LIGHT_REACH: Pose = {
  ...TUCKED,
  hips: [0, 1.27, 0.2],
  hipsTurn: [0.24, -0.1, 0],
  torsoTurn: [0.44, 0.62, 0],
  neckTurn: [0.05, -0.18, 0],
  headTurn: [0.03, -0.18, 0],
  shoulderR: [0, 0.22, 0],
  upperArmR: [1.07, -0.09, 0.6],
  forearmR: [0.18, -0.9, 0],
  handR: [0, 0, 0],
  shoulderL: [0.1, 0.05, 0],
  wristL: [0.27, 1.49, 0.66],
  face: [0.6, 0, 0],
};

const lightFrom = (base: Pose, reach: Pose, onTheWay: readonly Key[] = []) => {
  const cocked: PartialPose = { hipsTurn: [base.hipsTurn[0], base.hipsTurn[1] - 0.05, base.hipsTurn[2]] };
  return { lands: LIGHT.lands, ...additionTo(base, createMove(base, LIGHT.over, [
    { time: LIGHT.cocked, pose: cocked }, ...throughTheChain(LIGHT.lands, onTheWay.length > 0 ? LIGHT.link : 0, reach), ...onTheWay,
  ].sort((a, b) => a.time - b.time))) };
};

/** From his cheek to the other man's face and back, his fist stays on its own side of the other's guard. */
const ON_ITS_SIDE: readonly Key[] = [
  { time: 0.046, pose: { upperArmR: [1.2, -0.08, 0.6], forearmR: [1.33, -0.195, 0] } },
  { time: 0.076, pose: { upperArmR: [0.85, 0.255, 0.695], forearmR: [0.713, -0.017, 0] } },
  { time: 0.187, pose: { upperArmR: [1.18, 0.23, 0.62], forearmR: [0.76, 0.21, 0] } },
];

/** Down past his own ribs first, so that it goes in below the other man's elbows, and home the same way. */
const UNDER_HIS_GUARD: readonly Key[] = [
  { time: 0.045, pose: { upperArmR: [1.48, -0.59, 0.65], forearmR: [1.49, 0.63, 0] } },
  { time: 0.068, pose: { upperArmR: [1.22, -0.38, 0.63], forearmR: [1.15, 0.53, 0] } },
  { time: 0.18, pose: { upperArmR: [1.47, -0.47, 0.67], forearmR: [1.29, 0.59, 0] } },
];

/** Folded until it is past the other's hands, with the elbow coming up behind it. */
const ROUND_HIS_GUARD: readonly Key[] = [
  { time: 0.045, pose: { upperArmR: [1.21, -0.1, 0.51], forearmR: [1.63, -0.07, 0] } },
  { time: 0.068, pose: { upperArmR: [0.86, 0.15, 0.02], forearmR: [1.21, -0.63, 0] } },
  { time: 0.18, pose: { upperArmR: [1.1, -0.09, 0.17], forearmR: [1.4, -0.28, 0] } },
];

const LUNGE = { thrown: 0.083, lands: 0.088, leaves: 0.135, over: LIGHT.over, hips: 0.13, foot: 0.14, heel: 0.15 };
const LOW_LUNGE = { ...LUNGE, thrown: 0.105, lands: 0.105, hips: 0.1, foot: 0.11, heel: 0 };

const STRAIGHT: Act = {
  standing: lightFrom(GUARD, LIGHT_REACH, ON_ITS_SIDE),
  low: lightFrom(CROUCHED, LOW_LIGHT_REACH),
  airborne: lightFrom(TUCKED, AIRBORNE_LIGHT_REACH),
  footwork: { standing: leansInto(createLunge(GUARD, LUNGE), LUNGE.hips, strikesFrom('light', 'standing') - LUNGE.hips), low: leansInto(createLunge(CROUCHED, LOW_LUNGE), LOW_LUNGE.hips, strikesFrom('light', 'low') - LOW_LUNGE.hips) },
};

/** A straight at his face, one to the body as his guard goes up, and a hook as it comes down. Only on his feet: elsewhere they are all the same. */
export const LIGHTS: Combination = [
  STRAIGHT,
  { ...STRAIGHT, standing: lightFrom(GUARD, BODY_REACH, UNDER_HIS_GUARD) },
  {
    ...STRAIGHT,
    standing: atTempo(LAST_LIGHT, lightFrom(GUARD, HOOK_REACH, ROUND_HIS_GUARD)),
    footwork: { ...STRAIGHT.footwork, standing: leansInto((...how) => atPace(LAST_LIGHT.pace, createLunge(GUARD, LUNGE)(...how)), LUNGE.hips, strikesFrom('light', 'standing') - LUNGE.hips) },
  },
];
