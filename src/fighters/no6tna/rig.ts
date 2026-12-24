import { Quaternion } from 'three';
import type { Hands } from '../../character/body/human/stand';
import { Rig, type FingerTurns } from '../../character/rig/rig';
import { FINGERS } from '../../character/rig/skeleton';

/** The rig with both his hands on it, closed and empty. */
export function createCharacterRig({ fingers, lettingGo }: Hands): Rig {
  const turns = Object.fromEntries(FINGERS.map((finger) => [finger, lettingGo[finger].map((turn) => new Quaternion(...turn))]));
  return new Rig(fingers, turns as unknown as FingerTurns);
}
