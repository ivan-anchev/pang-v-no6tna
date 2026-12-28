import { Bone, Vector3 } from 'three';
import type { Vec3 } from '../../geometry/sdf';

/**
 * Character space is in metres: the figure stands on y = 0 facing +z, with his left at +x.
 * Every body bone has an identity rotation in the bind pose (an A-pose with closed hands).
 */
const BODY_BONES = [
  ['hips', null, [0, 1.0, 0]],
  ['spine', 'hips', [0, 1.1, -0.005]],
  ['belly', 'spine', [0, 1.22, -0.005]],
  ['paunch', 'belly', [0, 1.11, 0.11]],
  ['chest', 'belly', [0, 1.35, -0.01]],
  ['breast', 'chest', [0, 1.4, 0.1]],
  ['neck', 'chest', [0, 1.545, -0.012]],
  ['head', 'neck', [0, 1.655, 0.008]],
  ['clavicleL', 'chest', [0.03, 1.5, 0.02]],
  ['upperArmL', 'clavicleL', [0.198, 1.455, -0.012]],
  ['forearmL', 'upperArmL', [0.391, 1.225, -0.012]],
  ['wristTwistL', 'forearmL', [0.475, 1.125, -0.012]],
  ['handL', 'wristTwistL', [0.562, 1.021, -0.012]],
  ['clavicleR', 'chest', [-0.03, 1.5, 0.02]],
  ['upperArmR', 'clavicleR', [-0.198, 1.455, -0.012]],
  ['forearmR', 'upperArmR', [-0.391, 1.225, -0.012]],
  ['wristTwistR', 'forearmR', [-0.475, 1.125, -0.012]],
  ['handR', 'wristTwistR', [-0.562, 1.021, -0.012]],
  ['thighL', 'hips', [0.095, 0.96, 0]],
  ['shinL', 'thighL', [0.142, 0.52, 0.005]],
  ['footL', 'shinL', [0.185, 0.095, -0.03]],
  ['toesL', 'footL', [0.185, 0.03, 0.11]],
  ['thighR', 'hips', [-0.095, 0.96, 0]],
  ['shinR', 'thighR', [-0.142, 0.52, 0.005]],
  ['footR', 'shinR', [-0.185, 0.095, -0.03]],
  ['toesR', 'footR', [-0.185, 0.03, 0.11]],
] as const satisfies readonly (readonly [string, string | null, Vec3])[];

/** Bones that carry no joint but something soft, which lags behind the bone it is on. */
export const SOFT_BONES = ['paunch', 'breast'] as const satisfies readonly BodyBone[];
export type SoftBone = (typeof SOFT_BONES)[number];

export type Side = 'L' | 'R';
export const SIDES = ['L', 'R'] as const;
export const FINGERS = ['thumb', 'index', 'middle', 'ring', 'little'] as const;
export type Finger = (typeof FINGERS)[number];
export const PHALANGES = [1, 2, 3] as const;
type FingerBone = `${Finger}${(typeof PHALANGES)[number]}${Side}`;

export type BodyBone = (typeof BODY_BONES)[number][0];
export type BoneName = BodyBone | FingerBone;

/** Knuckle, two finger joints and the fingertip, per finger. */
export type FingerPoints = Record<Finger, readonly [Vec3, Vec3, Vec3, Vec3]>;

/** What each of those hangs from: his hips hang from nothing. */
export const PARENT_OF: Readonly<Record<BodyBone, BodyBone | null>> = Object.fromEntries(BODY_BONES.map(([name, parent]) => [name, parent])) as Record<BodyBone, BodyBone | null>;

export const BIND_JOINTS = Object.fromEntries(BODY_BONES.map(([name, , joint]) => [name, joint])) as Record<BodyBone, Vec3>;

export const BONE_NAMES: readonly BoneName[] = [
  ...BODY_BONES.map(([name]) => name),
  ...SIDES.flatMap((side) => FINGERS.flatMap((finger) => PHALANGES.map((n): FingerBone => `${finger}${n}${side}`))),
];

export const BONE_INDEX = Object.fromEntries(BONE_NAMES.map((name, index) => [name, index])) as Record<BoneName, number>;

export type BoneMap = Record<BoneName, Bone>;

/** Fingers are placed as they are in the closed hand, in character space. */
export function createBones(fingers: Record<Side, FingerPoints>): BoneMap {
  const bones = Object.fromEntries(BONE_NAMES.map((name) => [name, new Bone()])) as BoneMap;
  for (const name of BONE_NAMES) bones[name].name = name;
  for (const [name, parent, joint] of BODY_BONES) attach(bones, name, parent, joint, parent && BIND_JOINTS[parent]);
  for (const side of SIDES)
    for (const finger of FINGERS) {
      const joints = fingers[side][finger];
      attach(bones, `${finger}1${side}`, `hand${side}`, joints[0], BIND_JOINTS[`hand${side}`]);
      attach(bones, `${finger}2${side}`, `${finger}1${side}`, joints[1], joints[0]);
      attach(bones, `${finger}3${side}`, `${finger}2${side}`, joints[2], joints[1]);
    }
  return bones;
}

function attach(bones: BoneMap, name: BoneName, parent: BoneName | null, joint: Vec3, parentJoint: Vec3 | null): void {
  const bone = bones[name];
  bone.position.set(...joint);
  if (parent === null || parentJoint === null) return;
  bone.position.sub(new Vector3(...parentJoint));
  bones[parent].add(bone);
}

/** Frame of the closed hand in the bind pose: towards the knuckles, towards the back of the hand, towards the thumb. */
export interface HandFrame {
  out: Vector3;
  back: Vector3;
  thumb: Vector3;
}

export function bindHandFrame(side: Side): HandFrame {
  const out = new Vector3(...BIND_JOINTS[`hand${side}`]).sub(new Vector3(...BIND_JOINTS[`forearm${side}`])).normalize();
  const thumb = new Vector3(0, 0, 1);
  const back = side === 'L' ? new Vector3().crossVectors(thumb, out) : new Vector3().crossVectors(out, thumb);
  return { out, back, thumb };
}
