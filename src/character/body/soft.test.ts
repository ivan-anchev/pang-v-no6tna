import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Soft } from './soft';

const BELLY = { perSecond: 3.4, damping: 0.3, give: 0.02 };

/** Where it is, each sixtieth of a second, from the moment what it sits on stops after going a metre a second. */
function afterAStop(frame: number, seconds: number): number[] {
  const soft = new Soft(BELLY);
  const rests = new Vector3();
  soft.settle(rests);
  for (let t = 0; t < 0.5 - 1e-9; t += frame) soft.advance(frame, rests.setX(rests.x + frame));
  return Array.from({ length: Math.round(seconds / frame) }, () => {
    soft.advance(frame, rests);
    return soft.swing.x;
  });
}

describe('something soft on his body', () => {
  it('swings on past when he stops, back the other way, and comes to rest', () => {
    const swing = afterAStop(1 / 60, 2);
    expect(Math.max(...swing)).toBeGreaterThan(0.003);
    expect(Math.min(...swing)).toBeLessThan(-0.0005);
    expect(Math.abs(swing.at(-1)!)).toBeLessThan(1e-5);
  });

  it('looks the same however many pictures a second are drawn', () => {
    const [slow, fast] = [afterAStop(1 / 30, 1), afterAStop(1 / 120, 1)];
    slow.forEach((swing, i) => expect(swing).toBeCloseTo(fast[i * 4 + 3]!, 3));
  });

  it('never goes further than it gives, whatever is done to it', () => {
    const soft = new Soft(BELLY);
    const rests = new Vector3();
    for (let i = 0; i < 400; i++) {
      soft.advance(i % 7 === 0 ? 0.1 : 1 / 60, rests.set(Math.sin(i * i) * 3, Math.cos(i) * 2, i % 5));
      expect(soft.swing.length()).toBeLessThan(BELLY.give + 1e-9);
    }
  });

  it('stays put when no time has passed', () => {
    const soft = new Soft(BELLY);
    soft.advance(0, new Vector3());
    expect(soft.swing.length()).toBe(0);
  });
});
