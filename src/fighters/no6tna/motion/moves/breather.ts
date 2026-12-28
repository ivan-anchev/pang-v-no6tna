import type { BreatherMoves } from '../../../../character/motion/breather';
import { performing, type Beat, type Stirs } from '../../../../character/motion/performance';
import { tapping } from '../../../../character/motion/tapping';
import type { Arm } from '../../../../character/rig/loose-arms';
import type { PartialPose, Pose } from '../../../../character/rig/pose';
import { BREATHER as BREAK } from '../../../../match/rules';
import { GUARD } from '../guard';
import { EASIER } from './at-ease';

/** He rocks to something only he hears, and breathes high in his chest. */
const STIRS: Stirs = { breath: { takes: 3.1, lifts: 0.03, fills: 0.018 }, weight: 0.02, head: 0.06 };

/** Down his side, of its own weight. */
const HANGS: Arm = { shoulder: [-0.04, -0.02, 0], upper: [0.17, -1, 0.02], lower: [0.05, -1, 0.3], knuckles: [0.02, -1, 0.42], back: [1, 0, 0.2] };
/** A little further out, for a hand that holds something that burns. */
const HOLDS: Arm = { ...HANGS, upper: [0.24, -1, 0.04], lower: [0.1, -1, 0.42], knuckles: [0, -0.8, 0.6], back: [1, 0.05, 0.1] };

/** His weight on the leg behind him, or on the one in front, that hip out and the shoulder over it down. */
const ON_BACK_LEG: PartialPose = { hips: [-0.09, 1.085, -0.22], hipsTurn: [-0.04, -0.62, -0.13], torsoTurn: [0.02, 0.04, 0.16], footTurnR: [0, -0.74, 0], footTurnL: [0.06, -0.3, 0.14] };
const ON_FRONT_LEG: PartialPose = { hips: [0.085, 1.085, -0.035], hipsTurn: [-0.03, -0.56, 0.12], torsoTurn: [0.04, 0.02, -0.15], footTurnR: [0.2, -0.74, 0.08], footTurnL: [0, -0.3, 0] };
const STANDS: Pose = { ...EASIER, ...ON_BACK_LEG };

/** Round to where the pillar is, as far as he gets without his feet. */
const AFTER_HIM: PartialPose = { neckTurn: [0, 0.5, -0.02], headTurn: [-0.06, 0.62, -0.05] };
const UP_TO_THE_SKY: PartialPose = { neckTurn: [-0.2, 0.08, 0.02], headTurn: [-0.34, 0.06, 0.06] };

/** The joint on its way to his lips and there: they draw his hand in the rest of the way. */
const TO_HIS_LIPS: Partial<Arm> = { shoulder: [0.02, 0.06, 0], upper: [0.28, -0.85, 0.42], lower: [-0.3, 0.72, 0.6], knuckles: [-0.5, 0.75, 0.4], back: [0.75, 0.5, 0.3] };
/** His bare wrist up in front of him. */
const WATCH: Partial<Arm> = { shoulder: [0.03, 0.08, 0], upper: [0.2, -0.95, 0.35], lower: [-0.72, 0.34, 0.6], knuckles: [-0.8, 0.2, 0.56], back: [0.05, 0.85, -0.45] };
const ON_HIS_WRIST: PartialPose = { neckTurn: [0.2, -0.02, 0], headTurn: [0.26, -0.1, -0.04] };
/** Seriously? */
const PALM_UP: Partial<Arm> = { shoulder: [0.16, 0.02, 0], upper: [0.4, -0.88, 0.16], lower: [0.72, 0.1, 0.62], knuckles: [0.8, -0.05, 0.6], back: [0.1, -1, 0] };

