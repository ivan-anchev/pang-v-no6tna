import { drapeBuilders } from '../../../character/outfit/draping';
import { standingBody } from '../body/standing';
import { SHORTS } from '../outfit/shorts';
import { T_SHIRT } from '../outfit/t-shirt';
import { createCharacterRig } from '../rig';
import { BASE_DRAPE, SHIRT_DRAPES, SHORTS_DRAPES } from './drape-poses';

/** His shirt is thin, and his arms go everywhere: over his shoulders it lies on his very skin. */
const aroundShoulders = (x: number, y: number) => Math.min(y - 1.25, 0.36 - Math.abs(x));

const WEARER = {
  createRig: () => createCharacterRig(standingBody().hands),
  base: BASE_DRAPE,
  skin: () => ({ ...standingBody(), minded: aroundShoulders }),
};

/** Every way each garment hangs. */
export const DRAPE_BUILDERS = {
  ...drapeBuilders('shirt', T_SHIRT, WEARER, SHIRT_DRAPES),
  ...drapeBuilders('shorts', SHORTS, WEARER, SHORTS_DRAPES, T_SHIRT),
};
