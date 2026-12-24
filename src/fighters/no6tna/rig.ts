import { Quaternion } from 'three';
import type { Hands } from '../../character/body/human/stand';
import { Rig, type FingerTurns } from '../../character/rig/rig';
import { FINGERS } from '../../character/rig/skeleton';

/** The rig with his own hands on it. His right one keeps guard. */
export function createCharacterRig({ fingers, lettingGo }: Hands): Rig {
  const turns = Object.fromEntries(FINGERS.map((finger) => [finger, lettingGo.L[finger].map((turn) => new Quaternion(...turn))]));
  return new Rig(fingers, turns as unknown as FingerTurns, { hand: 'R' });
}
