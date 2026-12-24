import { BASE_DRAPE, JACKET_DRAPES as TOP_DRAPES, TROUSER_DRAPES as LEG_DRAPES } from '../../xiao-pang/motion/drape-poses';
import { drapeGarment } from '../../../character/outfit/garment';
import type { GarmentPattern } from '../../../character/outfit/pattern';
import type { Pose } from '../../../character/rig/pose';
import { standingBody } from '../body/standing';
import { SHORTS } from '../outfit/shorts';
import { T_SHIRT } from '../outfit/t-shirt';
import { carry } from '../motion/carriage';
import { createCharacterRig } from '../rig';

const draped = (pattern: GarmentPattern, poses: readonly Pose[]) => () => drapeGarment(pattern, createCharacterRig(standingBody().hands), carry(BASE_DRAPE), poses.map(carry));

/** Every way each garment hangs. They are simulated side by side, one builder each. */
export const DRAPE_BUILDERS = {
  shirtAtRest: draped(T_SHIRT, []),
  shirtReaching: draped(T_SHIRT, TOP_DRAPES.reaching),
  shirtSwinging: draped(T_SHIRT, TOP_DRAPES.swinging),
  shirtLow: draped(T_SHIRT, TOP_DRAPES.low),
  shirtJumping: draped(T_SHIRT, TOP_DRAPES.jumping),
  shirtLanding: draped(T_SHIRT, TOP_DRAPES.landing),
  shirtDrawing: draped(T_SHIRT, TOP_DRAPES.drawing),
  shirtLowPunches: draped(T_SHIRT, TOP_DRAPES.lowPunches),
  shirtFromAbove: draped(T_SHIRT, TOP_DRAPES.fromAbove),
  shirtOpenArms: draped(T_SHIRT, TOP_DRAPES.openArms),
  shortsAtRest: draped(SHORTS, []),
  shortsLunging: draped(SHORTS, LEG_DRAPES.lunging),
  shortsLow: draped(SHORTS, LEG_DRAPES.low),
  shortsLeaping: draped(SHORTS, LEG_DRAPES.leaping),
};
