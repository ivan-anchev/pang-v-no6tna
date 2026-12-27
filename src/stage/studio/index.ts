import { Vector3 } from 'three';
import { TOWARDS } from '../../character';
import type { Place } from '../place';
import { createRoom } from './room';
import { renderPanels } from './panels';

const KEY_AT = new Vector3(2.6, 4.2, 3.6);
const RIMS_AT = [new Vector3(-3.2, 3.0, -3.0), new Vector3(3.4, 2.2, -2.6)] as const;

/** A grey photo studio. */
export const STUDIO: Place = {
  lamps: {
    // A soft box about 60 cm across, with a cool lamp and a warm one behind.
    key: { colour: 0xfff1e2, intensity: 2.3, width: 0.05 },
    rims: [{ colour: 0xcfe0ff, intensity: 2.2 }, { colour: 0xffe3cc, intensity: 1.2 }],
    allRound: 0.85,
    // Two who face each other get the big one from halfway between.
    at: (facing) => {
      const way = facing.reduce((sum, each) => sum + TOWARDS[each], 0);
      const turned = new Vector3(way || 1, 1, 1);
      return { key: KEY_AT.clone().setX(KEY_AT.x * way), rims: [RIMS_AT[0].clone().multiply(turned), RIMS_AT[1].clone().multiply(turned)] };
    },
    shadowReach: 2.6,
  },
  clearBeyond: { left: 1.6, right: 1.6 },
  build: async (renderer, key, reach) => ({ objects: createRoom(renderer, key, reach), surroundings: (facing) => renderPanels(renderer, facing) }),
};
