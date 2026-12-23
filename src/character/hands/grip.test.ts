import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../geometry/sdf';
import { GRIPPED_BOX, digitSegments, sculptHand } from './sculpt';

const hand = sculptHand('grip');
const { centre, half, tilt } = GRIPPED_BOX;

/** From the device's own axes into hand space. */
function heldPoint(x: number, y: number, z: number): Vec3 {
  return [centre[0] + x * Math.cos(tilt) + z * Math.sin(tilt), centre[1] + y, centre[2] - x * Math.sin(tilt) + z * Math.cos(tilt)];
}

const CORNER = 0.78;

/** Points round the rounded sides of the device, in hand space (centimetres). */
function deviceSurface(): Vec3[] {
  const points: Vec3[] = [];
  for (let angle = 0; angle < 2 * Math.PI; angle += Math.PI / 24)
    for (let z = CORNER - half[2]; z <= half[2] - CORNER; z += 0.2) {
      const [x, y] = [Math.cos(angle), Math.sin(angle)];
      points.push(heldPoint(x * CORNER + Math.sign(x) * (half[0] - CORNER), y * CORNER + Math.sign(y) * (half[1] - CORNER), z));
    }
  return points;
}

describe('the left hand round the IQOS', () => {
  it('never runs into the device', () => {
    const deepest = Math.min(...deviceSurface().map((point) => hand(...point)));
    expect(deepest).toBeGreaterThan(-0.05);
  });

  it('touches it on both faces', () => {
    const gapOn = (face: number) => {
      const points = deviceSurface().filter(([, b]) => Math.sign(b - centre[1]) === face);
      return Math.min(...points.map((point) => hand(...point)));
    };
    expect(gapOn(1)).toBeLessThan(0.05);
    expect(gapOn(-1)).toBeLessThan(0.05);
  });

  it.each(['index', 'middle', 'ring', 'little', 'thumb'] as const)('has the %s against it', (finger) => {
    const segments = digitSegments('grip').filter((segment) => segment.finger === finger);
    const gap = Math.min(...deviceSurface().flatMap((point) => segments.map(({ distance }) => distance(...point))));
    expect(gap).toBeLessThan(0.1);
  });

  it('leaves the top of the device and the stick showing past the hand', () => {
    const top = heldPoint(0, 0, half[2]);
    expect(hand(...top)).toBeGreaterThan(0.8);
  });
});

describe('the right fist', () => {
  it('is closed: nothing can be seen through the curl of the fingers', () => {
    const fist = sculptHand('fist');
    // A line of sight across the hand, through the middle of the curl, from beside the index finger to beyond the little one.
    const alongTheCurl = Array.from({ length: 60 }, (_, i) => fist(8.3, -2.4, 6 - i * 0.2));
    expect(Math.min(...alongTheCurl)).toBeLessThan(-0.8);
  });
});
