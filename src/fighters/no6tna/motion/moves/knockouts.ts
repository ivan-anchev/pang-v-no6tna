import type { Vec3 } from '../../../../geometry/sdf';
import { add } from '../../../../geometry/vec';
import { STRAIGHT, arms, goesLimp, type LimpKey, type Swerve } from '../../../../character/motion/limp';
import { seenFromChest } from '../../../../character/motion/on-chest';
import { HIT_HIGH, knocked, slidingOn, type Knock, type Reel } from '../../../../character/motion/reel';
import type { PartialPose } from '../../../../character/rig/pose';
import { GUARD } from '../guard';
import { HANGING, RAMMED_HAND, lyingAt, partedOver, turnedOver } from './falls';

/*
 * He is out before he is down, and falls as he is made, light and loose: his joints give one after the other, whatever is lowest
 * lands first and his head last, and nothing puts itself right. Each of these ends with all of him on the floor.
 */

/** The hand with the joint as it hangs, and as it holds his belly, as his chest sees it. */
const HANGS = { elbowL: [0.6, -0.8, -0.3] } satisfies PartialPose;
const HOLDS_HIS_BELLY = { wristL: [0.04, -0.22, 0.23], knucklesL: [-0.9, 0, 0.3] } satisfies PartialPose;

const GONE = { openR: [1, 1, 0], kick: [1, 1, 1], face: [0, 1, 0], mouth: [0, 0.3, 0] } satisfies PartialPose;

/** How far back a blow that finds him on his feet sends him, in metres. */
const PUSH = 0.3;
/** How a blow from a side turns him about the upright and takes him off his line, and how much less far back he gets with `travel` metres to go. */
const swerving = (travel: number, way: Vec3, about: number): Swerve => ({ about: way[0] * about, aside: -way[0] * 0.12, ahead: travel + PUSH });

const OUT_COLD: Knock = {
  straight: { headTurn: [-0.6, 0, 0], neckTurn: [-0.42, 0, 0], torsoTurn: [-0.3, 0, 0], hipsTurn: [-0.08, 0, 0], face: [0.8, 1, 0], mouth: [0, 0.5, 0] },
  across: { headTurn: [0, 0.75, -0.2], neckTurn: [0, 0.36, -0.34], torsoTurn: [0, 0.3, -0.2] },
  down: { headTurn: [0.7, 0, 0], neckTurn: [0.42, 0, 0], torsoTurn: [0.4, 0, 0] },
};

/** On his back, one knee fallen open and both arms flung out. */
const ON_HIS_BACK = { hips: [-0.02, 0.095, -0.84], hipsTurn: [-1.5, -0.22, 0], torsoTurn: [-0.033, 0, 0.06] } satisfies PartialPose;

