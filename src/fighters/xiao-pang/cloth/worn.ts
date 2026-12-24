import type { WornGarment } from '../../../character/cloth/worn-garment';
import { asWritten } from '../../../character/rig/pose';
import type { Parts } from '../parts';
import { BASE_DRAPE, JACKET_DRAPES, TROUSER_DRAPES } from '../motion/drape-poses';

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
      postures: [BASE_DRAPE, ...Object.values(JACKET_DRAPES).flat()].map(asWritten),
      movedBy: ['spine', 'belly', 'chest', 'clavicleL', 'clavicleR', 'upperArmL', 'upperArmR', 'forearmL', 'forearmR'],
    },
    {
      garment: parts.trousers,
      drapes: [...parts.trousersAtRest, ...parts.trousersLunging, ...parts.trousersLow, ...parts.trousersLeaping],
      postures: [BASE_DRAPE, ...Object.values(TROUSER_DRAPES).flat()].map(asWritten),
      movedBy: ['spine', 'thighL', 'thighR', 'shinL', 'shinR'],
    },
  ];
}
