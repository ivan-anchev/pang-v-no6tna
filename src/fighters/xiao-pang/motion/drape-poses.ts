import type { Pose } from '../../../character/rig/pose';
import {
  AIRBORNE_HEAVY_RAISED, AIRBORNE_HEAVY_REACH, HEAVY_OVER, HEAVY_REACH, HEAVY_WINDUP, LIGHT_REACH, LOW_HEAVY_REACH, LOW_HEAVY_WINDUP, LOW_LIGHT_REACH,
} from './moves/attacks';
import { MOVES } from '.';
import { GUARD } from './guard';
import { LEAPING_UP, OPENING_OUT, SPLIT } from './moves/leap';
import { DRAWING } from './moves/smoke';
import { CROUCHED, TUCKED } from './moves/stances';
import { AT_REST, Animator, type Moment } from '../../../character/motion/animator';

/** The pose garments are stored in. Every drape starts from it, so folds stay where they were as he moves. */
export const BASE_DRAPE = GUARD;

/** How he stands partway through something he does. */
export function during(moment: Partial<Moment>): Pose {
  const animator = new Animator(MOVES);
  animator.seek({ ...AT_REST, ...moment });
  return animator.pose();
}

/**
 * The further poses each garment is draped in, in batches that are simulated side by side. In between,
 * cloth blends towards whichever the body is nearest.
 */
export const JACKET_DRAPES = {
  reaching: [LIGHT_REACH, HEAVY_REACH],
  swinging: [HEAVY_WINDUP, HEAVY_OVER],
  low: [CROUCHED],
  walking: [during({ legs: 'walk-forward', legsTime: 0.14 })],
  jumping: [during({ legs: 'jump', legsTime: 0.275 })],
  landing: [during({ legs: 'jump', legsTime: 0.55 })],
  drawing: [DRAWING],
  raising: [during({ hands: 'trick', handsTime: 0.1 })],
  lowering: [during({ hands: 'trick', handsTime: 0.64 })],
  recoiling: [during({ hands: 'light', handsTime: 0.19 })],
  recovering: [during({ hands: 'heavy', handsTime: 0.25 })],
  lowCoil: [LOW_HEAVY_WINDUP],
  lowPunches: [LOW_LIGHT_REACH, LOW_HEAVY_REACH],
  fromAbove: [AIRBORNE_HEAVY_RAISED, AIRBORNE_HEAVY_REACH],
  openArms: [SPLIT],
} satisfies Record<string, readonly Pose[]>;

export const TROUSER_DRAPES = {
  lunging: [HEAVY_WINDUP, HEAVY_REACH],
  low: [CROUCHED, TUCKED],
  leaping: [LEAPING_UP, OPENING_OUT, SPLIT],
} satisfies Record<string, readonly Pose[]>;
