import { Scene, type Texture } from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import type { Facing } from '../character';
import { createLights, type Lighting, type Lights } from './lights';
import type { Place, Scenery } from './place';

export interface Stage {
  readonly scene: Scene;
  /** Keeps the shadows sharp around whoever is `x` metres along the stage. */
  follow: Lights['follow'];
  /** Clears it and puts up another place. Light it afterwards. */
  moveTo: (place: Place) => void;
  /** Puts the lamps in front of men who face these ways. */
  light: (facing: readonly Facing[]) => void;
  /** Changes the lamps for others. */
  relight: (lighting: Lighting) => void;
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
  const { key, rims, follow, stand, setTo } = createLights();
  scene.add(key, ...rims);
  const known = new Map<Place, Built>();
  let here: Built | null = null;
  const current = (): Built => {
    if (!here) throw new Error('No place has been put up yet');
    return here;
  };
  return {
    scene,
    follow,
    moveTo: (place) => {
      if (here?.place === place) return;
      if (here) scene.remove(...here.scenery.objects);
      here = known.get(place) ?? { place, scenery: place.build(renderer, key, reach), roundThem: new Map() };
      known.set(place, here);
      scene.add(...here.scenery.objects);
      scene.fogNode = here.scenery.haze;
    },
    light: (facing) => {
      const { place, roundThem } = current();
      stand(place.lamps, facing);
      const ways = facing.join();
      const surroundings = roundThem.get(ways) ?? place.surroundings(renderer, facing);
      roundThem.set(ways, surroundings);
      scene.environment = surroundings;
    },
    relight: (lighting) => {
      const { place, scenery } = current();
      setTo(lighting, place.lamps.tint, scenery.suns);
      scene.environmentIntensity = lighting.allRound * place.lamps.tint.allRound;
    },
  };
}
