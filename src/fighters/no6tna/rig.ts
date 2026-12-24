import { FIST_LETTING_GO } from '../../character/hands/letting-go';
import { fingersInCharacter } from '../../character/hands/placement';
import { Rig } from '../../character/rig/rig';

/** The rig with both his hands on it, closed and empty. */
export function createCharacterRig(): Rig {
  return new Rig({ L: fingersInCharacter('L', 'fist'), R: fingersInCharacter('R', 'fist') }, FIST_LETTING_GO);
}
