import type { Mesh } from 'three';
import type { Parts } from '../build/parts';
import { BASE_DRAPE, JACKET_DRAPES, TROUSER_DRAPES } from '../motion/drape-poses';
import type { Pose } from '../rig/pose';
import { PoseProximity } from '../rig/pose-proximity';
import type { Rig } from '../rig/rig';
import type { BodyBone } from '../rig/skeleton';
import type { SkinnedPart } from '../skinned-part';

/** A garment with every way it was draped, and the joints that decide between them. */
interface DrapedGarment {
  part: SkinnedPart;
  poses: readonly Pose[];
  movedBy: readonly BodyBone[];
}

/** Puts the batches the workers draped back together, in the order the poses are listed in. */
export function garmentsOf(parts: Parts): DrapedGarment[] {
  return [
    {
      part: { ...parts.jacket, morphs: [...parts.jacketReaching, ...parts.jacketSwinging, ...parts.jacketLow, ...parts.jacketDrawing, ...parts.jacketLowCoil, ...parts.jacketLowPunches, ...parts.jacketFromAbove, ...parts.jacketOpenArms] },
      poses: Object.values(JACKET_DRAPES).flat(),
      movedBy: ['spine', 'belly', 'chest', 'clavicleL', 'clavicleR', 'upperArmL', 'upperArmR', 'forearmL', 'forearmR'],
    },
    {
      part: { ...parts.trousers, morphs: [...parts.trousersLunging, ...parts.trousersLow, ...parts.trousersLeaping] },
      poses: Object.values(TROUSER_DRAPES).flat(),
      movedBy: ['spine', 'thighL', 'thighR', 'shinL', 'shinR'],
    },
  ];
}

/** Keeps a garment hanging the way it does in whichever draped poses his body is nearest. */
export class DrapeBlend {
  private readonly proximity: PoseProximity;

  constructor(private readonly mesh: Mesh, { poses, movedBy }: DrapedGarment, rig: Rig) {
    this.proximity = new PoseProximity([BASE_DRAPE, ...poses], movedBy, rig);
  }

  update(): void {
    this.proximity.weights().slice(1).forEach((weight, i) => (this.mesh.morphTargetInfluences![i] = weight));
  }
}
