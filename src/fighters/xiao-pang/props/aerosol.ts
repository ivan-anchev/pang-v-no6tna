import { breathOf } from '../../../character/props/breath';
import { Vapour, type VapourLook } from '../../../character/props/vapour';
import { HEAD_SPACE, LIPS } from '../head-seat';

/** Thin aerosol that is gone in about a second. */
const AEROSOL: VapourLook = {
  most: 160, perSecond: 95, drag: 3.4, rises: 0.06, wanders: 0.05, lasts: [0.7, 1.3],
  size: { from: 0.006, grows: 0.085, perSecond: 2.4 }, colour: [0.86, 0.88, 0.9], opacity: 0.2,
};

/** What he breathes out after a draw on the IQOS. */
export const createAerosol = () => new Vapour(AEROSOL, breathOf(HEAD_SPACE, LIPS));
