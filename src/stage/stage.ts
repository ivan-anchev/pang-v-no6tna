import { Scene, type Texture } from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import type { Facing } from '../character';
import { createLights, type Lights } from './lights';
import type { Place, Scenery, Take } from './place';

export interface Stage {
  readonly scene: Scene;
  /** The sun, or the one big lamp. */
  readonly key: Lights['key'];
  /** Keeps the shadows sharp around whoever is `x` metres along the stage. */
  follow: Lights['follow'];
  /** Puts up another place in place of the one that is there. `light` it afterwards. */
  moveTo: (place: Place) => Promise<void>;
  /** Puts the lamps in front of men who face these ways. */
  light: (facing: readonly Facing[]) => void;
  /** A man has been knocked out in front of whoever watches there. */
  startle: () => void;
  /** Leaves out whoever would stand right behind a man in that take, and has everybody back with `null`. For a cut. */
  keepClear: (take: Take | null) => void;
  /** Shows the pillar behind the men as wet as that, from 0, dry, to 1. */
  wetPillar: (share: number) => void;
}

/** One place that has been put up, kept so that coming back to it takes no time. */
interface Built {
  place: Place;
  scenery: Scenery;
  roundThem: Map<string, Texture>;
}

/** A place with its lamps lit. Fighters use `reach` metres either way from its middle. */
export function createStage(renderer: WebGPURenderer, reach: number): Stage {
  const scene = new Scene();
  const { key, rims, follow, swap, stand } = createLights();
  scene.add(key, ...rims);
  const known = new Map<Place, Built>();
  let here: Built | null = null;
  const current = (): Built => {
    if (!here) throw new Error('No place has been put up yet');
    return here;
  };
  return {
    scene,
    key,
    follow,
    moveTo: async (place) => {
      if (here?.place === place) return;
      const next = known.get(place) ?? { place, scenery: await place.build(renderer, key, reach), roundThem: new Map() };
      known.set(place, next);
      if (here) scene.remove(...here.scenery.objects);
      here = next;
      scene.add(...next.scenery.objects);
      scene.environmentIntensity = place.lamps.allRound;
      swap(place.lamps);
    },
    light: (facing) => {
      const { place, scenery, roundThem } = current();
      stand(place.lamps, facing);
      const ways = facing.join();
      const surroundings = roundThem.get(ways) ?? scenery.surroundings(facing);
      roundThem.set(ways, surroundings);
      scene.environment = surroundings;
    },
    startle: () => current().scenery.startle?.(),
    keepClear: (take) => current().scenery.keepClear?.(take),
    wetPillar: (share) => current().scenery.wetPillar?.(share),
  };
}
