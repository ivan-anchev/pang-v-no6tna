import { SphereGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../../geometry/sdf';
import { Clay } from './clay';
import { press } from './push';

const RADIUS = 10;
const ball = () => Clay.of(new SphereGeometry(RADIUS, 32, 24));

function nearest(clay: Clay, to: Vec3): number {
  const away = (i: number) => Math.hypot(...clay.place(i).map((value, axis) => value - to[axis]!));
  return Array.from({ length: clay.count }, (_, i) => i).reduce((best, i) => (away(i) < away(best) ? i : best));
}

describe('Clay', () => {
  it('is whole where a model has a seam', () => {
    const { attributes, index } = new SphereGeometry(RADIUS, 32, 24);
    const clay = ball();
    expect(clay.count).toBeLessThan(attributes['position']!.count);
    expect(clay.corners.length).toBe(index!.count);
  });

  it('keeps its shape and its values where it is cut finer', () => {
    const clay = ball();
    const { clay: finer, spread } = clay.finer((i) => clay.place(i)[2] > 0);
    const heights = spread(Float32Array.from({ length: clay.count }, (_, i) => clay.place(i)[1]));
    for (let i = 0; i < finer.count; i++) {
      expect(heights[i]).toBeCloseTo(finer.place(i)[1], 4);
      expect(Math.hypot(...finer.place(i))).toBeGreaterThan(RADIUS * 0.97);
    }
  });
});

describe('press', () => {
  it('does to one cheek what it does to the other', () => {
    const clay = ball();
    const [left, right] = [nearest(clay, [7, 0, 7]), nearest(clay, [-7, 0, 7])];
    press(clay, [{ at: [7, 0, 7], reach: 2, by: [1, 0.5, 0] }]);
    expect(clay.place(left)[0]).toBeGreaterThan(7.5);
    expect(clay.place(right)[0]).toBeCloseTo(-clay.place(left)[0], 3);
    expect(clay.place(right)[1]).toBeCloseTo(clay.place(left)[1], 3);
  });

  it('leaves the rest of the face alone', () => {
    const clay = ball();
    const chin = nearest(clay, [0, -RADIUS, 0]);
    const before = clay.place(chin);
    press(clay, [{ at: [7, 0, 7], reach: 2, grow: 0.5 }]);
    clay.place(chin).forEach((value, axis) => expect(value).toBeCloseTo(before[axis]!, 5));
  });

  it('lets lids that grew close all the way', () => {
    const { at, corners } = ball();
    const clay = new Clay(at, [new Float32Array(at.length).fill(1)], corners);
    const lid = nearest(clay, [0, 0, RADIUS]);
    press(clay, [{ at: [0, 0, RADIUS], reach: 3, grow: 0.3 }]);
    expect(clay.moves[0]![lid * 3 + 1]).toBeCloseTo(1.3, 2);
  });
});
