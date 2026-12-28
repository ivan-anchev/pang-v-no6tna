import type { Vector3 } from 'three';
import { smoothstep } from '../geometry/sdf';
import type { Take } from '../stage/place';

/** Where a camera stands, what it looks at, in metres, and how much it takes in from top to bottom, in degrees. */
export interface Shot {
  from: Vector3;
  at: Vector3;
  lens: number;
  /** How wide its lens is open, in metres. At 0 everything the fight needs is sharp. */
  aperture: number;
  /** What it is focused on, where that isn't what it looks at. */
  sharpAt?: Vector3;
}

/** How long is looked ahead into a shot that never ends, in seconds, and at how many moments of any. */
const LOOKS_AHEAD = 40;
const MOMENTS = 80;

/** What is filmed in so many seconds of a shot that begins and ends with a cut, with `men` in it at those places. */
export function takeOf(shot: (time: number) => Shot, lasts: number, men: readonly number[]): Take {
  const seconds = Math.min(lasts, LOOKS_AHEAD);
  return { from: Array.from({ length: MOMENTS + 1 }, (_, i) => shot((seconds * i) / MOMENTS).from), men };
}

/** How far something is that takes so many seconds, starting and stopping gently. */
export const eased = (time: number, takes: number): number => smoothstep(0, 1, Math.min(1, Math.max(0, time / takes)));

/** `share` of the way from one shot to another. */
export const towards = (one: Shot, other: Shot, share: number): Shot => ({
  from: one.from.clone().lerp(other.from, share),
  at: one.at.clone().lerp(other.at, share),
  lens: one.lens + (other.lens - one.lens) * share,
  aperture: one.aperture + (other.aperture - one.aperture) * share,
  sharpAt: sharpIn(one).clone().lerp(sharpIn(other), share),
});

export const sharpIn = ({ at, sharpAt }: Shot): Vector3 => sharpAt ?? at;
