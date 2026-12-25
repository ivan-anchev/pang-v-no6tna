import type { BufferGeometry, Material, PerspectiveCamera, Scene } from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import type { Shape } from '../character';
import type { Lighting } from '../stage/lights';
import type { Picture } from '../stage/picture';

/** Everything a look changes. The clothes and moves are the same in all of them. */
export interface Look extends Figure {
  /** Those it draws and shapes in a way of their own, by the name of their folder. */
  men?: Readonly<Record<string, Figure>>;
  lighting: Lighting;
  takePictures: (renderer: WebGPURenderer, scene: Scene, camera: PerspectiveCamera) => Picture;
}

/** How a man looks. */
export interface Figure {
  draw: Drawing;
  shape: Shape;
}

/** What something of this `geometry` is drawn with, given what it was made with. Nothing where a look leaves it out. */
export type Drawing = (made: Material, geometry: BufferGeometry, renderer: WebGPURenderer) => Material | null;
