import type { Corner, Force } from '../fight/presence';
import type { Vec3 } from '../geometry/sdf';
import type { Happening } from '../match/happenings';

/** How much the picture makes of a blow: a heavy one that caught a man on his way into his own, or that was smoked for, is `big`, as a throw is, and the `last` one ends a round. */
export type Weight = 'light' | 'medium' | 'heavy' | 'big' | 'last';

/** A blow as whoever watches feels it. */
export interface Impact {
  weight: Weight;
  /** How much of that is left of it, from 0 to 1: a guard takes most of it. */
  share: number;
  by: Corner;
  on: Corner;
  way: Vec3;
  /** How long it holds both men, in seconds of the match. */
  held: number;
}

const GUARDED = 0.3;
/** One that caught him on his way into his own, or that was smoked for, is felt as the next harder one. */
const STRONGER: Record<Force, Weight> = { light: 'medium', medium: 'heavy', heavy: 'big' };

/** What there is to feel of something that has happened, if it is a blow that has got to somebody, a man thrown on his back, or how one was beaten. */
export function impactOf(news: Happening): Impact | null {
  if (news.what !== 'landed' && news.what !== 'guarded' && news.what !== 'slammed' && news.what !== 'knocked-out') return null;
  const { by, on, way, held } = news;
  const felt = { by, on, way, held };
  if (news.what === 'knocked-out') return { weight: 'last', share: 1, ...felt };
  if (news.what === 'slammed') return { weight: 'big', share: 1, ...felt };
  const { force, big, charged } = news;
  return { weight: big || charged ? STRONGER[force] : force, share: news.what === 'guarded' ? GUARDED : 1, ...felt };
}
