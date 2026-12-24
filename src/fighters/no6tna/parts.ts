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
import { buildBracelet } from './props/bracelet';
import { buildFrame, buildLenses } from './props/sunglasses';

const shoe = (...[side, piece]: Parameters<typeof buildShoe>) => buildShoe(side, piece, { long: 0.95, forward: 0.013 });

export const PART_BUILDERS = {
  hands: () => standingBody().hands,
  skin: buildBareSkin,
  shirt: () => buildGarment(T_SHIRT),
  rolledSleeve: buildRolledSleeve,
  shorts: () => buildGarment(SHORTS),
  ...DRAPE_BUILDERS,
  socks: () => buildSocks(standingBody(), SOCK_TOP),
  shoeUpperL: () => withCoarse(shoe('L', 'openUpper'), 0.0055),
  shoeUpperR: () => withCoarse(shoe('R', 'openUpper'), 0.0055),
  shoeMidsoleL: () => withCoarse(shoe('L', 'midsole'), 0.0055),
  shoeMidsoleR: () => withCoarse(shoe('R', 'midsole'), 0.0055),
  shoeOutsoleL: () => withCoarse(shoe('L', 'outsole'), 0.0055),
  shoeOutsoleR: () => withCoarse(shoe('R', 'outsole'), 0.0055),
  shoeLacesL: () => withCoarse(shoe('L', 'laces'), 0.003),
  shoeLacesR: () => withCoarse(shoe('R', 'laces'), 0.003),
  bracelet: buildBracelet,
  frame: buildFrame,
  lenses: buildLenses,
};

export type Parts = BuiltParts<typeof PART_BUILDERS>;
