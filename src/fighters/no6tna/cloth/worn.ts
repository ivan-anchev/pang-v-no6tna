import type { WornGarment } from '../../../character/cloth/worn-garment';
import { asWritten, type Posture } from '../../../character/rig/pose';
import type { Parts } from '../parts';
import { BASE_DRAPE, SHIRT_DRAPES, SHORTS_DRAPES } from './drape-poses';

/** Puts the drapes back together with the postures they were made in. */
export function wornGarments(parts: Parts): WornGarment[] {
  return [
    {
      garment: parts.shirt,
      ...hanging(SHIRT_DRAPES, parts['shirt atRest'], (name) => parts[`shirt ${name}`]),
      movedBy: ['spine', 'belly', 'chest', 'clavicleL', 'clavicleR', 'upperArmL', 'upperArmR'],
    },
    {
      garment: parts.shorts,
      ...hanging(SHORTS_DRAPES, parts['shorts atRest'], (name) => parts[`shorts ${name}`]),
      movedBy: ['spine', 'thighL', 'thighR', 'shinL', 'shinR'],
    },
  ];
}

function hanging<Name extends string>(postures: Record<Name, Posture>, atRest: Float32Array[], drapesOf: (name: Name) => Float32Array[]): Pick<WornGarment, 'drapes' | 'postures'> {
  const names = Object.keys(postures) as Name[];
  return { drapes: [...atRest, ...names.flatMap(drapesOf)], postures: [asWritten(BASE_DRAPE), ...names.map((name) => postures[name])] };
}
