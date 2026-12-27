import type { BreatherMoves } from '../../../../character/motion/breather';
import { createMove, startingAt, stayingAt } from '../../../../character/motion/track';
import { freeArmAt } from '../../../../character/rig/loose-arms';
import type { PartialPose, Pose } from '../../../../character/rig/pose';
import { GUARD } from '../guard';
import { AT_EASE, EASIER, ON_BACK_LEG } from './at-ease';

/** At ease with his side to who watches, and no grin: he means it. */
const EASED: Pose = { ...AT_EASE, hipsTurn: [-0.05, -0.34, 0.02], neckTurn: [0.02, 0.1, 0], headTurn: [-0.05, 0.12, 0], wristL: [0.31, 1.0, 0.2], elbowL: [0.6, -0.6, -1], knucklesL: [-0.2, -0.2, 0.95], openR: [1, 0, 0], face: [0, 0.15, 0] };
/** His free hand up in front of him, flat, its palm to the other man. */
const HAND_UP: PartialPose = { ...freeArmAt(EASED, { shoulder: [0.03, 0.12, 0], wrist: [-0.16, 1.33, 0.42], elbow: [-0.3, -1, 0], back: [0.1, 0.35, -1] }), handR: [0.85, 0, 0], openR: [1.4, 0, 0], headTurn: [-0.02, 0.14, 0.05] };
/** He settles down to wait, on his back leg and with his front foot drawn in. He means it, so there is no grin. */
const WAITING: Pose = { ...EASIER, ...ON_BACK_LEG, face: EASED.face };
/** Picks his front foot up on its way there or back. */
const STEPS: PartialPose = { footL: [0.13, 0.05, 0.165] };
/** His wrist up across his chest, and his eyes on it. */
const WATCH: PartialPose = { ...freeArmAt(WAITING, { shoulder: [0.03, 0.06, 0], wrist: [-0.1, 1.31, 0.18], elbow: [-1, -0.8, 0.3], back: [0, 0.7, 0.7] }), handR: [0.15, 0, 0], openR: [0.55, 0, 0], neckTurn: [0.24, 0.02, 0], headTurn: [0.3, -0.02, 0.03] };
/** Round to where the pillar is. */
const AFTER_HIM: PartialPose = { hipsTurn: [-0.04, -0.34, -0.04], torsoTurn: [-0.02, 0.32, 0.05], neckTurn: [0, 0.46, 0], headTurn: [-0.06, 0.54, 0.03] };
const shakes = (yaw: number): PartialPose => ({ ...AFTER_HIM, neckTurn: [0.06, 0.42 + yaw * 0.4, 0], headTurn: [0.04, 0.44 + yaw * 0.6, 0.02] });
/** Up against the pillar, and one hand down in front of him. */
const UP_CLOSE: Pose = {
  ...EASIER, hips: [0, 1.01, 0.03], hipsTurn: [-0.04, 0, 0], torsoTurn: [0.06, 0, 0], neckTurn: [0.12, 0, 0], headTurn: [0.12, 0, 0], shoulderL: [0.03, 0.08, 0],
  wristL: [0.1, 0.94, 0.27], elbowL: [1, -0.35, -0.5], knucklesL: [-0.55, -0.5, 0.65], backL: [0.5, 0.3, 0.8], face: [0, 0.15, 0],
};
/** He holds on to the pillar with the other one, above his head. */
const HOLDS_ON: PartialPose = { ...freeArmAt(UP_CLOSE, { shoulder: [0.2, 0.1, 0], wrist: [-0.16, 1.82, 0.33], elbow: [-1, -0.2, 0], back: [0, 0.35, -1] }), handR: [0.9, 0, 0], openR: [1.4, 0, 0] };
/** Both hands down there, to do himself up. */
const BOTH_HANDS: PartialPose = { ...freeArmAt(UP_CLOSE, { shoulder: [0.03, 0.08, 0], wrist: [-0.1, 0.95, 0.27], elbow: [-1, -0.35, -0.5], back: [-0.5, 0.3, 0.8] }), handR: [0.1, 0, 0], openR: [0.4, 0, 0] };
const looks = (yaw: number): PartialPose => ({ neckTurn: [0.04, yaw * 0.45, 0], headTurn: [0, yaw * 0.55, 0] });
/** All of it falls off his shoulders. */
const RELIEF: PartialPose = { hips: [0, 0.99, 0.05], torsoTurn: [-0.04, 0, 0], neckTurn: [-0.28, 0, 0], headTurn: [-0.48, 0, 0], shoulderL: [-0.09, 0.02, 0] };
/** A move that he isn't in his guard for as it starts is only seen from here on, in seconds. */
const SOON = 0.02;

