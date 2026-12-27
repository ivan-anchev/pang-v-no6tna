import type { Vec3 } from '../../../../geometry/sdf';
import { add } from '../../../../geometry/vec';
import { STRAIGHT, arms, goesLimp, type LimpKey, type Swerve } from '../../../../character/motion/limp';
import { HIT_HIGH, ON_HIS_FEET, knocked, type Knock, type Reel } from '../../../../character/motion/reel';
import { seenFromChest } from '../../../../character/motion/on-chest';
import type { PartialPose } from '../../../../character/rig/pose';
import { GUARD } from '../guard';
import { tippedOver } from './falls';
import { knockedOver } from './knocked-over';
import { HANGING, handAsHeFalls, lyingAt } from './lying';

/*
 * He is out before he is down, and all his weight goes straight to the floor: whatever takes it is pressed flat and comes up
 * again once before the rest of him arrives. His arms and legs are thrown up by it and drop last.
 */

/** The hand with the IQOS as it lies beside him, and as it holds his belly, as his chest sees it. */
const LIES = { elbowL: [0.736, -0.694, -0.44] } satisfies PartialPose;
const HOLDS_HIS_BELLY = { wristL: [0.1, -0.25, 0.33], knucklesL: [-0.9, 0, 0.35] } satisfies PartialPose;

const GONE = { openR: [1, 1, 0], kick: [1, 1, 1], face: [0, 1, 0], mouth: [0, 0.25, 0] } satisfies PartialPose;

/** How far back a blow that finds him on his feet sends him, in metres. */
const PUSH = 0.2;
/** How a blow from a side turns him about the upright and takes him off his line, and how much less far back he gets with `travel` metres to go. */
const swerving = (travel: number, way: Vec3, about: number): Swerve => ({ about: way[0] * about, aside: -way[0] * 0.08, ahead: travel + PUSH });

const OUT_COLD: Knock = {
  straight: { headTurn: [-0.5, 0, 0], neckTurn: [-0.34, 0, 0], torsoTurn: [-0.24, 0, 0], face: [0.8, 1, 0], mouth: [0, 0.6, 0] },
  across: { headTurn: [0, 0.6, -0.16], neckTurn: [0, 0.3, -0.3], torsoTurn: [0, 0.15, -0.1] },
  down: { headTurn: [0.62, 0, 0], neckTurn: [0.4, 0, 0] },
};

/** On his back, his belly up. */
const ON_HIS_BACK = { hips: [-0.02, 0.165, -0.66], hipsTurn: [-1.6, -0.22, 0], torsoTurn: [-0.089, 0, 0.05] } satisfies PartialPose;

