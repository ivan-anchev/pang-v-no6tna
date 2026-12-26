import { hangingIn, type WornGarment } from '../../../character/cloth/worn-garment';
import type { Parts } from '../parts';
import { BASE_DRAPE, SHIRT_DRAPES, SHORTS_DRAPES } from './drape-poses';

/** Puts the drapes back together with the postures they were made in. */
export function wornGarments(parts: Parts): WornGarment[] {
  return [
    {
      garment: parts.shirt,
      thinned: parts['shirt thinned'],
      ...hangingIn(parts, 'shirt', BASE_DRAPE, SHIRT_DRAPES),
      movedBy: ['spine', 'belly', 'chest', 'clavicleL', 'clavicleR', 'upperArmL', 'upperArmR'],
    },
    {
      garment: parts.shorts,
      thinned: parts['shorts thinned'],
      ...hangingIn(parts, 'shorts', BASE_DRAPE, SHORTS_DRAPES),
      movedBy: ['spine', 'thighL', 'thighR', 'shinL', 'shinR'],
    },
  ];
}
