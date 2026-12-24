import type { Mesh } from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import { varying, vertexIndex } from 'three/tsl';
import type { Parts } from '../build/parts';
import type { Follower, Stance } from '../following';
import type { CashmereMaker } from '../materials/cashmere';
import { PoseProximity } from '../rig/pose-proximity';
import type { Rig } from '../rig/rig';
import { LiveCloth } from './live-cloth';
import { showCloth } from './wear';
import { wornGarments } from './worn';

/** The jacket and trousers he wears. */
export class Clothes implements Follower {
  readonly object: Mesh;
  private readonly cloth: LiveCloth;
  private readonly closeness: PoseProximity[];

  constructor(renderer: WebGPURenderer, parts: Parts, rig: Rig, createCashmere: CashmereMaker) {
    const worn = wornGarments(parts);
    this.cloth = new LiveCloth(renderer, worn);
    this.closeness = worn.map(({ poses, movedBy }) => new PoseProximity(poses, movedBy, rig));
    this.object = showCloth(this.cloth, createCashmere(varying(this.cloth.surface.facing.element(vertexIndex).w)));
  }

  advance(seconds: number, stance: Stance): void {
    this.cloth.advance(seconds, this.wearer(stance));
  }

  settle(stance: Stance): void {
    this.cloth.settle(this.wearer(stance));
  }

  private wearer({ matrices }: Stance) {
    return { matrices, closeness: this.closeness.map((proximity) => proximity.weights()) };
  }
}
