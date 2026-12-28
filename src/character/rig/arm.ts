import { MathUtils, Vector3 } from 'three';
import type { Vec3 } from '../../geometry/sdf';
import { softExcess } from './trunk';

/** Which way each part of the right arm points. */
export interface ArmDirections {
  upper: Vector3;
  lower: Vector3;
  /** Axis the elbow folds about. */
  hinge: Vector3;
  knuckles: Vector3;
  /** From the palm to the back of the hand. */
  back: Vector3;
}

/** The right arm's joints, named as in `Pose`. */
export interface ArmJoints {
  upperArmR: Vec3;
  forearmR: Vec3;
  handR: Vec3;
}

type Range = readonly [least: number, most: number];

/** How far a healthy arm goes at each joint, in radians. The elbow stops just short of dead straight, where it would pop. */
const LIMITS: Record<keyof ArmJoints, readonly [Range, Range, Range]> = {
  upperArmR: [[-0.7, 2.3], [-1.45, 0.75], [-1.2, 1.6]],
  forearmR: [[0.09, 2.5], [-1.4, 1.45], [0, 0]],
  handR: [[-0.9, 0.9], [-0.55, 0.4], [0, 0]],
};

/** Raise and forward swing of the shoulder blade per radian of the upper arm, and the angles at which it rests. */
const BLADE_RAISE = { share: 0.3, rest: -0.87 };
const BLADE_SWING = { share: 0.25, rest: 0.78 };

/** Turns joint angles into directions as seen from the chest, each part carrying on from the one before. One that `swings` goes as far as it is told, behind him too. */
export function pointArm(joints: ArmJoints, swings = false): ArmDirections {
  const within = swings ? (told: ArmJoints, joint: keyof ArmJoints) => told[joint] : withinLimits;
  const [sweep, lift, roll] = within(joints, 'upperArmR');
  const [bend, twist] = within({ ...joints, forearmR: notQuiteStraight(joints.forearmR) }, 'forearmR');
  const [extend, deviate] = within(joints, 'handR');

  const upper = new Vector3(-Math.cos(lift) * Math.cos(sweep), Math.sin(lift), Math.cos(lift) * Math.sin(sweep));
  const forward = new Vector3(Math.sin(sweep), 0, Math.cos(sweep));
  const above = new Vector3().crossVectors(upper, forward);
  const foldsTowards = between(forward, above, roll);
  const hinge = new Vector3().crossVectors(upper, foldsTowards);

  const lower = between(upper, foldsTowards, bend);
  const inside = new Vector3().crossVectors(hinge, lower);
  const thumb = between(inside, hinge, twist);
  const back = new Vector3().crossVectors(lower, thumb);
  const knuckles = lower.clone().addScaledVector(back, Math.tan(extend)).addScaledVector(thumb, Math.tan(deviate)).normalize();
  return { upper, lower, hinge, knuckles, back };
}

/** Raise and forward swing the shoulder blade adds of its own accord to carry the upper arm. */
export function bladeFollowing({ upperArmR: [sweep, lift] }: ArmJoints): [raise: number, forward: number] {
  return [
    BLADE_RAISE.share * (lift - BLADE_RAISE.rest),
    BLADE_SWING.share * (sweep - BLADE_SWING.rest) * Math.cos(lift),
  ];
}

/** Over how much an elbow comes to a stop before it is straight, in radians: moves on top of each other may ask for more than that. */
const STRAIGHTENS = 0.06;

function withinLimits(joints: ArmJoints, joint: keyof ArmJoints): Vec3 {
  const [a, b, c] = joints[joint];
  const [forA, forB, forC] = LIMITS[joint];
  return [MathUtils.clamp(a, ...forA), MathUtils.clamp(b, ...forB), MathUtils.clamp(c, ...forC)];
}

function notQuiteStraight([bend, twist, unused]: Vec3): Vec3 {
  const least = LIMITS.forearmR[0][0];
  return [least + softExcess(bend - least, STRAIGHTENS), twist, unused];
}

/** Turns from one direction towards another at right angles to it. */
function between(from: Vector3, towards: Vector3, angle: number): Vector3 {
  return from.clone().multiplyScalar(Math.cos(angle)).addScaledVector(towards, Math.sin(angle));
}
