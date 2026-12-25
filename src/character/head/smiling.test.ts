import { describe, expect, it } from 'vitest';
import { Smiling } from './smiling';

const FRAME = 1 / 60;

function after(seconds: number, smiling: Smiling, earned: number): number {
  for (let time = 0; time < seconds; time += FRAME) smiling.advance(FRAME, earned);
  return smiling.shown;
}

describe('his smile', () => {
  it('is there soon after he has earned it, lingers, and then goes', () => {
    const smiling = new Smiling();
    expect(after(0.4, smiling, 1)).toBeGreaterThan(0.9);
    expect(after(0.5, smiling, 0)).toBeGreaterThan(0.4);
    expect(after(4, smiling, 0)).toBeLessThan(0.05);
  });
});
