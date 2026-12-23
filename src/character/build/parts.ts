import { buildHand, characterFingerJoints } from '../hands/build-hand';
import { DRAPE_POSES } from '../motion/drape-poses';
import { buildCollar } from '../outfit/collar';
import { buildGarment } from '../outfit/garment';
import { JACKET, TROUSERS } from '../outfit/patterns';
import { buildShoe } from '../outfit/shoes';
import { buildTShirt } from '../outfit/t-shirt';
import { buildZipSlider } from '../outfit/zip-slider';
import { buildFrame, buildLenses } from '../props/sunglasses';
import { Rig } from '../rig/rig';

/** Every piece of geometry that takes real time to make. Each runs in a worker of its own. */
export const PART_BUILDERS = {
  handL: () => buildHand('L'),
  handR: () => buildHand('R'),
  jacket: () => buildGarment(JACKET, new Rig(characterFingerJoints()), DRAPE_POSES),
  trousers: () => buildGarment(TROUSERS, new Rig(characterFingerJoints()), DRAPE_POSES),
  collar: buildCollar,
  zipSlider: buildZipSlider,
  tShirt: buildTShirt,
  shoeUpperL: () => buildShoe('L', 'upper'),
  shoeUpperR: () => buildShoe('R', 'upper'),
  shoeSoleL: () => buildShoe('L', 'sole'),
  shoeSoleR: () => buildShoe('R', 'sole'),
  shoeLacesL: () => buildShoe('L', 'laces'),
  shoeLacesR: () => buildShoe('R', 'laces'),
  frame: buildFrame,
  lenses: buildLenses,
};

export type PartName = keyof typeof PART_BUILDERS;
export type Parts = { [Name in PartName]: ReturnType<(typeof PART_BUILDERS)[Name]> };
export const PART_NAMES = Object.keys(PART_BUILDERS) as PartName[];
