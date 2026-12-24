import type { Parts } from '../build/parts';
import { BASE_DRAPE, JACKET_DRAPES, TROUSER_DRAPES } from '../motion/drape-poses';
import type { Garment } from '../outfit/garment';
import type { Pose } from '../rig/pose';
import type { BodyBone } from '../rig/skeleton';

/** A garment with every way it was draped, and the joints that decide between them. */
export interface WornGarment {
  garment: Garment;
  /** How it hangs in each of `poses`, in the same order. */
  drapes: readonly Float32Array[];
  poses: readonly Pose[];
  movedBy: readonly BodyBone[];
}

/** Puts the drapes that were made in batches back together, in the order their poses are listed in. */
export function wornGarments(parts: Parts): WornGarment[] {
  return [
    {
      garment: parts.jacket,
      drapes: [
        ...parts.jacketAtRest, ...parts.jacketReaching, ...parts.jacketSwinging, ...parts.jacketLow, ...parts.jacketWalking,
        ...parts.jacketJumping, ...parts.jacketLanding, ...parts.jacketDrawing, ...parts.jacketRaising, ...parts.jacketLowering,
        ...parts.jacketRecoiling, ...parts.jacketRecovering, ...parts.jacketLowCoil, ...parts.jacketLowPunches, ...parts.jacketFromAbove,
        ...parts.jacketOpenArms,
      ],
      poses: [BASE_DRAPE, ...Object.values(JACKET_DRAPES).flat()],
      movedBy: ['spine', 'belly', 'chest', 'clavicleL', 'clavicleR', 'upperArmL', 'upperArmR', 'forearmL', 'forearmR'],
    },
    {
      garment: parts.trousers,
      drapes: [...parts.trousersAtRest, ...parts.trousersLunging, ...parts.trousersLow, ...parts.trousersLeaping],
      poses: [BASE_DRAPE, ...Object.values(TROUSER_DRAPES).flat()],
      movedBy: ['spine', 'thighL', 'thighR', 'shinL', 'shinR'],
    },
  ];
}
