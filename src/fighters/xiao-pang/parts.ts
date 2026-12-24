import { createCharacterRig } from './rig';
import { buildFist, buildHeldHand } from '../../character/hands/build-hand';
import { BASE_DRAPE, JACKET_DRAPES, TROUSER_DRAPES } from './motion/drape-poses';
import { buildCollar } from './outfit/collar';
import { buildGarment, drapeGarment } from '../../character/outfit/garment';
import { JACKET, TROUSERS } from './outfit/patterns';
import { buildShoe } from '../../character/outfit/shoes';
import { buildTShirt } from './outfit/t-shirt';
import { buildZipSlider } from './outfit/zip-slider';
import { asWritten, type Pose } from '../../character/rig/pose';
import type { GarmentPattern } from '../../character/outfit/pattern';
import { withCoarse, type BuiltParts } from '../../character/build/parts';
import { buildFrame, buildLenses } from './props/sunglasses';

const draped = (pattern: GarmentPattern, poses: readonly Pose[]) => () => drapeGarment(pattern, createCharacterRig(), BASE_DRAPE, poses.map(asWritten));

/** Every piece of geometry that takes real time to make. Each can be made in a worker of its own. */
export const PART_BUILDERS = {
  handL: () => withCoarse(buildHeldHand('grip'), 0.0032),
  handR: () => withCoarse(buildFist(), 0.0032),
  jacket: () => buildGarment(JACKET),
  jacketAtRest: draped(JACKET, []),
  jacketReaching: draped(JACKET, JACKET_DRAPES.reaching),
  jacketSwinging: draped(JACKET, JACKET_DRAPES.swinging),
  jacketLow: draped(JACKET, JACKET_DRAPES.low),
  jacketWalking: draped(JACKET, JACKET_DRAPES.walking),
  jacketJumping: draped(JACKET, JACKET_DRAPES.jumping),
  jacketLanding: draped(JACKET, JACKET_DRAPES.landing),
  jacketDrawing: draped(JACKET, JACKET_DRAPES.drawing),
  jacketRaising: draped(JACKET, JACKET_DRAPES.raising),
  jacketLowering: draped(JACKET, JACKET_DRAPES.lowering),
  jacketRecoiling: draped(JACKET, JACKET_DRAPES.recoiling),
  jacketRecovering: draped(JACKET, JACKET_DRAPES.recovering),
  jacketLowCoil: draped(JACKET, JACKET_DRAPES.lowCoil),
  jacketLowPunches: draped(JACKET, JACKET_DRAPES.lowPunches),
  jacketFromAbove: draped(JACKET, JACKET_DRAPES.fromAbove),
  jacketOpenArms: draped(JACKET, JACKET_DRAPES.openArms),
  trousers: () => buildGarment(TROUSERS),
  trousersAtRest: draped(TROUSERS, []),
  trousersLunging: draped(TROUSERS, TROUSER_DRAPES.lunging),
  trousersLow: draped(TROUSERS, TROUSER_DRAPES.low),
  trousersLeaping: draped(TROUSERS, TROUSER_DRAPES.leaping),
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

export type Parts = BuiltParts<typeof PART_BUILDERS>;
