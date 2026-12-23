import type { Quaternion } from 'three';
import type { Pose } from './pose';
import type { Rig } from './rig';
import type { BodyBone } from './skeleton';

/** Joints whose bend changes how clothes hang. */
const TELLING_BONES: readonly BodyBone[] = [
  'spine', 'belly', 'chest', 'clavicleL', 'clavicleR', 'upperArmL', 'upperArmR', 'forearmL', 'forearmR',
  'thighL', 'thighR', 'shinL', 'shinR',
];

/** Says how close the rig is to each of a few reference poses, as weights that add up to one. */
export class PoseProximity {
  private readonly references: Quaternion[][];

  constructor(poses: readonly Pose[], private readonly rig: Rig) {
    this.references = poses.map((pose) => {
      rig.apply(pose);
      return this.bend();
    });
  }

  weights(): number[] {
    const now = this.bend();
    const closeness = this.references.map((reference) => {
      const distance = reference.reduce((sum, joint, i) => sum + joint.angleTo(now[i]!) ** 2, 0);
      return 1 / (distance + 0.002) ** 1.5;
    });
    const total = closeness.reduce((sum, value) => sum + value, 0);
    return closeness.map((value) => value / total);
  }

  private bend(): Quaternion[] {
    return TELLING_BONES.map((name) => this.rig.bones[name].quaternion.clone());
  }
}
