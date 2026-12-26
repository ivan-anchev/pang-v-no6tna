import { describe, expect, it } from 'vitest';
import { Pace, type Moment } from './pace';

const STEPS = 5;
const SCREEN = 1 / 60;

/** Takes pictures for so many `seconds` on a card that needs `takes(step)` seconds for each, and says which step each was taken at. A screen shows them at its next turn. */
function film(pace: Pace, seconds: number, takes: (step: number) => number, moment: (time: number) => Moment = () => 'calm'): number[] {
  const steps: number[] = [];
  for (let time = 0; time < seconds; ) {
    const drawnIn = takes(pace.step);
    const after = Math.ceil(drawnIn / SCREEN - 1e-6) * SCREEN;
    steps.push(pace.step);
    pace.tell({ after, drawnIn, moment: moment(time) });
    time += after;
  }
  return steps;
}

/** A card for which every step down takes a fifth off. */
const card = (best: number) => (step: number) => best * 0.8 ** step;
/** Rounds of so many seconds with a cut before each. */
const rounds = (long: number) => (time: number): Moment => (time % long < SCREEN ? 'cut' : 'calm');

describe('the pace', () => {
  it('stays at the best picture for a whole match while they come in time', () => {
    expect(new Set(film(new Pace(STEPS), 180, card(0.009), rounds(30)))).toEqual(new Set([0]));
  });

  it('finds the best step that comes in time within a second', () => {
    const pace = new Pace(STEPS);
    film(pace, 1, card(0.024));
    expect(pace.step).toBe(2);
  });

  it('goes no lower than the last step however late they come', () => {
    const pace = new Pace(STEPS);
    film(pace, 10, () => 0.05);
    expect(pace.step).toBe(STEPS - 1);
  });

  it('changes nothing in the middle of a blow, and goes down as soon as that is over', () => {
    const pace = new Pace(STEPS);
    expect(new Set(film(pace, 3, card(0.02), () => 'fighting'))).toEqual(new Set([0]));
    pace.tell({ after: 2 * SCREEN, drawnIn: 0.02, moment: 'calm' });
    expect(pace.step).toBe(1);
  });

  it('forgets what was late in the middle of a blow once they have come in time again', () => {
    const pace = new Pace(STEPS);
    film(pace, 0.5, () => 0.02, () => 'fighting');
    film(pace, 1, () => 0.009, () => 'fighting');
    expect(new Set(film(pace, 5, () => 0.009))).toEqual(new Set([0]));
  });

  it('comes back to the best once there is room again, one step at each cut and only after a long calm', () => {
    const pace = new Pace(STEPS);
    film(pace, 2, () => 0.05);
    expect(new Set(film(pace, 19, () => 0.005, () => 'cut'))).toEqual(new Set([4]));
    expect(new Set(film(pace, 60, () => 0.005))).toEqual(new Set([4]));
    const after = film(pace, 130, () => 0.005, rounds(30));
    expect(after.filter((step, i) => step !== after[i - 1])).toEqual([4, 3, 2, 1, 0]);
  });

  it('does not try a better one on a card that only just keeps up', () => {
    const pace = new Pace(STEPS);
    film(pace, 1, card(0.024));
    expect(new Set(film(pace, 600, card(0.024), rounds(30)))).toEqual(new Set([2]));
  });

  it('tries ever less often what has turned out too much', () => {
    const pace = new Pace(STEPS);
    const takes = (step: number) => (step === 0 ? 0.02 : 0.008);
    film(pace, 1, takes);
    const steps = film(pace, 1200, takes, rounds(30));
    expect(steps.filter((step) => step === 0).length / steps.length).toBeLessThan(0.005);
    expect(steps.filter((step, i) => step === 0 && steps[i - 1] === 1).length).toBeLessThanOrEqual(6);
  });

  it('says when even the cheapest is too much, for as long as that lasts', () => {
    const pace = new Pace(STEPS);
    film(pace, 1, card(0.024));
    expect(pace.isBeaten).toBe(false);
    film(pace, 3, () => 0.04, () => 'calm');
    expect(pace.isBeaten).toBe(true);
    film(pace, 2, () => 0.009);
    expect(pace.isBeaten).toBe(false);
  });

  it('leaves the picture alone when it is not the card that makes it late', () => {
    const pace = new Pace(STEPS);
    for (let i = 0; i < 600; i++) pace.tell({ after: 1 / 30, drawnIn: 0.007, moment: 'calm' });
    expect(pace.step).toBe(0);
  });

  it('keeps to what somebody has picked, and goes on from where it was once it is left to itself again', () => {
    const pace = new Pace(STEPS);
    film(pace, 1, card(0.024));
    pace.picked = 'fast';
    expect(new Set(film(pace, 60, () => 0.005, rounds(30)))).toEqual(new Set([STEPS - 1]));
    pace.picked = 'best';
    expect(new Set(film(pace, 60, () => 0.05))).toEqual(new Set([0]));
    pace.picked = 'automatic';
    expect(pace.step).toBe(2);
  });

  it('makes nothing of a page that was away, or of a single late picture', () => {
    const pace = new Pace(STEPS);
    for (const after of [SCREEN, 5, SCREEN, 0.04, SCREEN]) pace.tell({ after, drawnIn: 0.02, moment: 'calm' });
    expect(pace.step).toBe(0);
  });
});
