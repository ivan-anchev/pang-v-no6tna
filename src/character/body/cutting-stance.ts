import { Quaternion, Vector3 } from 'three';
import type { Vec3 } from '../../geometry/sdf';
import { BIND_JOINTS, SIDES, type BodyBone, type BoneMap } from '../rig/skeleton';
import type { BodyPart } from './body-part';

/**
 * Jackets are cut for arms held half up, or there isn't enough cloth between hip and armpit to lift
 * them. This is how far above the bind pose the arms are held for that, in radians.
 */
const ARMS_RAISED = 0.45;
const FORWARDS = new Vector3(0, 0, 1);

const turnOf = (side: 'L' | 'R') => new Quaternion().setFromAxisAngle(FORWARDS, side === 'L' ? ARMS_RAISED : -ARMS_RAISED);

/** Puts a skeleton in its bind pose into the stance clothes are cut for. */
export function standForCutting(bones: BoneMap): void {
  for (const side of SIDES) bones[`upperArm${side}`].quaternion.copy(turnOf(side));
}

/** Where a joint or other point of an arm is in that stance. */
export function withArmRaised(point: Vec3, side: 'L' | 'R'): Vec3 {
  const shoulder = new Vector3(...BIND_JOINTS[`upperArm${side}`]);
  return new Vector3(...point).sub(shoulder).applyQuaternion(turnOf(side)).add(shoulder).toArray();
}

/** A body in that stance. */
export function inCuttingStance(body: readonly BodyPart[]): BodyPart[] {
  return body.map((part) => {
    const side = armSide(part.bone);
    return side ? { ...part, from: withArmRaised(part.from, side), to: withArmRaised(part.to, side) } : part;
  });
}

function armSide(bone: BodyBone): 'L' | 'R' | undefined {
  if (!/^(upperArm|forearm|wristTwist|hand)/.test(bone)) return undefined;
  return bone.endsWith('L') ? 'L' : 'R';
}
