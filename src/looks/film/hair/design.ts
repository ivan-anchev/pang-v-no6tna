import type { BufferGeometry, Material, Mesh } from 'three';
import type { Vec3 } from '../../../geometry/sdf';
import type { Growth } from './growth';
import type { Cutting } from './locks';
import type { HairPaint } from './material';

/** Everything made for a head has one material. */
export type FinishedMesh = Mesh<BufferGeometry, Material>;

/** How some of his hair is modelled. */
export interface HairDesign extends Cutting {
  /** The region of his own hair in his `hair.pack`, or hair that is only a shade on his skin there. */
  from: string | Growth;
  paint: HairPaint;
  /** It grows on his face and moves with that. Says how much of the colour of the skin under it it takes on, from 0 to 1. */
  onFace?: number;
}

/** An elastic round his hair, square to `way`. */
export interface Tie {
  at: Vec3;
  way: Vec3;
  radius: number;
  thickness: number;
  colour: number;
}
