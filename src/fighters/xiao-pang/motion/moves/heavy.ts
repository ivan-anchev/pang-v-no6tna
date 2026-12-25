import type { Pose } from '../../../../character/rig/pose';
import { GUARD } from '../guard';
import { additionTo, stepsInto, type Act } from '../../../../character/motion/act';
import { RANGE, strikesFrom } from '../../../../character/motion/range';
import { createMove, throughTheChain, type Key } from '../../../../character/motion/track';
import { CROUCHED, TUCKED } from './stances';
import { stepIn } from './step-in';

/** Coiled over the back leg: upper arm level out behind him, forearm folded forwards, left hand up in guard. */
export const HEAVY_WINDUP: Pose = {
  ...GUARD,
  hips: [-0.03, 0.92, -0.07],
  hipsTurn: [-0.03, -0.85, 0.02],
  torsoTurn: [-0.05, -0.42, 0.08],
  neckTurn: [0.1, 0.5, -0.04],
  headTurn: [-0.05, 0.48, 0],
  shoulderR: [0.02, 0, 0],
  upperArmR: [-0.05, 0.12, -0.3],
  forearmR: [1.75, 0, 0],
  handR: [0, 0, 0],
  shoulderL: [0.14, 0.3, 0],
  wristL: [0.06, 1.4, 0.36],
  footL: [0.14, 0, 0.42],
  footTurnR: [0.05, -0.95, -0.05],
  face: [0.45, 0, 0],
};

/** Over the top: hips turned, elbow at its highest, the forearm still folded behind it. */
export const HEAVY_OVER: Pose = {
  ...GUARD,
  hips: [0.0, 0.918, 0.05],
  hipsTurn: [0.08, -0.12, 0],
  torsoTurn: [0.14, 0.06, 0],
  neckTurn: [0.05, 0.05, 0],
  headTurn: [-0.05, 0, 0],
  shoulderR: [0.15, 0.05, 0],
  upperArmR: [0.4, 0.24, 0.12],
  forearmR: [1.5, -0.5, 0],
  shoulderL: [0.12, 0.1, 0],
  wristL: [0.14, 1.33, 0.44],
  footL: [0.14, 0, 0.42],
  footTurnR: [0.35, -0.65, 0.05],
  face: [0.8, 0, 0],
};

/** Weight driven onto the front foot, chin behind the punching shoulder, arm level and nearly straight from it. */
export const HEAVY_REACH: Pose = {
  ...GUARD,
  hips: [0.03, 0.9, 0.163],
  hipsTurn: [0.2, 0.3, -0.03],
  torsoTurn: [0.3, 0.5, -0.06],
  neckTurn: [0.06, -0.3, 0.05],
  headTurn: [0, -0.36, 0.1],
  shoulderR: [0.15, 0.1, 0],
  upperArmR: [0.5, 0.18, 0],
  forearmR: [0.35, -1.0, 0],
  handR: [0, 0, 0],
  shoulderL: [0.1, -0.1, 0],
  wristL: [0.32, 1.15, 0.5],
  footL: [0.14, 0, 0.42],
  footTurnL: [0, -0.1, 0.1],
  footTurnR: [0.6, -0.35, 0.15],
  face: [1, 0.12, 0],
};

/** Coiled low over the back leg, the fist down by his hip. */
export const LOW_HEAVY_WINDUP: Pose = {
  ...CROUCHED,
  hips: [-0.03, 0.57, -0.09],
  hipsTurn: [0.28, -0.8, 0.02],
  torsoTurn: [0.4, -0.4, 0.1],
  neckTurn: [-0.12, 0.45, 0],
  headTurn: [-0.3, 0.45, 0],
  upperArmR: [0.35, -0.95, 0.1],
  forearmR: [1.35, 0.3, 0],
  handR: [0, 0, 0],
  shoulderL: [0.16, 0.3, 0],
  wristL: [0.08, 1.08, 0.48],
  face: [0.45, 0, 0],
};

/** Driven up out of his legs into the ribs: hips through, elbow under the fist, palm up. */
export const LOW_HEAVY_REACH: Pose = {
  ...CROUCHED,
  hips: [0.02, 0.645, 0.06],
  hipsTurn: [0.22, 0.2, -0.05],
  torsoTurn: [0.28, 0.42, -0.08],
  neckTurn: [-0.1, -0.22, 0.03],
  headTurn: [-0.24, -0.25, 0.04],
  shoulderR: [0.05, 0.2, 0],
  upperArmR: [1.4, -0.16, 0.7],
  forearmR: [0.45, 0.3, 0],
  handR: [0, 0, 0],
  shoulderL: [0.1, -0.05, 0],
  wristL: [0.3, 1.06, 0.48],
  footTurnR: [0.75, -0.45, -0.1],
  face: [1, 0.12, 0],
};

