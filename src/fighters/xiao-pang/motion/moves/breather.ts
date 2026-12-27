import type { BreatherMoves } from '../../../../character/motion/breather';
import { leaningOn } from '../../../../character/motion/leaning';
import { performing, type Beat, type Stirs } from '../../../../character/motion/performance';
import { tapping } from '../../../../character/motion/tapping';
import type { Arm } from '../../../../character/rig/loose-arms';
import type { PartialPose, Pose } from '../../../../character/rig/pose';
import type { Vec3 } from '../../../../geometry/sdf';
import { BREATHER as BREAK } from '../../../../match/rules';
import { GUARD } from '../guard';
import { EASIER } from './at-ease';

/** He breathes from the belly, slowly, and there is a lot of him to keep upright. */
const STIRS: Stirs = { breath: { takes: 3.6, lifts: 0.035, fills: 0.028 }, weight: 0.018, head: 0.05 };

/** Down his side, of its own weight, and out over his jacket. */
const HANGS: Arm = { shoulder: [-0.03, 0, 0], upper: [0.3, -1, 0.0], lower: [0.1, -1, 0.3], knuckles: [0.05, -1, 0.4], back: [1, 0.05, 0.25] };
const HOLDS: Arm = { ...HANGS, upper: [0.33, -1, 0.03], lower: [0.12, -1, 0.38], knuckles: [0.02, -0.9, 0.5] };

/** His weight on the leg behind him, or on the one in front. */
const ON_BACK_LEG: PartialPose = { hips: [-0.085, 1.03, -0.17], hipsTurn: [-0.04, -0.68, -0.1], torsoTurn: [0, 0.02, 0.12], footTurnR: [0, -0.8, 0], footTurnL: [0.03, -0.34, 0.1] };
const ON_FRONT_LEG: PartialPose = { hips: [0.085, 1.03, 0.01], hipsTurn: [-0.03, -0.62, 0.095], torsoTurn: [0.01, 0.02, -0.115], footTurnR: [0.17, -0.8, 0.05], footTurnL: [0, -0.34, 0.05] };

/** Round to where the pillar is. He means it, so there is no grin. */
const AFTER_HIM: PartialPose = { neckTurn: [0, 0.46, 0], headTurn: [-0.05, 0.56, 0.03] };

/** The IQOS on its way to his lips and there: they draw his hand in the rest of the way. */
const TO_HIS_LIPS: Partial<Arm> = { shoulder: [0.02, 0.04, 0], upper: [0.4, -0.85, 0.36], lower: [-0.3, 0.75, 0.6], knuckles: [-0.45, 0.8, 0.35], back: [0.85, 0.45, 0.1] };
/** His wrist up over his belly. */
const WATCH: Partial<Arm> = { shoulder: [0.03, 0.08, 0], upper: [0.34, -0.9, 0.36], lower: [-0.7, 0.3, 0.65], knuckles: [-0.78, 0.16, 0.6], back: [0.05, 0.86, -0.42] };
const ON_HIS_WRIST: PartialPose = { neckTurn: [0.24, 0, 0], headTurn: [0.3, -0.06, 0.03] };
/** Seriously? */
const PALM_UP: Partial<Arm> = { shoulder: [0.14, 0.02, 0], upper: [0.48, -0.85, 0.14], lower: [0.7, 0.05, 0.66], knuckles: [0.76, -0.08, 0.6], back: [0.1, -1, 0] };
/** Its back to his hip, the elbow out. */
const ON_HIS_HIP: Partial<Arm> = { shoulder: [0.05, -0.12, 0], upper: [0.75, -0.75, -0.3], lower: [-0.62, -0.6, 0.42], knuckles: [-0.75, -0.6, -0.1], back: [0.1, 0.2, 1] };

