import { createCharacterRig } from './rig';
import { buildFist, buildHeldHand } from '../../character/hands/build-hand';
import { BASE_DRAPE, CRUSHED_TROUSER_DRAPES, JACKET_DRAPES, LOOSE_TROUSER_DRAPES, TROUSER_DRAPES } from './motion/drape-poses';
import { buildCollar } from './outfit/collar';
import { drapeBuilders } from '../../character/outfit/draping';
import { hangingIn } from '../../character/cloth/worn-garment';
import { thinOut } from '../../character/outfit/thinned';
import { buildGarment } from '../../character/outfit/garment';
import { CRUSHED_TROUSERS, JACKET, TROUSERS } from './outfit/patterns';
import { buildShoe } from '../../character/outfit/shoes';
import { buildTShirt } from './outfit/t-shirt';
import { buildZipSlider } from './outfit/zip-slider';
import { withCoarse, type BuiltParts } from '../../character/build/parts';
import { buildIqosShell } from './props/iqos';
import { buildFrame, buildLenses } from './props/sunglasses';

const WEARER = { createRig: createCharacterRig, base: BASE_DRAPE };

/** Every piece of geometry that takes real time to make. Each can be made in a worker of its own. */
export const PART_BUILDERS = {
  handL: () => withCoarse(buildHeldHand('grip'), 0.0045),
  handR: () => withCoarse(buildFist(), 0.0045),
  jacket: () => buildGarment(JACKET),
  trousers: () => buildGarment(TROUSERS),
  ...drapeBuilders('jacket', JACKET, WEARER, JACKET_DRAPES),
  // Before the loose ones, which have the last word on how they hang at rest.
  ...drapeBuilders('trousers', CRUSHED_TROUSERS, WEARER, CRUSHED_TROUSER_DRAPES),
  ...drapeBuilders('trousers', TROUSERS, WEARER, LOOSE_TROUSER_DRAPES),
  collar: () => withCoarse(buildCollar(), 0.005),
  zipSlider: buildZipSlider,
  tShirt: () => withCoarse(buildTShirt(), 0.006),
  shoeUpperL: () => withCoarse(buildShoe('L', 'upper'), 0.0055),
  shoeUpperR: () => withCoarse(buildShoe('R', 'upper'), 0.0055),
  shoeMidsoleL: () => withCoarse(buildShoe('L', 'midsole'), 0.0055),
  shoeMidsoleR: () => withCoarse(buildShoe('R', 'midsole'), 0.0055),
  shoeOutsoleL: () => withCoarse(buildShoe('L', 'outsole'), 0.0055),
  shoeOutsoleR: () => withCoarse(buildShoe('R', 'outsole'), 0.0055),
  shoeLacesL: () => withCoarse(buildShoe('L', 'laces'), 0.003),
  shoeLacesR: () => withCoarse(buildShoe('R', 'laces'), 0.003),
  sockL: () => withCoarse(buildShoe('L', 'sock'), 0.012),
  sockR: () => withCoarse(buildShoe('R', 'sock'), 0.012),
  iqosShell: buildIqosShell,
  frame: () => withCoarse(buildFrame(), 0.25),
  lenses: () => withCoarse(buildLenses(), 0.25),
};

type FirstParts = BuiltParts<typeof PART_BUILDERS>;

/** What can only be made out of those, once all of them are there. */
export const PART_FINISHERS = {
  'jacket thinned': (made: FirstParts) => thinOut(made.jacket, hangingIn(made, 'jacket', BASE_DRAPE, JACKET_DRAPES).drapes),
  'trousers thinned': (made: FirstParts) => thinOut(made.trousers, hangingIn(made, 'trousers', BASE_DRAPE, TROUSER_DRAPES).drapes),
};

export type Parts = FirstParts & BuiltParts<typeof PART_FINISHERS>;
