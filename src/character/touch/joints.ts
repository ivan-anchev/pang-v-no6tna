import { Matrix4, Quaternion, Vector3 } from 'three';
import { BIND_JOINTS, PARENT_OF, type BodyBone } from '../rig/skeleton';

/* A man's joints one by one: what each hangs from, which way and how far it goes, and how it is turned. */

/** How readily each joint gives, next to the others, and how far it may be turned out of the pose at the most, in radians. */
export const GIVES: Partial<Record<BodyBone, { by: number; most: number }>> = {
  hips: { by: 0.05, most: 0.45 }, spine: { by: 0.06, most: 0.25 }, belly: { by: 0.06, most: 0.25 }, chest: { by: 0.06, most: 0.25 }, neck: { by: 0.5, most: 0.55 }, head: { by: 0.25, most: 0.45 },
  clavicleL: { by: 0.05, most: 0.25 }, clavicleR: { by: 0.05, most: 0.25 }, upperArmL: { by: 1, most: 1.7 }, upperArmR: { by: 1, most: 1.7 }, handL: { by: 0.2, most: 0.5 }, handR: { by: 0.2, most: 0.5 },
  thighL: { by: 1, most: 1.4 }, thighR: { by: 1, most: 1.4 }, footL: { by: 0.2, most: 0.5 }, footR: { by: 0.2, most: 0.5 },
};

/** The joints that only bend: how readily, and between which angles, in radians. */
export const BENDS: Partial<Record<BodyBone, { by: number; least: number; most: number }>> = {
  forearmL: { by: 1.5, least: 0.09, most: 2.5 }, forearmR: { by: 1.5, least: 0.09, most: 2.5 }, shinL: { by: 1.5, least: 0.05, most: 2.45 }, shinR: { by: 1.5, least: 0.05, most: 2.45 },
};
/** Which way the lower half of an arm and of a leg goes as it bends, in the bind pose. */
const FOLDS = { forearm: new Vector3(0, 0, 1), shin: new Vector3(0, 0, -1) };

export const IN_HIS_TRUNK = /^(hips|spine|belly|chest|clavicle)/;

/** Where his head and each of his limbs hang on that. */
export const BEGINS_A_LIMB = /^(neck|upperArm|thigh)/;

/** Every bone that carries something hard, each after what it hangs from. */
const BONES = (Object.keys(PARENT_OF) as BodyBone[]).filter((bone) => bone !== 'paunch' && bone !== 'breast');
/** What is soft goes with the bone it is on. */
export const carrierOf = (bone: BodyBone): BodyBone => (bone === 'paunch' ? 'belly' : bone === 'breast' ? 'chest' : bone);

/** A joint as it is now. */
export interface Joint {
  bone: BodyBone;
  hangsFrom: Joint | null;
  /** From there, in the bind pose, as big as he is. */
  offset: Vector3;
  /** How the pose has it turned against that, and how much further it is turned here. */
  posed: Quaternion;
  turned: Quaternion;
  /** About what it bends, if it only does that, how far the pose has it bent, and how much further it is here. */
  hinge: { axis: Vector3; posed: number; more: number } | null;
  /** Where it is on the stage, and how it is turned there. */
  at: Vector3;
  faces: Quaternion;
}

/** All of a man's joints, each after what it hangs from, for a man that much taller than the bind pose. */
export function jointsOf(stature: number): ReadonlyMap<BodyBone, Joint> {
  const joints = new Map<BodyBone, Joint>();
  for (const bone of BONES) {
    const parent = PARENT_OF[bone];
    const offset = new Vector3(...BIND_JOINTS[bone]);
    if (parent) offset.sub(new Vector3(...BIND_JOINTS[parent])).multiplyScalar(stature);
    joints.set(bone, { bone, hangsFrom: parent ? joints.get(parent)! : null, offset, posed: new Quaternion(), turned: new Quaternion(), hinge: BENDS[bone] ? { axis: hingeOf(bone), posed: 0, more: 0 } : null, at: new Vector3(), faces: new Quaternion() });
  }
  return joints;
}

/** How far something is turned about a line, in radians. */
export const angleAbout = ({ x, y, z, w }: Quaternion, axis: Vector3): number => 2 * Math.atan2(new Vector3(x, y, z).dot(axis), w);

/** How a joint is turned now, whatever has it so: against what it hangs from, or on the stage for his hips and where a limb begins. */
export const facingOf = ({ bone, hangsFrom, faces }: Joint): Quaternion => (hangsFrom && !BEGINS_A_LIMB.test(bone) ? hangsFrom.faces.clone().invert().multiply(faces) : faces.clone());

/** Whether a joint isn't bent as far as it goes already. */
export function canBend({ bone, hinge }: Joint, more: number, least: number): boolean {
  const { most } = BENDS[bone]!;
  const bent = hinge!.posed + hinge!.more;
  return more > 0 ? bent < most - 1e-3 : bent > least + 1e-3;
}

/** Whether a joint isn't turned that way already by `share` of as far as it goes. */
export function canTurn({ bone, turned, faces }: Joint, by: Vector3, share: number): boolean {
  const most = (GIVES[bone]?.most ?? 0) * share;
  if (turned.angleTo(IDENTITY) < most - 1e-3) return true;
  const out = new Vector3(turned.x, turned.y, turned.z).multiplyScalar(Math.sign(turned.w)).applyQuaternion(faces);
  return out.dot(by) < 0;
}

/** The line a lower arm or a shin turns about: the rig folds them about the same one. */
export function hingeOf(bone: BodyBone): Vector3 {
  const upper = PARENT_OF[bone]!;
  const down = new Vector3(...BIND_JOINTS[bone]).sub(new Vector3(...BIND_JOINTS[upper])).normalize();
  return down.cross(bone.startsWith('shin') ? FOLDS.shin : FOLDS.forearm).normalize();
}

/** Turns something that points one way, with its hinge along one line, to point another, with its hinge along another. */
export function turnTo(faces: Quaternion, pointed: Vector3, hinge: Vector3, points: Vector3, across: Vector3): void {
  faces.premultiply(frameOf(points, across).multiply(frameOf(pointed, hinge).invert()));
}

function frameOf(points: Vector3, hinge: Vector3): Quaternion {
  const ahead = points.clone().normalize();
  const across = hinge.clone().addScaledVector(ahead, -hinge.dot(ahead)).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(ahead, across, new Vector3().crossVectors(ahead, across)));
}

export const IDENTITY = new Quaternion();
