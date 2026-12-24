import { Scene } from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import { createLights, renderStudioLight, type Lights } from './lights';
import { createStudio } from './studio';

export interface Stage {
  readonly scene: Scene;
  /** Keeps the shadows sharp around whoever is `x` metres along the stage. */
  follow: Lights['follow'];
}

/** A photo studio with its lamps lit. Fighters use `reach` metres either way from its middle. */
export function createStage(renderer: WebGPURenderer, reach: number): Stage {
  const scene = new Scene();
  scene.environment = renderStudioLight(renderer);
  scene.environmentIntensity = 0.85;
  const { key, rims, follow } = createLights();
  scene.add(...createStudio(renderer, key, reach), key, ...rims);
  return { scene, follow };
}
