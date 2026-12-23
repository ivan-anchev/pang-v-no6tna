import { buildHand, characterFingerJoints } from '../hands/build-hand';
import { bunHair } from '../hair/bun';
import { beardHair, eyebrowHair } from '../hair/facial-hair';
import { sweptBackHair } from '../hair/swept-back';
import { buildHead, meshHead } from '../head/build-head';
import { DRAPE_POSES } from '../motion/drape-poses';
import { buildGarment } from '../outfit/garment';
import { buildHood } from '../outfit/hood';
import { HOODIE, TROUSERS } from '../outfit/patterns';
import { buildShoe } from '../outfit/shoes';
import { buildFrame, buildLenses } from '../props/sunglasses';
import { Rig } from '../rig/rig';

/** Every piece of geometry that takes real time to make. Each runs in a worker of its own. */
export const PART_BUILDERS = {
  head: buildHead,
  handL: () => buildHand('L'),
  handR: () => buildHand('R'),
  hoodie: () => buildGarment(HOODIE, new Rig(characterFingerJoints()), DRAPE_POSES),
  trousers: () => buildGarment(TROUSERS, new Rig(characterFingerJoints()), DRAPE_POSES),
  hood: buildHood,
  shoeUpperL: () => buildShoe('L', 'upper'),
  shoeUpperR: () => buildShoe('R', 'upper'),
  shoeSoleL: () => buildShoe('L', 'sole'),
  shoeSoleR: () => buildShoe('R', 'sole'),
  shoeLacesL: () => buildShoe('L', 'laces'),
  shoeLacesR: () => buildShoe('R', 'laces'),
  hair: () => sweptBackHair(meshHead()),
  bun: bunHair,
  beard: () => beardHair(meshHead()),
  eyebrows: () => eyebrowHair(meshHead()),
  frame: buildFrame,
  lenses: buildLenses,
};

export type PartName = keyof typeof PART_BUILDERS;
export type Parts = { [Name in PartName]: ReturnType<(typeof PART_BUILDERS)[Name]> };
export const PART_NAMES = Object.keys(PART_BUILDERS) as PartName[];
