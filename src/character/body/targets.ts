import type { Zone } from '../../fight/presence';
import type { BodyBone } from '../rig/skeleton';
import type { BodyPart } from './body-part';

/** What a blow on each bone counts as. His arms are missing: they don't stop anything. */
const ZONE_OF: Partial<Record<BodyBone, Zone>> = {
  head: 'head', neck: 'head',
  chest: 'chest', breast: 'chest', clavicleL: 'chest', clavicleR: 'chest',
  belly: 'belly', paunch: 'belly', spine: 'belly', hips: 'belly',
  thighL: 'legs', shinL: 'legs', footL: 'legs', toesL: 'legs', thighR: 'legs', shinR: 'legs', footR: 'legs', toesR: 'legs',
};

/** How far his clothes and hair stand off him, in metres: a blow that lands on those lands on him. */
const CLOTHED = 0.012;

export interface TargetPart {
  zone: Zone;
  part: BodyPart;
}

/** Where a man of that build can be hit. */
export function targetsOn(body: readonly BodyPart[]): TargetPart[] {
  return body.flatMap((part) => {
    const zone = ZONE_OF[part.bone];
    return zone ? [{ zone, part: { ...part, fromRadius: part.fromRadius + CLOTHED, toRadius: part.toRadius + CLOTHED } }] : [];
  });
}
