import { Vector3 } from 'three';
import type { Vec3 } from '../../../../geometry/sdf';
import { leastDistance, placed } from '../../../../character/testing/clearance';
import { BODY } from '../../body/build';
import { SKULL } from '../../head-seat';
import { createCharacterRig } from '../../rig';
import { handToCharacter } from '../../../../character/hands/placement';
import { GRIPPED_BOX } from '../../../../character/hands/sculpt';
import { STICK_END } from '../../props/iqos';
import { asWritten, type Pose } from '../../../../character/rig/pose';
import { BIND_JOINTS, type BodyBone } from '../../../../character/rig/skeleton';

/** Distances between him and what he holds, for tests. */
const rig = createCharacterRig();

/** His bare body without the arm that holds it, and with his head. */
const ALL_BUT_THE_ARM = BODY.filter(({ bone }) => /^(spine|belly|chest|upperArmR|forearmR|wristTwistR|thigh)/.test(bone));
const WITH_HEAD = [...ALL_BUT_THE_ARM, SKULL];

/** Least distance between the device with its stick and his bare body, leaving out the arm that holds it. */
export function deviceClearance(pose: Pose, { withHead = true } = {}): number {
  rig.apply(asWritten(pose));
  const alongDevice = [-6, -3, 0, 3, 6, 8.5].map((c) => {
    const [a, b, centre] = GRIPPED_BOX.centre;
    return at('handL', handToCharacter('L', [a + c * Math.sin(GRIPPED_BOX.tilt), b, centre + c * Math.cos(GRIPPED_BOX.tilt)]));
  });
  return leastDistance(rig, alongDevice, withHead ? WITH_HEAD : ALL_BUT_THE_ARM);
}

/** Least distance from the middle of either thigh and shin to the front of his belly; negative when they are inside it. */
export function kneesToBelly(pose: Pose): number {
  rig.apply(asWritten(pose));
  const legs = (['L', 'R'] as const).flatMap((side) => {
    const [hip, knee] = [BIND_JOINTS[`thigh${side}`], BIND_JOINTS[`shin${side}`]].map((joint) => new Vector3(...joint)) as [Vector3, Vector3];
    return [0.55, 0.75, 1].map((share) => at(`thigh${side}`, hip.clone().lerp(knee, share).toArray()));
  });
  return leastDistance(rig, legs, BODY.filter(({ bone }) => /^(belly|paunch|chest)/.test(bone)));
}

/** From the end of the stick to a point of his head given in the bind pose. */
export function stickEndTo(point: Vec3, pose: Pose): number {
  rig.apply(asWritten(pose));
  return at('handL', handToCharacter('L', STICK_END)).distanceTo(at('head', point));
}

const at = (bone: BodyBone, inBind: Vec3) => placed(rig, bone, inBind);
