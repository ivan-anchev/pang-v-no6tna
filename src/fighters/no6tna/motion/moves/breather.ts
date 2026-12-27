import type { BreatherMoves } from '../../../../character/motion/breather';
import { createMove, startingAt, stayingAt } from '../../../../character/motion/track';
import { freeArmAt } from '../../../../character/rig/loose-arms';
import type { Vec3 } from '../../../../geometry/sdf';
import type { PartialPose, Pose } from '../../../../character/rig/pose';
import { GUARD } from '../guard';
import { AT_EASE, EASIER, ON_BACK_LEG } from './at-ease';

/** At ease with his side to who watches, leaning back a little. */
const EASED: Pose = { ...AT_EASE, hipsTurn: [-0.06, -0.28, -0.05], torsoTurn: [-0.03, 0, 0.07], neckTurn: [0.02, 0.1, -0.04], headTurn: [-0.06, 0.08, -0.06], wristL: [0.3, 1.0, 0.19], elbowL: [0.6, -0.5, -1], knucklesL: [-0.08, -0.42, 0.9], backL: [0.95, -0.15, 0], openR: [1, 0, 0] };
/** His free hand up beside his face, flat, its palm to the other man, and his chin up over it. */
const HAND_UP: PartialPose = { ...freeArmAt(EASED, { shoulder: [0.04, 0.06, 0], wrist: [-0.2, 1.4, 0.36], elbow: [-0.35, -1, 0], back: [0.1, 0.3, -1] }), handR: [0.85, 0, 0], openR: [1.4, 0, 0], headTurn: [-0.16, 0.1, -0.1], face: [0, 0.2, 0.35] };
/** He makes himself comfortable for as long as it takes, on his back leg and with his front foot drawn in. */
const WAITING: Pose = { ...EASIER, ...ON_BACK_LEG };
/** Picks his front foot up on its way there or back. */
const STEPS: PartialPose = { footL: [0.12, 0.05, 0.145] };
/** His wrist up in front of his chest, and his eyes on it. */
const WATCH: PartialPose = { ...freeArmAt(WAITING, { shoulder: [0.03, 0.06, 0], wrist: [-0.12, 1.35, 0.13], elbow: [-1, -0.8, 0.2], back: [0, 0.7, 0.7] }), handR: [0.15, 0, 0], openR: [0.55, 0, 0], neckTurn: [0.18, 0.04, 0], headTurn: [0.22, -0.02, -0.06] };
/** Round to where the pillar is. */
const AFTER_HIM: PartialPose = { hipsTurn: [-0.05, -0.28, -0.07], torsoTurn: [0, 0.3, 0.09], neckTurn: [0, 0.52, -0.03], headTurn: [-0.1, 0.56, -0.05] };
const shakes = (yaw: number): PartialPose => ({ ...AFTER_HIM, neckTurn: [0.02, 0.42 + yaw * 0.4, -0.03], headTurn: [-0.02, 0.46 + yaw * 0.6, -0.05], face: [0, 0.25, 0.3] });
/** Up to the pillar, both hands down in front of him and his elbows in, leaning back from it. */
const UP_CLOSE: Pose = holding({
  ...EASIER, hips: [0, 1.06, 0.05], hipsTurn: [-0.1, 0, 0], torsoTurn: [0.0, 0, 0], neckTurn: [0.16, 0, 0], headTurn: [0.14, 0, 0], shoulderL: [0.02, 0.08, 0],
  wristL: [0.075, 0.97, 0.21], elbowL: [0.8, -0.5, -0.8], knucklesL: [-0.5, -0.55, 0.65], backL: [0.55, 0.3, 0.8], face: [0, 0.2, 0],
});
/** With his free hand doing what the other one does, as in a mirror. */
function holding(pose: Pose): Pose {
  const across = ([x, y, z]: Vec3): Vec3 => [-x, y, z];
  return { ...pose, ...freeArmAt(pose, { shoulder: pose.shoulderL, wrist: across(pose.wristL), elbow: across(pose.elbowL), back: across(pose.backL) }), handR: [0.1, 0, 0], openR: [0.4, 0, 0] };
}
const looks = (yaw: number): PartialPose => ({ neckTurn: [0.02, yaw * 0.45, 0], headTurn: [-0.04, yaw * 0.55, 0] });
/** All of it falls off his shoulders, and his face goes up to the sky. */
const RELIEF: Pose = holding({ ...UP_CLOSE, hips: [0, 1.05, 0.1], hipsTurn: [-0.16, 0, 0], torsoTurn: [-0.08, 0, 0.03], neckTurn: [-0.24, 0, 0.04], headTurn: [-0.42, 0, 0.05], shoulderL: [-0.09, 0.02, 0] });
/** A move that he isn't in his guard for as it starts is only seen from here on, in seconds. */
const SOON = 0.02;