const WAITS: readonly Beat[] = [
  // What now? His chin comes back before his hands know what to do.
  { time: 0.35, pose: { neckTurn: GUARD.neckTurn, headTurn: GUARD.headTurn } },
  { time: 0.7, pose: { hips: [-0.01, 0.99, -0.07], hipsTurn: [0, -0.5, 0], torsoTurn: [0.12, -0.12, -0.02], neckTurn: [0, 0.36, 0.05], headTurn: [-0.16, 0.24, 0.12], face: [-0.5, -0.1, 0] }, L: { shoulder: [0.14, 0.14, 0] }, R: { shoulder: [0.2, 0.2, 0], upper: [0.35, -0.75, 0.5] } },
  // Then all of it goes down with his breath, one hand after the other, and he draws his front foot in.
  { time: 0.95, pose: { footL: [0.12, 0.05, 0.14] } },
  { time: 1.05, R: { shoulder: [0.04, 0.05, 0], upper: [0.3, -1, 0.2], lower: [0.1, -0.5, 0.9], knuckles: [0.05, -0.4, 0.9], back: [0.7, 0.7, 0] }, pose: { openR: [0.5, 0, 0] } },
  { time: 1.15, pose: { footL: EASIER.footL, knees: [1, 0, 0] } },
  { time: 1.3, L: { shoulder: [0.02, 0.04, 0], upper: [0.3, -1, 0.2], lower: [0.05, -0.5, 0.9], knuckles: [0, -0.3, 1], back: [1, 0.2, 0] } },
  { time: 1.45, pose: { ...ON_BACK_LEG, torsoTurn: [0.09, 0.02, 0.12], openR: [1, 0, 0], face: [0, 0.2, 0] }, R: HANGS },
  { time: 1.75, L: HOLDS },
  // After him, first with his eyes and then with his shoulders.
  { time: 1.5, pose: { neckTurn: [0.02, 0.3, 0.02], headTurn: [-0.04, 0.3, 0.06] } },
  { time: 2.15, pose: AFTER_HIM },
  { time: 2.4, pose: { hipsTurn: [-0.04, -0.36, -0.1], torsoTurn: [-0.02, 0.34, 0.13] } },
  { time: 3.0, pose: { neckTurn: [0.02, 0.46, 0.06], headTurn: [-0.02, 0.6, 0.12] } },
  { time: 3.3, pose: { ...ON_BACK_LEG, torsoTurn: [0.01, 0.2, 0.15] } },
  // Over onto the other leg, and he may as well have a drag.
  { time: 3.7, pose: { neckTurn: [0.06, 0.2, 0.02], headTurn: [0.04, 0.16, 0] }, L: HOLDS },
  { time: 4.1, pose: { ...ON_FRONT_LEG, stickToLips: [0, 0, 0], mouth: [0, 0, 0], face: [0, 0.2, 0] }, L: { lower: [-0.05, -0.2, 1], knuckles: [-0.3, 0.3, 0.9] } },
  { time: 4.5, pose: { neckTurn: [0.06, 0.12, 0], headTurn: [0.06, 0.06, 0.03], stickToLips: [1, 0, 0], mouth: [1, 0, 0], face: [0, 0.45, 0] }, L: TO_HIS_LIPS },
  { time: 5.05, pose: { ...ON_FRONT_LEG, neckTurn: [0.02, 0.12, 0], headTurn: [0, 0.06, 0.03], stickToLips: [1, 0, 0], mouth: [1, 0, 0], face: [0.03, 0.7, 0] }, L: { ...TO_HIS_LIPS, shoulder: [0.09, 0.06, 0] }, R: { shoulder: [0.05, -0.02, 0] } },
  { time: 5.25, pose: { stickToLips: [0.6, 0, 0], mouth: [0, 0.2, 0] } },
  { time: 5.5, pose: { stickToLips: [0, 0, 0] }, L: { lower: [-0.02, -0.1, 1], knuckles: [-0.2, 0.2, 0.9] } },
  { time: 5.6, pose: { mouth: [0, 1, 0.9], face: [0, 0.4, 0] }, R: HANGS },
  { time: 5.85, pose: UP_TO_THE_SKY },
  { time: 6.0, L: HOLDS },
  { time: 6.4, pose: { mouth: [0, 0.9, 0.7], neckTurn: [-0.16, 0.18, 0], headTurn: [-0.28, 0.2, 0.02] } },
  { time: 6.65, pose: { mouth: [0, 0, 0], face: [0, 0.2, 0], ...ON_FRONT_LEG } },
  // How long has that been?
  { time: 6.95, R: { lower: [-0.2, -0.5, 0.9], knuckles: [-0.25, -0.45, 0.9], back: [0.85, 0.5, 0.1] } },
  { time: 6.7, R: HANGS, pose: { neckTurn: [0.02, 0.12, 0], headTurn: [0.06, 0, 0] } },
  { time: 7.15, R: WATCH, pose: { openR: [0.45, 0, 0] } },
  { time: 7.3, pose: { ...ON_HIS_WRIST, torsoTurn: [0.1, -0.02, -0.12] } },
  { time: 7.75, R: { ...WATCH, lower: [-0.66, 0.42, 0.62], knuckles: [-0.78, 0.3, 0.56] }, pose: { neckTurn: [0.22, 0, 0], headTurn: [0.3, -0.08, 0.03] } },
  // Seriously?
  { time: 8.1, pose: { ...ON_BACK_LEG, neckTurn: [0.02, 0.4, 0], headTurn: [-0.06, 0.4, 0] }, R: { shoulder: [0.06, 0.04, 0], upper: [0.3, -0.95, 0.2], lower: [-0.05, 0, 1], knuckles: [0, 0, 1], back: [0.8, 0.1, 0] } },
  { time: 8.45, pose: { ...AFTER_HIM, torsoTurn: [-0.05, 0.26, 0.15], openR: [1.2, 0, 0], face: [-0.5, 0, 0] }, R: PALM_UP, L: { shoulder: [0.08, 0, 0] } },
  { time: 8.8, pose: { neckTurn: [-0.02, 0.44, 0.06], headTurn: [-0.06, 0.6, 0.12] }, R: { ...PALM_UP, lower: [0.76, 0.02, 0.6] } },
  { time: 9.08, R: { shoulder: [0.04, 0.02, 0], upper: [0.3, -1, 0.1], lower: [0.3, -0.45, 0.8], knuckles: [0.3, -0.4, 0.85], back: [0.95, -0.2, -0.3] } },
  { time: 9.05, pose: { face: [0, 0.2, 0], openR: [1, 0, 0] } },
  { time: 9.35, pose: { ...ON_BACK_LEG }, R: HANGS, L: { shoulder: HOLDS.shoulder } },
  // He shakes his head at that, and his foot starts to tap.
  { time: 9.15, pose: { neckTurn: [0.06, 0.3, 0], headTurn: [0.08, 0.34, 0] } },
  { time: 9.4, pose: { neckTurn: [0.07, 0.14, 0], headTurn: [0.1, 0.06, 0.02] } },
  { time: 9.68, pose: { neckTurn: [0.06, 0.26, 0], headTurn: [0.09, 0.28, -0.02] } },
  { time: 9.95, pose: { neckTurn: [0.05, 0.16, 0], headTurn: [0.08, 0.06, 0] } },
  ...tapping({ footL: EASIER.footL, footTurnL: [0, -0.3, 0.06] }, { from: 9.45, times: 4, each: 0.36, up: 0.3 }),
  { time: 10.35, pose: { neckTurn: [0, 0.36, 0], headTurn: [-0.06, 0.4, -0.03] } },
  // There he comes: finally. Chin up to him, a roll of his shoulders, and his front foot goes back out.
  { time: 10.95, pose: { ...ON_BACK_LEG, footL: EASIER.footL, footTurnL: [0.06, -0.3, 0.14] } },
  { time: 11.05, pose: { neckTurn: [-0.06, 0.3, 0], headTurn: [-0.24, 0.24, -0.05], face: [0, 0.1, 0.4] } },
  { time: 11.3, R: { ...HANGS, shoulder: [0.16, 0.1, 0] }, L: { ...HOLDS, shoulder: [0.13, 0.08, 0] }, pose: { neckTurn: [0.04, 0.26, 0.1], headTurn: [-0.06, 0.2, 0.08] } },
  { time: 11.6, R: { ...HANGS, shoulder: [0.03, -0.2, 0], upper: [0.22, -1, -0.06] }, L: { ...HOLDS, shoulder: [0.03, -0.16, 0] }, pose: { ...ON_BACK_LEG, neckTurn: [0.02, 0.26, -0.06], headTurn: [-0.1, 0.24, -0.05] } },
  { time: 11.8, pose: { footL: [0.12, 0.05, 0.16], knees: [0.6, 0, 0], openR: [0.6, 0, 0] } },
  { time: 11.93, pose: { footL: [GUARD.footL[0], 0.02, GUARD.footL[2]], footTurnL: GUARD.footTurnL } },
  { time: 12.0, pose: { footL: GUARD.footL, hips: [0.01, 0.97, 0], knees: [0, 0, 0] }, R: { shoulder: [0.02, 0.04, 0], upper: [0.22, -0.9, 0.3], lower: [0, 0, 1], knuckles: [0, 0.05, 1], back: [0.8, 0.5, 0] }, L: { shoulder: [0.02, 0.06, 0], upper: [0.25, -0.95, 0.2], lower: [0.05, -0.3, 1], knuckles: [0, 0, 1] } },
];

