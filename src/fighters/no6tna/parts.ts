import { withCoarse, type BuiltParts } from '../../character/build/parts';
import { buildShoe, type ShoeFit } from '../../character/outfit/shoes';
import { buildGarment } from '../../character/outfit/garment';
import { hangingIn } from '../../character/cloth/worn-garment';
import { thinOut } from '../../character/outfit/thinned';
import { buildSocks } from '../../character/outfit/sock';
import { buildBareSkin, SOCK_TOP } from './body/bare';
import { standingBody } from './body/standing';
import { BASE_DRAPE, SHIRT_DRAPES, SHORTS_DRAPES } from './cloth/drape-poses';
import { DRAPE_BUILDERS } from './cloth/drapes';
import { SHORTS } from './outfit/shorts';
import { T_SHIRT } from './outfit/t-shirt';
import { buildBracelet } from './props/bracelet';
import { buildFrame, buildLenses } from './props/sunglasses';

const SHOE_FIT: ShoeFit = { long: 0.95, forward: 0.013 };
const shoe = (...[side, piece]: Parameters<typeof buildShoe>) => buildShoe(side, piece, SHOE_FIT);

export const PART_BUILDERS = {
  hands: () => standingBody().hands,
  skin: buildBareSkin,
  shirt: () => buildGarment(T_SHIRT),
  shorts: () => buildGarment(SHORTS),
  ...DRAPE_BUILDERS,
  socks: () => withCoarse(buildSocks(standingBody(), SOCK_TOP, SHOE_FIT), 0.006),
  shoeUpperL: () => withCoarse(shoe('L', 'upper'), 0.0055),
  shoeUpperR: () => withCoarse(shoe('R', 'upper'), 0.0055),
  shoeMidsoleL: () => withCoarse(shoe('L', 'midsole'), 0.0055),
  shoeMidsoleR: () => withCoarse(shoe('R', 'midsole'), 0.0055),
  shoeOutsoleL: () => withCoarse(shoe('L', 'outsole'), 0.0055),
  shoeOutsoleR: () => withCoarse(shoe('R', 'outsole'), 0.0055),
  shoeLacesL: () => withCoarse(shoe('L', 'laces'), 0.003),
  shoeLacesR: () => withCoarse(shoe('R', 'laces'), 0.003),
  bracelet: buildBracelet,
  frame: () => withCoarse(buildFrame(), 0.25),
  lenses: () => withCoarse(buildLenses(), 0.25),
};

type FirstParts = BuiltParts<typeof PART_BUILDERS>;

/** What can only be made out of those, once all of them are there. */
export const PART_FINISHERS = {
  'shirt thinned': (made: FirstParts) => thinOut(made.shirt, hangingIn(made, 'shirt', BASE_DRAPE, SHIRT_DRAPES).drapes),
  'shorts thinned': (made: FirstParts) => thinOut(made.shorts, hangingIn(made, 'shorts', BASE_DRAPE, SHORTS_DRAPES).drapes),
};

export type Parts = FirstParts & BuiltParts<typeof PART_FINISHERS>;
