import type { Pose } from '../rig/pose';
import { HEAVY_OVER, HEAVY_REACH, HEAVY_WINDUP, LIGHT_REACH } from './moves/attacks';
import { GUARD } from './guard';
import { CROUCHED, DRAWING, RELAXED, TUCKED } from './moves/stances';

/** The pose garments are stored in. Every drape starts from it, so folds stay where they were as he moves. */
export const BASE_DRAPE = GUARD;

/**
 * The further poses each garment is draped in, in batches that are simulated side by side. In between,
 * cloth blends towards whichever the body is nearest.
 */
export const JACKET_DRAPES = {
  reaching: [LIGHT_REACH, HEAVY_REACH],
  swinging: [HEAVY_WINDUP, HEAVY_OVER],
  atEase: [RELAXED, DRAWING],
  low: [CROUCHED, TUCKED],
} satisfies Record<string, readonly Pose[]>;

export const TROUSER_DRAPES = {
  lunging: [HEAVY_WINDUP, HEAVY_REACH],
  atEase: [RELAXED],
  low: [CROUCHED, TUCKED],
} satisfies Record<string, readonly Pose[]>;
