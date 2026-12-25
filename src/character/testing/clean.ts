import { expect } from 'vitest';
import { furthestSlide, roughness, worstPop, type Sample } from './performance';

/** Metres a foot may creep while it touches the floor: less than can be seen from across the ring. */
export const PLANTED = 0.005;

/** The most any joint may do: metres and radians out of its own path in one sample, and metres and radians a second. */
const LIMITS = { moved: 0.0025, turned: 0.02, speed: 31, turn: 65 };

/** No joint leaves its own path for a sample, nothing is flung about, and his feet stay where they stand and out of the floor. */
export function expectToBeClean(samples: readonly Sample[]): void {
  const { moved, turned } = worstPop(samples);
  expect(moved.value, `${moved.joint} pops at ${moved.time}`).toBeLessThan(LIMITS.moved);
  expect(turned.value, `${turned.joint} pops at ${turned.time}`).toBeLessThan(LIMITS.turned);
  const { speed, turn } = roughness(samples);
  expect(speed.value, `${speed.joint} at ${speed.time}`).toBeLessThan(LIMITS.speed);
  expect(turn.value, `${turn.joint} at ${turn.time}`).toBeLessThan(LIMITS.turn);
  expect(furthestSlide(samples)).toBeLessThan(PLANTED);
  expect(Math.min(...samples.map(({ posture: { pose } }) => Math.min(pose.footL[1], pose.footR[1])))).toBeGreaterThan(-0.001);
}
