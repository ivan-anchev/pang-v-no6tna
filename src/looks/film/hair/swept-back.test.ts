import { describe, expect, it } from 'vitest';
import { modelSweptBack, type SweptBack } from './swept-back';

const RADIUS = 9;
/** Hair grows from here backwards, on a head that is a ball. */
const HAIRLINE = 5;
const STYLE: SweptBack = { tie: [0, 0, -RADIUS], locks: 24, loft: () => 1, scallop: 0.5, forward: () => 0, reaches: [], furrows: 0.4, sway: 0.5 };

const PLACES = 40_000;
/** Spread evenly over the ball, along a spiral from top to bottom. */
const skull = Float32Array.from(Array.from({ length: PLACES }, (_, i) => {
  const [y, turn] = [1 - (2 * i + 1) / PLACES, i * 2.39996];
  const round = Math.sqrt(1 - y * y);
  return [round * Math.cos(turn), y, round * Math.sin(turn)].map((value) => value * RADIUS);
}).flat());
const roots = skull.filter((_, i) => skull[i - (i % 3) + 2]! < HAIRLINE);
const hair = modelSweptBack(STYLE, { middle: [0, 0, 0], points: skull, roots }).getAttribute('position');
const places = Array.from({ length: hair.count }, (_, i) => ({ z: hair.getZ(i), far: Math.hypot(hair.getX(i), hair.getY(i), hair.getZ(i)) }));

describe('modelSweptBack', () => {
  it('shows from his hairline to where it is tied, and nowhere in front of that', () => {
    const shown = places.filter(({ far }) => far > RADIUS + 0.02).map(({ z }) => z);
    expect(Math.max(...shown)).toBeLessThan(HAIRLINE + 0.4);
    expect(Math.max(...shown)).toBeGreaterThan(HAIRLINE - 2.5);
    expect(Math.min(...shown)).toBeLessThan(-RADIUS);
  });

  it('dives into his skin at the front, so that it has no edge of its own', () => {
    const front = places.filter(({ z }) => z > HAIRLINE + 0.1);
    expect(front.length).toBeGreaterThan(0);
    for (const { far } of front) expect(far).toBeLessThan(RADIUS + 0.2);
  });

  it('covers his skull without a bald spot', () => {
    for (const { far } of places.filter(({ z }) => z < HAIRLINE - 4)) expect(far).toBeGreaterThan(RADIUS + 0.2);
  });
});
