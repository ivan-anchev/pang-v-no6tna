import type { Zone } from '../../fight/presence';
import type { BodyBone } from '../rig/skeleton';
import type { BodyPart } from './body-part';

/** What a blow on each bone counts as. His forearms and hands are missing: they are up in his guard, and don't stop anything. */
const ZONE_OF: Partial<Record<BodyBone, Zone>> = {
  head: 'head', neck: 'head',
  chest: 'chest', breast: 'chest', clavicleL: 'chest', clavicleR: 'chest', upperArmL: 'chest', upperArmR: 'chest',
  belly: 'belly', paunch: 'belly', spine: 'belly', hips: 'belly',
  thighL: 'legs', shinL: 'legs', footL: 'legs', toesL: 'legs', thighR: 'legs', shinR: 'legs', footR: 'legs', toesR: 'legs',
};

/** How far his clothes stand off him, in metres: a blow that lands on those lands on him. There is nothing over his face. */
const CLOTHED = 0.012;

export interface TargetPart {
  zone: Zone;
  part: BodyPart;
}

/** Where a man of that build can be hit. */
export function targetsOn(body: readonly BodyPart[]): TargetPart[] {
  return body.flatMap((part) => {
    const zone = ZONE_OF[part.bone];
    const over = zone === 'head' ? 0 : CLOTHED;
    return zone ? [{ zone, part: { ...part, fromRadius: part.fromRadius + over, toRadius: part.toRadius + over } }] : [];
  });
}
