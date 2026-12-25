import type { BufferGeometry, Material, Mesh } from 'three';
import type { Vec3 } from '../../../geometry/sdf';
import type { OwnHead } from '../../../character';
import type { HairPaint } from './material';
import type { SweptBack } from './swept-back';

/** Everything made for a head has one material. */
export type FinishedMesh = Mesh<BufferGeometry, Material>;

export interface ModelledHair {
  /** The middle of his skull, as his hair goes round it. */
  middle: Vec3;
  swept: SweptBack;
  paint: HairPaint;
  /** What his hair is tied into at the back, with whatever ties it. */
  tied: (his: OwnHead, paint: HairPaint) => readonly FinishedMesh[];
}
