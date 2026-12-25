import { FIST_LETTING_GO, GRIP_LETTING_GO } from '../../character/hands/letting-go';
import { fingersInCharacter, handToCharacter } from '../../character/hands/placement';
import { BETWEEN_HIS_LIPS, HEAD_SPACE } from './head-seat';
import { STICK_END, makingRoom } from './props/iqos';
import { STATURE } from './stature';
import { Rig, type Sip } from '../../character/rig/rig';

/** The stick comes to his mouth from his left and a little below, his forearm hanging under it. */
const WITH_THE_IQOS: Sip = {
  tip: handToCharacter('L', STICK_END),
  lips: HEAD_SPACE.toCharacter(BETWEEN_HIS_LIPS),
  knuckles: [-0.42, 0.85, 0.32],
  back: [0.9, 0.43, 0.03],
};

/** The rig with his own hands on it, and the IQOS in the left one. */
export function createCharacterRig(): Rig {
  return new Rig({ L: fingersInCharacter('L', 'grip'), R: fingersInCharacter('R', 'fist') }, FIST_LETTING_GO, { hand: 'L', ends: [handToCharacter('L', STICK_END)], sip: WITH_THE_IQOS, play: { lettingGo: GRIP_LETTING_GO, opens: makingRoom } }, STATURE);
}
