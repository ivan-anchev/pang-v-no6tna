import { Vector3, type Quaternion } from 'three';
import type { Posture } from './pose';
import type { Rig } from './rig';
import type { BodyBone } from './skeleton';

/** How clearly the nearest pose wins. Lower, and poses close to his stance creep into it as he breathes. */
const SHARPNESS = 2.5;
/** Poses that count for less than this share of the nearest one don't count at all, which leaves a few to blend out of many. */
const FAINTEST = 0.01;
/** What he wears hangs from him the same way until he leans this much further one way than another, in radians. Past that, as when he lies on his back, it falls elsewhere. */
const HANGS_THE_SAME = 0.7;

/** How his joints are bent, and which way is down as his hips see it. */
interface Bend {
  joints: readonly Quaternion[];
  down: Vector3;
}

/** Says how close some of the rig's joints are to a few reference postures, as weights that add up to one. */
export class PoseProximity {
  private readonly references: Bend[];

  constructor(postures: readonly Posture[], private readonly joints: readonly BodyBone[], private readonly rig: Rig) {
    this.references = postures.map((posture) => {
      rig.apply(posture);
      return this.bend();
    });
  }

  weights(): number[] {
    const now = this.bend();
    const closeness = this.references.map((reference) => {
      const bent = reference.joints.reduce((sum, joint, i) => sum + joint.angleTo(now.joints[i]!) ** 2, 0);
      const leant = Math.max(0, reference.down.angleTo(now.down) - HANGS_THE_SAME) ** 2;
      return 1 / (bent + leant + 0.002) ** SHARPNESS;
    });
    const least = FAINTEST * Math.max(...closeness);
    const counting = closeness.map((value) => Math.max(0, value - least));
    const total = counting.reduce((sum, value) => sum + value, 0);
    return counting.map((value) => value / total);
  }

  private bend(): Bend {
    return {
      joints: this.joints.map((name) => this.rig.bones[name].quaternion.clone()),
      down: new Vector3(0, -1, 0).applyQuaternion(this.rig.root.quaternion.clone().invert()),
    };
  }
}
