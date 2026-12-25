import type { PartialPose } from '../rig/pose';

/** Seconds until an idle repeats exactly. */
export const IDLE_LOOP = 4.8;

/** Small movements to add on top of any pose, for a time in seconds. They repeat every `IDLE_LOOP`. */
export type Sway = (time: number) => PartialPose;

/** Goes from -1 to 1 and back a whole number of times in every loop. */
export function wave(time: number, cyclesPerLoop: number, phase = 0): number {
  return Math.sin((time / IDLE_LOOP) * cyclesPerLoop * 2 * Math.PI + phase);
}
