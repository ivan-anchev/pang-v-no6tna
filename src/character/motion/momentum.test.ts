import { describe, expect, it } from 'vitest';
import { Momentum } from './momentum';

const PICTURE = 1 / 60;
const [HELD_AT, PAUSE, OVER] = [2, 0.2, 3];

/** What is left of a throw once a slam has held him for a while in it. */
function held(seconds = PAUSE): Momentum {
  const momentum = new Momentum();
  for (let time = 0; time < seconds; time += PICTURE) momentum.hold(HELD_AT, PICTURE);
  return momentum;
}

describe('What a throw has set going', () => {
  it('goes on while the slam holds him, slower and slower', () => {
    const momentum = new Momentum();
    const gets = [0];
    for (let time = 0; time < PAUSE; time += PICTURE) {
      momentum.hold(HELD_AT, PICTURE);
      gets.push(momentum.at(HELD_AT, OVER) - HELD_AT);
    }
    const goes = gets.slice(1).map((at, i) => at - gets[i]!);
    expect(goes[0]).toBeCloseTo(PICTURE, 2);
    goes.slice(1).forEach((by, i) => {
      expect(by).toBeGreaterThan(0);
      expect(by).toBeLessThan(goes[i]!);
    });
  });

  it('never goes backwards afterwards, and is over when it always was', () => {
    const momentum = held();
    let last = momentum.at(HELD_AT, OVER);
    for (let time = HELD_AT + PICTURE; time <= OVER; time += PICTURE) {
      const now = momentum.at(time, OVER);
      expect(now).toBeGreaterThan(last);
      last = now;
    }
    expect(momentum.at(OVER, OVER)).toBe(OVER);
  });

  it('stays as far ahead in a man who never gets up again', () => {
    const momentum = held();
    const ahead = (time: number) => momentum.at(time, Infinity) - time;
    expect(ahead(HELD_AT + 5)).toBeCloseTo(ahead(HELD_AT));
  });

  it('is gone with the next thing he does', () => {
    const momentum = held();
    momentum.settle();
    expect(momentum.at(0.5, 1)).toBe(0.5);
  });
});
