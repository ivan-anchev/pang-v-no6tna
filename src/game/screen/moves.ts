import { ROSTER, type Contender } from '../../fighters';
import type { Corner, Pair } from '../../fight/presence';
import { PLAYER_KEYS, keyName, type KeyMap } from '../players/keys';
import type { Setup } from '../setup';
import { element } from './element';

/** All that can be done in a match, and with which keys. The secret is told to nobody. */
export function movesOf({ against, plays }: Pick<Setup, 'against' | 'plays'>): readonly HTMLElement[] {
  const others: Corner = plays === 0 ? 1 : 0;
  const him = ROSTER[plays];
  return [
    against === 'here' ? keysOf('Player one and player two', [him, ROSTER[others]]) : keysOf(him.title, [him, him]),
    element('p', 'note', 'Tap the same way twice to dash, in or away. Hold away from the other man to block, and crouch as well for low blows. Jump at him to go over. Gamepads work too.'),
  ];
}

/** What each key does, on both halves of the keyboard: the first is the first man's, and the second the second's. */
function keysOf(title: string, men: Pair<Contender>): HTMLElement {
  const row = (label: string, codes: (set: KeyMap, man: Contender) => readonly string[]) =>
    element('div', 'row', element('dt', '', ...PLAYER_KEYS.map((set, i) => element('span', '', ...codes(set, men[i]!).map((code) => element('kbd', '', keyName(code)))))), element('dd', '', label));
  return element('div', 'player', element('h2', '', title),
    element('dl', '', row('Walk', ({ walk }) => [walk.left, walk.right]), row('Dash', ({ walk }) => [walk.right, walk.right]), row('Jump', ({ press }) => [press.jump]), row('Crouch', ({ crouch }) => [crouch])),
    element('dl', '', row('Light', ({ press }) => [press.light]), row('Heavy', ({ press }) => [press.heavy]), row('Throw, or break his', ({ press }) => [press.light, press.heavy]),
      row(calledBy(men, ({ specials }) => specials.up), ({ press }) => [press.special]), row(calledBy(men, ({ specials }) => specials.ahead), ({ walk, press }, { faces }) => [walk[faces], press.special]),
      row('Smoke, powers up the next blow', ({ press }) => [press.trick])));
}

/** What each of them calls it, once if that is the same. */
const calledBy = (men: Pair<Contender>, name: (man: Contender) => string): string => [...new Set(men.map(name))].join(', ');
