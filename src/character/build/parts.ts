import { createCharacterRig } from '../character-rig';
import { buildFist, buildGrip } from '../hands/build-hand';
import { BASE_DRAPE, JACKET_DRAPES, TROUSER_DRAPES } from '../motion/drape-poses';
import { buildCollar } from '../outfit/collar';
import { buildGarment, drapeFurther } from '../outfit/garment';
import { JACKET, TROUSERS } from '../outfit/patterns';
import { buildShoe } from '../outfit/shoes';
import { buildTShirt } from '../outfit/t-shirt';
import { buildZipSlider } from '../outfit/zip-slider';
import { buildFrame, buildLenses } from '../props/sunglasses';

/** Every piece of geometry that takes real time to make. Each runs in a worker of its own. */
export const PART_BUILDERS = {
  handL: buildGrip,
  handR: buildFist,
  jacket: () => buildGarment(JACKET, createCharacterRig(), [BASE_DRAPE]),
  jacketReaching: () => drapeFurther(JACKET, createCharacterRig(), BASE_DRAPE, JACKET_DRAPES.reaching),
  jacketSwinging: () => drapeFurther(JACKET, createCharacterRig(), BASE_DRAPE, JACKET_DRAPES.swinging),
  jacketLow: () => drapeFurther(JACKET, createCharacterRig(), BASE_DRAPE, JACKET_DRAPES.low),
  jacketDrawing: () => drapeFurther(JACKET, createCharacterRig(), BASE_DRAPE, JACKET_DRAPES.drawing),
  jacketLowCoil: () => drapeFurther(JACKET, createCharacterRig(), BASE_DRAPE, JACKET_DRAPES.lowCoil),
  jacketLowPunches: () => drapeFurther(JACKET, createCharacterRig(), BASE_DRAPE, JACKET_DRAPES.lowPunches),
  jacketFromAbove: () => drapeFurther(JACKET, createCharacterRig(), BASE_DRAPE, JACKET_DRAPES.fromAbove),
  jacketOpenArms: () => drapeFurther(JACKET, createCharacterRig(), BASE_DRAPE, JACKET_DRAPES.openArms),
  trousers: () => buildGarment(TROUSERS, createCharacterRig(), [BASE_DRAPE]),
  trousersLunging: () => drapeFurther(TROUSERS, createCharacterRig(), BASE_DRAPE, TROUSER_DRAPES.lunging),
  trousersLow: () => drapeFurther(TROUSERS, createCharacterRig(), BASE_DRAPE, TROUSER_DRAPES.low),
  trousersLeaping: () => drapeFurther(TROUSERS, createCharacterRig(), BASE_DRAPE, TROUSER_DRAPES.leaping),
  collar: buildCollar,
  zipSlider: buildZipSlider,
  tShirt: buildTShirt,
  shoeUpperL: () => buildShoe('L', 'upper'),
  shoeUpperR: () => buildShoe('R', 'upper'),
  shoeMidsoleL: () => buildShoe('L', 'midsole'),
  shoeMidsoleR: () => buildShoe('R', 'midsole'),
  shoeOutsoleL: () => buildShoe('L', 'outsole'),
  shoeOutsoleR: () => buildShoe('R', 'outsole'),
  shoeLacesL: () => buildShoe('L', 'laces'),
  shoeLacesR: () => buildShoe('R', 'laces'),
  frame: buildFrame,
  lenses: buildLenses,
};

export type PartName = keyof typeof PART_BUILDERS;
export type Parts = { [Name in PartName]: ReturnType<(typeof PART_BUILDERS)[Name]> };
export const PART_NAMES = Object.keys(PART_BUILDERS) as PartName[];
