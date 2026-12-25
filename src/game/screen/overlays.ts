import type { Contender } from '../../fighters';
import type { Pair, Corner } from '../../fight/presence';
import type { MenuMove } from '../menu-keys';
import { Menu, action } from './choices';
import { element } from './element';

/** Something to choose from in front of the picture. */
export interface Overlay {
  readonly node: HTMLElement;
  move: (how: MenuMove) => void;
}

/** The match stands still until he goes on. */
export function pauseScreen(goOn: () => void, leave: () => void): Overlay {
  const menu = new Menu([action('Go on', goOn), action('Leave the match', leave)], 0, goOn);
  return { node: element('section', 'overlay pause', element('h2', '', 'Paused'), menu.node), move: (how) => menu.move(how) };
}

/** Says who has won, on that side of the picture, and offers another one. */
export function resultScreen(men: Pair<Contender>, winner: Corner, wins: Pair<number>, side: 'left' | 'right', again: () => void, leave: () => void): Overlay {
  const menu = new Menu([action('Rematch', again), action('Back to the start', leave)], 0, leave);
  const score = element('p', 'score', String(wins[0]), element('i', ''), String(wins[1]));
  return { node: element('section', `overlay result ${side}`, element('h2', '', element('span', '', men[winner].title), ' wins'), score, menu.node), move: (how) => menu.move(how) };
}
