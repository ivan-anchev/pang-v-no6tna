import type { Matrix4 } from 'three';
import type { Presence, Zone } from '../../fight/presence';
import type { Hit } from '../../fight/referee';
import type { BodyPart } from '../body/body-part';
import type { Rig } from '../rig/rig';

/** A blow that has got to a man, and whether his guard stopped it. */
export interface Taken {
  hit: Hit;
  onGuard: boolean;
}

/** What has to be known of a man for a picture in which he and the other man touch. */
export interface Touchable {
  /** All of him that is hard, in the bind pose. */
  readonly solid: readonly BodyPart[];
  readonly thrown: { coming: boolean; landed: boolean } | null;
  /** Whether what he strikes with hurts so many seconds from now. */
  hurtsIn: (seconds: number) => boolean;
  readonly strikesWith: readonly BodyPart[] | null;
  readonly shutArms: readonly BodyPart[];
  partsIn: (zone: Zone) => readonly BodyPart[];
  readonly taken: Taken | null;
  readonly isHeld: boolean;
  readonly isGivenOver: boolean;
  readonly presence: Presence;
  /** Has him looked at as he will be so many seconds from now, his skeleton and all. */
  foreseen: <Seen>(ahead: number, look: () => Seen) => Seen;
  /** His skeleton, as he is posed, and what takes that to the stage. */
  readonly rig: Rig;
  readonly toStage: Matrix4;
  /** Has a picture show a kick of his as a knee if the leg has no room to open where it `lands`, in `left` seconds. Asked once a picture, `seconds` after the last. */
  makesDoWithHisKnee: (lands: { hit: Hit; left: number } | null, seconds: number) => void;
  /** Has his skeleton as a picture shows him, until he is `backInTheFight`. */
  forThePicture: () => void;
  /** What a picture made of his skeleton is gone: it is as he is in the fight. */
  backInTheFight: () => void;
}

/** All of him that is hard: the hand he strikes with is as thick as its knuckles. */
export function solidNow({ solid, strikesWith }: Touchable): readonly BodyPart[] {
  const hand = strikesWith?.find(({ bone }) => bone.startsWith('hand'))?.bone;
  return hand ? [...solid.filter(({ bone }) => bone !== hand), ...strikesWith!] : solid;
}
