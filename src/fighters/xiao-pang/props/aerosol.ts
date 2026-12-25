import { breathOf } from '../../../character/props/breath';
import { Vapour, type VapourLook } from '../../../character/props/vapour';
import { HEAD_SPACE, LIPS } from '../head-seat';

/** Thin aerosol that is gone in about a second. */
const AEROSOL: VapourLook = {
  most: 90, perSecond: 80, drag: 3.1, rises: 0.05, wanders: 0.045, lasts: [0.8, 1.7],
  size: { from: 0.012, grows: 0.17, perSecond: 1.7 }, colour: [0.55, 0.69, 0.86], opacity: 0.17,
};

/** What he breathes out after a draw on the IQOS. */
export const createAerosol = () => new Vapour(AEROSOL, breathOf(HEAD_SPACE, LIPS));
