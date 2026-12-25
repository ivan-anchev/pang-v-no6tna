import { SphereGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { Clay } from './clay';
import { Nearest } from './nearest';
import { press, type Push } from './push';

const RADIUS = 10;
const ball = () => Clay.of(new SphereGeometry(RADIUS, 32, 24));

describe('Clay', () => {
  it('is whole where a model has a seam', () => {
    const { attributes, index } = new SphereGeometry(RADIUS, 32, 24);
    const clay = ball();
    expect(clay.count).toBeLessThan(attributes['position']!.count);
    expect(clay.corners.length).toBe(index!.count);
  });
});

describe('press', () => {
  const cheek: Push = { at: [7, 0, 7], reach: [2, 2, 2], by: [1, 0.5, 0] };

  it('does to one cheek what it does to the other', () => {
    const clay = ball();
    const places = new Nearest(clay.at.slice());
    const [left, right] = [places.to([7, 0, 7]), places.to([-7, 0, 7])];
    press(clay, [cheek]);
    expect(clay.place(left)[0]).toBeGreaterThan(7.5);
    expect(clay.place(right)[0]).toBeCloseTo(-clay.place(left)[0], 3);
    expect(clay.place(right)[1]).toBeCloseTo(clay.place(left)[1], 3);
  });

  it('leaves the rest of the face alone', () => {
    const clay = ball();
    const chin = new Nearest(clay.at.slice()).to([0, -RADIUS, 0]);
    const before = clay.place(chin);
    press(clay, [cheek]);
    clay.place(chin).forEach((value, axis) => expect(value).toBeCloseTo(before[axis]!, 5));
  });
});
