import { hangingIn, type WornGarment } from '../../../character/cloth/worn-garment';
import { asKnitted } from '../outfit/patterns';
import type { Parts } from '../parts';
import { BASE_DRAPE, JACKET_DRAPES, TROUSER_DRAPES } from '../motion/drape-poses';

/** Puts the drapes back together with the postures they were made in. */
export function wornGarments(parts: Parts): WornGarment[] {
  return [
    {
      garment: parts.jacket,
      thinned: parts['jacket thinned'],
      knitted: asKnitted(parts.jacket.surface.extras['aCloth']!.array),
      ...hangingIn(parts, 'jacket', BASE_DRAPE, JACKET_DRAPES),
      movedBy: ['spine', 'belly', 'chest', 'clavicleL', 'clavicleR', 'upperArmL', 'upperArmR', 'forearmL', 'forearmR'],
    },
    {
      garment: parts.trousers,
      thinned: parts['trousers thinned'],
      ...hangingIn(parts, 'trousers', BASE_DRAPE, TROUSER_DRAPES),
      movedBy: ['spine', 'thighL', 'thighR', 'shinL', 'shinR'],
    },
  ];
}
