import partsUrls from 'virtual:baked-parts/no6tna';
import type { FighterDefinition } from '../../character/definition';
import { BODY } from './body/build';
import { dress } from './dress';
import { HEAD } from './head';
import { SKULL_AND_NOSE } from './head-seat';
import { MOVES } from './motion';
import type { Parts } from './parts';
import { createCharacterRig } from './rig';

export const NO6TNA: FighterDefinition<Parts> = {
  name: 'no6tna',
  title: 'No6tna',
  trick: 'Hit',
  partsUrls,
  createRig: ({ hands }) => createCharacterRig(hands),
  moves: MOVES,
  body: [...BODY, ...SKULL_AND_NOSE],
  // His belly gives a little. Next to nothing else on him does.
  flesh: {
    paunch: { perSecond: 3.4, damping: 0.5, give: 0.007 },
    breast: { perSecond: 5, damping: 0.6, give: 0.002 },
  },
  head: HEAD,
  dress,
};
