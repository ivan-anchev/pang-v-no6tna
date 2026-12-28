import type { DirectionalLight, Object3D, Texture, Vector3 } from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import type { Facing } from '../character';
import type { Filming } from './cameras';
import type { Lamps } from './lights';

/** Somewhere to fight. The men stand on a level floor at a height of 0, along x. */
export interface Place {
  lamps: Lamps;
  /** Fetches and puts up everything that stands there. The men are lit by `key`, and use `reach` metres either way from the middle of the floor. */
  build: (renderer: WebGPURenderer, key: DirectionalLight, reach: number) => Promise<Scenery>;
  /** How far beyond either end of the floor they fight on a man can end up, in metres, before he lies in something that stands there. */
  clearBeyond: Readonly<Record<Facing, number>>;
  /** Left out where it is the usual. */
  filming?: Filming;
}

/** What is filmed from one cut to the next: where the camera is, moment by moment, and where along the stage the men stand. */
export interface Take {
  from: readonly Vector3[];
  men: readonly number[];
}

/** What stands in a place, once it is up. */
export interface Scenery {
  objects: readonly Object3D[];
  /** The light from all round men who face these ways, which their sunglasses mirror. */
  surroundings: (facing: readonly Facing[]) => Texture;
  /** A man has been knocked out in front of whoever watches there. Left out where nobody does. */
  startle?: () => void;
  /** Leaves out whoever would stand right behind a man in that take, and has everybody back with `null`. For a cut, or they would be seen to vanish. Left out where nobody is. */
  keepClear?: (take: Take | null) => void;
  /** Shows the pillar behind the men as wet as that, from 0, dry, to 1. Left out where there is none. */
  wetPillar?: (share: number) => void;
}
