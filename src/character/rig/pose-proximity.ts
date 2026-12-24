import type { Quaternion } from 'three';
import type { Posture } from './pose';
import type { Rig } from './rig';
import type { BodyBone } from './skeleton';

/** How clearly the nearest pose wins. Lower, and poses close to his stance creep into it as he breathes. */
const SHARPNESS = 2.5;

/** Says how close some of the rig's joints are to a few reference postures, as weights that add up to one. */
export class PoseProximity {
  private readonly references: Quaternion[][];

  constructor(postures: readonly Posture[], private readonly joints: readonly BodyBone[], private readonly rig: Rig) {
    this.references = postures.map((posture) => {
      rig.apply(posture);
      return this.bend();
    });
  }

  weights(): number[] {
    const now = this.bend();
    const closeness = this.references.map((reference) => {
      const distance = reference.reduce((sum, joint, i) => sum + joint.angleTo(now[i]!) ** 2, 0);
      return 1 / (distance + 0.002) ** SHARPNESS;
    });
    const total = closeness.reduce((sum, value) => sum + value, 0);
    return closeness.map((value) => value / total);
  }

  private bend(): Quaternion[] {
    return this.joints.map((name) => this.rig.bones[name].quaternion.clone());
  }
}
