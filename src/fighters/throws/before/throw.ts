import type { Pose } from '../../../character/rig/pose';
import type { Reeling } from '../../../character/motion/reel';
import type { Move } from '../../../character/motion/track';

/*
 * The two throws they had before, kept for one thing: their clothes are still draped in these poses. Goes, with everything in this
 * folder, when the clothes are draped again.
 */
export interface Throw {
  apart: number;
  letsGo: number;
  reaches: Pose;
  heaves: number;
  floor: number;
  still: number;
  stepsBack: number;
  comesNearer: number;
  throws: (back: number) => Move;
  goesDown: (nearer: number) => Reeling;
}
