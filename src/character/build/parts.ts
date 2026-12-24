import { coarserTriangles } from '../../geometry/coarser';
import { createCharacterRig } from '../character-rig';
import { buildFist, buildGrip } from '../hands/build-hand';
import { BASE_DRAPE, JACKET_DRAPES, TROUSER_DRAPES } from '../motion/drape-poses';
import { buildCollar } from '../outfit/collar';
import { buildGarment, drapeGarment } from '../outfit/garment';
import { JACKET, TROUSERS } from '../outfit/patterns';
import { buildShoe } from '../outfit/shoes';
import { buildTShirt } from '../outfit/t-shirt';
import { buildZipSlider } from '../outfit/zip-slider';
import type { SkinnedPart } from '../skinned-part';
import { buildFrame, buildLenses } from '../props/sunglasses';

/** With triangles about `cell` metres across to draw from far away. */
const withCoarse = (part: SkinnedPart, cell: number): SkinnedPart => ({ ...part, coarseIndices: coarserTriangles(part, cell) });

/** Every piece of geometry that takes real time to make. Each can be made in a worker of its own. */
export const PART_BUILDERS = {
  handL: () => withCoarse(buildGrip(), 0.0032),
  handR: () => withCoarse(buildFist(), 0.0032),
  jacket: () => buildGarment(JACKET),
  jacketAtRest: () => drapeGarment(JACKET, createCharacterRig(), BASE_DRAPE, []),
  jacketReaching: () => drapeGarment(JACKET, createCharacterRig(), BASE_DRAPE, JACKET_DRAPES.reaching),
  jacketSwinging: () => drapeGarment(JACKET, createCharacterRig(), BASE_DRAPE, JACKET_DRAPES.swinging),
  jacketLow: () => drapeGarment(JACKET, createCharacterRig(), BASE_DRAPE, JACKET_DRAPES.low),
  jacketWalking: () => drapeGarment(JACKET, createCharacterRig(), BASE_DRAPE, JACKET_DRAPES.walking),
  jacketJumping: () => drapeGarment(JACKET, createCharacterRig(), BASE_DRAPE, JACKET_DRAPES.jumping),
  jacketLanding: () => drapeGarment(JACKET, createCharacterRig(), BASE_DRAPE, JACKET_DRAPES.landing),
  jacketDrawing: () => drapeGarment(JACKET, createCharacterRig(), BASE_DRAPE, JACKET_DRAPES.drawing),
  jacketRaising: () => drapeGarment(JACKET, createCharacterRig(), BASE_DRAPE, JACKET_DRAPES.raising),
  jacketLowering: () => drapeGarment(JACKET, createCharacterRig(), BASE_DRAPE, JACKET_DRAPES.lowering),
  jacketRecoiling: () => drapeGarment(JACKET, createCharacterRig(), BASE_DRAPE, JACKET_DRAPES.recoiling),
  jacketRecovering: () => drapeGarment(JACKET, createCharacterRig(), BASE_DRAPE, JACKET_DRAPES.recovering),
  jacketLowCoil: () => drapeGarment(JACKET, createCharacterRig(), BASE_DRAPE, JACKET_DRAPES.lowCoil),
  jacketLowPunches: () => drapeGarment(JACKET, createCharacterRig(), BASE_DRAPE, JACKET_DRAPES.lowPunches),
  jacketFromAbove: () => drapeGarment(JACKET, createCharacterRig(), BASE_DRAPE, JACKET_DRAPES.fromAbove),
  jacketOpenArms: () => drapeGarment(JACKET, createCharacterRig(), BASE_DRAPE, JACKET_DRAPES.openArms),
  trousers: () => buildGarment(TROUSERS),
  trousersAtRest: () => drapeGarment(TROUSERS, createCharacterRig(), BASE_DRAPE, []),
  trousersLunging: () => drapeGarment(TROUSERS, createCharacterRig(), BASE_DRAPE, TROUSER_DRAPES.lunging),
  trousersLow: () => drapeGarment(TROUSERS, createCharacterRig(), BASE_DRAPE, TROUSER_DRAPES.low),
  trousersLeaping: () => drapeGarment(TROUSERS, createCharacterRig(), BASE_DRAPE, TROUSER_DRAPES.leaping),
  collar: () => withCoarse(buildCollar(), 0.005),
  zipSlider: buildZipSlider,
  tShirt: buildTShirt,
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

export type PartName = keyof typeof PART_BUILDERS;
export type Parts = { [Name in PartName]: ReturnType<(typeof PART_BUILDERS)[Name]> };
export const PART_NAMES = Object.keys(PART_BUILDERS) as PartName[];
