import type { DirectionalLight, Object3D, Texture, Vector3 } from 'three';
import type { Node, WebGPURenderer } from 'three/webgpu';
import type { Facing } from '../character';
import type { Filming } from './cameras';
import type { Lamp } from './lights';

/** Somewhere to fight. The men stand on a level floor at a height of 0, along x. */
export interface Place {
  lamps: PlacedLamps;
  /** Puts up everything that stands there. The men are lit by `key`, and use `reach` metres either way from the middle of the floor. */
  build: (renderer: WebGPURenderer, key: DirectionalLight, reach: number) => Scenery;
  /** The light from all round men who face these ways, which their sunglasses mirror. */
  surroundings: (renderer: WebGPURenderer, facing: readonly Facing[]) => Texture;
  /** Left out where it is the usual. */
  filming?: Filming;
}

/** Where a place has its lamps, and what it does to those a look brings. */
export interface PlacedLamps {
  /** Seen from one man, or from the middle between two, who face these ways. */
  at: (facing: readonly Facing[]) => { key: Vector3; rims: readonly [Vector3, Vector3] };
  /** Half the width of what the key light throws shadows on, in metres. */
  shadowReach: number;
  /** Each colour and strength is multiplied with the look's own. */
  tint: { key: Lamp; rims: readonly [Lamp, Lamp]; allRound: number };
}

export interface Scenery {
  objects: readonly Object3D[];
  /** Lamps of its own that always shine like the key light, for what is too far off for that one's shadows. */
  suns: readonly DirectionalLight[];
  /** What the air does to whatever is far off. */
  haze: Node | null;
}
