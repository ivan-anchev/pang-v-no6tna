import { Quaternion } from 'three';
import type { Hands } from '../../character/body/human/stand';
import { handToCharacter } from '../../character/hands/placement';
import { Rig, type FingerTurns, type Sip } from '../../character/rig/rig';
import { FINGERS } from '../../character/rig/skeleton';
import { BETWEEN_HIS_LIPS, HEAD_SPACE } from './head-seat';
import { EMBER, LIP_END } from './props/joint';
import { STATURE } from './stature';

/** The palm to his face and the joint out ahead of him past his index finger. Said, like his poses, of a left hand. */
const WITH_THE_JOINT: Sip = {
  tip: handToCharacter('L', LIP_END),
  lips: HEAD_SPACE.toCharacter(BETWEEN_HIS_LIPS),
  knuckles: [-0.74, 0.34, 0.58],
  back: [0.56, 0.12, 0.82],
};

/** The rig with his own hands on it. His right one keeps guard. */
export function createCharacterRig({ fingers, lettingGo }: Hands): Rig {
  const turns = Object.fromEntries(FINGERS.map((finger) => [finger, lettingGo.L[finger].map((turn) => new Quaternion(...turn))]));
  return new Rig(fingers, turns as unknown as FingerTurns, { hand: 'R', ends: [LIP_END, EMBER].map((end) => handToCharacter('R', end)), sip: WITH_THE_JOINT }, STATURE);
}
