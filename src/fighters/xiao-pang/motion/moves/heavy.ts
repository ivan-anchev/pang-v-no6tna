import type { PartialPose, Pose } from '../../../../character/rig/pose';
import { GUARD } from '../guard';
import { additionTo, stepsInto, type Act, type Addition } from '../../../../character/motion/act';
import { atTempo, stridesAtPace } from '../../../../character/motion/pace';
import { RANGE, strikesFrom } from '../../../../character/motion/range';
import { createMove, throughTheChain, type Key } from '../../../../character/motion/track';
import * as TEMPO from '../timing';
import { CROUCHED, TUCKED } from './stances';
import { stepIn } from './step-in';

/** Turned away over the back leg, his right arm drawn out behind him at the height of his shoulder, left hand up in guard. */
export const HEAVY_WINDUP: Pose = {
  ...GUARD,
  hips: [-0.03, 0.915, -0.09],
  hipsTurn: [-0.02, -0.85, 0.02],
  torsoTurn: [0.05, -0.45, 0.08],
  neckTurn: [0.1, 0.5, -0.04],
  headTurn: [-0.1, 0.5, 0],
  shoulderL: [0.18, 0.3, 0],
  shoulderR: [0.08, -0.06, 0],
  wristL: [0.06, 1.44, 0.36],
  upperArmR: [0.72, 0.06, 0.01],
  forearmR: [1, 0, 0],
  handR: [0, 0.1, 0],
  footL: [0.14, 0, 0.42],
  footTurnR: [0.08, -0.95, -0.05],
  face: [0.45, 0, 0],
};

/** Over the top: hips turned, his elbow up beside his head and the fist above his brow. */
export const HEAVY_OVER: Pose = {
  ...GUARD,
  hips: [0, 0.92, 0.06],
  hipsTurn: [0.05, -0.1, 0],
  torsoTurn: [0.1, 0.08, -0.05],
  neckTurn: [0.06, 0.04, 0],
  headTurn: [-0.04, 0, 0],
  shoulderL: [0.14, 0.12, 0],
  shoulderR: [0.2, 0.08, 0],
  wristL: [0.14, 1.38, 0.38],
  upperArmR: [0.25, 0.7, 0.86],
  forearmR: [1.72, -0.5, 0],
  handR: [0, 0, 0],
  footL: [0.14, 0, 0.42],
  footTurnR: [0.35, -0.65, 0.05],
  face: [0.8, 0, 0],
};

/** The fist comes down on the crown of the other man's head from over his guard, with all of him already falling in behind it. */
export const HEAVY_REACH: Pose = {
  ...GUARD,
  hips: [0.02, 0.905, 0.158],
  hipsTurn: [0.14, 0.18, -0.02],
  torsoTurn: [0.22, 0.33, -0.05],
  neckTurn: [0.06, -0.33, 0.04],
  headTurn: [-0.12, -0.35, 0.08],
  shoulderL: [0.1, -0.08, 0],
  shoulderR: [0.2, 0.14, 0],
  wristL: [0.27, 1.25, 0.44],
  upperArmR: [0.82, 0.57, 1.34],
  forearmR: [0.23, -1, 0],
  handR: [-0.1, 0, 0],
  footL: [0.14, 0, 0.42],
  footTurnL: [0, -0.1, 0.1],
  footTurnR: [0.55, -0.4, 0.12],
  face: [1, 0.12, 0],
};

/** The elbow folds as his weight goes in, so that the fist comes on down instead of out. */
export const HEAVY_DOWN: PartialPose = {
  hips: [0.03, 0.885, 0.165],
  hipsTurn: [0.22, 0.27, -0.03],
  torsoTurn: [0.36, 0.44, -0.05],
  shoulderR: [0.13, 0.15, 0],
  upperArmR: [0.48, 0.05, 1.14],
  forearmR: [1.27, -1, 0],
};

