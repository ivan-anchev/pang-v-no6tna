import { Euler, Quaternion, Vector3 } from 'three';
import { flungLegs, type FlungLeg } from '../../character/motion/fall';
import { courseThrough, createMove, type Key, type Move } from '../../character/motion/track';
import { freeArmAt } from '../../character/rig/loose-arms';
import { combinePoses, type Pose } from '../../character/rig/pose';
import type { Side } from '../../character/rig/skeleton';
import type { Vec3 } from '../../geometry/sdf';
import { add } from '../../geometry/vec';
import { GUARD } from '../xiao-pang/motion/guard';
import { HANGING } from '../xiao-pang/motion/moves/falls';
import { curve, flinging, gone } from './course';

/*
 * Xiao Pang after he has been swung round and thrown: he lies there with everything flung out, rolls over onto his right side, gets a
 * hand on the floor and a knee under him, and heaves himself up over them. Times are in seconds from when he has bounced.
 */

/** How his legs lie on the floor, well apart, and how far each has fallen outwards: one knee is bent. */
export const SPRAWLED: Record<Side, FlungLeg> = { L: [0.05, 0.21, 0.3], R: [0.42, 0.97, 0.3] };
export const FALLEN_OUT: Record<Side, number> = { L: 0.4, R: 1 };
/** Either arm beside him on the floor, as the joints of his right. */
export const FLUNG_OUT = { shoulderR: [0, 0, 0], upperArmR: [-0.2, -0.45, 0.5], forearmR: [0.45, 0.5, 0], handR: [0.1, 0, 0] } satisfies Partial<Pose>;

/** The other one, which has come down closer to him and bent. */
const BESIDE_HIM = { ...FLUNG_OUT, upperArmR: [-0.15, -0.8, 0.5], forearmR: [0.85, 0.5, 0] } satisfies Partial<Pose>;

/** How far behind the place where he will stand his hips lie, and how high they are, and were as his seat hit the floor, in metres. */
export const LIES = { behind: 0.6, high: 0.184, seated: 0.2 };
/** By when he is as he will stay if that beat him: he moves on from it at once if not. */
export const LIES_STILL = 0.14;

/** How far he is tipped back as he lies there. Any further than straight up and his hips would be written as turned the other way round. */
export const ON_HIS_BACK = -1.55;
/** How far he is tipped back, and how far he has rolled over about the length of him: to his right, which is the way he turns to the other man once he is up. */
const tips = curve([0, ON_HIS_BACK], [LIES_STILL, ON_HIS_BACK], [0.32, -1.28], [0.46, -0.7], [0.6, -0.08], [0.74, 0.22], [0.9, 0.2], [1.04, GUARD.hipsTurn[0]]);
const rolls = curve([0, 0], [LIES_STILL, 0.06], [0.32, -0.75], [0.46, -0.95], [0.62, -0.75], [0.8, -0.5], [1.04, GUARD.hipsTurn[1]]);
/** Tipped back so far, and rolled over in that, as a pose has it. */
export function rolledOver(tipped: number, rolled: number): Vec3 {
  const { x, y, z } = new Euler().setFromQuaternion(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), tipped).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), rolled)), 'YXZ');
  return [x, y, z];
}

/** Where his right palm is on the floor, and how much of his weight is on it. */
const PALM: Vec3 = [-0.44, 0.075, -0.6];
const propped = (time: number) => gone(time, LIES_STILL, 0.28) * (1 - gone(time, 0.62, 0.78));

