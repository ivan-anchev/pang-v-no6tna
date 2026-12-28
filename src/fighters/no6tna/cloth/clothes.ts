import { Group } from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import { attribute, smoothstep } from 'three/tsl';
import { LiveCloth } from '../../../character/cloth/live-cloth';
import { hangOf, showCloth } from '../../../character/cloth/wear';
import type { Level } from '../../../character/detail';
import type { Follower, Stance } from '../../../character/following';
import { createCottonMaterial, type CottonLook } from '../../../character/materials/cotton';
import type { Fabric } from '../../../character/materials/fabric';
import { PoseProximity } from '../../../character/rig/pose-proximity';
import type { Rig } from '../../../character/rig/rig';
import { UNDER_CLOTHES } from '../body/build';
import { SLEEVE_LEAN } from '../outfit/sleeves';
import type { Parts } from '../parts';
import { wornGarments } from './worn';

/** Washed and light blue. */
const JERSEY: CottonLook = { colour: 0x7f9ab8, coarse: 1.7, washed: 0.25, heathered: 0.12, creased: 0.12, sewn: 0.18, sheer: 0.22, sleeveLean: SLEEVE_LEAN };
const TWILL: CottonLook = { colour: 0x7b765f, coarse: 2, washed: 0.22, heathered: 0, creased: 0.25, sewn: 0.6, sheer: 0.05, sleeveLean: 1 };

/** How far his shorts are set back where the shirt can hang over them, in metres: less than his skin is, which is under both. */
const underShirt = smoothstep(0.7, 0.84, attribute<'vec4'>('aCloth', 'vec4').y).mul(0.045);

/** In the order they are worn in: the shirt, and olive-khaki shorts. */
const COTTONS = [{ look: JERSEY }, { look: TWILL, under: underShirt }];

/** The T-shirt and shorts he wears. */
export class Clothes implements Follower {
  readonly object = new Group();

  private constructor(private readonly cloth: LiveCloth, private readonly closeness: readonly PoseProximity[], fabrics: readonly [Fabric, Fabric]) {
    const { surface, pieces } = cloth;
    const hang = hangOf(surface);
    this.object.add(...COTTONS.map(({ look, under }, garment) => showCloth(surface, pieces[garment]!, createCottonMaterial(fabrics[garment]!, look, hang), { under })));
  }

  /** `fabrics` are what the shirt and the shorts are made of. */
  static async create(renderer: WebGPURenderer, parts: Parts, rig: Rig, fabrics: Promise<readonly [Fabric, Fabric]>): Promise<Clothes> {
    const worn = wornGarments(parts);
    const closeness = worn.map(({ postures, movedBy }) => new PoseProximity(postures, movedBy, rig));
    return new Clothes(await LiveCloth.create(renderer, worn, UNDER_CLOTHES), closeness, await fabrics);
  }

  /** Says how much of them there is any use in drawing. */
  showAt(level: Level): void {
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