export const BREATHER: BreatherMoves = {
  asks: stayingAt(createMove(GUARD, 3, [
    { time: 0.36, pose: { ...EASED, ...HAND_UP } },
    { time: 0.95, pose: { ...EASED, ...HAND_UP, headTurn: [-0.22, 0.1, -0.08] } },
    { time: 1.45, pose: EASED },
    { time: 2.5, pose: EASED },
  ]), 2.5),
  gait: {
    carriage: {
      ...EASIER, hips: [0, 1.09, -0.01], hipsTurn: [0.02, 0, 0], torsoTurn: [0.1, 0, 0], neckTurn: [0.06, 0, 0], headTurn: [-0.02, 0, 0], shoulderL: [-0.03, 0, 0],
      wristL: [0.27, 1.16, 0.2], elbowL: [0.6, -0.5, -1], knucklesL: [-0.1, 0.35, 0.9], backL: [0.95, -0.1, 0.05], openR: [0.35, 1, 0], face: [0, 0.2, 0],
    },
    tread: { stride: 0.98, swings: 0.6, carried: 0.13, heel: 1.0, apart: 0.07, out: 0.1 },
    sways: 0.02, dips: 0.045, hipsTurn: 0.1, chestTurns: 0.12, handsSwing: 0.17, smokesQuietly: 0.6,
  },
  atThePillar: {
    stands: { apart: 0.2, out: 0.24 },
    does: startingAt(createMove(GUARD, 6, [
      { time: SOON, pose: UP_CLOSE },
      { time: 0.55, pose: UP_CLOSE },
      { time: 0.9, pose: looks(0.95) },
      { time: 1.1, pose: looks(1) },
      { time: 1.46, pose: looks(-0.95) },
      { time: 1.62, pose: looks(-1) },
      { time: 1.92, pose: holding({ ...UP_CLOSE, shoulderL: [0.09, 0.08, 0] }) },
      { time: 2.4, pose: RELIEF },
      { time: 2.95, pose: { ...RELIEF, headTurn: [-0.46, 0.04, 0.08] } },
      { time: 3.12, pose: { ...UP_CLOSE, hips: [0, 1.015, 0.05] } },
      { time: 3.21, pose: { hips: [0, 1.075, 0.07] } },
      { time: 3.3, pose: { hips: [0, 1.015, 0.05] } },
      { time: 3.56, pose: holding({ ...UP_CLOSE, hips: [0, 1.05, 0.08], shoulderL: [0.1, 0.05, 0], wristL: [0.09, 1.03, 0.2] }) },
      { time: 3.8, pose: UP_CLOSE },
      { time: 5, pose: UP_CLOSE },
    ]), SOON),
  },
  isBack: startingAt(createMove(GUARD, 1.5, [
    { time: SOON, pose: EASED },
    { time: 0.2, pose: EASED },
    // Up with his chin, not down.
    { time: 0.46, pose: { neckTurn: [-0.08, 0.12, -0.04], headTurn: [-0.3, 0.1, -0.08], face: [0, 0.1, 0.5] } },
    { time: 0.74, pose: EASED },
    { time: 0.9, pose: EASED },
  ]), SOON),
  looksAfter: stayingAt(createMove(GUARD, 5, [
    { time: 0.6, pose: GUARD },
    { time: 0.95, pose: STEPS },
    { time: 1.3, pose: WAITING },
    { time: 1.7, pose: WAITING },
    { time: 2.6, pose: { ...WAITING, ...AFTER_HIM } },
    { time: 4.4, pose: { ...WAITING, ...AFTER_HIM } },
  ]), 4.4),
  waits: startingAt(stayingAt(createMove(GUARD, 4.4, [
    { time: SOON, pose: { ...WAITING, ...AFTER_HIM } },
    { time: 0.3, pose: { ...WAITING, ...AFTER_HIM } },
    { time: 0.8, pose: { ...WAITING, ...WATCH } },
    { time: 1.4, pose: { ...WAITING, ...WATCH, headTurn: [0.26, 0.04, -0.1] } },
    { time: 1.9, pose: { ...WAITING, ...shakes(0) } },
    { time: 2.12, pose: shakes(-0.3) },
    { time: 2.36, pose: shakes(0.28) },
    { time: 2.6, pose: shakes(-0.24) },
    { time: 2.84, pose: shakes(0.1) },
    { time: 3.3, pose: { ...WAITING, ...AFTER_HIM } },
  ]), 3.3), SOON),
  seesHimBack: startingAt(createMove(GUARD, 3.2, [
    { time: SOON, pose: { ...WAITING, ...AFTER_HIM } },
    { time: 0.5, pose: { ...WAITING, ...AFTER_HIM } },
    { time: 1.6, pose: { ...WAITING, headTurn: [-0.08, 0.26, -0.06] } },
    { time: 2.25, pose: WAITING },
    { time: 2.70, pose: STEPS },
  ]), SOON),
};
