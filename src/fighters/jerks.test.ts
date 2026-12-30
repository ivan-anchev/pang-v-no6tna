// @module-tag slow
import { describe, expect, it } from 'vitest';
import { MEETINGS, jerksIn } from './jerks';

/*
 * No man jumps, and no foot of his that stands slides, however the two are brought together for a picture. There are thousands of ways for them
 * to meet and each takes a while, so only some are looked at, spread over all of them. `VITE_EVERY=1` looks at every one, and `VITE_EVERY_FROM`
 * begins later, to share them out.
 */

const EVERY = Number(import.meta.env.VITE_EVERY ?? 53);
const FROM = Number(import.meta.env.VITE_EVERY_FROM ?? 0);

const meetings = MEETINGS.map((meeting, i) => ({ i, meeting })).filter(({ i }) => i % EVERY === FROM);

describe('from one picture to the next', () => {
  it.each(meetings)('nobody jumps and no foot that stands slides: $i, $meeting', ({ meeting }) => {
    expect(jerksIn(meeting)).toEqual([]);
  });
});
