import { Group } from 'three';
import type { Vec3 } from '../../geometry/sdf';
import { BIND_JOINTS, type BodyBone } from '../rig/skeleton';

/** Head space is in centimetres, facing +z, with its origin between the ears at eye level. Here it is in the bind pose. */
export const HEAD_ORIGIN: Vec3 = [0, 1.742, 0.022];
export const CENTIMETRE = 0.01;

/** A group whose children are in head space, to hang on a bone that has no bind rotation. */
export function inHeadSpace(bone: BodyBone): Group {
  const group = new Group();
  const joint = BIND_JOINTS[bone];
  group.position.set(HEAD_ORIGIN[0] - joint[0], HEAD_ORIGIN[1] - joint[1], HEAD_ORIGIN[2] - joint[2]);
  group.scale.setScalar(CENTIMETRE);
  return group;
}