const WAITS: readonly Beat[] = [
  // He takes a moment to understand.
  { time: 0.45, pose: { neckTurn: GUARD.neckTurn, headTurn: GUARD.headTurn, torsoTurn: GUARD.torsoTurn } },
  { time: 0.85, pose: { hips: [0, 0.97, -0.05], torsoTurn: [0.16, -0.14, -0.04], neckTurn: [0.02, 0.26, -0.04], headTurn: [-0.18, 0.26, -0.08], face: [-0.7, -0.1, 0] }, L: { shoulder: [0.2, 0.2, 0] }, R: { shoulder: [0.18, 0.16, 0] } },
  // A big breath out, and all of it comes down with that: first the hand with the IQOS, and his front foot draws in.
  { time: 1.2, L: { shoulder: [0.05, 0.05, 0], upper: [0.36, -1, 0.2], lower: [0.05, -0.45, 0.9], knuckles: [0, -0.3, 1], back: [1, 0.2, 0] }, pose: { footL: [0.135, 0.045, 0.17] } },
  { time: 1.4, pose: { footL: EASIER.footL, knees: [1, 0, 0] } },
  { time: 1.45, R: { shoulder: [0.03, 0.04, 0], upper: [0.36, -1, 0.18], lower: [0.1, -0.5, 0.9], knuckles: [0.05, -0.4, 0.9], back: [0.75, 0.65, 0] }, pose: { openR: [0.5, 0, 0] } },
  { time: 1.7, pose: { ...ON_BACK_LEG, torsoTurn: [0.09, 0, 0.09], neckTurn: [0.03, 0.2, 0], headTurn: [0, 0.2, 0.02], face: [0, 0.15, 0] }, L: HOLDS },
  { time: 1.95, R: HANGS, pose: { openR: [1, 0, 0] } },
  // After him, slowly, and round with all of him.
  { time: 2.5, pose: { ...AFTER_HIM, torsoTurn: [-0.02, 0.16, 0.11] } },
  { time: 2.8, pose: { hipsTurn: [-0.04, -0.44, -0.09], torsoTurn: [-0.02, 0.3, 0.1] } },
  { time: 3.3, pose: { neckTurn: [0.02, 0.42, 0.03], headTurn: [0, 0.54, 0.06] } },
  // Over onto the other leg, and a look at his watch.
  { time: 3.6, pose: { ...ON_BACK_LEG, torsoTurn: [0.02, 0.12, 0.1] }, R: HANGS },
  { time: 4.05, pose: { neckTurn: [0.08, 0.18, 0], headTurn: [0.08, 0.14, 0], openR: [0.6, 0, 0] }, R: { shoulder: [0.02, 0.06, 0], upper: [0.34, -1, 0.2], lower: [-0.2, -0.3, 0.95], knuckles: [-0.3, -0.2, 0.95], back: [0.7, 0.7, -0.1] } },
  { time: 4.4, pose: { ...ON_FRONT_LEG, torsoTurn: [0.08, 0, -0.1] }, R: WATCH },
  { time: 4.55, pose: ON_HIS_WRIST },
  { time: 5.1, pose: { neckTurn: [0.26, 0.02, 0.02], headTurn: [0.34, -0.04, 0.07] }, R: { ...WATCH, lower: [-0.64, 0.38, 0.66], knuckles: [-0.76, 0.26, 0.58] } },
  // Seriously?
  { time: 5.45, pose: { neckTurn: [0.06, 0.34, 0], headTurn: [0.02, 0.36, 0], openR: [0.9, 0, 0] }, R: { shoulder: [0.06, 0.04, 0], upper: [0.4, -0.95, 0.2], lower: [0.05, 0, 1], knuckles: [0.1, 0, 1], back: [0.8, 0.1, 0] } },
  { time: 5.85, pose: { ...AFTER_HIM, torsoTurn: [-0.05, 0.2, -0.1], face: [-0.8, 0, 0], openR: [1.2, 0, 0] }, R: PALM_UP, L: { shoulder: [0.07, 0, 0] } },
  { time: 6.25, pose: { neckTurn: [-0.02, 0.42, -0.04], headTurn: [-0.05, 0.54, -0.06] }, R: { ...PALM_UP, lower: [0.74, -0.03, 0.62], shoulder: [0.12, 0.02, 0] } },
  { time: 6.5, pose: { face: [0, 0.15, 0], openR: [1, 0, 0] } },
  { time: 6.55, R: { shoulder: [0.04, 0.02, 0], upper: [0.38, -1, 0.1], lower: [0.3, -0.45, 0.8], knuckles: [0.3, -0.4, 0.85], back: [0.95, -0.2, -0.3] } },
  { time: 6.65, L: HOLDS },
  { time: 6.85, R: HANGS, pose: ON_FRONT_LEG },
  // Then he may as well smoke.
  { time: 7.08, pose: { neckTurn: [0.08, 0.16, 0], headTurn: [0.08, 0.1, 0.02], stickToLips: [0, 0, 0], mouth: [0, 0, 0], face: [0, 0.15, 0] }, L: { lower: [-0.02, -0.2, 1], knuckles: [-0.25, 0.3, 0.9] } },
  { time: 7.5, pose: { ...ON_BACK_LEG, neckTurn: [0.06, 0.12, 0], headTurn: [0.04, 0.08, 0.02], stickToLips: [1, 0, 0], mouth: [1, 0, 0], face: [0, 0.35, 0] }, L: TO_HIS_LIPS },
  { time: 8.15, pose: { neckTurn: [0, 0.12, 0], headTurn: [-0.04, 0.08, 0.03], torsoTurn: [-0.07, 0, 0.11], stickToLips: [1, 0, 0], mouth: [1, 0, 0], face: [0.03, 0.6, 0] }, L: { ...TO_HIS_LIPS, shoulder: [0.09, 0.04, 0] }, R: { shoulder: [0.05, 0, 0] } },
  { time: 8.35, pose: { stickToLips: [0.6, 0, 0], mouth: [0, 0.2, 0] } },
  { time: 8.6, pose: { stickToLips: [0, 0, 0] }, L: { lower: [0, -0.1, 1], knuckles: [-0.15, 0.2, 0.95] } },
  { time: 8.75, pose: { mouth: [0, 1, 0.9], face: [0, 0.35, 0], neckTurn: [-0.1, 0.16, 0], headTurn: [-0.2, 0.16, 0] }, R: HANGS },
  { time: 9.1, L: HOLDS, pose: { torsoTurn: [0.05, 0.02, 0.11], neckTurn: [-0.02, 0.24, 0], headTurn: [-0.08, 0.28, 0.02] } },
  { time: 9.5, pose: { mouth: [0, 0.7, 0.5] } },
  { time: 9.75, pose: { mouth: [0, 0, 0], face: [0, 0.15, 0] } },
  // One hand on his hip, a foot that taps, and his head goes from side to side.
  { time: 9.05, R: HANGS },
  { time: 9.55, R: ON_HIS_HIP, pose: { openR: [0.5, 0, 0] } },
  ...tapping({ footL: EASIER.footL, footTurnL: [0, -0.34, 0.06] }, { from: 9.7, times: 3, each: 0.42, up: 0.26 }),
  { time: 9.6, pose: { ...ON_BACK_LEG, torsoTurn: [-0.02, 0.14, 0.13], neckTurn: [0.04, 0.42, 0], headTurn: [0.02, 0.5, 0] } },
  { time: 9.95, pose: { neckTurn: [0.06, 0.26, 0], headTurn: [0.05, 0.2, 0] } },
  { time: 10.3, pose: { neckTurn: [0.05, 0.36, 0], headTurn: [0.04, 0.44, -0.03] } },
  { time: 10.65, pose: { neckTurn: [0.03, 0.3, 0], headTurn: [0.02, 0.28, 0] } },
  // There he comes. A nod, his belly goes in, and his front foot back out.
  { time: 10.95, R: { ...ON_HIS_HIP, shoulder: [0.09, -0.1, 0] }, pose: { openR: [0.5, 0, 0] } },
  { time: 11.2, pose: { ...ON_BACK_LEG, footL: EASIER.footL, footTurnL: [0.03, -0.34, 0.1], neckTurn: [0.02, 0.26, 0], headTurn: [-0.1, 0.24, 0] } },
  { time: 11.45, R: { ...HANGS, lower: [0.02, -0.8, 0.5] }, L: { ...HOLDS, shoulder: [0.12, 0.05, 0] }, pose: { neckTurn: [0.14, 0.24, 0], headTurn: [0.14, 0.2, 0] } },
  { time: 11.75, pose: { ...ON_BACK_LEG, hipsTurn: [-0.02, -0.52, -0.03], neckTurn: [0.02, 0.24, 0], headTurn: [-0.12, 0.24, 0], openR: [0.5, 0, 0] } },
  { time: 11.95, pose: { footL: [0.135, 0.045, 0.18], knees: [0.6, 0, 0] }, L: { shoulder: [0.04, 0.06, 0], upper: [0.33, -0.95, 0.2], lower: [0.05, -0.2, 1], knuckles: [0, 0.05, 1] } },
  { time: 12.08, pose: { footL: [GUARD.footL[0], 0.02, GUARD.footL[2]], footTurnL: GUARD.footTurnL } },
  { time: 12.15, pose: { footL: GUARD.footL, hips: [0.01, 0.965, 0], knees: [0, 0, 0] }, R: { shoulder: [0.03, 0.05, 0], upper: [0.32, -0.9, 0.28], lower: [0, 0, 1], knuckles: [0, 0.1, 1], back: [0.8, 0.5, 0] } },
];

