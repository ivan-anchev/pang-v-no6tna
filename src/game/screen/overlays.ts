import type { Contender } from '../../fighters';
import type { Pair, Corner } from '../../fight/presence';
import type { MenuMove } from '../menu-keys';
import type { Sound } from '../../sound';
import type { Picked } from '../../stage/picked';
import { Menu, action, level, pickOne } from './choices';
import { credits } from './credits';
import { element } from './element';

/** Something to choose from in front of the picture. */
export interface Overlay {
  readonly node: HTMLElement;
  move: (how: MenuMove) => void;
}

/** What there is to pick of a picture. */
const PICTURES: readonly { value: Picked; label: string }[] = [{ value: 'automatic', label: 'Automatic' }, { value: 'best', label: 'Best' }, { value: 'fast', label: 'Fast' }];

/** Something whose picture can be picked. */
interface Pictured {
  readonly picked: Picked;
  pick: (picked: Picked) => void;
}

/** The match stands still until he goes on. How loud it is and how good the picture, is set here too. */
export function pauseScreen(sound: Pick<Sound, 'volume' | 'setVolume'>, venue: Pictured, goOn: () => void, leave: () => void): Overlay {
  const { sound: loud, music, isMute } = sound.volume;
  const menu = new Menu([
    action('Go on', goOn),
    level('Sound', isMute ? 0 : loud, (share) => sound.setVolume({ sound: share, isMute: false })),
    level('Music', isMute ? 0 : music, (share) => sound.setVolume({ music: share, isMute: false })),
    pickOne('Picture', PICTURES, venue.picked, (picked) => venue.pick(picked)),
    action('Leave the match', leave),
  ], 0, { back: goOn });
  return { node: element('section', 'overlay pause', element('h2', '', 'Paused'), menu.node, element('p', 'note', 'M turns the sound off and on.'), ...credits()), move: (how) => menu.move(how) };
}

/** Says who has won, on that side of the picture, and offers another one. */
export function resultScreen(men: Pair<Contender>, winner: Corner, wins: Pair<number>, side: 'left' | 'right', again: () => void, leave: () => void): Overlay {
  const menu = new Menu([action('Rematch', again), action('Back to the start', leave)], 0, { back: leave });
  const score = element('p', 'score', String(wins[0]), element('i', ''), String(wins[1]));
  return { node: element('section', `overlay result ${side}`, element('h2', '', element('span', '', men[winner].title), ' wins'), score, menu.node), move: (how) => menu.move(how) };
}
