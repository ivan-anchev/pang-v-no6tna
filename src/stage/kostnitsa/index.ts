import { Color, Vector3 } from 'three';
import type { Place, Scenery } from '../place';
import { createBackdrop } from './backdrop';
import { createFloor } from './floor';
import { createFlags } from './flags';
import { createPeople } from './people';
import { createPigeons } from './pigeons';
import { createPosts } from './posts';
import { createStones, loadGrain } from './stones';
import { loadSurroundings } from './surroundings';
import { STONES, SUN } from './taken';
import { createUndergrowth } from './undergrowth';
import { createWetStone } from './wet-stone';

/** How far off the lamp that stands in for the sun is, in metres, and how high up a man it is aimed. */
const LAMP = { away: 6, chest: 0.95 };

/** Костницата on the main square of Gabrovo, on a clear day in May. Blender built it and lit it, as told by `tooling/kostnitsa`. */
export const KOSTNITSA: Place = {
  lamps: {
    key: { colour: new Color(...SUN.colour).getHex(), intensity: SUN.strength, width: 0.02 },
    rims: [{ colour: 0xffffff, intensity: 0 }, { colour: 0xffffff, intensity: 0 }],
    allRound: 1,
    // The sun doesn't turn with them.
    at: () => ({ key: SUN.towards.clone().multiplyScalar(LAMP.away).add(new Vector3(0, LAMP.chest, 0)), rims: [new Vector3(3.2, 3, -3), new Vector3(-3.4, 2.4, -2.6)] }),
    shadowReach: 3.4,
  },
  build: async (renderer, key): Promise<Scenery> => {
    // All at once: nothing waits for a file it doesn't need, and the screen knows from the start how much is still to come.
    const stony = loadGrain().then((grain) => Promise.all([createFloor(key, grain), ...STONES.map((each) => createStones(each, grain))]));
    const [[floor, ...stones], surroundings, posts, people, backdrop, undergrowth] = await Promise.all([stony, loadSurroundings(renderer), createPosts(), createPeople(), createBackdrop(), createUndergrowth(key)]);
    const water = createWetStone(stones[STONES.findIndex(({ name }) => name === 'monument')]!);
    const small = [...backdrop, ...createFlags(), createPigeons(), ...undergrowth, ...people.objects];
    return { objects: [floor, ...stones, posts, water.object, ...small], surroundings: () => surroundings, startle: people.startle, keepClear: people.keepClear, wetPillar: water.wet };
  },
  // To the left a block of stone comes up 2.6 m from there, and he takes 1.8 of them, his arms above his head.
  clearBeyond: { left: 0.8, right: 1.6 },
  filming: { views: { side: { from: new Vector3(0, 0.55, 5.6), at: new Vector3(0, 1.34, 0), lens: 34.5 } }, furthest: 12 },
};