/** His head goes back and nobody is home: both knees give where he stands, he sits down hard, and his back, his arms and his head slam down after. */
const high: Reel = {
  push: PUSH,
  create: (travel, way) => goesLimp(GUARD, { shoulders: HANGING,
    travel, swerve: swerving(travel, way, 0.24), restsAt: 1.6,
    keys: [
      { time: 0.06, pose: knocked(GUARD, OUT_COLD, way) },
      { time: 0.1, pose: { footR: [-0.14, 0.03, -0.25] } },
      { time: 0.18, pose: { hips: [0, 0.8, -0.2], hipsTurn: [-0.12, -0.45, 0.04], torsoTurn: [-0.2, 0, 0.05], neckTurn: [-0.3, 0.15, 0.1], headTurn: [-0.35, 0.15, 0.1], footL: [0.12, 0, 0.27], footR: [-0.14, 0, -0.3], footTurnL: [0, -0.2, 0.25], footTurnR: [0.6, -0.7, -0.15], ...arms([0.6, -0.85, 0.2], [0.8, 0.4, 0], [0.3, 0, 0.36]), openR: [1, 0, 0], kick: [0, 0, 0.2], face: [0.2, 1, 0] } },
      { time: 0.36, pose: { hips: [-0.01, 0.46, -0.42], hipsTurn: [-0.3, -0.4, 0.06], torsoTurn: [0.05, 0, 0.06], neckTurn: [0, 0.1, 0.1], headTurn: [-0.1, 0.1, 0.1], footL: [0.12, 0.04, 0.27], footR: [-0.14, 0.012, -0.28], footTurnL: [-0.18, -0.2, 0.4], footTurnR: [0.9, -0.7, -0.3], ...arms([-0.1, -0.85, 0.1], [0.4, 0.4, 0], [0.33, -0.05, 0.3]), kick: [0, 0, 0.4] } },
      { time: 0.49, pose: { hips: [-0.02, 0.2, -0.6], hipsTurn: [-0.6, -0.28, 0.04], torsoTurn: [0.25, 0, 0.05], neckTurn: [0.3, 0.1, 0.05], headTurn: [0.2, 0.05, 0.05], ...arms([-0.589, -1.178, 0], [0.127, 0.3, 0], [0.36, -0.08, 0.25]), handR: [0.8, 0, 0], ...GONE }, legs: { L: [1.199, 0.502, 0.2], R: [1.64, 1.358, 0.35] }, points: { L: 0, R: 0.3 } },
      // His seat comes up off the floor again, and his feet with it.
      { time: 0.57, pose: { hips: [-0.02, 0.23, -0.62], hipsTurn: [-0.95, -0.26, 0.02], torsoTurn: [0.3, 0, 0.04], neckTurn: [0.4, 0.08, 0.02], headTurn: [0.3, 0.05, 0.02], ...arms([-0.75, -0.9, 0.3], [0.6, 0.4, 0], [0.42, -0.05, 0.2]), handR: [0.2, 0, 0] }, legs: { L: [1.15, 0.5, 0.2], R: [1.5, 1.3, 0.35] }, points: { L: 0.2, R: 0.2 } },
      { time: 0.66, pose: { hips: [-0.02, 0.164, -0.64], hipsTurn: [-1.613, -0.24, 0], torsoTurn: [-0.05, 0, 0.02], neckTurn: [0.15, 0.05, 0], headTurn: [0.15, 0.05, 0], ...arms([-0.151, -0.4, 1], [0.6, 0.4, 0], [0.547, -0.02, 0.058]), ...LIES, handR: [0, 0, 0] }, legs: { L: [0.85, 0.45, 0.2], R: [1.2, 1.25, 0.35] }, points: { L: 0.3, R: 0.2 } },
      { time: 0.72, pose: { hips: [-0.02, 0.18, -0.65], neckTurn: [-0.073, -0.02, 0], headTurn: [-0.017, -0.05, 0], ...arms([-0.1, -0.2, 1.1], [0.75, 0.4, 0], [0.56, 0.05, 0.04]) } },
      { time: 0.78, pose: { neckTurn: [0.02, -0.08, -0.02], headTurn: [0.03, -0.14, 0] } },
      { time: 0.8, pose: { ...ON_HIS_BACK, ...arms([-0.136, -0.44, 1.407], [0.748, 0.3, 0], [0.52, 0.0, -0.05]) }, legs: { L: [0.4, 0.3, 0.23], R: [0.8, 1.4, 0.38] }, points: { L: 0.4, R: 0.1 } },
      { time: 0.86, pose: { neckTurn: [-0.073, -0.18, -0.04], headTurn: [-0.017, -0.28, 0] } },
      { time: 0.88, pose: ON_HIS_BACK, legs: { L: [-0.02, 0.1, 0.25], R: [0.559, 1.3, 0.36] }, points: { L: 0.5, R: 0.2 }, rolls: { L: 0.1, R: 0.05 } },
      { time: 0.95, pose: ON_HIS_BACK, legs: { L: [0.07, 0.17, 0.25], R: [0.574, 1.27, 0.38] }, points: { L: 0.5, R: 0.25 }, rolls: { L: 0.22, R: 0.15 } },
      { time: 1.03, pose: ON_HIS_BACK, legs: { L: [-0.018, 0.11, 0.25], R: [0.518, 1.22, 0.38] }, points: { L: 0.55, R: 0.35 }, rolls: { L: 0.35, R: 0.28 } },
      { time: 1.4, pose: { ...ON_HIS_BACK, neckTurn: [-0.073, -0.25, -0.05], headTurn: [-0.017, -0.4, 0], ...arms([-0.136, -0.451, 1.407], [0.748, 0.3, 0], [0.505, -0.045, -0.09]), ...LIES, ...GONE }, legs: { L: [-0.012, 0.13, 0.25], R: [0.504, 1.2, 0.38] }, points: { L: 0.6, R: 0.45 }, rolls: { L: 0.5, R: 0.42 } },
    ],
  }),
};