/** One hand down in front of him, his elbow out. */
const IN_FRONT: Partial<Arm> = { shoulder: [0.02, 0.06, 0], upper: [0.42, -1, 0.06], lower: [-0.62, -0.42, 0.7], knuckles: [-0.6, -0.6, 0.55], back: [0.55, 0.2, 0.8] };
/** The other straight out against the pillar beside his head, with his weight on it. */
const AGAINST_IT: Partial<Arm> = { shoulder: [0.2, 0.08, 0], upper: [0.02, 0.4, 0.88], lower: [-0.2, 0.55, 0.78], knuckles: [0.02, 0.97, 0.22], back: [0.1, 0.3, -1] };
/** Where that hand is on it, from where he stands. */
const ON_THE_STONE: Vec3 = [0.24, 1.66, 0.49];
const AT_IT: Pose = { ...EASIER, hips: [0, 1.0, 0.0], hipsTurn: [-0.02, 0, 0], torsoTurn: [0.05, 0, 0], neckTurn: [0.12, 0, 0], headTurn: [0.1, 0, 0], footTurnL: [0, 0, 0], footTurnR: [0, 0, 0], face: [0, 0.15, 0] };
const LEANS: PartialPose = { hips: [0.06, 0.995, 0.02], hipsTurn: [0.05, 0.04, 0.04], torsoTurn: [0.11, 0.02, -0.12] };
/** His free hand out to the other man, its palm to him, and shaken at him twice. */
const HAND_UP: Partial<Arm> = { shoulder: [0.05, 0.14, 0], upper: [0.36, -0.4, 0.86], lower: [-0.02, 0.85, 0.5], knuckles: [0, 0.97, 0.1], back: [0.1, 0.12, -1] };
const shaken = (by: number): Partial<Arm> => ({ lower: [-0.02 + by, 0.85, 0.5], knuckles: [1.5 * by, 0.97, 0.1] });