/** Until he stands in his guard again, `travel` metres further on. If he lies `further` behind that than usual he steps forward from there. */
export function heavilyUp(lasts: number, travel: number, further: number): Move {
  const at = (x: number, y: number, z: number): Vec3 => [x, y, travel + z];
  const { footL: [lx, , lz], footR: [rx, , rz], footTurnL, footTurnR } = GUARD;
  const flat = { hips: at(0, LIES.high, -LIES.behind), hipsTurn: rolledOver(ON_HIS_BACK, 0) } satisfies Partial<Pose>;
  const sprawled = flungLegs(flat, SPRAWLED, undefined, FALLEN_OUT);
  const keys: readonly Key[] = [
    // His weight gets there after his back: belly and chest give under it, and come up again.
    { time: 0.05, pose: { hips: at(0, LIES.high - 0.012, -LIES.behind), torsoTurn: [-0.16, 0, 0], neckTurn: [-0.1, 0.18, 0.05], headTurn: [-0.1, 0.16, 0], mouth: [0, 1, 0.3] } },
    { time: 0.095, pose: { hips: at(0, LIES.high + 0.002, -LIES.behind), torsoTurn: [-0.07, 0, 0] } },
    { time: LIES_STILL, pose: { ...sprawled, hips: flat.hips, torsoTurn: [-0.1, 0, 0], neckTurn: [-0.1, 0.24, 0.06], headTurn: [-0.08, 0.2, 0], face: [0.8, 0.9, 0], mouth: [0, 0.6, 0], kick: [1, 1, 1] } },
    // Chin on his chest, and over onto his side, one knee drawn up.
    { time: 0.32, pose: { hips: at(-0.06, 0.2, -0.57), torsoTurn: [0.3, -0.22, -0.05], neckTurn: [0.3, -0.05, 0], headTurn: [0.15, -0.1, 0], footL: at(lx + 0.02, 0.09, 0.2), footTurnL: [0.1, -0.1, 0.1], footR: at(-0.2, 0.12, 0.1), footTurnR: [0.5, -0.7, -0.9], face: [1.2, 0.5, 0] } },
    // The hand goes down beside him, and takes his weight.
    { time: 0.46, pose: { hips: at(-0.07, 0.235, -0.5), torsoTurn: [0.46, -0.2, -0.1], neckTurn: [0.18, 0.3, 0], headTurn: [0, 0.24, 0], footL: at(lx, 0, lz), footTurnL, footR: at(-0.14, 0.09, -0.1), footTurnR: [0.3, -0.9, -1.6], kick: [0, 0.6, 1], face: [1.4, 0.3, 0] } },
    // Over that knee, and up on it: the foot goes past under him once there's room for it.
    { time: 0.56, pose: { footR: at(-0.14, 0.03, -0.24), footTurnR: [0.35, -0.7, -1.3], kick: [0, 0.2, 1] } },
    { time: 0.62, pose: { hips: at(-0.06, 0.42, -0.28), torsoTurn: [0.62, -0.1, -0.1], neckTurn: [0.06, 0.4, 0], headTurn: [-0.2, 0.26, 0], footR: at(-0.15, 0.03, -0.42), footTurnR: [0.8, -0.55, -0.9], kick: [0, 0, 1], face: [1.4, 0.2, 0] } },
    { time: 0.75, pose: { hips: at(-0.02, 0.54, -0.11), torsoTurn: [0.6, -0.1, -0.02], neckTurn: [0.1, 0.36, 0], headTurn: [-0.3, 0.26, 0], footR: at(-0.18, 0.05, -0.52), footTurnR: [1.2, -0.5, 0], kick: [0, 0, 0.6], openR: [0.9, 1, 0] } },
    { time: 0.9, pose: { hips: at(0.02, 0.77, -0.02), torsoTurn: [0.55, -0.15, -0.02], headTurn: [-0.36, 0.26, 0], footR: at(rx, 0.05, (rz - 0.52) / 2), footTurnR: [0.5, -0.65, 0], kick: [0, 0, 0.15], face: [0.9, 0.1, 0] } },
    { time: 0.98, pose: { footR: at(rx, 0, rz), footTurnR, kick: [0, 0, 0] } },
  ];
  const lies: Pose = { ...GUARD, ...flat, ...sprawled, ...HANGING, ...FLUNG_OUT, torsoTurn: [-0.09, 0, 0], neckTurn: [0.16, 0, 0], headTurn: [0.12, 0, 0], openR: [0.9, 1, 0], kick: [1, 1, 1], face: [1.4, 1, 0], mouth: [0, 1, 0.3] };
  const move = createMove(GUARD, lasts, keys, travel, {}, lies);
  const arm = courseThrough([[0, FLUNG_OUT.upperArmR], [0.2, FLUNG_OUT.upperArmR], [0.4, [0.5, -0.8, 0.8]], [lasts, GUARD.upperArmR]]);
  return { duration: lasts, travel, sample: (time) => {
    const pose: Pose = { ...move.sample(time), hipsTurn: rolledOver(tips(time), rolls(time)), upperArmR: arm(time) };
    return steppingUp(withLeftHand(onHisPalm(pose, add(PALM, [0, 0, travel]), propped(time)), time), time, further);
  } };
}

/** All of him that much further back until he has a knee under him. Then the rest of him goes forward over it, and one foot after the other. */
function steppingUp(pose: Pose, time: number, further: number): Pose {
  if (further === 0) return pose;
  const behind = (from: number, to: number): Vec3 => [0, 0, -further * (1 - gone(time, from, to))];
  const lifted = (from: number, to: number): Vec3 => [0, STEPS_HIGH * Math.sin(Math.PI * gone(time, from, to)), 0];
  return {
    ...pose, hips: add(pose.hips, behind(0.6, 1)), wristL: add(pose.wristL, behind(0.6, 1)),
    footL: add(add(pose.footL, behind(0.7, 0.86)), lifted(0.7, 0.86)), footR: add(pose.footR, behind(0.84, 1)),
  };
}
const STEPS_HIGH = 0.06;

/** `pose` with his right palm flat on the floor there, `share` of the way from 0 to 1. */
function onHisPalm(pose: Pose, palm: Vec3, share: number): Pose {
  if (share === 0) return pose;
  const reaches = { ...pose, ...freeArmAt(pose, { shoulder: [0.1, 0, 0], wrist: palm, elbow: [-0.5, 0, -0.8], back: [0.2, 0.2, 1] }), handR: [1.1, 0, 0] as Vec3 };
  return combinePoses([pose, reaches], (a, b) => a + (b - a) * share);
}

/** The hand he guards with comes in off the floor to his belly, and from there to his guard. */
function withLeftHand(pose: Pose, time: number): Pose {
  return flinging(pose, GUARD, [0.02 * (1 - gone(time, 0.7, 1)), -0.12 * (1 - gone(time, 0.6, 1)), 0], BESIDE_HIM, 1 - gone(time, LIES_STILL, 0.4));
}
