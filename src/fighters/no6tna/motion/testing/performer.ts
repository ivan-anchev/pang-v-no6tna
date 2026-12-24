import { Performer } from '../../../../character/testing/performance';
import { MOVES } from '..';
import { standingBody } from '../../body/standing';
import { createCharacterRig } from '../../rig';

/** Him, to be measured. */
export const performer = new Performer(MOVES, createCharacterRig(standingBody().hands));
