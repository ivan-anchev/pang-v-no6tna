import { Group } from 'three';
import { MeshStandardNodeMaterial, type WebGPURenderer } from 'three/webgpu';
import { varying, vertexIndex } from 'three/tsl';
import type { Parts } from '../build/parts';
import type { Follower, Stance } from '../following';
import { createNapMaterial, napHeight, type CashmereMaker } from '../materials/cashmere';
import { PoseProximity } from '../rig/pose-proximity';
import type { Rig } from '../rig/rig';
import { LiveCloth } from './live-cloth';
import { showCloth } from './wear';
import { wornGarments } from './worn';

/** The layers of loose fibre over the knit, and how near one has to be to see them, in metres: further off they are thinner than a pixel. */
const NAP_LAYERS = [0.35, 0.7, 1];
const NAP_SHOWS_WITHIN = 2.4;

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
    this.cloth = new LiveCloth(renderer, worn);
    this.closeness = worn.map(({ poses, movedBy }) => new PoseProximity(poses, movedBy, rig));
    const { surface, geometry, metal } = this.cloth;
    this.object.add(
      showCloth(surface, geometry, createCashmere(varying(surface.facing.element(vertexIndex).w))),
      showCloth(surface, metal, new MeshStandardNodeMaterial(ZIP_METAL)),
      this.nap,
    );
    this.nap.add(...NAP_LAYERS.map((level) => showCloth(surface, geometry, createNapMaterial(level), napHeight(level))));
  }

  /** Says how far off he is looked at from, in metres. */
  seenFrom(distance: number): void {
    this.nap.visible = distance < NAP_SHOWS_WITHIN;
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
