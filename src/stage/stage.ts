import { Scene, type Texture } from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import type { Facing } from '../character';
import { createLights, renderStudioLight, type Lighting, type Lights } from './lights';
import { createStudio } from './studio';

export interface Stage {
  readonly scene: Scene;
  /** Keeps the shadows sharp around whoever is `x` metres along the stage. */
  follow: Lights['follow'];
  /** Puts the lamps in front of men who face these ways. */
  light: (facing: readonly Facing[]) => void;
  /** Changes the lamps for others. */
  relight: (lighting: Lighting) => void;
}

/** A photo studio with its lamps lit. Fighters use `reach` metres either way from its middle. */
export function createStage(renderer: WebGPURenderer, reach: number): Stage {
  const scene = new Scene();
  const { key, rims, follow, light, setTo } = createLights();
  const roundThem = new Map<string, Texture>();
  scene.add(...createStudio(renderer, key, reach), key, ...rims);
  return {
    scene,
    follow,
    light: (facing) => {
      light(facing);
      const ways = facing.join();
      const room = roundThem.get(ways) ?? renderStudioLight(renderer, facing);
      roundThem.set(ways, room);
      scene.environment = room;
    },
    relight: (lighting) => {
      setTo(lighting);
      scene.environmentIntensity = lighting.allRound;
    },
  };
}
