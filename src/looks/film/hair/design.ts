import type { BufferGeometry, Material, Mesh } from 'three';
import type { HairRegion } from '../../../character/materials/hair';
import type { Vec3 } from '../../../geometry/sdf';
import type { Growth } from './growth';
import type { Cutting } from './locks';
import type { HairPaint } from './material';

/** Everything made for a head has one material. */
export type FinishedMesh = Mesh<BufferGeometry, Material>;

/** How some of his hair is modelled. */
export interface HairDesign extends Cutting {
  /** The region of his own hair in his `hair.pack`, or hair that is only a shade on his skin there. */
  from: HairRegion | Growth;
  paint: HairPaint;
  /** It grows on his face and moves with that, on his skull, or hangs off both, as a ponytail does. */
  on: 'face' | 'skull' | 'nothing';
  /** How much nearer his skull it lies than it grew, from 0 to 1. */
  flat?: (at: Vec3) => number;
}

/** An elastic round his hair, square to `way`. */
export interface Tie {
  at: Vec3;
  way: Vec3;
  radius: number;
  thickness: number;
  colour: number;
}
