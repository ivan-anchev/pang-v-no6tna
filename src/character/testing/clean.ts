import { expect } from 'vitest';
import { furthestSlide, roughness, worstPop, type Sample } from './performance';

/** Metres a foot may creep while it touches the floor: less than can be seen from across the ring. */
export const PLANTED = 0.005;

/** The most any joint may do: metres and radians out of its own path in one sample, and metres and radians a second. */
const LIMITS = { moved: 0.0025, turned: 0.02, speed: 31, turn: 65 };

/** The same while a blow throws him about: it takes his joints from rest to full speed at once. */
const JOLTED = { moved: 0.018, turned: 0.095, speed: 35, turn: 110 };
/** How long that is after it lands, in seconds. */
export const JOLT = 0.15;

/** No joint leaves its own path for a sample, nothing is flung about, and his feet stay where they stand and out of the floor. */
export function expectToBeClean(samples: readonly Sample[], limits = LIMITS): void {
  const { moved, turned } = worstPop(samples);
  expect(moved.value, `${moved.joint} pops at ${moved.time}`).toBeLessThan(limits.moved);
  expect(turned.value, `${turned.joint} pops at ${turned.time}`).toBeLessThan(limits.turned);
  const { speed, turn } = roughness(samples);
  expect(speed.value, `${speed.joint} at ${speed.time}`).toBeLessThan(limits.speed);
  expect(turn.value, `${turn.joint} at ${turn.time}`).toBeLessThan(limits.turn);
  expect(furthestSlide(samples)).toBeLessThan(PLANTED);
  expect(Math.min(...samples.map(({ posture: { pose } }) => Math.min(pose.footL[1], pose.footR[1])))).toBeGreaterThan(-0.001);
}

/** The same for a man who is struck at some moments, in seconds: a blow jolts him as it lands, and nothing does before it or once it has. */
export function expectToReelCleanly(samples: readonly Sample[], struckAt: readonly number[]): void {
  const between = (from: number, until: number) => samples.filter(({ time }) => time > from + 1e-6 && time <= until + 1e-6);
  expectToBeClean(between(-1, struckAt[0]!));
  struckAt.forEach((at, i) => {
    const next = struckAt[i + 1] ?? Infinity;
    expectToBeClean(between(at, Math.min(at + JOLT, next)), JOLTED);
    if (at + JOLT < next) expectToBeClean(between(at + JOLT, next));
  });
}
