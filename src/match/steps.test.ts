import { expect, it } from 'vitest';
import { STEP } from './rules';
import { Steps } from './steps';

it.each([240, 144, 60, 30, 24])('plays as many steps as have gone by at %i pictures a second', (pictures) => {
  const steps = new Steps();
  let played = 0;
  for (let i = 0; i < pictures * 10; i++) played += steps.take(1 / pictures);
  expect(played).toBe(10 / STEP);
});

it('plays as many for each picture of a steady clock that is a little off', () => {
  const steps = new Steps();
  const each = Array.from({ length: 600 }, (_, i) => steps.take(1 / 60 + (i % 2 ? 1e-4 : -1e-4)));
  expect(new Set(each)).toEqual(new Set([4]));
});
