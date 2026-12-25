import type { BufferGeometry, Material, PerspectiveCamera, Scene } from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import type { Shape } from '../character';
import type { Lighting } from '../stage/lights';
import type { Picture } from '../stage/picture';

/** Everything a look changes. The models, clothes and moves are the same in all of them. */
export interface Look {
  draw: Drawing;
  shape: Shape;
  lighting: Lighting;
  takePictures: (renderer: WebGPURenderer, scene: Scene, camera: PerspectiveCamera) => Picture;
}

/** What something of this `geometry` is drawn with, given what it was made with. Nothing where a look leaves it out. */
export type Drawing = (made: Material, geometry: BufferGeometry, renderer: WebGPURenderer) => Material | null;
