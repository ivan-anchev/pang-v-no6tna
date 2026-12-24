import { Group } from 'three';
import type { Node } from 'three/webgpu';
import { vec3 } from 'three/tsl';
import type { Vec3 } from '../../geometry/sdf';
import { BIND_JOINTS, type BodyBone } from '../rig/skeleton';

/** Head space is in centimetres, facing +z, with its origin between the ears at eye level. Here it is in the bind pose. */
export const HEAD_ORIGIN: Vec3 = [0, 1.742, 0.022];
export const CENTIMETRE = 0.01;

/** Where his breath leaves his lips, and how far in between them a stick goes, in head space. */
export const LIPS: Vec3 = [0, -6.75, 10.9];
export const BETWEEN_HIS_LIPS: Vec3 = [0.1, -6.78, 10.1];

/** Moves a point from head space to the bind pose. */
export function headToCharacter([x, y, z]: Vec3): Vec3 {
  return [HEAD_ORIGIN[0] + x * CENTIMETRE, HEAD_ORIGIN[1] + y * CENTIMETRE, HEAD_ORIGIN[2] + z * CENTIMETRE];
}

/** The other way round, in a shader. */
export function characterToHead(at: Node<'vec3'>): Node<'vec3'> {
  return at.sub(vec3(...HEAD_ORIGIN)).div(CENTIMETRE);
}

/** A group whose children are in head space, to hang on a bone that has no bind rotation. */
export function inHeadSpace(bone: BodyBone): Group {
  const group = new Group();
  const joint = BIND_JOINTS[bone];
  group.position.set(HEAD_ORIGIN[0] - joint[0], HEAD_ORIGIN[1] - joint[1], HEAD_ORIGIN[2] - joint[2]);
  group.scale.setScalar(CENTIMETRE);
  return group;
}
