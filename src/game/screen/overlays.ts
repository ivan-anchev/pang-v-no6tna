import { PLAYER_KEYS, keyName } from '../players/keys';
import type { Facing } from '../../character/facing';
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

/** Says whether the match stands still until he goes on. How loud it is and how good the picture, is set here too. */
export function pauseScreen(says: string, sound: Pick<Sound, 'volume' | 'setVolume'>, venue: Pictured, goOn: () => void, leave: () => void): Overlay {
  const { sound: loud, music, isMute } = sound.volume;
  const menu = new Menu([
    action('Go on', goOn),
    level('Sound', isMute ? 0 : loud, (share) => sound.setVolume({ sound: share, isMute: false })),
    level('Music', isMute ? 0 : music, (share) => sound.setVolume({ music: share, isMute: false })),
    pickOne('Picture', PICTURES, venue.picked, (picked) => venue.pick(picked)),
    action('Leave the match', leave),
  ], 0, { back: goOn });
  return { node: element('section', 'overlay pause', element('h2', '', says), menu.node, element('p', 'note', 'Light and heavy together throw him, or break his throw.'), element('p', 'note', `${PLAYER_KEYS.map(({ press }) => keyName(press.special)).join(' or ')} goes up at him, and with forward held straight in.`), element('p', 'note', 'M turns the sound off and on.'), ...credits()), move: (how) => menu.move(how) };
}

/** Says who has won and offers another one: on the side of the picture that is free, or above their heads and at their feet if none is. */
export function resultScreen(men: Pair<Contender>, winner: Corner, wins: Pair<number>, free: Facing | null, again: () => void, leave: () => void): Overlay {
  const menu = new Menu([action('Rematch', again), action('Back to the start', leave)], 0, { back: leave });
  const score = element('p', 'score', String(wins[0]), element('i', ''), String(wins[1]));
  const node = element('section', `overlay result ${free ?? 'around'}`, element('h2', '', `${men[winner].title} wins`), element('div', 'next', score, menu.node));
  // Its two lines are side by side when they are at their feet.
  return { node, move: (how) => menu.move(how === 'left' ? 'up' : how === 'right' ? 'down' : how) };
}
