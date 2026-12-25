import type { DirectionalLight, Object3D, Texture } from 'three';
import type { Node, WebGPURenderer } from 'three/webgpu';
import type { Facing } from '../character';
import type { Filming } from './cameras';
import type { Lamps } from './lights';

/** Somewhere to fight. The men stand on a level floor at a height of 0, along x. */
export interface Place {
  lamps: Lamps;
  /** Fetches and puts up everything that stands there. The men are lit by `key`, and use `reach` metres either way from the middle of the floor. */
  build: (renderer: WebGPURenderer, key: DirectionalLight, reach: number) => Promise<Scenery>;
  /** The light from all round men who face these ways, which their sunglasses mirror. */
  surroundings: (renderer: WebGPURenderer, facing: readonly Facing[]) => Texture;
  /** Left out where it is the usual. */
  filming?: Filming;
}

/** What stands in a place, once it is up. */
export interface Scenery {
  objects: readonly Object3D[];
  /** Lamps of its own that always shine like the key light, for what is too far off for that one's shadows. */
  suns: readonly DirectionalLight[];
  /** What the air does to whatever is far off. */
  haze: Node | null;
}
