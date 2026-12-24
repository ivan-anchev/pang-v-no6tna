import type { WornGarment } from '../../../character/cloth/worn-garment';
// He is draped in the poses he moves through, which are Xiao Pang's until his own moves are made.
import { BASE_DRAPE, JACKET_DRAPES as TOP_DRAPES, TROUSER_DRAPES as LEG_DRAPES } from '../../xiao-pang/motion/drape-poses';
import { carry } from '../motion/carriage';
import type { Parts } from '../parts';

/** Puts the drapes back together, in the order their poses are listed in. */
export function wornGarments(parts: Parts): WornGarment[] {
  const { reaching, swinging, low, jumping, landing, drawing, lowPunches, fromAbove, openArms } = TOP_DRAPES;
  return [
    {
      garment: parts.shirt,
      drapes: [
        ...parts.shirtAtRest, ...parts.shirtReaching, ...parts.shirtSwinging, ...parts.shirtLow, ...parts.shirtJumping, ...parts.shirtLanding,
        ...parts.shirtDrawing, ...parts.shirtLowPunches, ...parts.shirtFromAbove, ...parts.shirtOpenArms,
      ],
      poses: [BASE_DRAPE, ...reaching, ...swinging, ...low, ...jumping, ...landing, ...drawing, ...lowPunches, ...fromAbove, ...openArms].map(carry),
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
