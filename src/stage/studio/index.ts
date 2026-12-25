import { Vector3 } from 'three';
import { TOWARDS } from '../../character';
import type { Place } from '../place';
import { createRoom } from './room';
import { renderPanels } from './panels';

const KEY_AT = new Vector3(2.6, 4.2, 3.6);
const RIMS_AT = [new Vector3(-3.2, 3.0, -3.0), new Vector3(3.4, 2.2, -2.6)] as const;
const AS_IT_IS = { colour: 0xffffff, intensity: 1 };

/** The grey photo studio, which every look's lamps are set up for. */
export const STUDIO: Place = {
  lamps: {
    // Two who face each other get the big one from halfway between.
    at: (facing) => {
      const way = facing.reduce((sum, each) => sum + TOWARDS[each], 0);
      const turned = new Vector3(way || 1, 1, 1);
      return { key: KEY_AT.clone().setX(KEY_AT.x * way), rims: [RIMS_AT[0].clone().multiply(turned), RIMS_AT[1].clone().multiply(turned)] };
    },
    shadowReach: 2.6,
    tint: { key: AS_IT_IS, rims: [AS_IT_IS, AS_IT_IS], allRound: 1 },
  },
  build: (renderer, key, reach) => ({ objects: createRoom(renderer, key, reach), suns: [], haze: null }),
  surroundings: renderPanels,
};
