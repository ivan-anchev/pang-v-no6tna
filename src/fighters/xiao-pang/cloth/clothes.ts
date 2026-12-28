import { Group } from 'three';
import { MeshStandardNodeMaterial, type WebGPURenderer } from 'three/webgpu';
import { STRANDS } from '../../../stage/traces';
import type { Parts } from '../parts';
import type { Level } from '../../../character/detail';
import type { Follower, Stance } from '../../../character/following';
import { createCashmereMaterial, createNapMaterial, napHeight } from './cashmere';
import type { Fabric } from '../../../character/materials/fabric';
import { PoseProximity } from '../../../character/rig/pose-proximity';
import type { Rig } from '../../../character/rig/rig';
import { LiveCloth } from '../../../character/cloth/live-cloth';
import { hangOf, showCloth } from '../../../character/cloth/wear';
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

  private constructor(private readonly cloth: LiveCloth, private readonly closeness: readonly PoseProximity[], wool: Fabric) {
    const { surface, geometry, metal } = cloth;
    this.object.add(
      showCloth(surface, geometry, createCashmereMaterial(wool, hangOf(surface))),
      showCloth(surface, metal, new MeshStandardNodeMaterial(ZIP_METAL)),
      this.nap,
    );
    this.nap.add(...NAP_LAYERS.map((level) => showCloth(surface, geometry, createNapMaterial(level), { out: napHeight(level) })));
    for (const { layers } of this.nap.children) layers.enable(STRANDS);
  }

  static async create(renderer: WebGPURenderer, parts: Parts, rig: Rig, wool: Promise<Fabric>): Promise<Clothes> {
    const worn = wornGarments(parts);
    const closeness = worn.map(({ postures, movedBy }) => new PoseProximity(postures, movedBy, rig));
    return new Clothes(await LiveCloth.create(renderer, worn, BODY), closeness, await wool);
  }

  /** Says how much of them there is any use in drawing. Loose fibres are thinner than a pixel unless he is close. */
  showAt(level: Level): void {
    this.nap.visible = level === 'close';
    this.cloth.showAt(level);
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

  private wearer({ matrices, heldBy }: Stance) {
    return { matrices, heldBy, closeness: this.closeness.map((proximity) => proximity.weights()) };
  }
}
