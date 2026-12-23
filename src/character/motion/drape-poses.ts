import type { Pose } from '../rig/pose';
import { HEAVY_OVER, HEAVY_REACH, HEAVY_WINDUP, LIGHT_REACH } from './attacks';
import { GUARD } from './guard';

/** The poses clothes are draped in. In between, cloth blends towards whichever the body is nearest. */
export const DRAPE_POSES: readonly Pose[] = [GUARD, LIGHT_REACH, HEAVY_WINDUP, HEAVY_OVER, HEAVY_REACH];
