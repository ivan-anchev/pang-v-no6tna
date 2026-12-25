import { describe, expect, it } from 'vitest';
import { FACINGS } from '../character/facing';
import { FLOOR_LIMIT } from '../character/motion/legs';
import { expectToBeClean } from '../character/testing/clean';
import { hold } from '../character/testing/performance';
import { NO6TNA, XIAO_PANG } from './opponents';

/** Closer than this to where he may go, a step more would hardly show, in metres. */
const CLOSE = 0.012;

describe.each([['Xiao Pang', XIAO_PANG], ['No6tna', NO6TNA]] as const)('%s', (_, { performer }) => {
  describe.each(FACINGS)('facing %s', (facing) => {
    it.each((['forward', 'back'] as const).flatMap((walk) => [0.12, 0.3, 0.47, 0.6, 0.83, 1.1].map((room) => [walk, room] as const)))('walks %s right up to where he may go, %s m off', (walk, room) => {
      const samples = performer.perform([hold(0, { walk })], 1.6, facing, walk === 'forward' ? [-FLOOR_LIMIT, room] : [-room, FLOOR_LIMIT]);
      const went = Math.abs(samples.at(-1)!.place);
      expect(went).toBeGreaterThan(room - CLOSE);
      expect(went).toBeLessThan(room + 0.001);
      expect(samples.at(-1)!.doing.legs).toBe('stand');
      expectToBeClean(samples);
    });
  });
});