/** His head goes back and he takes one step after it. Then his knees fold, he sits down, his arm doesn't hold him, and he is laid out from his elbow to his head. */
const high: Reel = {
  push: PUSH,
  create: (travel, way) => goesLimp(GUARD, { shoulders: HANGING,
    travel, swerve: swerving(travel, way, 0.32), restsAt: 1.5,
    keys: [
      { time: 0.055, pose: knocked(GUARD, OUT_COLD, way) },
      { time: 0.1, pose: { footR: [-0.15, 0.07, -0.42] } },
      { time: 0.17, pose: { hips: [0, 0.93, -0.2], hipsTurn: [-0.16, -0.42, 0], torsoTurn: [-0.42, 0, -0.05], neckTurn: [-0.35, 0.2, 0], headTurn: [-0.4, 0.15, 0], footL: [0.11, 0.035, 0.26], footR: [-0.16, 0, -0.6], footTurnL: [-0.2, -0.16, 0.1], footTurnR: [0.6, -0.7, -0.1], ...arms([0.35, -0.1, 0.2], [0.6, 0.4, 0], [0.36, 0.12, 0.42]), openR: [1, 0, 0], kick: [0, 0, 0.15] } },
      { time: 0.38, pose: { hips: [-0.02, 0.6, -0.5], hipsTurn: [-0.3, -0.4, 0.06], torsoTurn: [-0.05, -0.05, 0.05], neckTurn: [-0.12, 0.1, 0.1], headTurn: [-0.2, 0.1, 0.1], footL: [0.11, 0.035, 0.24], footR: [-0.16, 0, -0.6], footTurnL: [-0.2, -0.16, 0.25], footTurnR: [0.85, -0.7, -0.2], ...arms([-0.3, -0.75, 0], [0.3, 0.3, 0], [0.36, 0.02, 0.33]), kick: [0, 0, 0.3], face: [0.2, 1, 0] } },
      { time: 0.55, pose: { hips: [-0.02, 0.147, -0.74], hipsTurn: [-0.62, -0.3, 0.05], torsoTurn: [0.12, 0, 0.05], neckTurn: [0.05, 0.1, 0], headTurn: [0, 0.1, 0], ...arms([-0.595, -0.77, 0], [0.33, 0.3, 0], [0.33, -0.02, 0.3]), handR: [1, 0, 0], ...GONE }, legs: { L: [0.926, 0.673, 0.12], R: [1.485, 1.901, 0.2] }, points: { L: 0.1, R: 0.5 } },
      { time: 0.65, pose: { hips: [-0.02, 0.123, -0.79], hipsTurn: [-1.02, -0.26, 0.05], torsoTurn: [0.22, 0, 0.08], neckTurn: [0.22, 0.1, 0], headTurn: [0.12, 0.1, 0], ...arms([-0.7, -0.888, 0.1], [0.859, 0.3, 0], [0.34, -0.05, 0.25]), handR: [0.3, 0, 0] }, legs: { L: [1.02, 0.5, 0.14], R: [1.6, 1.7, 0.25] }, points: { L: 0.2, R: 0.4 } },
      { time: 0.695, pose: { ...arms([-0.499, -0.32, 0.615], [0.746, 0.35, 0], [0.4, -0.03, 0.2]) } },
      { time: 0.75, pose: { hips: [-0.02, 0.106, -0.82], hipsTurn: [-1.52, -0.24, 0.02], torsoTurn: [0, 0, 0.02], neckTurn: [0.12, 0.12, 0], headTurn: [0.12, 0.15, 0], ...arms([-0.034, -0.298, 1.2], [0.75, 0.4, 0], [0.573, 0.01, 0.12]), ...HANGS, handR: [0, 0, 0] }, legs: { L: [0.7, 0.45, 0.16], R: [1.2, 1.4, 0.3] }, points: { L: 0.4, R: 0.3 } },
      { time: 0.81, pose: { ...ON_HIS_BACK, neckTurn: [-0.199, 0.17, 0.04], headTurn: [-0.186, 0.25, 0], ...arms([-0.035, -0.37, 1.4], [0.642, 0.4, 0], [0.606, 0.05, 0.02]) } },
      { time: 0.87, pose: { neckTurn: [-0.1, 0.2, 0.05], headTurn: [-0.12, 0.32, 0] } },
      { time: 0.9, pose: { ...ON_HIS_BACK, ...arms([-0.036, -0.309, 1.6], [0.885, 0.4, 0], [0.47, -0.054, -0.072]) }, legs: { L: [0.147, 0.1, 0.18], R: [0.666, 1.15, 0.32] }, points: { L: 0.6, R: 0.25 }, rolls: { L: 0.1, R: 0.05 } },
      { time: 0.94, pose: { neckTurn: [-0.199, 0.24, 0.07], headTurn: [-0.186, 0.4, 0] } },
      { time: 0.98, pose: ON_HIS_BACK, legs: { L: [0.247, 0.2, 0.18], R: [0.704, 1.17, 0.33] }, points: { L: 0.6, R: 0.25 }, rolls: { L: 0.25, R: 0.15 } },
      { time: 1.07, pose: ON_HIS_BACK, legs: { L: [0.148, 0.11, 0.19], R: [0.66, 1.14, 0.34] }, points: { L: 0.6, R: 0.35 }, rolls: { L: 0.4, R: 0.28 } },
      { time: 1.3, pose: { ...ON_HIS_BACK, neckTurn: [-0.199, 0.25, 0.08], headTurn: [-0.186, 0.45, 0], ...arms([-0.036, -0.309, 1.6], [0.885, 0.4, 0], [0.47, -0.054, -0.072]), ...HANGS, ...GONE }, legs: { L: [0.15, 0.12, 0.2], R: [0.649, 1.12, 0.36] }, points: { L: 0.65, R: 0.45 }, rolls: { L: 0.55, R: 0.42 } },
    ],
  }),
};

