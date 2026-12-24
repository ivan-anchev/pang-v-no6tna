import { Group } from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import { varying, vertexIndex } from 'three/tsl';
import { LiveCloth } from '../../../character/cloth/live-cloth';
import { showCloth } from '../../../character/cloth/wear';
import type { Follower, Stance } from '../../../character/following';
import { createCottonMaterial, type CottonLook } from '../../../character/materials/cotton';
import { PoseProximity } from '../../../character/rig/pose-proximity';
import type { Rig } from '../../../character/rig/rig';
import { BODY } from '../body/build';
import { SLEEVE_LEAN } from '../outfit/t-shirt';
import type { Parts } from '../parts';
import { wornGarments } from './worn';

/** Washed and light blue. */
const JERSEY: CottonLook = { colour: 0x849ab3, weave: 'jersey', washed: 0.4, sewn: 0.18, sheer: 0.22, sleeveLean: SLEEVE_LEAN };
/** In the order they are worn in: the shirt, and shorts of olive-khaki twill. */
const COTTONS: readonly CottonLook[] = [
  JERSEY,
  { colour: 0x7b765f, weave: 'twill', washed: 0.16, sewn: 1, sheer: 0.05, sleeveLean: 1 },
];

/** The T-shirt and shorts he wears. */
export class Clothes implements Follower {
  readonly object = new Group();
  private readonly cloth: LiveCloth;
  private readonly closeness: PoseProximity[];

  constructor(renderer: WebGPURenderer, parts: Parts, rig: Rig) {
    const worn = wornGarments(parts);
    this.cloth = new LiveCloth(renderer, worn, BODY);
    this.closeness = worn.map(({ poses, movedBy }) => new PoseProximity(poses, movedBy, rig));
    const { surface, pieces } = this.cloth;
    const foldDepth = varying(surface.facing.element(vertexIndex).w);
    this.object.add(...COTTONS.map((look, garment) => showCloth(surface, pieces[garment]!, createCottonMaterial(look, foldDepth))));
  }

  advance(seconds: number, stance: Stance): void {
    this.cloth.advance(seconds, this.wearer(stance));
  }

  settle(stance: Stance): void {
    this.cloth.settle(this.wearer(stance));
  }

  dispose(): void {
    this.cloth.dispose();
  }

  private wearer({ matrices }: Stance) {
    return { matrices, closeness: this.closeness.map((proximity) => proximity.weights()) };
  }
}
