import { describe, expect, it } from 'vitest';
import { LOOKS, lookAfter } from '.';

describe('LOOKS', () => {
  it('opens in the animated film', () => {
    expect(LOOKS[0].name).toBe('film');
  });

  it('comes round to every look, and then to the first again', () => {
    let look = LOOKS[0];
    const seen = LOOKS.map(() => {
      const now = look.name;
      look = lookAfter(look);
      return now;
    });
    expect([...seen].sort()).toEqual(['comic', 'film', 'painted', 'realistic']);
    expect(look).toBe(LOOKS[0]);
  });
});
