import type { Zone } from '../../fight/presence';
import { add, scale } from '../../geometry/vec';
import { BIND_JOINTS, SIDES, bindHandFrame, type BodyBone, type Side } from '../rig/skeleton';
import type { BodyPart } from './body-part';

/** What a blow on each bone counts as. His forearms and hands are missing: they only stop anything while he has them shut in front of him. */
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
  isGuard: boolean;
}

/** Where a man of that build can be hit. */
export const targetsOn = (body: readonly BodyPart[]): TargetPart[] => onBones(body, ZONE_OF);

/** How far his closed hand goes on from his wrist, and how thick it is round that, in metres. */
const FIST = { long: 0.09, thick: 0.045 };

const fistOf = (side: Side): BodyPart => {
  const wrist = BIND_JOINTS[`hand${side}`];
  return { bone: `hand${side}`, from: wrist, to: add(wrist, scale(bindHandFrame(side).out.toArray(), FIST.long)), fromRadius: FIST.thick, toRadius: FIST.thick };
};

/** Both his hands, closed. */
export const handsOf = (): BodyPart[] => SIDES.map(fistOf);

/** What he shuts in front of him: both arms, from his elbows to his knuckles. They are too close together for anything to get through between them. */
export function shutGuardOf(body: readonly BodyPart[]): TargetPart[] {
  const arms = SIDES.flatMap((side) => [...body.filter(({ bone }) => bone === `forearm${side}` || bone === `wristTwist${side}`), fistOf(side)]);
  return arms.map((part) => ({ zone: 'chest', part, isGuard: true }));
}

function onBones(body: readonly BodyPart[], zones: Partial<Record<BodyBone, Zone>>): TargetPart[] {
  return body.flatMap((part) => {
    const zone = zones[part.bone];
    const over = zone === 'head' ? 0 : CLOTHED;
    return zone ? [{ zone, isGuard: false, part: { ...part, fromRadius: part.fromRadius + over, toRadius: part.toRadius + over } }] : [];
  });
}
