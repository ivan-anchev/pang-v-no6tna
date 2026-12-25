import type { BufferGeometry, Material, Object3D } from 'three';
import type { HeadLook } from '../definition';
import type { Carry } from '../materials/hair';
import type { Sagging } from '../materials/skin';
import type { Likeness } from './load-likeness';

/** What a head can be modelled anew from. */
export interface OwnHead {
  likeness: Likeness;
  look: HeadLook;
  /** What moves each region of his hair, for those that move by themselves. */
  carries: Readonly<Record<string, Carry | undefined>>;
  /** What his skin does when his head moves. His own beard goes along with that. */
  cheeks: Sagging;
  /** Makes his own hair, brows and lashes, strand by strand, to go with whatever his face does. `faintest` is as in `HairLook`. */
  makeHair: (faintest?: number) => readonly Object3D[];
}

/** Another head for the same man. All of it is in head space, and none of it is shared with his own. */
export interface ModelledHead {
  /** What is tied to his bones, his face first: that is drawn with fewer triangles from far off. Its morphs are `FACE_MOVES`. */
  skins: readonly { geometry: BufferGeometry; material: Material }[];
  /** Eyeballs that look along +z. */
  eyes: readonly Object3D[];
  /** Whatever else goes along with his head. */
  fittings: readonly Object3D[];
}

export type Remodelling = (his: OwnHead) => ModelledHead;
