import { Group } from 'three';
import { MeshStandardNodeMaterial, type WebGPURenderer } from 'three/webgpu';
import { varying, vertexIndex } from 'three/tsl';
import type { Parts } from '../parts';
import type { Follower, Stance } from '../../../character/following';
import { createNapMaterial, napHeight, type CashmereMaker } from './cashmere';
import { PoseProximity } from '../../../character/rig/pose-proximity';
import type { Rig } from '../../../character/rig/rig';
import { LiveCloth } from '../../../character/cloth/live-cloth';
import { showCloth } from '../../../character/cloth/wear';
import { BODY } from '../body/build';
import { wornGarments } from './worn';

/** The layers of loose fibre over the knit. */
const NAP_LAYERS = [0.35, 0.7, 1];

/** Brushed nickel. */
export const ZIP_METAL = { color: 0xb9b6b0, roughness: 0.32, metalness: 1 };

/** The jacket and trousers he wears. */
export class Clothes implements Follower {
  readonly object = new Group();
  private readonly nap = new Group();
  private readonly cloth: LiveCloth;
  private readonly closeness: PoseProximity[];

  constructor(renderer: WebGPURenderer, parts: Parts, rig: Rig, createCashmere: CashmereMaker) {
    const worn = wornGarments(parts);
    this.cloth = new LiveCloth(renderer, worn, BODY);
    this.closeness = worn.map(({ postures, movedBy }) => new PoseProximity(postures, movedBy, rig));
    const { surface, geometry, metal } = this.cloth;
    this.object.add(
      showCloth(surface, geometry, createCashmere(varying(surface.facing.element(vertexIndex).w))),
      showCloth(surface, metal, new MeshStandardNodeMaterial(ZIP_METAL)),
      this.nap,
    );
    this.nap.add(...NAP_LAYERS.map((level) => showCloth(surface, geometry, createNapMaterial(level), { out: napHeight(level) })));
  }

  /** Says whether he is looked at from near enough to see loose fibres: further off they are thinner than a pixel. */
  seenClose(close: boolean): void {
    this.nap.visible = close;
  }

  advance(seconds: number, stance: Stance): void {
    this.cloth.advance(seconds, this.wearer(stance));
  }

  settle(stance: Stance): void {
    this.cloth.settle(this.wearer(stance));
  }

  calmFolds(share: number): void {
    this.cloth.calm(share);
  }

  dispose(): void {
    this.cloth.dispose();
  }

  private wearer({ matrices }: Stance) {
    return { matrices, closeness: this.closeness.map((proximity) => proximity.weights()) };
  }
}