const DOUBLED_UP: Knock = {
  straight: { hips: [0, 0.012, -0.16], hipsTurn: [0.3, 0, 0], torsoTurn: [0.6, 0, 0], neckTurn: [0.25, 0, 0], headTurn: [0.25, 0, 0], face: [1.4, 1, 0], mouth: [0, 1, 0.3], footTurnL: [0.35, 0, 0], footTurnR: [0.3, 0, 0] },
  across: { torsoTurn: [0, 0.2, -0.18], hipsTurn: [0, 0.14, 0] },
};

/** Curled up on his side. */
const ON_HIS_SIDE = { hips: [-0.06, 0.184, -0.62], hipsTurn: [0, -1.35, 1.338], torsoTurn: [0.72, 0, 0.181], neckTurn: [0.3, 0, 0.6], headTurn: [0.3, 0, 0.3] } satisfies PartialPose;

/** All the air goes out of him. He folds up round the fist, backs off one step holding his belly, goes down on one knee and tips over onto his side. */
const body: Reel = {
  push: PUSH,
  create: (travel, way) => goesLimp(GUARD, { shoulders: HANGING,
    travel, swerve: swerving(travel, way, 0.15), restsAt: 1.6,
    keys: [
      { time: 0.085, pose: { ...knocked(GUARD, DOUBLED_UP, way), ...arms([1.35, -0.95, 0.2], [1.75, 0.5, 0], [0.12, -0.14, 0.26]) } },
      { time: 0.13, pose: { footR: [-0.15, 0.06, -0.38] } },
      { time: 0.23, pose: { hips: [0, 0.86, -0.34], hipsTurn: [0.3, -0.5, 0], torsoTurn: [0.62, -0.1, 0.05], neckTurn: [0.35, 0.2, 0], headTurn: [0.35, 0.1, 0], footL: [0.11, 0, 0.2], footR: [-0.16, 0, -0.52], footTurnL: [0.1, -0.16, 0], footTurnR: [0.6, -0.7, 0], ...arms([1.2, -1, 0.1], [1.7, 0.4, 0], [0.06, -0.2, 0.24]), ...HOLDS_HIS_BELLY, kick: [0, 0, 0.1], face: [1, 1, 0], mouth: [0, 0.8, 0] } },
      { time: 0.46, pose: { hips: [-0.04, 0.475, -0.38], hipsTurn: [0.1, -0.7, 0.12], torsoTurn: [0.72, -0.05, 0.1], neckTurn: [0.4, 0.1, 0.1], headTurn: [0.35, 0.1, 0.1], ...arms([1.2, -1, 0.1], [1.6, 0.4, 0], [0.04, -0.22, 0.23]), kick: [1, 1, 0.3], openR: [0.4, 0, 0], face: [0.6, 1, 0] }, legs: { L: [1.583, 1.892, 0.1], R: [0.858, 2.461, 0.05] }, points: { L: 0.5, R: -0.3 } },
      { time: 0.53, pose: { hips: [-0.045, 0.41, -0.42], hipsTurn: [0.05, -0.8, 0.26], torsoTurn: [0.71, -0.02, 0.11] }, legs: { L: [1.458, 2.138, 0.1], R: [0.971, 2.507, 0.03] }, points: { L: 0.5, R: 0.3 } },
      { time: 0.6, pose: { hips: [-0.05, 0.335, -0.46], hipsTurn: [0, -0.9, 0.4], torsoTurn: [0.71, 0, 0.12], neckTurn: [0.38, 0.05, 0], headTurn: [0.33, 0.05, 0], ...arms([1, -0.7, 0.1], [1.3, 0.4, 0], [0.04, -0.22, 0.23]) }, legs: { L: [1.364, 2.381, 0.1], R: [1.003, 2.353, 0] }, points: { L: 0.6, R: 0.9 } },
      { time: 0.7, pose: { hips: [-0.06, 0.195, -0.56], hipsTurn: [-0.1, -1.1, 0.75], torsoTurn: [0.7, 0, 0.15], neckTurn: [0.35, 0, -0.2], headTurn: [0.3, 0, -0.1], ...arms([0.8, -0.05, 0.1], [0.98, 0.4, 0], [0.04, -0.22, 0.23]), ...GONE }, legs: { L: [1.3, 1.7, 0.1], R: [1.2, 1.8, 0] }, points: { L: 0.6, R: 0.7 } },
      { time: 0.78, pose: { hips: [-0.06, 0.185, -0.59], hipsTurn: [-0.05, -1.22, 1.04], torsoTurn: [0.71, 0, 0.165], ...arms([1.24, 0.34, -0.466], [0.621, 0.4, 0], [0.04, -0.22, 0.23]) } },
      { time: 0.86, pose: { ...ON_HIS_SIDE, hips: [-0.06, 0.181, -0.62], hipsTurn: [0, -1.35, 1.182], neckTurn: [0.35, 0, 0.12], headTurn: [0.3, 0, 0.05], ...arms([1.478, 0.6, -1.131], [0.318, 0.4, 0], [0.04, -0.22, 0.23]) }, legs: { L: [1.35, 1.6, 0.18], R: [1.12, 1.5, -0.12] }, points: { L: 0.6, R: 0.7 } },
      { time: 0.93, pose: { ...ON_HIS_SIDE, ...arms([1.583, 1.987, -1.2], [0.063, 0.4, 0], [0.04, -0.22, 0.23]) } },
      { time: 0.99, pose: { neckTurn: [0.3, 0, 0.38], headTurn: [0.3, 0, 0.2] } },
      { time: 1.06, pose: { ...ON_HIS_SIDE, ...HOLDS_HIS_BELLY }, legs: { L: [1.25, 1.6, 0.01], R: [1.05, 1.5, -0.184] }, points: { L: 0.6, R: 0.7 } },
      { time: 1.4, pose: { ...ON_HIS_SIDE, ...arms([1.583, 1.987, -1.2], [0.063, 0.4, 0], [0.04, -0.2, 0.24]), knucklesL: HOLDS_HIS_BELLY.knucklesL, ...GONE }, legs: { L: [1.2, 1.5, -0.045], R: [1, 1.4, -0.184] }, points: { L: 0.35, R: 0.7 }, rolls: { L: -0.1, R: 0.3 } },
    ],
  }),
};

