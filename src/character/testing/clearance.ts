import { Matrix4, Vector3 } from 'three';
import { taperedCapsule, type Vec3 } from '../../geometry/sdf';
import type { BodyPart } from '../body/body-part';
import type { Rig } from '../rig/rig';
import { BIND_JOINTS, type BodyBone } from '../rig/skeleton';

export type Part = Pick<BodyPart, 'bone' | 'from' | 'to' | 'fromRadius' | 'toRadius'>;

/** Where a point fixed to a bone in the bind pose is now. */
export const placed = (rig: Rig, bone: BodyBone, inBind: Vec3) => new Vector3(...inBind).applyMatrix4(fromBind(rig, bone));

/** From any of some points to the nearest of his parts, as the rig has him; negative when one is inside. */
export function leastDistance(rig: Rig, points: readonly Vector3[], parts: readonly Part[]): number {
  return Math.min(...parts.map(({ bone, from, to, fromRadius, toRadius }) => {
    const toBind = fromBind(rig, bone).invert();
    return Math.min(...points.map((point) => {
      const { x, y, z } = point.clone().applyMatrix4(toBind);
      return taperedCapsule(x, y, z, ...from, ...to, fromRadius, toRadius);
    }));
  }));
}

/** Moves a point fixed to a bone from where it was in the bind pose to where the bone is now. */
function fromBind(rig: Rig, bone: BodyBone): Matrix4 {
  return rig.placement(bone).multiply(new Matrix4().makeTranslation(new Vector3(...BIND_JOINTS[bone]).negate()));
}
