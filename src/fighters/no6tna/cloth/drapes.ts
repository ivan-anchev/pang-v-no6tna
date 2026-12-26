import { drapeBuilders } from '../../../character/outfit/draping';
import { standingBody } from '../body/standing';
import { SHORTS } from '../outfit/shorts';
import { T_SHIRT } from '../outfit/t-shirt';
import { createCharacterRig } from '../rig';
import { BASE_DRAPE, SHIRT_DRAPES, SHORTS_DRAPES } from './drape-poses';

const createRig = () => createCharacterRig(standingBody().hands);

/** Every way each garment hangs. */
export const DRAPE_BUILDERS = {
  ...drapeBuilders('shirt', T_SHIRT, createRig, BASE_DRAPE, SHIRT_DRAPES),
  ...drapeBuilders('shorts', SHORTS, createRig, BASE_DRAPE, SHORTS_DRAPES, T_SHIRT),
};