const DOUBLED_UP: Knock = {
  straight: { hips: [0, -0.02, -0.12], hipsTurn: [0.25, 0, 0], torsoTurn: [0.42, 0, 0], neckTurn: [0.25, 0, 0], headTurn: [0.22, 0, 0], face: [1.4, 1, 0], mouth: [0, 1, 0.3] },
  across: { torsoTurn: [0, 0.16, -0.12], hipsTurn: [0, 0.1, 0] },
};

/** On his side, his knees drawn up. */
const ON_HIS_SIDE = { hips: [-0.05, 0.206, -0.5], hipsTurn: [0.021, -1.25, 1.52], torsoTurn: [0.6, 0, -0.1], neckTurn: [0.3, 0, 0.63], headTurn: [0.3, 0, 0.36] } satisfies PartialPose;

/** It takes his breath. He stands bent over it for a moment, both hands on his belly, sinks onto one knee and keels over like a tree. */
const body: Reel = {
  push: PUSH,
  create: (travel, way) => goesLimp(GUARD, { shoulders: HANGING,
    travel, swerve: swerving(travel, way, 0.12), restsAt: 1.75,
    keys: [
      { time: 0.09, pose: { ...knocked(GUARD, DOUBLED_UP, way), ...arms([1.4, -0.9, 0.2], [1.65, 0.5, 0], [0.14, -0.18, 0.35]) } },
      { time: 0.15, pose: { footR: [-0.14, 0.04, -0.27] } },
      { time: 0.26, pose: { hips: [0, 0.88, -0.26], hipsTurn: [0.3, -0.5, 0], torsoTurn: [0.5, -0.1, 0.04], neckTurn: [0.4, 0.15, 0], headTurn: [0.3, 0.1, 0], footL: [0.12, 0, 0.27], footR: [-0.14, 0, -0.36], footTurnL: [0.1, -0.2, 0.05], footTurnR: [0.5, -0.7, 0], ...arms([1.2, -0.95, 0.1], [1.5, 0.4, 0], [0.1, -0.24, 0.33]), ...HOLDS_HIS_BELLY, kick: [0, 0, 0.1], face: [1, 1, 0], mouth: [0, 0.8, 0] } },
      { time: 0.33, pose: { footL: [0.12, 0, 0.27], footR: [-0.14, 0, -0.36] } },
      { time: 0.53, pose: { hips: [-0.03, 0.456, -0.28], hipsTurn: [0.12, -0.55, 0.08], torsoTurn: [0.55, -0.05, 0.08], neckTurn: [0.45, 0.1, 0.1], headTurn: [0.35, 0.1, 0.1], ...arms([1.2, -0.95, 0.1], [1.45, 0.4, 0], [0.1, -0.25, 0.33]), kick: [1, 1, 0.35], face: [0.6, 1, 0] }, legs: { L: [1.641, 1.924, 0.1], R: [0.91, 2.218, 0.05] }, points: { L: 0.5, R: -0.3 } },
      { time: 0.6, pose: { hips: [-0.03, 0.474, -0.29], hipsTurn: [0.14, -0.6, 0.14] }, legs: { L: [1.62, 1.9, 0.1], R: [0.89, 2.2, 0.05] }, points: { L: 0.5, R: -0.2 } },
      { time: 0.8, pose: { hips: [-0.05, 0.229, -0.44], hipsTurn: [-0.1, -0.95, 0.7], torsoTurn: [0.55, 0, 0.1], neckTurn: [0.35, 0, -0.15], headTurn: [0.3, 0, -0.1], ...arms([0.724, -0.398, 0.1], [0.8, 0.4, 0], [0.1, -0.25, 0.33]), ...GONE }, legs: { L: [1.25, 1.6, 0.15], R: [1.15, 1.7, 0] }, points: { L: 0.6, R: 0.7 } },
      { time: 0.875, pose: { hips: [-0.05, 0.222, -0.465], hipsTurn: [-0.04, -1.07, 1.03], torsoTurn: [0.57, 0, 0.02], ...arms([0.943, 0, -0.201], [0.928, 0.4, 0], [0.1, -0.25, 0.33]) } },
      { time: 0.95, pose: { ...ON_HIS_SIDE, neckTurn: [0.35, 0, 0.25], headTurn: [0.3, 0, 0.15], ...arms([1.49, 0.653, -1.2], [0.09, 0.4, 0], [0.1, -0.25, 0.33]) }, legs: { L: [1.25, 1.5, 0.12], R: [1.05, 1.4, 0.3] }, points: { L: 0.6, R: 0.7 } },
      { time: 1.02, pose: { ...ON_HIS_SIDE, hips: [-0.05, 0.222, -0.5], hipsTurn: [0.03, -1.25, 1.45] } },
      { time: 1.09, pose: { neckTurn: [0.3, 0, 0.5], headTurn: [0.3, 0, 0.28] } },
      { time: 1.12, pose: { ...ON_HIS_SIDE, ...HOLDS_HIS_BELLY }, legs: { L: [1.2, 1.5, -0.24], R: [1, 1.4, 0.3] }, points: { L: 0.4, R: 0.7 }, rolls: { L: 0, R: 0.2 } },
      { time: 1.5, pose: { ...ON_HIS_SIDE, ...arms([1.374, 1.715, -1.2], [0.168, 0.4, 0], [0.08, -0.25, 0.33]), knucklesL: HOLDS_HIS_BELLY.knucklesL, ...GONE }, legs: { L: [1.2, 1.5, -0.28], R: [1, 1.4, 0.3] }, points: { L: 0.3, R: 0.7 }, rolls: { L: -0.15, R: 0.35 } },
    ],
  }),
};

