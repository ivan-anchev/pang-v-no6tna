import partsUrl from 'virtual:baked-parts/no6tna';
import type { FighterDefinition } from '../../character/definition';
// He moves like Xiao Pang until his own moves are made.
import { MOVES } from '../xiao-pang/motion';
import { dress } from './dress';
import { HEAD } from './head';
import { carry } from './motion/carriage';
import type { Parts } from './parts';
import { createCharacterRig } from './rig';

export const NO6TNA: FighterDefinition<Parts> = {
  name: 'no6tna',
  title: 'No6tna',
  calls: { trick: 'Flex', leap: 'Leap' },
  partsUrl,
  createRig: ({ hands }) => createCharacterRig(hands),
  moves: MOVES,
  carriage: carry,
  // His belly gives a little. Next to nothing else on him does.
  flesh: {
    paunch: { perSecond: 3.4, damping: 0.5, give: 0.007 },
    breast: { perSecond: 5, damping: 0.6, give: 0.002 },
  },
  head: HEAD,
  dress,
};