/** His legs are kicked from under him. He lands on his hip and his elbow, his shoulder and his head follow, and he rolls over onto his back. */
const low: Reel = {
  push: PUSH,
  create: (travel, way) => goesLimp(GUARD, { shoulders: HANGING,
    travel, swerve: swerving(travel, way, 0.25), restsAt: 1.6,
    keys: [
      { time: 0.045, pose: { face: [1.2, 0.4, 0], mouth: [0, 0.8, 0], headTurn: [0.25, 0.2, 0] } },
      { time: 0.1, pose: { hips: [0, 0.88, -0.1], hipsTurn: [-0.35, -0.55, 0.12], torsoTurn: [0.1, 0, 0.1], neckTurn: [0.15, 0.2, 0], headTurn: [0.1, 0.1, 0], ...arms([0.5, -0.3, 0.2], [0.9, 0.4, 0], [0.34, 0.1, 0.35]), openR: [1, 0, 0], kick: [1, 0.6, 0.6] }, legs: { L: [0.95, 0.5, 0], R: [0.55, 0.7, 0] } },
      { time: 0.25, pose: { hips: [0, 0.55, -0.32], hipsTurn: [-0.5, -0.8, 0.45], torsoTurn: [0.25, 0, 0.1], neckTurn: [0.2, 0.1, -0.1], headTurn: [0.15, 0.1, 0], ...arms([-0.1, -0.55, 0.1], [0.4, 0.4, 0], [0.36, 0.08, 0.3]), openR: [1, 1, 0], kick: [1, 1, 1], face: [1, 1, 0] }, legs: { L: [1.25, 0.6, 0.05], R: [1.05, 0.9, 0.05] } },
      { time: 0.38, pose: { hips: [-0.02, 0.167, -0.46], hipsTurn: [-0.6, -0.95, 0.72], torsoTurn: [0.3, 0, -0.1], neckTurn: [0.2, 0.1, -0.2], headTurn: [0.15, 0.1, -0.1], ...arms([-0.399, -0.9, 0.1], [1.27, 0.4, 0], [0.36, 0.05, 0.28]) }, legs: { L: [1.3, 0.7, 0.1], R: [1.1, 0.9, 0.05] } },
      { time: 0.445, pose: { hips: [-0.02, 0.17, -0.51], hipsTurn: [-0.6, -0.95, 1.06], torsoTurn: [0.23, 0, -0.05], ...arms([0.298, -0.12, -0.376], [0.806, 0.4, 0], [0.34, 0.02, 0.28]) } },
      { time: 0.52, pose: { hips: [-0.02, 0.155, -0.56], hipsTurn: [-0.6, -0.95, 1.4], torsoTurn: [0.17, 0, 0], neckTurn: [0.1, 0.1, 0.1], headTurn: [0.08, 0.1, 0.05], ...arms([0.73, 1.2, -1.07], [0.2, 0.4, 0], [0.32, -0.02, 0.28]), face: [0.4, 1, 0], mouth: [0, 0.5, 0] }, legs: { L: [0.9, 0.75, 0.16], R: [0.8, 0.8, 0.06] }, points: { L: 0.4, R: 0.5 } },
      { time: 0.59, pose: { neckTurn: [0.05, 0.1, 0.5], headTurn: [0.05, 0.1, 0.3] } },
      { time: 0.65, pose: { neckTurn: [0, 0.05, 0.4], headTurn: [0, 0.05, 0.22] } },
      { time: 0.8, pose: { hips: [-0.02, 0.113, -0.62], hipsTurn: [-1.266, -0.7, 1.0], torsoTurn: [-0.09, 0.05, 0.05], neckTurn: [-0.228, -0.05, 0.248], headTurn: [-0.135, -0.1, 0.124], ...arms([0.044, 1.35, 0.6], [0, 0.4, 0], [0.26, -0.05, 0.26]), ...GONE }, legs: { L: [0.62, 1, 0.22], R: [0.05, 0.4, 0.1] }, points: { L: 0.3, R: 0.5 } },
      { time: 1.05, pose: { hips: [-0.02, 0.097, -0.64], hipsTurn: [-1.5, -0.46, 0.08], torsoTurn: [-0.033, 0.05, 0.06], neckTurn: [-0.201, -0.2, -0.02], headTurn: [-0.191, -0.36, 0], ...arms([-0.12, 0.4, 1.5], [0.6, 0.4, 0], [0.14, -0.14, 0.2]) }, legs: { L: [0.637, 1.1, 0.32], R: [0.155, 0.12, 0.12] }, points: { L: 0.2, R: 0.6 }, rolls: { L: 0.1, R: 0.15 } },
      { time: 1.4, pose: { hips: [-0.02, 0.097, -0.64], hipsTurn: [-1.5, -0.42, 0], torsoTurn: [-0.033, 0.05, 0.06], neckTurn: [-0.201, -0.25, -0.05], headTurn: [-0.191, -0.45, 0], ...arms([-0.135, 0.251, 1.6], [0.702, 0.4, 0], [0.1, -0.163, 0.168]), elbowL: [0.373, -0.307, -0.542], ...GONE }, legs: { L: [0.644, 1.12, 0.36], R: [0.14, 0.1, 0.16] }, points: { L: 0.45, R: 0.65 }, rolls: { L: 0.42, R: 0.55 } },
    ],
  }),
};

