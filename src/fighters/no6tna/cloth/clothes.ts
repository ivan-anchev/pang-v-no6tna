import { Group, type Texture } from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import { attribute, smoothstep } from 'three/tsl';
import { LiveCloth } from '../../../character/cloth/live-cloth';
import { hangOf, showCloth } from '../../../character/cloth/wear';
import type { Follower, Stance } from '../../../character/following';
import { createCottonMaterial, type CottonLook } from '../../../character/materials/cotton';
import { PoseProximity } from '../../../character/rig/pose-proximity';
import type { Rig } from '../../../character/rig/rig';
import { BODY } from '../body/build';
import { SLEEVE_LEAN } from '../outfit/t-shirt';
import type { Parts } from '../parts';
import { wornGarments } from './worn';

/** Washed and light blue. */
const JERSEY: CottonLook = { colour: 0x7a8b9f, coarse: 1.7, washed: 0.25, sewn: 0.18, sheer: 0.22, sleeveLean: SLEEVE_LEAN };
const TWILL: CottonLook = { colour: 0x7b765f, coarse: 2, washed: 0.22, sewn: 0.6, sheer: 0.05, sleeveLean: 1 };

/** How far his shorts are set back where the shirt can hang over them, in metres: less than his skin is, which is under both. */
const underShirt = smoothstep(0.7, 0.78, attribute<'vec4'>('aCloth', 'vec4').y).mul(0.03);

/** In the order they are worn in: the shirt, and olive-khaki shorts. */
const COTTONS = [{ look: JERSEY }, { look: TWILL, under: underShirt }];

/** The T-shirt and shorts he wears. */
export class Clothes implements Follower {
  readonly object = new Group();
  private readonly cloth: LiveCloth;
  private readonly closeness: PoseProximity[];

  /** The scans are of what the shirt and the shorts are made of. */
  constructor(renderer: WebGPURenderer, parts: Parts, rig: Rig, scans: readonly [Texture, Texture]) {
    const worn = wornGarments(parts);
    this.cloth = new LiveCloth(renderer, worn, BODY);
    this.closeness = worn.map(({ postures, movedBy }) => new PoseProximity(postures, movedBy, rig));
    const { surface, pieces } = this.cloth;
    const hang = hangOf(surface);
    this.object.add(...COTTONS.map(({ look, under }, garment) => showCloth(surface, pieces[garment]!, createCottonMaterial(scans[garment]!, look, hang), { under })));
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