/** His legs go from under him and he sits down on nothing, his hand no help. The floor shakes him from his seat to his chin, and over he goes. */
const low: Reel = {
  push: PUSH,
  create: (travel, way) => goesLimp(GUARD, { shoulders: HANGING,
    travel, swerve: swerving(travel, way, 0.2), restsAt: 1.5,
    keys: [
      { time: 0.05, pose: { face: [1.2, 0.4, 0], mouth: [0, 0.8, 0], headTurn: [0.2, 0.2, 0] } },
      { time: 0.11, pose: { hips: [0, 0.86, -0.1], hipsTurn: [-0.28, -0.5, 0.05], torsoTurn: [0.15, 0, 0.05], neckTurn: [0.2, 0.1, 0], headTurn: [0.15, 0.1, 0], ...arms([0.8, -0.4, 0.2], [1, 0.4, 0], [0.32, 0.08, 0.36]), openR: [1, 0, 0], kick: [1, 0.7, 0.5] }, legs: { L: [0.8, 0.45, 0.1], R: [0.45, 0.65, 0.05] } },
      { time: 0.25, pose: { hips: [0, 0.55, -0.3], hipsTurn: [-0.4, -0.55, 0.15], torsoTurn: [0.3, 0, 0.08], neckTurn: [0.25, 0.1, 0], headTurn: [0.2, 0.1, 0], ...arms([0, -0.6, 0.1], [0.5, 0.4, 0], [0.38, 0.08, 0.3]), openR: [1, 1, 0], kick: [1, 1, 1], face: [1, 1, 0] }, legs: { L: [1.2, 0.4, 0.15], R: [1.15, 0.9, 0.12] }, points: { L: 0.2, R: 0.3 } },
      { time: 0.37, pose: { hips: [-0.02, 0.21, -0.42], hipsTurn: [-0.5, -0.6, 0.3], torsoTurn: [0.36, 0, 0.05], neckTurn: [0.4, 0.1, 0], headTurn: [0.3, 0.1, 0], ...arms([-0.534, -1.117, 0.1], [0.585, 0.4, 0], [0.38, -0.02, 0.28]) }, legs: { L: [1.25, 0.35, 0.18], R: [1.5, 0.88, 0.15] }, points: { L: 0.2, R: 0.3 } },
      { time: 0.45, pose: { hips: [-0.02, 0.245, -0.45], hipsTurn: [-0.8, -0.55, 0.22], torsoTurn: [0.28, 0, 0.04], neckTurn: [0.2, 0.1, 0], headTurn: [0.1, 0.1, 0], ...arms([-0.6, -0.85, 0.3], [0.7, 0.4, 0], [0.36, 0.02, 0.28]), mouth: [0, 1, 0] }, legs: { L: [1.3, 0.4, 0.2], R: [1.4, 1, 0.16] }, points: { L: 0.2, R: 0.3 } },
      { time: 0.58, pose: { hips: [-0.03, 0.164, -0.52], hipsTurn: [-1.613, -0.45, 0.04], torsoTurn: [-0.05, 0, 0.02], neckTurn: [0.15, 0.05, 0], headTurn: [0.15, 0, 0], ...arms([-0.1, -0.1, 1.2], [0.7, 0.4, 0], [0.36, -0.08, 0.2]), face: [0.4, 1, 0], mouth: [0, 0.5, 0] }, legs: { L: [1, 0.8, 0.25], R: [0.8, 0.6, 0.16] }, points: { L: 0.3, R: 0.4 } },
      { time: 0.64, pose: { hips: [-0.03, 0.182, -0.54], neckTurn: [-0.11, 0, 0], headTurn: [0.08, -0.1, 0] } },
      { time: 0.7, pose: { neckTurn: [0, -0.05, 0], headTurn: [0.1, -0.2, 0] } },
      { time: 0.73, pose: { hips: [-0.03, 0.167, -0.56], hipsTurn: [-1.6, -0.4, 0], torsoTurn: [-0.089, 0.05, 0.05], ...arms([-0.096, 0.3, 1.45], [0.75, 0.3, 0], [0.22, -0.147, 0.18]) }, legs: { L: [0.75, 1.2, 0.35], R: [0.3, 0.3, 0.18] }, points: { L: 0.2, R: 0.5 } },
      { time: 0.78, pose: { neckTurn: [-0.11, -0.1, 0], headTurn: [0.08, -0.32, 0] } },
      { time: 0.83, pose: { hips: [-0.03, 0.167, -0.56], hipsTurn: [-1.6, -0.4, 0] }, legs: { L: [0.51, 1.2, 0.36], R: [-0.008, 0.13, 0.2] }, points: { L: 0.2, R: 0.5 }, rolls: { L: 0.1, R: 0.1 } },
      { time: 0.9, pose: { hips: [-0.03, 0.167, -0.56], hipsTurn: [-1.6, -0.4, 0] }, legs: { L: [0.527, 1.18, 0.38], R: [0.074, 0.18, 0.2] }, points: { L: 0.25, R: 0.55 }, rolls: { L: 0.2, R: 0.25 } },
      { time: 0.98, pose: { hips: [-0.03, 0.167, -0.56], hipsTurn: [-1.6, -0.4, 0] }, legs: { L: [0.491, 1.17, 0.38], R: [-0.02, 0.11, 0.2] }, points: { L: 0.35, R: 0.55 }, rolls: { L: 0.3, R: 0.38 } },
      { time: 1.3, pose: { hips: [-0.03, 0.167, -0.56], hipsTurn: [-1.6, -0.4, 0], torsoTurn: [-0.089, 0.05, 0.05], neckTurn: [-0.11, -0.2, 0], headTurn: [0.08, -0.5, 0], ...arms([-0.096, 0.528, 1.468], [0.794, 0.3, 0], [0.16, -0.147, 0.166]), elbowL: [0.322, -0.336, -0.631], ...GONE }, legs: { L: [0.477, 1.15, 0.38], R: [-0.017, 0.12, 0.22] }, points: { L: 0.45, R: 0.6 }, rolls: { L: 0.42, R: 0.5 } },
    ],
  }),
};

