import { TOWARDS } from '../../character/facing';
import type { Corner } from '../../fight/presence';
import { NOTHING, type Held, type Orders } from '../../match/contestant';
import type { MatchView } from '../../match/match';
import { randomFrom } from '../../match/random';
import { sideOf } from '../../match/spacing';
import { TICK } from '../tick';

type Presses = Orders['presses'];
/** Everything a man can do, the way he is pressed for it: likelier the more often it is here. */
const DOES: readonly Presses[] = [
  ['light'], ['light'], ['light'], ['light'], ['heavy'], ['heavy'], ['heavy'], ['light', 'heavy'], ['light', 'heavy'], ['light', 'heavy'], ['special'], ['special'], ['jump'], ['jump', 'heavy'], ['trick'], ['dash-left'], ['dash-right'], ['breather'],
];

/** How likely he is to have a smoke instead for once, and for how long he leaves everything else alone then, in seconds. */
const SMOKES = { chance: 0.06, for: 2.6 };

/** Somebody who hammers at everything there is, now and then for no reason at all, and mostly on his way to the other man. */
export function masher(seed: number, corner: Corner, match: () => MatchView): { next: () => Orders; hurries: () => boolean } {
  const chance = randomFrom(seed);
  let [held, left, smokes]: [Held, number, boolean] = [NOTHING.held, 0, false];
  const turn = (): Presses => {
    smokes = chance() < SMOKES.chance;
    if (smokes) {
      [held, left] = [NOTHING.held, SMOKES.for];
      return ['trick'];
    }
    const towards = TOWARDS.right === -sideOf(corner, match().men) ? 'right' : 'left';
    const away = towards === 'right' ? 'left' : 'right';
    const share = chance();
    [held, left] = [{ walk: share < 0.55 ? towards : share < 0.8 ? away : null, crouch: chance() < 0.25 }, 0.05 + chance() * 0.6];
    return [];
  };
  return {
    next: () => {
      left -= TICK;
      if (left <= 0) return { presses: turn(), held };
      return { held, presses: !smokes && chance() < 0.11 ? DOES[Math.floor(chance() * DOES.length)]! : [] };
    },
    hurries: () => chance() < 0.02,
  };
}