/** Leaning back from what he does, both hands down in front of him and his elbows in. */
const IN_FRONT: Partial<Arm> = { shoulder: [0.02, 0.06, 0], upper: [0.3, -1, 0.02], lower: [-0.6, -0.42, 0.68], knuckles: [-0.6, -0.6, 0.55], back: [0.55, 0.2, 0.8] };
const AT_IT: Pose = { ...EASIER, hips: [0, 1.06, 0.04], hipsTurn: [-0.08, 0, 0], torsoTurn: [0.02, 0, 0], neckTurn: [0.12, 0, 0], headTurn: [0.12, 0, 0], footTurnL: [0, 0, 0], footTurnR: [0, 0, 0], face: [0, 0.2, 0] };
const RELIEF: PartialPose = { hipsTurn: [-0.18, 0, 0.06], torsoTurn: [-0.12, 0, -0.07], neckTurn: [-0.24, 0.02, 0.05], headTurn: [-0.46, 0.03, 0.08] };
/** Out to the other man, its palm to him, and shaken at him twice. */
const HAND_UP: Partial<Arm> = { shoulder: [0.05, 0.12, 0], upper: [0.3, -0.35, 0.9], lower: [-0.05, 0.85, 0.5], knuckles: [0, 0.97, 0.1], back: [0.1, 0.12, -1] };
const shaken = (by: number): Partial<Arm> => ({ lower: [-0.05 + by, 0.85, 0.5], knuckles: [1.5 * by, 0.97, 0.1] });