/** From when his back hits the floor, at `down`: his bulk gives and throws him up once more, and everything he has slams down after it. Arms that are still flung out in front of him then come down `late`. */
function slams(down: number, travel: number, turned: number, late = false): LimpKey[] {
  const spread = { hips: lyingAt(travel, turned, 0.166), hipsTurn: [-1.6, turned, 0], torsoTurn: [-0.089, -0.03, -0.05] } satisfies PartialPose;
  return [
    { time: down, pose: { ...spread, neckTurn: [0.12, 0.05, 0], headTurn: [0.12, 0.05, 0], ...(!late && arms([-0.1, -0.3, 1], [0.7, 0.4, 0], [0.55, 0, 0.08])), ...GONE, face: [0.6, 1, 0], mouth: [0, 0.8, 0.2] }, legs: { L: [0.95, 0.5, 0.22], R: [1.1, 0.9, 0.24] } },
    { time: down + 0.06, pose: { neckTurn: [-0.07, 0.08, 0], headTurn: [-0.012, 0.1, 0] } },
    { time: down + 0.09, pose: { hips: lyingAt(travel, turned, 0.2), hipsTurn: [-1.63, turned, 0], torsoTurn: [-0.03, -0.03, -0.05], ...arms([0.02, 0, 1.2], [0.95, 0.4, 0], [0.56, 0.06, 0.02]) }, legs: { L: [0.8, 0.5, 0.26], R: [0.85, 0.7, 0.26] } },
    { time: down + 0.13, pose: { neckTurn: [0, 0.12, 0], headTurn: [0.05, 0.2, 0] } },
    { time: down + 0.19, pose: { ...spread, neckTurn: [-0.07, 0.15, 0], headTurn: [-0.012, 0.32, 0], ...arms([0.018, 0.223, 1.495], [1.197, 0.3, 0], [0.554, 0.16, -0.095]), elbowL: [0.561, -0.656, -0.44] }, legs: { L: [0.35, 0.3, 0.32], R: [0.3, 0.3, 0.28] } },
    { time: down + 0.27, pose: spread, legs: { L: [0.175, 0.5, 0.3], R: [-0.011, 0.12, 0.28] }, points: { L: 0.4, R: 0.5 }, rolls: { L: 0.1, R: 0.1 } },
    { time: down + 0.35, pose: spread, legs: { L: [0.283, 0.6, 0.3], R: [0.069, 0.18, 0.28] }, points: { L: 0.4, R: 0.5 }, rolls: { L: 0.2, R: 0.2 } },
    { time: down + 0.43, pose: spread, legs: { L: [0.261, 0.68, 0.32], R: [-0.018, 0.11, 0.28] }, points: { L: 0.45, R: 0.55 }, rolls: { L: 0.3, R: 0.33 } },
    { time: down + 0.75, pose: { ...spread, neckTurn: [-0.07, 0.2, 0], headTurn: [-0.012, 0.45, 0], ...arms([0.018, 0.223, 1.495], [1.197, 0.3, 0], [0.554, 0.16, -0.095]), ...GONE }, legs: { L: [0.292, 0.75, 0.33], R: [-0.016, 0.12, 0.28] }, points: { L: 0.5, R: 0.6 }, rolls: { L: 0.42, R: 0.5 } },
  ];
}

