import type { Corner } from '../fight/presence';
import type { Vec3 } from '../geometry/sdf';
import type { Happening } from '../match/happenings';

/** How much the picture makes of a blow: of a `big` one the match asks for more than of any other heavy one, and the `last` one ends a round. */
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

/** What there is to feel of something that has happened, if it is a blow that has got to somebody. */
export function impactOf(news: Happening): Impact | null {
  if (news.what !== 'landed' && news.what !== 'guarded' && news.what !== 'knocked-out') return null;
  const { what, force, big, by, on, way, held } = news;
  return { weight: what === 'knocked-out' ? 'last' : big ? 'big' : force, share: what === 'guarded' ? GUARDED : 1, by, on, way, held };
}
