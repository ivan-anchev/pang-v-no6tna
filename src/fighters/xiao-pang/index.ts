import partsUrl from 'virtual:baked-parts/xiao-pang';
import type { FighterDefinition } from '../../character/definition';
import { dress } from './dress';
import { HEAD } from './head';
import { MOVES } from './motion';
import type { Parts } from './parts';
import { createCharacterRig } from './rig';

export const XIAO_PANG: FighterDefinition<Parts> = {
  name: 'xiao-pang',
  title: 'Xiao Pang',
  calls: { trick: 'Smoke', leap: 'Leap' },
  partsUrl,
  createRig: createCharacterRig,
  moves: MOVES,
  // His moves were made on him.
  carriage: (pose) => pose,
  // A heavy man's belly and chest are still again within two or three swings.
  flesh: {
    paunch: { perSecond: 2.7, damping: 0.42, give: 0.02 },
    breast: { perSecond: 3.6, damping: 0.45, give: 0.009 },
  },
  head: HEAD,
  dress,
};
