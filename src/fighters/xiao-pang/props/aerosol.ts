import { Breath } from '../../../character/props/breath';
import { HEAD_SPACE, LIPS } from '../head-seat';

/** What he breathes out after a draw on the IQOS: mostly water, so thin and soon gone. */
export const createAerosol = () => new Breath({ lasts: 1.3, thick: 0.15, billowThick: 0.95, colour: [0.86, 0.92, 0.98] }, HEAD_SPACE, LIPS);
