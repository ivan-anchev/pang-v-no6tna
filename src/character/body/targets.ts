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

/** The same for forearms that are shut in front of him, with what they give and he leans behind them. */
const IN_FRONT = 0.045;

export interface TargetPart {
  zone: Zone;
  part: BodyPart;
}

/** Where a man of that build can be hit. */
export const targetsOn = (body: readonly BodyPart[]): TargetPart[] => onBones(body, ZONE_OF);

/** How far his closed hand goes on from his wrist, and how thick it is round that, in metres. */
const FIST = { long: 0.09, thick: 0.045 };

const fistOf = (side: Side): BodyPart => {
  const wrist = BIND_JOINTS[`hand${side}`];
  return { bone: `hand${side}`, from: wrist, to: add(wrist, scale(bindHandFrame(side).out.toArray(), FIST.long)), fromRadius: FIST.thick, toRadius: FIST.thick };
};

/** What he shuts in front of him, from his elbows to his knuckles: a blow that goes for him lands there first, however far he leans away behind it. */
export const shutGuardOf = (body: readonly BodyPart[]): TargetPart[] => (
  onBones([...body, ...SIDES.map(fistOf)], { forearmL: 'chest', forearmR: 'chest', wristTwistL: 'chest', wristTwistR: 'chest', handL: 'chest', handR: 'chest' }, IN_FRONT)
);

function onBones(body: readonly BodyPart[], zones: Partial<Record<BodyBone, Zone>>, clothed = CLOTHED): TargetPart[] {
  return body.flatMap((part) => {
    const zone = zones[part.bone];
    const over = zone === 'head' ? 0 : clothed;
    return zone ? [{ zone, part: { ...part, fromRadius: part.fromRadius + over, toRadius: part.toRadius + over } }] : [];
  });
}