/** From when his back is flat on the floor, at `down`: his head follows, then his heels, and each comes up again once, lower. */
function slams(down: number, travel: number, turned: number): LimpKey[] {
  const spread = { hips: lyingAt(travel, turned, 0.097), hipsTurn: [-1.5, turned, 0], torsoTurn: [-0.033, -0.03, -0.06] } satisfies PartialPose;
  return [
    { time: down, pose: { ...spread, neckTurn: [0.35, 0.1, 0], headTurn: [0.3, 0.1, 0], ...arms([-0.143, -0.64, 0.9], [0.8, 0.4, 0], [0.4, 0, 0.2]), ...GONE, face: [0.6, 1, 0], mouth: [0, 0.8, 0.2] }, legs: { L: [0.9, 0.5, 0.15], R: [0.6, 0.8, 0.2] } },
    { time: down + 0.07, pose: { ...spread, neckTurn: [-0.154, 0.05, 0], headTurn: [-0.212, 0.05, 0], ...arms([-0.044, 0.007, 1.4], [0.8, 0.4, 0], [0.6, 0.1, 0]) }, legs: { L: [1, 0.7, 0.16], R: [0.62, 0.9, 0.25] } },
    { time: down + 0.13, pose: { hips: lyingAt(travel, turned, 0.118), hipsTurn: [-1.53, turned, 0], torsoTurn: [0, -0.03, -0.06], neckTurn: [-0.05, 0.1, -0.05], headTurn: [-0.1, 0.2, 0] } },
    { time: down + 0.21, pose: { ...spread, neckTurn: [-0.176, 0.15, -0.1], headTurn: [-0.159, 0.35, 0], ...arms([-0.022, 0.132, 1.6], [0.989, 0.4, 0], [0.499, 0.168, -0.089]), ...HANGS }, legs: { L: [0.45, 0.45, 0.24], R: [0.1, 0.15, 0.22] } },
    { time: down + 0.3, pose: { ...spread }, legs: { L: [0.29, 0.4, 0.28], R: [0.311, 0.32, 0.22] }, points: { L: 0.5, R: 0.6 }, rolls: { L: 0.1, R: 0.1 } },
    { time: down + 0.42, pose: { ...spread }, legs: { L: [0.386, 0.5, 0.3], R: [0.154, 0.12, 0.2] }, points: { L: 0.5, R: 0.6 }, rolls: { L: 0.2, R: 0.25 } },
    { time: down + 0.5, pose: { ...spread }, legs: { L: [0.373, 0.57, 0.31], R: [0.146, 0.11, 0.2] }, points: { L: 0.5, R: 0.6 }, rolls: { L: 0.3, R: 0.4 } },
    { time: down + 0.75, pose: { ...spread, neckTurn: [-0.176, 0.2, -0.1], headTurn: [-0.159, 0.5, 0], ...arms([-0.022, 0.132, 1.6], [0.989, 0.4, 0], [0.499, 0.168, -0.089]), ...HANGS, ...GONE }, legs: { L: [0.398, 0.62, 0.32], R: [0.139, 0.1, 0.2] }, points: { L: 0.55, R: 0.65 }, rolls: { L: 0.42, R: 0.55 } },
  ];
}

/** Where that has the hand with the joint, as his chest sees it. */
const RAMMED_WRIST = add(seenFromChest(GUARD).wristL, RAMMED_HAND);

/** Out of the air, or lifted off his feet: it turns him right over, and he slams down on his back, shoulders first. */
const aloft: Reel = {
  push: 0.8,
  create: (travel, way, rise, { carried } = HIT_HIGH) => {
    const [flown, slid] = partedOver(travel, carried);
    const { found, keys, down, turned, heldAt } = turnedOver(flown, way, rise, carried);
    const falls = goesLimp(GUARD, { shoulders: HANGING, travel: flown, swerve: STRAIGHT, restsAt: down + 1, found, keys: [...keys.map((key) => (key.time === heldAt ? { ...key, pose: { ...key.pose, wristL: RAMMED_WRIST } } : key)), ...slams(down, flown, turned)] });
    return { ...slidingOn(falls, down, slid), heldAt };
  },
};

export const KNOCKOUTS = { 'knockout-high': high, 'knockout-body': body, 'knockout-low': low, 'knockout-aloft': aloft };
