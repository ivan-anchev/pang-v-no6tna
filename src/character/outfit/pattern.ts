import type { Sdf, Vec3 } from '../../geometry/sdf';
import type { Bounds } from '../../geometry/surface-nets';
import type { FleshPart } from '../body/body-part';
import type { SkinWeights } from '../rig/skinning';
import type { PushedUp } from './pushed-up';
import type { Strip, Teeth } from './trims';

/** How a garment is cut: its shape around the cutting stance, its openings, and where fabric is spare or sewn. */
export interface GarmentPattern {
  /** The body it is cut round and draped over, in the bind pose. */
  body: readonly FleshPart[];
  shape: Sdf;
  bounds: Bounds;
  /** How far apart the vertices of the cloth are, in metres: a thin fabric folds finer than a thick one. */
  mesh: number;
  /** Positive where the garment has been cut away. */
  cut: Sdf;
  /** How much longer than the shape the fabric is, across and along the limb. */
  slack: (x: number, y: number, z: number) => { along: number; across: number };
  /** How strongly the fabric resists folding, from 0 to 1: more along a zip or in doubled ribbing. */
  firmness: Sdf;
  /** 1 where elastic or a seam keeps the cloth on the body, 0 where it hangs free. */
  hold: Sdf;
  /** How far the cloth can swing from the way it hangs, in metres, where nothing holds it. */
  give: Sdf;
  /**
   * How far the cloth gets from where his body carries it, in metres. Beyond that it isn't loose, but has come off over the end of a
   * limb. A leg of his shorts gets less far, or it would slide back to his hip as his knee comes up, and stand open round his thigh.
   */
  strays: number;
  /** 1 where another garment covers it and it lies flat on his hips. */
  tucked: Sdf;
  /** How much of an opening's edge is turned back inside: 1 where it shows, less where another piece covers it. */
  hem: Sdf;
  /** How thick that makes an edge, from 0 for next to nothing to 1 for a doubled knit. */
  hemThickness: number;
  /** Over what length its open edges are evened out, in metres: 0 leaves them as the cloth's threads run. */
  evenEdges: number;
  /** Distance to the nearest sewn line, with opposite signs on its two sides. */
  seam: Sdf;
  /** Distance across from the middle of a closed zip, and how far inside the opening above it; far off where there is none. */
  zip: (x: number, y: number, z: number) => { across: number; parted: number };
  /** 1 on ribbed knit, with the angle round the opening that the ribs count. */
  rib: (x: number, y: number, z: number) => { amount: number; angle: number };
  /** What is sewn on along lines of its own, and the teeth of its zip. */
  strips: readonly Strip[];
  teeth?: Teeth;
  /** A sleeve or leg that he pushed up into folds. */
  pushedUp?: PushedUp;
  /** How it follows the body between the poses it was draped in. */
  bind: (positions: Float32Array) => SkinWeights;
  /** How many times crinkles are pressed out of it at a place once it is draped: the more, the broader the folds that are left. */
  pressed: Sdf;
  /** Extra room over the hips and thighs for clothes worn underneath. */
  overHips: number;
  /** Direction the knit runs: down the body, or down a sleeve. */
  grain: (x: number, y: number, z: number) => Vec3;
}
