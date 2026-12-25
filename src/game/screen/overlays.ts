import type { Contender } from '../../fighters';
import type { Pair, Corner } from '../../fight/presence';
import type { MenuMove } from '../menu-keys';
import type { Sound } from '../../sound';
import { Menu, action, level } from './choices';
import { musicCredits } from './credits';
import { element } from './element';

/** Something to choose from in front of the picture. */
export interface Overlay {
  readonly node: HTMLElement;
  move: (how: MenuMove) => void;
}

/** The match stands still until he goes on. How loud it is, is set here too. */
export function pauseScreen(sound: Pick<Sound, 'volume' | 'setVolume'>, goOn: () => void, leave: () => void): Overlay {
  const { sound: loud, music, isMute } = sound.volume;
  const menu = new Menu([
    action('Go on', goOn),
    level('Sound', isMute ? 0 : loud, (share) => sound.setVolume({ sound: share, isMute: false })),
    level('Music', isMute ? 0 : music, (share) => sound.setVolume({ music: share, isMute: false })),
    action('Leave the match', leave),
  ], 0, { back: goOn });
  return { node: element('section', 'overlay pause', element('h2', '', 'Paused'), menu.node, element('p', 'note', 'M turns the sound off and on.'), musicCredits()), move: (how) => menu.move(how) };
}

/** Says who has won, on that side of the picture, and offers another one. */
export function resultScreen(men: Pair<Contender>, winner: Corner, wins: Pair<number>, side: 'left' | 'right', again: () => void, leave: () => void): Overlay {
  const menu = new Menu([action('Rematch', again), action('Back to the start', leave)], 0, { back: leave });
  const score = element('p', 'score', String(wins[0]), element('i', ''), String(wins[1]));
  return { node: element('section', `overlay result ${side}`, element('h2', '', element('span', '', men[winner].title), ' wins'), score, menu.node), move: (how) => menu.move(how) };
}
