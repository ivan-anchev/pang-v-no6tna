import { Quaternion } from 'three';
import type { Hands } from '../../character/body/human/stand';
import { handToCharacter } from '../../character/hands/placement';
import { Rig, type FingerTurns, type Sip } from '../../character/rig/rig';
import { FINGERS, type Side } from '../../character/rig/skeleton';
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

/** How far his index finger lets go of the joint to tap the ash off it. */
const LIFTS = 0.45;

/** The rig with his own hands on it. His right one keeps guard. */
export function createCharacterRig({ fingers, lettingGo }: Hands): Rig {
  const turnsOf = (side: Side) => Object.fromEntries(FINGERS.map((finger) => [finger, lettingGo[side][finger].map((turn) => new Quaternion(...turn))])) as unknown as FingerTurns;
  const joint = { ends: [LIP_END, EMBER].map((end) => handToCharacter('R', end)), sip: WITH_THE_JOINT, play: { lettingGo: turnsOf('R'), opens: (tap: number) => ({ index: LIFTS * tap }) } };
  return new Rig(fingers, turnsOf('L'), { hand: 'R', ...joint }, STATURE);
}
