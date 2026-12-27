import { expect, it } from 'vitest';
import { counts } from './menu-keys';

it('whoever still hammers at the fight as the result comes up chooses nothing by that, but may look round at once', () => {
  expect([0, 0.2, 0.45].map((upFor) => counts('choose', upFor))).toEqual([false, false, false]);
  expect(counts('choose', 0.6)).toBe(true);
  for (const move of ['up', 'down', 'left', 'right', 'back'] as const) expect(counts(move, 0)).toBe(true);
});
