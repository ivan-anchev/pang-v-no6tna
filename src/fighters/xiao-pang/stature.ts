import { statureFor } from '../../character/stature';
import { SKULL } from './head-seat';

/** How tall he is, upright and barefoot, in metres: 5 cm more than No6tna. */
const HEIGHT = 1.864;

/** What he is scaled by to be that tall. */
export const STATURE = statureFor(HEIGHT, SKULL);
