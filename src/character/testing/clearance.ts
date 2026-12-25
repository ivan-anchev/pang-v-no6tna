import { Vector3 } from 'three';
import { taperedCapsule, type Vec3 } from '../../geometry/sdf';
import type { BodyPart } from '../body/body-part';
import type { Rig } from '../rig/rig';
import type { BodyBone } from '../rig/skeleton';

/** Where a point fixed to a bone in the bind pose is now. */
export const placed = (rig: Rig, bone: BodyBone, inBind: Vec3) => new Vector3(...inBind).applyMatrix4(rig.carriedBy(bone));

/** From any of some points to the nearest of his parts, as the rig has him; negative when one is inside. */
export function leastDistance(rig: Rig, points: readonly Vector3[], parts: readonly BodyPart[]): number {
  return Math.min(...parts.map(({ bone, from, to, fromRadius, toRadius }) => {
    const toBind = rig.carriedBy(bone).invert();
    return Math.min(...points.map((point) => {
      const { x, y, z } = point.clone().applyMatrix4(toBind);
      return taperedCapsule(x, y, z, ...from, ...to, fromRadius, toRadius);
    }));
  }));
}