/** Reared back in the air, the fist cocked above his ear. */
export const AIRBORNE_HEAVY_RAISED: Pose = {
  ...TUCKED,
  hipsTurn: [-0.05, -0.75, 0],
  torsoTurn: [-0.02, -0.4, 0.06],
  neckTurn: [0.05, 0.4, 0],
  headTurn: [0.06, 0.45, 0],
  shoulderR: [0.18, 0.02, 0],
  upperArmR: [0.3, 0.55, 0.9],
  forearmR: [1.7, -0.3, 0],
  handR: [0, 0, 0],
  shoulderL: [0.12, 0.3, 0],
  wristL: [0.1, 1.64, 0.53],
  face: [0.5, 0, 0],
};

/** Hammered down in front of him with all of his trunk behind it. */
export const AIRBORNE_HEAVY_REACH: Pose = {
  ...TUCKED,
  hips: [0, 1.28, 0.17],
  hipsTurn: [0.35, 0.15, -0.04],
  torsoTurn: [0.62, 0.45, -0.08],
  neckTurn: [0.02, -0.25, 0],
  headTurn: [-0.05, -0.28, 0.05],
  shoulderR: [0.05, 0.15, 0],
  upperArmR: [0.95, 0.12, 0.2],
  forearmR: [0.35, -0.9, 0],
  handR: [0, 0, 0],
  shoulderL: [0.1, 0, 0],
  wristL: [0.33, 1.45, 0.46],
  face: [1, 0.12, 0],
};

/** On his feet he takes his time to wind it up. */
const OVERHAND = { woundUp: 0.18, passes: 0.276, lands: 0.37, leaves: 0.457, folded: 0.75, over: 0.84 };
/** In the air he has none to lose. */
const HAMMER = { woundUp: 0.12, lands: 0.288, leaves: 0.375, folded: 0.66, over: 0.75 };

/** One chain from the hips out: wound up, driven to its reach, and folded home elbow first. */
const heavyFrom = (base: Pose, windup: Pose, reach: Pose, { woundUp, lands, leaves, folded, over }: typeof HAMMER, onTheWay: readonly Key[] = []) => additionTo(base, createMove(base, over, [
  ...throughTheChain(woundUp, 0.017, windup),
  ...onTheWay,
  ...throughTheChain(lands, 0.008, reach),
  // Every joint makes one movement of the way back and they settle together. The forearm starts folding
  // before the upper arm leaves, so the elbow stays up and leads.
  { time: leaves, pose: { upperArmR: reach.upperArmR } },
  { time: folded, pose: { forearmR: base.forearmR } },
].sort((a, b) => a.time - b.time)));

/** How far back he shifts at the most for a heavy when the other man is right in front of him, in metres, so that it still has a way to go. */
const MAKES_ROOM = { standing: 0.22, low: 0.25 };

/** On his feet, down behind his guard and in the air. */
export const HEAVY: Act = {
  standing: heavyFrom(GUARD, HEAVY_WINDUP, HEAVY_REACH, OVERHAND, [
    // The hand drops past his ribs with the elbow behind him, and only the arm is steered over the top.
    { time: 0.12, pose: { upperArmR: [0.7, -0.76, 0.2] } },
    ...throughTheChain(OVERHAND.passes, 0.013, { shoulderR: HEAVY_OVER.shoulderR, upperArmR: HEAVY_OVER.upperArmR, forearmR: HEAVY_OVER.forearmR }),
  ]),
  low: heavyFrom(CROUCHED, LOW_HEAVY_WINDUP, LOW_HEAVY_REACH, OVERHAND),
  airborne: heavyFrom(TUCKED, AIRBORNE_HEAVY_RAISED, AIRBORNE_HEAVY_REACH, HAMMER),
  footwork: {
    standing: stepsInto(stepIn(GUARD, { over: OVERHAND.over, foot: 0.15, hips: 0 }), RANGE.heavy.standing.steps, strikesFrom('heavy', 'standing'), MAKES_ROOM.standing),
    low: stepsInto(stepIn(CROUCHED, { over: OVERHAND.over, foot: 0.32, hips: 0.255 }), RANGE.heavy.low.steps, strikesFrom('heavy', 'low'), MAKES_ROOM.low),
  },
};
