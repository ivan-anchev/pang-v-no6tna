import { withCoarse, type BuiltParts } from '../../character/build/parts';
import { buildFist, buildHeldHand } from '../../character/hands/build-hand';
import { buildShoe } from '../../character/outfit/shoes';
import { buildLimbs, buildShirt, buildShorts } from './body/figure';
import { buildFrame, buildLenses } from './props/sunglasses';

export const PART_BUILDERS = {
  handL: () => withCoarse(buildHeldHand('fist'), 0.0032),
  handR: () => withCoarse(buildFist(), 0.0032),
  limbs: buildLimbs,
  shirt: buildShirt,
  shorts: buildShorts,
  shoeUpperL: () => withCoarse(buildShoe('L', 'upper'), 0.0055),
  shoeUpperR: () => withCoarse(buildShoe('R', 'upper'), 0.0055),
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
