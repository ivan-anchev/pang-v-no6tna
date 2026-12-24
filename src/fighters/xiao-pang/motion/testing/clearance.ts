import { Matrix4, Vector3 } from 'three';
import { taperedCapsule, type Vec3 } from '../../../../geometry/sdf';
import { BODY } from '../../body/build';
import { createCharacterRig } from '../../rig';
import { handToCharacter } from '../../../../character/hands/placement';
import { GRIPPED_BOX } from '../../../../character/hands/sculpt';
import { STICK_END } from '../../props/iqos';
import type { Pose } from '../../../../character/rig/pose';
import { BIND_JOINTS, type BodyBone } from '../../../../character/rig/skeleton';

/** Distances between him and what he holds, for tests. */
const rig = createCharacterRig();
const HEAD = { bone: 'head' as const, from: [0, 1.7, 0.03] as Vec3, to: [0, 1.79, 0.01] as Vec3, fromRadius: 0.09, toRadius: 0.095 };
type Part = Pick<(typeof BODY)[number], 'bone' | 'from' | 'to' | 'fromRadius' | 'toRadius'>;

/** Least distance between the device with its stick and his bare body, leaving out the arm that holds it. */
export function deviceClearance(pose: Pose, { withHead = true } = {}): number {
  rig.apply(pose);
  const alongDevice = [-6, -3, 0, 3, 6, 8.5].map((c) => {
    const [a, b, centre] = GRIPPED_BOX.centre;
    return placed('handL', handToCharacter('L', [a + c * Math.sin(GRIPPED_BOX.tilt), b, centre + c * Math.cos(GRIPPED_BOX.tilt)]));
  });
  const obstacles = BODY.filter(({ bone }) => /^(spine|belly|chest|upperArmR|forearmR|wristTwistR|thigh)/.test(bone));
  return leastDistance(alongDevice, withHead ? [...obstacles, HEAD] : obstacles);
}

/** Least distance from the middle of either thigh and shin to the front of his belly; negative when they are inside it. */
export function kneesToBelly(pose: Pose): number {
  rig.apply(pose);
  const legs = (['L', 'R'] as const).flatMap((side) => {
    const [hip, knee] = [BIND_JOINTS[`thigh${side}`], BIND_JOINTS[`shin${side}`]].map((joint) => new Vector3(...joint)) as [Vector3, Vector3];
    return [0.55, 0.75, 1].map((share) => placed(`thigh${side}`, hip.clone().lerp(knee, share).toArray()));
  });
  return leastDistance(legs, BODY.filter(({ bone }) => /^(belly|paunch|chest)/.test(bone)));
}

/** From the end of the stick to a point of his head given in the bind pose. */
export function stickEndTo(point: Vec3, pose: Pose): number {
  rig.apply(pose);
  return placed('handL', handToCharacter('L', STICK_END)).distanceTo(placed('head', point));
}

function leastDistance(points: readonly Vector3[], parts: readonly Part[]): number {
  return Math.min(...parts.map(({ bone, from, to, fromRadius, toRadius }) => {
    const toBind = fromBind(bone).invert();
    return Math.min(...points.map((point) => {
      const { x, y, z } = point.clone().applyMatrix4(toBind);
      return taperedCapsule(x, y, z, ...from, ...to, fromRadius, toRadius);
    }));
  }));
}

const placed = (bone: BodyBone, inBind: Vec3) => new Vector3(...inBind).applyMatrix4(fromBind(bone));

/** Moves a point fixed to a bone from where it was in the bind pose to where the bone is now. */
function fromBind(bone: BodyBone): Matrix4 {
  return rig.placement(bone).multiply(new Matrix4().makeTranslation(new Vector3(...BIND_JOINTS[bone]).negate()));
}
