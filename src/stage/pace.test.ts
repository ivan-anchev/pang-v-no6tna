import { describe, expect, it } from 'vitest';
import { Pace } from './pace';

const IN_TIME = 1 / 60;
const TOO_LATE = 1 / 40;

/** Takes pictures for so many `seconds`, each as long as it takes at that size, and says how large they were. */
function film(pace: Pace, seconds: number, takes: (size: number) => number): number[] {
  const sizes: number[] = [];
  for (let time = 0; time < seconds; time += takes(pace.size)) {
    sizes.push(pace.size);
    pace.tell(takes(pace.size));
  }
  return sizes;
}

describe('the pace', () => {
  it('lights every pixel while pictures come in time', () => {
    expect(film(new Pace(), 60, () => IN_TIME).every((size) => size === 1)).toBe(true);
  });

  it('finds the largest size that comes in time within a second, and hardly ever tries a larger one again', () => {
    const pace = new Pace();
    const takes = (size: number): number => (size > 0.85 ? TOO_LATE : IN_TIME);
    film(pace, 1, takes);
    expect(pace.size).toBe(0.8);
    const later = film(pace, 120, takes);
    expect(later.filter((size) => size !== 0.8).length / later.length).toBeLessThan(0.02);
  });

  it('goes no lower than seven tenths however late they come', () => {
    const pace = new Pace();
    film(pace, 10, () => TOO_LATE);
    expect(pace.size).toBe(0.7);
  });

  it('comes back to every pixel once there is room again', () => {
    const pace = new Pace();
    film(pace, 5, () => TOO_LATE);
    film(pace, 40, () => IN_TIME);
    expect(pace.size).toBe(1);
  });

  it('makes nothing of a page that was away, or of a single late picture', () => {
    const pace = new Pace();
    for (const seconds of [IN_TIME, 5, IN_TIME, TOO_LATE, IN_TIME]) pace.tell(seconds);
    expect(pace.size).toBe(1);
  });
});
