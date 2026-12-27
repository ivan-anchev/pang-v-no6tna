import { describe, expect, it } from 'vitest';
import { Unattended } from './unattended';

/** How often in five minutes the film would start, if somebody did `what` every ten seconds. */
const startsIn5Minutes = (what?: string): number => {
  const page = new EventTarget();
  const unattended = new Unattended(page);
  let starts = 0;
  for (let second = 1; second <= 300; second++) {
    if (what && second % 10 === 0) page.dispatchEvent(new Event(what));
    if (unattended.pass(1)) (starts++, unattended.isSeenTo());
  }
  return starts;
};

describe('the film of the first screen', () => {
  it('starts again when nobody is there', () => expect(startsIn5Minutes()).toBeGreaterThan(3));

  it.each(['pointermove', 'pointerdown', 'wheel', 'keydown'])('never cuts in on somebody who is: %s', (what) => expect(startsIn5Minutes(what)).toBe(0));
});
