import { createCharacterRig } from '../character-rig';
import { buildFist, buildGrip } from '../hands/build-hand';
import { BASE_DRAPE, JACKET_DRAPES, TROUSER_DRAPES } from '../motion/drape-poses';
import { buildCollar } from '../outfit/collar';
import { buildGarment, drapeGarment } from '../outfit/garment';
import { JACKET, TROUSERS } from '../outfit/patterns';
import { buildShoe } from '../outfit/shoes';
import { buildTShirt } from '../outfit/t-shirt';
import { buildZipSlider } from '../outfit/zip-slider';
import { buildFrame, buildLenses } from '../props/sunglasses';

/** Every piece of geometry that takes real time to make. Each can be made in a worker of its own. */
export const PART_BUILDERS = {
  handL: buildGrip,
  handR: buildFist,
  jacket: () => buildGarment(JACKET),
  jacketAtRest: () => drapeGarment(JACKET, createCharacterRig(), BASE_DRAPE, []),
  jacketReaching: () => drapeGarment(JACKET, createCharacterRig(), BASE_DRAPE, JACKET_DRAPES.reaching),
  jacketSwinging: () => drapeGarment(JACKET, createCharacterRig(), BASE_DRAPE, JACKET_DRAPES.swinging),
  jacketLow: () => drapeGarment(JACKET, createCharacterRig(), BASE_DRAPE, JACKET_DRAPES.low),
  jacketDrawing: () => drapeGarment(JACKET, createCharacterRig(), BASE_DRAPE, JACKET_DRAPES.drawing),
  jacketLowCoil: () => drapeGarment(JACKET, createCharacterRig(), BASE_DRAPE, JACKET_DRAPES.lowCoil),
  jacketLowPunches: () => drapeGarment(JACKET, createCharacterRig(), BASE_DRAPE, JACKET_DRAPES.lowPunches),
  jacketFromAbove: () => drapeGarment(JACKET, createCharacterRig(), BASE_DRAPE, JACKET_DRAPES.fromAbove),
  jacketOpenArms: () => drapeGarment(JACKET, createCharacterRig(), BASE_DRAPE, JACKET_DRAPES.openArms),
  trousers: () => buildGarment(TROUSERS),
  trousersAtRest: () => drapeGarment(TROUSERS, createCharacterRig(), BASE_DRAPE, []),
  trousersLunging: () => drapeGarment(TROUSERS, createCharacterRig(), BASE_DRAPE, TROUSER_DRAPES.lunging),
  trousersLow: () => drapeGarment(TROUSERS, createCharacterRig(), BASE_DRAPE, TROUSER_DRAPES.low),
  trousersLeaping: () => drapeGarment(TROUSERS, createCharacterRig(), BASE_DRAPE, TROUSER_DRAPES.leaping),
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