const GOES: readonly Beat[] = [
  { time: 0.12, pose: { headTurn: GUARD.headTurn } },
  { time: 0.46, pose: { ...EASIER, hips: [0, 0.98, -0.04], hipsTurn: [-0.01, -0.38, 0], torsoTurn: [0.08, 0, 0], neckTurn: [0.02, 0.16, 0], headTurn: [-0.06, 0.16, 0.06], openR: [1.35, 0, 0], face: [-0.4, 0, 0] }, R: HAND_UP, L: { shoulder: [0.05, 0.05, 0], upper: [0.36, -1, 0.16], lower: [0.02, -0.4, 1] } },
  { time: 0.27, R: { upper: [0.36, -0.6, 0.72], lower: [-0.06, 0.75, 0.6], knuckles: [-0.05, 0.9, 0.4], back: [1, 0.1, 0.1] } },
  { time: 0.63, R: shaken(0.2) }, { time: 0.78, R: shaken(-0.1) }, { time: 0.93, R: shaken(0.18), L: HOLDS }, { time: 1.06, R: shaken(-0.05), pose: { openR: [1.3, 0, 0] } },
  { time: 1.2, R: { shoulder: [0.02, 0.05, 0], upper: [0.38, -0.8, 0.46], lower: [0.08, 0.2, 1], knuckles: [0.05, 0.2, 1], back: [1, 0.2, -0.3] } },
  { time: 1.42, R: { ...HANGS, lower: [0.08, -0.6, 0.8] }, pose: { openR: [0.7, 0, 0] } },
  // There, and one hand goes out for something to lean on.
  { time: 4.0, pose: AT_IT, R: HANGS, L: HOLDS },
  { time: 4.4, L: { ...HOLDS, upper: [0.4, -0.7, 0.5], lower: [0.1, 0.1, 1], knuckles: [0.05, 0.6, 0.8], back: [0.4, 0.5, -0.8] } },
  { time: 4.75, R: { ...IN_FRONT, lower: [-0.5, -0.2, 0.85] }, pose: { ...AT_IT, openR: [0.5, 0, 0] } },
  { time: 4.95, L: AGAINST_IT },
  { time: 5.1, R: IN_FRONT, pose: LEANS },
  { time: 4.8, pose: { footTurnR: [0, 0, 0] } }, { time: 5.0, pose: { footTurnR: [0.3, 0, 0.05] } }, { time: 5.25, pose: { footTurnR: [0.08, 0, 0.05] } },
  // A look over the shoulder that is free.
  { time: 5.15, pose: { neckTurn: [0.06, -0.44, 0], headTurn: [0.02, -0.64, -0.03] } },
  { time: 5.37, pose: { headTurn: [0.02, -0.72, -0.07] } },
  { time: 5.65, pose: { neckTurn: [0.14, 0, 0], headTurn: [0.14, 0, 0] }, R: { ...IN_FRONT, shoulder: [0.08, 0.08, 0] } },
  // All of it falls off his shoulders, and he hangs from his arm.
  { time: 5.85, pose: { ...LEANS, torsoTurn: [0.07, 0.02, -0.1] }, L: { shoulder: [0.24, 0.08, 0] } },
  { time: 6.2, R: { ...IN_FRONT, shoulder: [-0.14, 0, 0] } },
  { time: 6.4, pose: { hips: [0.085, 0.98, 0.05], hipsTurn: [0, 0.04, 0.07], torsoTurn: [0.03, 0.02, -0.16], neckTurn: [-0.24, 0, 0.05], headTurn: [-0.42, 0, 0.09] }, L: { shoulder: [0.3, 0.06, 0] } },
  { time: 6.9, pose: { hips: [0.03, 0.99, 0.045], hipsTurn: [0.02, 0.04, 0.02], torsoTurn: [0.05, 0.02, -0.08], neckTurn: [-0.1, 0.04, -0.03], headTurn: [-0.24, 0.08, -0.06] }, R: { shoulder: [-0.06, 0.02, 0] } },
  // Two small shakes, off his arm, and his trousers pulled up with both hands.
  { time: 7.05, pose: { hips: [0.02, 1.0, 0.03], hipsTurn: [0.0, 0.02, 0.02], torsoTurn: [0.07, 0, -0.06], neckTurn: [0.12, 0, 0], headTurn: [0.12, 0, 0], footTurnR: [0, 0, 0] }, L: { ...AGAINST_IT } },
  { time: 7.16, pose: { hips: [0.02, 0.965, 0.03] } }, { time: 7.27, pose: { hips: [0.015, 1.0, 0.03] } }, { time: 7.38, pose: { hips: [0.01, 0.97, 0.03] }, R: IN_FRONT },
  { time: 7.24, L: { upper: [0.3, 0, 0.8], lower: [-0.1, 0.75, 0.5], knuckles: [0, 1, -0.1] } },
  { time: 7.4, L: { shoulder: [0.08, 0.06, 0], upper: [0.5, -0.5, 0.66], lower: [-0.2, 0.05, 0.95], knuckles: [-0.3, 0.1, 0.9], back: [0.6, 0.6, 0] } },
  { time: 7.65, pose: { ...AT_IT, hips: [0, 1.02, 0.05], hipsTurn: [-0.1, 0, 0] }, L: { ...IN_FRONT, shoulder: [0.13, 0.02, 0], lower: [-0.66, -0.22, 0.7] }, R: { ...IN_FRONT, shoulder: [0.13, 0.02, 0], lower: [-0.66, -0.22, 0.7] } },
  { time: 7.95, pose: AT_IT, L: { ...IN_FRONT, shoulder: [0, 0, 0], lower: [-0.3, -0.6, 0.6] }, R: { ...IN_FRONT, shoulder: [0, 0, 0], lower: [-0.3, -0.6, 0.6] } },
  { time: 8.4, L: HOLDS, R: HANGS },
  // Back, with a nod to the other man, and his hands come up as his last foot lands.
  { time: 11.2, pose: { ...EASIER, hipsTurn: [0, -0.2, 0], torsoTurn: [0.08, 0, 0], hips: [0, 1.0, -0.02], neckTurn: [0, 0.1, 0], headTurn: [0, 0.12, 0], openR: [0.7, 0, 0], face: [0, 0.15, 0] }, L: HOLDS, R: HANGS },
  { time: 11.5, pose: { neckTurn: [0.14, 0.14, 0], headTurn: [0.16, 0.14, 0] } },
  { time: 11.78, pose: { neckTurn: [0.04, 0.18, 0], headTurn: [-0.1, 0.18, 0] }, R: { shoulder: [0.02, 0.05, 0], upper: [0.32, -0.93, 0.24], lower: [0, -0.1, 1], knuckles: [0, 0.1, 1], back: [0.8, 0.5, 0] } },
  { time: 11.95, L: { shoulder: [0.02, 0.06, 0], upper: [0.32, -0.95, 0.24], lower: [0.02, -0.1, 1], knuckles: [0, 0.1, 1] } },
  { time: 12.15, pose: { hips: [0, 0.97, -0.03], hipsTurn: [0.02, -0.45, 0], torsoTurn: [0.24, -0.12, -0.04], knees: [0.2, 0, 0], face: [-0.2, 0, 0] } },
];

export const BREATHER: BreatherMoves = {
  goes: leaningOn(performing(GUARD, BREAK.lasts - 0.2, GOES, STIRS), { at: ON_THE_STONE, from: 4.95, until: 7.05, takes: 0.4 }),
  gait: {
    carriage: { ...EASIER, hips: [0, 1.015, 0], hipsTurn: [0.04, 0, 0], torsoTurn: [0.12, 0, 0], neckTurn: [0.02, 0, 0], headTurn: [-0.06, 0, 0], openR: [0.35, 0, 0], face: [0, 0.1, 0] },
    tread: { stride: 0.74, swings: 0.56, carried: 0.12, heel: 0.9, apart: 0.12, out: 0.22 },
    sways: 0.04, dips: 0.05, hipsTurn: 0.12, chestTurns: 0.14, smokesQuietly: 0.85,
    arms: { behind: -0.5, ahead: 0.35, bends: { behind: 1.25, ahead: 1.6 }, out: 0.42, across: 0.3 },
  },
  stands: { apart: 0.23, out: 0.3 },
  waits: performing(GUARD, BREAK.lasts, WAITS, STIRS),
};
