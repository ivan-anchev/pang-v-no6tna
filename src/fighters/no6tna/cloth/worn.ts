import type { WornGarment } from '../../../character/cloth/worn-garment';
import { carry } from '../motion/carriage';
import type { Parts } from '../parts';
import { BASE_DRAPE, LEG_DRAPES, TOP_DRAPES } from './drape-poses';

/** Puts the drapes back together, in the order their poses are listed in. */
export function wornGarments(parts: Parts): WornGarment[] {
  const { reaching, swinging, low, jumping, landing, drawing, lowCoil, lowPunches, fromAbove, openArms, comingDown } = TOP_DRAPES;
  return [
    {
      garment: parts.shirt,
      drapes: [
        ...parts.shirtAtRest, ...parts.shirtReaching, ...parts.shirtSwinging, ...parts.shirtLow, ...parts.shirtJumping, ...parts.shirtLanding,
        ...parts.shirtDrawing, ...parts.shirtLowCoil, ...parts.shirtLowPunches, ...parts.shirtFromAbove, ...parts.shirtOpenArms, ...parts.shirtComingDown,
      ],
      poses: [BASE_DRAPE, ...reaching, ...swinging, ...low, ...jumping, ...landing, ...drawing, ...lowCoil, ...lowPunches, ...fromAbove, ...openArms, ...comingDown].map(carry),
      movedBy: ['spine', 'belly', 'chest', 'clavicleL', 'clavicleR', 'upperArmL', 'upperArmR'],
    },
    {
      garment: parts.shorts,
      drapes: [...parts.shortsAtRest, ...parts.shortsLunging, ...parts.shortsLow, ...parts.shortsLeaping],
      poses: [BASE_DRAPE, ...LEG_DRAPES.lunging, ...LEG_DRAPES.low, ...LEG_DRAPES.leaping].map(carry),
      movedBy: ['spine', 'thighL', 'thighR', 'shinL', 'shinR'],
    },
  ];
}