/** All of him has gone after it: folded over his front leg, the fist across him at the height of his belt. */
export const HEAVY_THROUGH: PartialPose = {
  hips: [0.04, 0.865, 0.18],
  hipsTurn: [0.3, 0.34, -0.04],
  torsoTurn: [0.5, 0.46, -0.06],
  neckTurn: [0, -0.3, 0.05],
  headTurn: [-0.34, -0.4, 0.08],
  shoulderL: [0.06, -0.1, 0],
  shoulderR: [0.08, 0.16, 0],
  wristL: [0.3, 1.12, 0.44],
  upperArmR: [0.55, -0.4, 0.6],
  forearmR: [1.8, -0.75, 0],
  footTurnR: [0.75, -0.3, 0.15],
};
export const HEAVY_SPENT: PartialPose = {
  hips: [0.03, 0.86, 0.17],
  hipsTurn: [0.3, 0.26, 0],
  torsoTurn: [0.52, 0.4, 0],
  upperArmR: [0.45, -0.6, 0.35],
  forearmR: [1.95, -0.45, 0],
};
/** The fist close by his own chest on its way back up to his cheek. */
export const HEAVY_HOME: PartialPose = {
  hips: [0.01, 0.9, 0.05],
  hipsTurn: [0.16, -0.2, 0],
  torsoTurn: [0.42, 0.04, -0.04],
  neckTurn: [0.08, 0.04, 0.02],
  headTurn: [-0.32, 0.02, 0.04],
  shoulderR: [0.06, 0.12, 0],
  upperArmR: [1.2, -0.78, 0.6],
  forearmR: [2.02, 0.35, 0],
  face: [0.6, 0.05, 0],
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

/** Up out of his legs under the other man's chin: he is most of the way to standing over his front foot, hips and belly through, his shoulder up behind an elbow that is under the fist, palm to himself. */
export const LOW_HEAVY_REACH: Pose = {
  ...CROUCHED,
  hips: [-0.08, 0.87, 0.03],
  hipsTurn: [0, 0.35, -0.03],
  torsoTurn: [0.09, 0.63, -0.05],
  neckTurn: [0, -0.32, 0.03],
  headTurn: [-0.06, -0.35, 0.05],
  shoulderR: [0.22, 0.21, 0],
  upperArmR: [0.2, -0.82, 0.97],
  forearmR: [1.77, 1.45, 0],
  handR: [0, 0, 0],
  shoulderL: [0.06, -0.08, 0],
  wristL: [0.27, 1.27, 0.38],
  footTurnL: [0, -0.06, 0.1],
  footTurnR: [0.7, -0.4, -0.05],
  face: [1, 0.12, 0],
};

/** His legs have begun to straighten, and the elbow comes past his hip with the fist still over it, or it would swing in at the other man's knees. */
const LOW_HEAVY_GATHERED: PartialPose = {
  hips: [0, 0.64, -0.06],
  hipsTurn: [0.25, -0.45, 0],
  torsoTurn: [0.36, 0.19, 0],
  upperArmR: [0.65, -1.46, -0.22],
  forearmR: [1.81, 1.05, 0],
  wristL: [0.13, 1.09, 0.47],
};
/** The elbow stays bent under it while his legs drive it up. */
const LOW_HEAVY_DRIVEN: PartialPose = {
  hips: [-0.06, 0.78, -0.05],
  hipsTurn: [0.12, 0.12, -0.03],
  torsoTurn: [0.28, 0.53, -0.05],
  upperArmR: [0.23, -1.3, 0.59],
  forearmR: [2.1, 1.15, 0],
  wristL: [0.19, 1.19, 0.4],
};

/** All but on his feet, and the fist goes on up past where the chin was, over his own brow. */
export const LOW_HEAVY_RISEN: PartialPose = {
  hips: [-0.09, 0.92, 0.1],
  hipsTurn: [-0.08, 0.5, -0.03],
  torsoTurn: [-0.09, 0.7, -0.05],
  shoulderR: [0.35, 0.17, 0],
  upperArmR: [0.17, -0.35, 1.07],
  forearmR: [1.68, 1.42, 0],
  wristL: [0.28, 1.27, 0.34],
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

/* When each is where as it is drawn. How fast it goes is in `timing.ts`. */

/** On his feet he takes his time to wind it up. */
export const OVERHAND = { woundUp: 0.17, passes: 0.284, lands: 0.345, comesDown: 0.395, through: 0.48, spent: 0.57, home: 0.69, over: 0.84 };
/** Down behind his guard he drives it up instead. */
export const UPPERCUT = { woundUp: 0.18, gathers: 0.29, drives: 0.345, lands: 0.375, risen: 0.445, leaves: 0.46, folded: 0.75, over: 0.84 };
/** In the air he has none to lose. */
const HAMMER = { woundUp: 0.12, lands: 0.288, leaves: 0.375, folded: 0.66, over: 0.75 };

/** One chain from the hips out: wound up, driven to its reach, and folded home elbow first. */
const heavyFrom = (base: Pose, windup: Pose, reach: Pose, { woundUp, lands, leaves, folded, over }: typeof HAMMER, through: readonly Key[] = []) => additionTo(base, createMove(base, over, [
  ...throughTheChain(woundUp, 0.017, windup),
  ...throughTheChain(lands, 0.008, reach),
  // Every joint makes one movement of the way back and they settle together. The forearm starts folding
  // before the upper arm leaves, so the elbow stays up and leads.
  ...through,
  { time: leaves, pose: { upperArmR: (through.at(-1)?.pose ?? reach).upperArmR } },
  { time: folded, pose: { forearmR: base.forearmR } },
].sort((a, b) => a.time - b.time)));

/** How he draws it back and where all of him goes after it. The way in between is the same for each. */
interface Overhand {
  windup: Pose;
  down: PartialPose;
  through: PartialPose;
  spent: PartialPose;
  home: PartialPose;
}

/** Drawn out behind him, up past his ear, down on the other man's head and on through it, and his weight comes home before the hand does: it never stops on the way. */
export const overTheTop = ({ windup, down, through, spent, home }: Overhand, when = OVERHAND): Addition => atTempo(TEMPO.OVERHAND, additionTo(GUARD, createMove(GUARD, when.over, [
  // The hand drops past his ribs as he turns away.
  { time: 0.08, pose: { upperArmR: [1.35, -0.7, 0.5], forearmR: [1.5, 0.4, 0] } } satisfies Key,
  ...throughTheChain(when.woundUp, 0.006, windup),
  ...throughTheChain(when.passes, 0.006, HEAVY_OVER),
  ...throughTheChain(when.lands, 0.006, HEAVY_REACH),
  { time: when.comesDown, pose: down },
  { time: when.through, pose: through },
  { time: when.spent, pose: spent },
  { time: when.home, pose: home },
].sort((a, b) => a.time - b.time))));

/** Up out of his crouch, from wherever he has coiled, and on from past where the chin was if it carries him further. */
export const upUnderTheChin = (windup: Pose, when = UPPERCUT, further: readonly Key[] = []): Addition => atTempo(TEMPO.UPPERCUT, heavyFrom(CROUCHED, windup, LOW_HEAVY_REACH, when, [
  { time: when.gathers, pose: LOW_HEAVY_GATHERED }, { time: when.drives, pose: LOW_HEAVY_DRIVEN }, { time: when.risen, pose: LOW_HEAVY_RISEN }, ...further,
]));

/** Down at whoever is under him. */
export const hammeredDown = (raised: Pose): Addition => atTempo(TEMPO.HAMMER, heavyFrom(TUCKED, raised, AIRBORNE_HEAVY_REACH, HAMMER));

/** The steps that go with it on his feet and out of a crouch. */
export const FOOTWORK: Act['footwork'] = {
  standing: stepsInto(stridesAtPace(TEMPO.OVERHAND.pace, stepIn(GUARD, { over: OVERHAND.over, foot: 0.15, back: 0, hips: 0 })), RANGE.heavy.standing.steps, strikesFrom('heavy', 'standing')),
  low: stepsInto(stridesAtPace(TEMPO.UPPERCUT.pace, stepIn(CROUCHED, { over: UPPERCUT.over, foot: 0.32, back: 0.34, hips: 0.415 })), RANGE.heavy.low.steps, strikesFrom('heavy', 'low')),
};

/** On his feet, down behind his guard and in the air. */
export const HEAVY: Act = {
  standing: overTheTop({ windup: HEAVY_WINDUP, down: HEAVY_DOWN, through: HEAVY_THROUGH, spent: HEAVY_SPENT, home: HEAVY_HOME }),
  low: upUnderTheChin(LOW_HEAVY_WINDUP),
  airborne: hammeredDown(AIRBORNE_HEAVY_RAISED),
  footwork: FOOTWORK,
};
