import { Quaternion, Vector3, type Matrix4 } from 'three';
import type { Node } from 'three/webgpu';
import type { Vec3 } from '../../geometry/sdf';
import { Soft, type Softness } from '../body/soft';
import type { Follower, Stance } from '../following';
import type { Carry } from '../materials/hair';
import { Moving } from '../materials/moved-from';
import { BONE_INDEX } from '../rig/skeleton';
import { CENTIMETRE, type HeadSpace } from './head-space';

export interface Swinging extends Softness {
  /** Its middle, in head space. */
  middle: Vec3;
}

/** Something soft on his head that swings and shakes when it moves, such as a bun or his cheeks. */
export class Swing implements Follower {
  /** How far it has swung, in the space he walks about in. */
  readonly offset = new Moving();
  private readonly inHeadSpace = new Moving();
  private readonly soft: Soft;
  private readonly middle: Vector3;

  constructor(space: HeadSpace, { middle, ...softness }: Swinging) {
    this.soft = new Soft(softness);
    this.middle = new Vector3(...space.toCharacter(middle));
  }

  /** Takes hair along: `share` says how freely a point goes with it, from 0 where it is held to 1. */
  carrying(share: (at: Node<'vec3'>, along: Node<'float'>) => Node<'float'>): Carry {
    return (at, along, frame) => at.add(this.inHeadSpace[frame].mul(share(at, along)));
  }

  settle(stance: Stance): void {
    this.soft.settle(this.rests(stance));
    // Twice, so that the frame before this one also shows him here.
    this.show(stance);
    this.show(stance);
  }

  advance(seconds: number, stance: Stance): void {
    this.soft.advance(seconds, this.rests(stance));
    this.show(stance);
  }

  private rests(stance: Stance): Vector3 {
    return this.middle.clone().applyMatrix4(headIn(stance));
  }

  private show(stance: Stance): void {
    const { swing } = this.soft;
    const upright = new Quaternion().setFromRotationMatrix(headIn(stance)).invert();
    this.offset.move(swing);
    this.inHeadSpace.move(swing.clone().applyQuaternion(upright).divideScalar(CENTIMETRE));
  }
}

const headIn = ({ matrices }: Stance): Matrix4 => matrices[BONE_INDEX.head]!;
