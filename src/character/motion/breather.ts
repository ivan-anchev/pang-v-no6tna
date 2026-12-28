import type { Performance } from './performance';
import type { Gait, Tread } from './stroll';

/** What a man does when one of the two walks off for a moment, by how many seconds into it all it is. */
export interface BreatherMoves {
  /** When it is he who goes: he asks for a moment, does what he goes there for, and has his guard up again. On his way his gait takes over. */
  goes: Performance;
  gait: Gait;
  /** How he stands at the pillar. */
  stands: Pick<Tread, 'apart' | 'out'>;
  /** When it is the other man: all he does until that one is back. */
  waits: Performance;
}

/** When he who goes sets off, is there, leaves again and is back in his place, in seconds. */
export const GOES = { from: 0.45, until: 4.65 };
export const COMES_BACK = { from: 7.8, until: 12.1 };