const GOES: readonly Beat[] = [
  { time: 0.12, pose: { headTurn: GUARD.headTurn } },
  { time: 0.42, pose: { ...EASIER, hips: [0, 1.0, -0.03], hipsTurn: [-0.02, -0.36, 0], torsoTurn: [0.04, 0, 0.03], neckTurn: [0, 0.2, 0], headTurn: [-0.14, 0.14, -0.1], openR: [1.35, 0, 0], face: [-0.3, 0, 0.3] }, R: HAND_UP, L: { shoulder: [0.04, 0.05, 0], upper: [0.3, -1, 0.16], lower: [0, -0.4, 1] } },
  { time: 0.24, R: { upper: [0.3, -0.6, 0.75], lower: [-0.1, 0.75, 0.6], knuckles: [-0.05, 0.9, 0.4], back: [1, 0.1, 0.1] } },
  { time: 0.58, R: shaken(0.22) }, { time: 0.72, R: shaken(-0.12) }, { time: 0.86, R: shaken(0.2), L: HOLDS }, { time: 1.0, R: shaken(-0.06), pose: { openR: [1.3, 0, 0] } },
  { time: 1.18, R: { shoulder: [0.02, 0.05, 0], upper: [0.3, -0.8, 0.5], lower: [0.05, 0.2, 1], knuckles: [0.05, 0.2, 1], back: [1, 0.2, -0.3] } },
  { time: 1.4, R: { ...HANGS, lower: [0.05, -0.6, 0.8] }, pose: { openR: [0.7, 0, 0] } },
  // There.
  { time: 4.0, pose: AT_IT, R: HANGS, L: HOLDS },
  { time: 4.65, R: { ...IN_FRONT, lower: [-0.5, -0.2, 0.85] }, pose: { openR: [0.5, 0, 0] } },
  { time: 4.8, L: IN_FRONT, pose: { ...AT_IT, hips: [0.05, 1.05, 0.03], hipsTurn: [-0.08, 0, 0.06], torsoTurn: [0.02, 0, -0.07], footTurnR: [0.3, 0, 0.05] } },
  { time: 5.1, pose: { footTurnR: [0, 0, 0] } },
  { time: 4.95, R: IN_FRONT },
  // Nobody there? Over one shoulder, and then the other.
  { time: 5.0, pose: { torsoTurn: [0.02, 0.22, -0.04], neckTurn: [0.04, 0.5, 0.03], headTurn: [0, 0.72, 0.04] } },
  { time: 5.17, pose: { headTurn: [0, 0.78, 0.08] } },
  { time: 5.3, pose: { footTurnL: [0, 0, 0] } }, { time: 5.42, pose: { footTurnL: [0.28, 0, -0.05] } }, { time: 5.62, pose: { footTurnL: [0, 0, 0] } },
  { time: 5.5, pose: { hips: [-0.055, 1.055, 0.04], hipsTurn: [-0.08, 0, -0.07], torsoTurn: [0.02, -0.14, 0.08], neckTurn: [0.04, -0.4, -0.02], headTurn: [0.02, -0.56, -0.04] } },
  { time: 5.7, L: { ...IN_FRONT, shoulder: [0.13, 0.08, 0] }, R: { ...IN_FRONT, shoulder: [0.13, 0.08, 0] } },
  // All of it falls off his shoulders, and his face goes up to the sky.
  { time: 5.85, pose: { hips: [-0.03, 1.06, 0.05], hipsTurn: [-0.1, 0, -0.03], torsoTurn: [0.04, 0, 0.03], neckTurn: [0.14, 0, 0], headTurn: [0.14, 0, 0] } },
  { time: 6.2, L: { ...IN_FRONT, shoulder: [-0.15, 0, 0] }, R: { ...IN_FRONT, shoulder: [-0.15, 0, 0] } },
  { time: 6.35, pose: { ...RELIEF, hips: [0.045, 1.05, 0.1] } },
  { time: 6.85, pose: { hips: [-0.045, 1.05, 0.11], hipsTurn: [-0.18, 0, -0.06], torsoTurn: [-0.11, 0, 0.07], neckTurn: [-0.24, -0.05, -0.03], headTurn: [-0.46, -0.08, -0.08] }, L: { shoulder: [-0.06, 0.02, 0] }, R: { shoulder: [-0.06, 0.02, 0] } },
  // Two small shakes from the knees, and his trousers pulled up.
  { time: 7.05, pose: { ...AT_IT, hips: [0, 1.055, 0.06] } },
  { time: 7.15, pose: { hips: [0, 1.02, 0.05] } }, { time: 7.25, pose: { hips: [0, 1.06, 0.06] } }, { time: 7.35, pose: { hips: [0, 1.025, 0.05] }, L: IN_FRONT, R: IN_FRONT },
  { time: 7.6, pose: { ...AT_IT, hips: [0, 1.075, 0.09], hipsTurn: [-0.14, 0, 0] }, L: { ...IN_FRONT, shoulder: [0.14, 0.02, 0], lower: [-0.66, -0.2, 0.68] }, R: { ...IN_FRONT, shoulder: [0.14, 0.02, 0], lower: [-0.66, -0.2, 0.68] } },
  { time: 7.85, pose: AT_IT, L: { ...IN_FRONT, shoulder: [0, 0, 0], lower: [-0.3, -0.6, 0.6] }, R: { ...IN_FRONT, shoulder: [0, 0, 0], lower: [-0.3, -0.6, 0.6] } },
  { time: 8.3, L: HOLDS, R: HANGS },
  // Back, with a nod up to the other man, and his hands come up as his last foot lands.
  { time: 11.2, pose: { ...STANDS, hipsTurn: [0, -0.2, 0], torsoTurn: [0.06, 0, 0], hips: [0, 1.04, -0.02], neckTurn: [0, 0.1, 0], headTurn: [0, 0.1, 0], openR: [0.7, 0, 0] }, L: HOLDS, R: HANGS },
  { time: 11.5, pose: { neckTurn: [-0.06, 0.16, -0.03], headTurn: [-0.24, 0.12, -0.06], face: [0, 0.1, 0.5] } },
  { time: 11.75, pose: { neckTurn: [0.02, 0.24, 0], headTurn: [-0.08, 0.16, 0] }, L: { shoulder: [0, 0.05, 0], upper: [0.24, -0.95, 0.22], lower: [0.02, -0.2, 1], knuckles: [0, 0.1, 1] } },
  { time: 11.9, R: { shoulder: [0.02, 0.05, 0], upper: [0.24, -0.92, 0.26], lower: [0, 0, 1], knuckles: [0, 0.1, 1], back: [0.8, 0.5, 0] } },
  { time: 12.1, pose: { hips: [0, 0.975, -0.02], hipsTurn: [0.01, -0.44, 0], torsoTurn: [0.18, -0.1, -0.03], knees: [0.2, 0, 0], face: [0, 0, 0.1] } },
];

export const BREATHER: BreatherMoves = {
  goes: performing(GUARD, BREAK.lasts - 0.25, GOES, STIRS),
  gait: {
    carriage: { ...EASIER, hips: [0, 1.055, 0], hipsTurn: [0.05, 0, 0], torsoTurn: [0.11, 0, 0], neckTurn: [0.02, 0, 0], headTurn: [-0.06, 0, 0], openR: [0.45, 0, 0], face: [0, 0.1, 0] },
    tread: { stride: 0.95, swings: 0.62, carried: 0.24, heel: 1.15, apart: 0.07, out: 0.1 },
    sways: 0.025, dips: 0.06, hipsTurn: 0.15, chestTurns: 0.22, smokesQuietly: 0.8,
    arms: { behind: -0.7, ahead: 0.55, bends: { behind: 1.05, ahead: 1.55 }, out: 0.2, across: 0.18 },
  },
  stands: { apart: 0.2, out: 0.24 },
  waits: performing(GUARD, BREAK.lasts, WAITS, STIRS),
};
