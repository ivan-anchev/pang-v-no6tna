import { statureFor } from '../../character/stature';
import { SKULL } from './head-seat';

/** How tall he is, upright and barefoot, in metres. */
const HEIGHT = 1.814;

/** What he is scaled by to be that tall. */
export const STATURE = statureFor(HEIGHT, SKULL);