export const BREATHER: BreatherMoves = {
  asks: stayingAt(createMove(GUARD, 3, [
    { time: 0.42, pose: { ...EASED, ...HAND_UP } },
    { time: 1.0, pose: { ...EASED, ...HAND_UP, headTurn: [0.05, 0.14, 0.05] } },
    { time: 1.55, pose: EASED },
    { time: 2.5, pose: EASED },
  ]), 2.5),
  gait: {
    carriage: {
      ...EASIER, hips: [0, 1.05, 0], hipsTurn: [0.02, 0, 0], torsoTurn: [0.1, 0, 0], neckTurn: [0.05, 0, 0], headTurn: [-0.02, 0, 0], shoulderL: [-0.02, 0, 0],
      wristL: [0.31, 1.14, 0.24], elbowL: [0.75, -0.4, -1], knucklesL: [-0.2, 0.35, 0.9], backL: [0.95, -0.1, 0.1], openR: [0.35, 1, 0], face: [0, 0.15, 0],
    },
    tread: { stride: 0.86, swings: 0.56, carried: 0.09, heel: 0.8, apart: 0.11, out: 0.2 },
    sways: 0.036, dips: 0.05, hipsTurn: 0.09, chestTurns: 0.09, handsSwing: 0.13, smokesQuietly: 0.6,
  },
  atThePillar: {
    stands: { apart: 0.23, out: 0.3 },
    does: startingAt(createMove(GUARD, 6, [
      { time: SOON, pose: { ...UP_CLOSE, ...BOTH_HANDS } },
      { time: 0.5, pose: { ...UP_CLOSE, ...BOTH_HANDS } },
      { time: 0.95, pose: { ...HOLDS_ON, ...looks(0.95) } },
      { time: 1.12, pose: looks(1) },
      { time: 1.5, pose: looks(-0.95) },
      { time: 1.64, pose: looks(-1) },
      { time: 1.95, pose: { ...UP_CLOSE, ...HOLDS_ON, shoulderL: [0.08, 0.08, 0] } },
      { time: 2.4, pose: RELIEF },
      { time: 2.95, pose: { ...RELIEF, ...HOLDS_ON } },
      { time: 3.12, pose: { ...UP_CLOSE, ...HOLDS_ON, hips: [0, 0.965, 0.03] } },
      { time: 3.22, pose: { hips: [0, 1.02, 0.05] } },
      { time: 3.32, pose: { hips: [0, 0.965, 0.03] } },
      { time: 3.6, pose: { ...UP_CLOSE, ...BOTH_HANDS, hips: [0, 1.0, 0.06], shoulderL: [0.1, 0.05, 0], wristL: [0.1, 1.0, 0.27] } },
      { time: 3.82, pose: { ...UP_CLOSE, ...BOTH_HANDS } },
      { time: 5, pose: { ...UP_CLOSE, ...BOTH_HANDS } },
    ]), SOON),
  },
  isBack: startingAt(createMove(GUARD, 1.5, [
    { time: SOON, pose: EASED },
    { time: 0.2, pose: EASED },
    { time: 0.46, pose: { neckTurn: [0.12, 0.12, 0], headTurn: [0.2, 0.14, 0] } },
    { time: 0.72, pose: EASED },
    { time: 0.9, pose: EASED },
  ]), SOON),
  looksAfter: stayingAt(createMove(GUARD, 5, [
    { time: 0.75, pose: GUARD },
    { time: 1.10, pose: STEPS },
    { time: 1.45, pose: WAITING },
    { time: 1.8, pose: WAITING },
    { time: 2.7, pose: { ...WAITING, ...AFTER_HIM } },
    { time: 4.4, pose: { ...WAITING, ...AFTER_HIM } },
  ]), 4.4),
  waits: startingAt(stayingAt(createMove(GUARD, 4.4, [
    { time: SOON, pose: { ...WAITING, ...AFTER_HIM } },
    { time: 0.35, pose: { ...WAITING, ...AFTER_HIM } },
    { time: 0.9, pose: { ...WAITING, ...WATCH } },
    { time: 1.45, pose: { ...WAITING, ...WATCH, headTurn: [0.34, 0, 0.05] } },
    { time: 1.95, pose: { ...WAITING, ...shakes(0) } },
    { time: 2.2, pose: shakes(-0.28) },
    { time: 2.47, pose: shakes(0.26) },
    { time: 2.74, pose: shakes(-0.2) },
    { time: 3.0, pose: shakes(0.08) },
    { time: 3.4, pose: { ...WAITING, ...AFTER_HIM } },
  ]), 3.4), SOON),
  seesHimBack: startingAt(createMove(GUARD, 3.2, [
    { time: SOON, pose: { ...WAITING, ...AFTER_HIM } },
    { time: 0.5, pose: { ...WAITING, ...AFTER_HIM } },
    { time: 1.7, pose: { ...WAITING, headTurn: [-0.05, 0.3, 0] } },
    { time: 2.3000000000000003, pose: WAITING },
    { time: 2.73, pose: STEPS },
  ]), SOON),
};
