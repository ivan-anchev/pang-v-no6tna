import { withCoarse, type BuiltParts } from '../../character/build/parts';
import { buildShoe } from '../../character/outfit/shoes';
import { buildGarment } from '../../character/outfit/garment';
import { buildSocks } from '../../character/outfit/sock';
import { buildBareSkin, SOCK_TOP } from './body/bare';
import { standingBody } from './body/standing';
import { DRAPE_BUILDERS } from './cloth/drapes';
import { buildRolledSleeve } from './outfit/rolled-sleeve';
import { SHORTS } from './outfit/shorts';
import { T_SHIRT } from './outfit/t-shirt';
import { buildFrame, buildLenses } from './props/sunglasses';

export const PART_BUILDERS = {
  hands: () => standingBody().hands,
  skin: buildBareSkin,
  shirt: () => buildGarment(T_SHIRT),
  rolledSleeve: buildRolledSleeve,
  shorts: () => buildGarment(SHORTS),
  ...DRAPE_BUILDERS,
  socks: () => buildSocks(standingBody(), SOCK_TOP),
  shoeUpperL: () => withCoarse(buildShoe('L', 'openUpper'), 0.0055),
  shoeUpperR: () => withCoarse(buildShoe('R', 'openUpper'), 0.0055),
  shoeMidsoleL: () => withCoarse(buildShoe('L', 'midsole'), 0.0055),
  shoeMidsoleR: () => withCoarse(buildShoe('R', 'midsole'), 0.0055),
  shoeOutsoleL: () => withCoarse(buildShoe('L', 'outsole'), 0.0055),
  shoeOutsoleR: () => withCoarse(buildShoe('R', 'outsole'), 0.0055),
  shoeLacesL: () => withCoarse(buildShoe('L', 'laces'), 0.003),
  shoeLacesR: () => withCoarse(buildShoe('R', 'laces'), 0.003),
  frame: buildFrame,
  lenses: buildLenses,
};

export type Parts = BuiltParts<typeof PART_BUILDERS>;