/** Where he has the hand he guards with, as his chest sees it. */
const ON_GUARD = seenFromChest(GUARD).wristL;

/** Out of the air: he drops like a sack, on his seat and then flat on his back. A blow with a whole man behind it that finds him on his feet has him go over from where he stands. */
const aloft: Reel = {
  push: 0.5,
  create: (travel, way, rise, floored = HIT_HIGH) => {
    if (floored.carried && rise <= ON_HIS_FEET) {
      const { keys, down, turned, heldAt, hand } = knockedOver(travel, way, floored);
      const goes = handAsHeFalls(down, hand);
      const flung = keys.map((key): LimpKey => ({ ...key, pose: { ...key.pose, wristL: add(ON_GUARD, goes(key.time)) } }));
      return { ...goesLimp(GUARD, { shoulders: HANGING, travel, swerve: STRAIGHT, restsAt: down + 1, keys: [...flung, ...slams(down, travel, turned, true)] }), heldAt };
    }
    const { found, keys, down, turned } = tippedOver(travel, way, rise);
    return goesLimp(GUARD, { shoulders: HANGING, travel, swerve: STRAIGHT, restsAt: down + 1, found, keys: [...keys, ...slams(down, travel, turned)] });
  },
};

export const KNOCKOUTS = { 'knockout-high': high, 'knockout-body': body, 'knockout-low': low, 'knockout-aloft': aloft };
