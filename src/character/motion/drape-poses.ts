import type { Pose } from '../rig/pose';
import {
  AIRBORNE_HEAVY_RAISED, AIRBORNE_HEAVY_REACH, HEAVY_OVER, HEAVY_REACH, HEAVY_WINDUP, LIGHT_REACH, LOW_HEAVY_REACH, LOW_HEAVY_WINDUP, LOW_LIGHT_REACH,
} from './moves/attacks';
import { GUARD } from './guard';
import { LEAPING_UP, SPLIT } from './moves/leap';
import { DRAWING } from './moves/smoke';
import { CROUCHED, TUCKED } from './moves/stances';

/** The pose garments are stored in. Every drape starts from it, so folds stay where they were as he moves. */
export const BASE_DRAPE = GUARD;

/**
 * The further poses each garment is draped in, in batches that are simulated side by side. In between,
 * cloth blends towards whichever the body is nearest.
 */
export const JACKET_DRAPES = {
  reaching: [LIGHT_REACH, HEAVY_REACH],
  swinging: [HEAVY_WINDUP, HEAVY_OVER],
  low: [CROUCHED, TUCKED],
  drawing: [DRAWING],
  lowCoil: [LOW_HEAVY_WINDUP],
  lowPunches: [LOW_LIGHT_REACH, LOW_HEAVY_REACH],
  fromAbove: [AIRBORNE_HEAVY_RAISED, AIRBORNE_HEAVY_REACH],
  openArms: [SPLIT],
} satisfies Record<string, readonly Pose[]>;

export const TROUSER_DRAPES = {
  lunging: [HEAVY_WINDUP, HEAVY_REACH],
  low: [CROUCHED, TUCKED],
  leaping: [LEAPING_UP, SPLIT],
} satisfies Record<string, readonly Pose[]>;
