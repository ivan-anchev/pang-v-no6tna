import { Group, Matrix4, Quaternion } from 'three';
import type { Node } from 'three/webgpu';
import { vec3 } from 'three/tsl';
import type { Vec3 } from '../../geometry/sdf';
import { BIND_JOINTS, type BodyBone } from '../rig/skeleton';

export const CENTIMETRE = 0.01;

/** How a head is turned, whatever its size. */
export const turnOfHead = (head: Matrix4): Quaternion => new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(head));

/** Head space is in centimetres, facing +z, with its origin between the ears at eye level. This says where one man's is in the bind pose. */
export class HeadSpace {
  /** How high and how far forward his head sits on his shoulders, in metres. */
  constructor(readonly origin: Vec3) {}

  /** Moves a point from head space to the bind pose. */
  toCharacter([x, y, z]: Vec3): Vec3 {
    return [this.origin[0] + x * CENTIMETRE, this.origin[1] + y * CENTIMETRE, this.origin[2] + z * CENTIMETRE];
  }

  /** The other way round, in a shader. */
  fromCharacter(at: Node<'vec3'>): Node<'vec3'> {
    return at.sub(vec3(...this.origin)).div(CENTIMETRE);
  }

  /** A group whose children are in head space, to hang on a bone that has no bind rotation. */
  groupOn(bone: BodyBone): Group {
    const group = new Group();
    const joint = BIND_JOINTS[bone];
    group.position.set(this.origin[0] - joint[0], this.origin[1] - joint[1], this.origin[2] - joint[2]);
    group.scale.setScalar(CENTIMETRE);
    return group;
  }
}
