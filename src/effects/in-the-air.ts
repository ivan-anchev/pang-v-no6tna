import { Mesh, Vector3, type BufferGeometry, type Material } from 'three';
import { AIR, type FLYING } from '../stage/air';

/** The air over the square is never quite still. In metres a second. */
export const BREEZE = new Vector3(0.13, 0.012, -0.05);

/** Moves the air in some place: changes the velocity of what floats there. */
export type Stirs = (at: Vector3, velocity: Vector3, seconds: number) => void;

/** Something in the air. Its vertices are where they are on the stage, whoever it is part of. */
export class StaysOnStage extends Mesh {
  constructor(geometry: BufferGeometry, material: Material, layer: typeof AIR | typeof FLYING = AIR) {
    super(geometry, material);
    this.frustumCulled = false;
    this.layers.set(layer);
  }

  override updateMatrixWorld(): void {
    this.matrixWorld.identity();
  }

  override updateWorldMatrix(): boolean {
    this.matrixWorld.identity();
    return false;
  }
}
