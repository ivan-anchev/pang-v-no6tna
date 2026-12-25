import { BufferAttribute, BufferGeometry } from 'three';
import type { ComputeNode, WebGPURenderer } from 'three/webgpu';
import type { BodyPart } from '../body/body-part';
import { toClothGeometry } from '../to-buffer-geometry';
import type { Garment } from '../outfit/garment';
import { ClothMemory } from './buffers';
import { layOutCloth, layOutSurface } from './layout';
import { ClothMotion, type Wearer } from './motion';
import { ClothSurface } from './surface';
import type { WornGarment } from './worn-garment';

/** The longest the cloth goes without being pulled back into shape, in seconds. */
const LONGEST_STEP = 1 / 110;
/** Steps the cloth gets to find its shape when he is put somewhere in one jump. */
const SETTLING_STEPS = 24;

/**
 * Clothes that move every frame. The way they were draped, blended and carried by his bones, is where they would hang if he
 * stood still. Each vertex is drawn there like a weight on a spring, so it lags, swings past and settles; the fabric keeps its
 * neighbours the right distance apart, his body keeps it out, and it never strays further than its garment gives.
 * All of it runs on the graphics card.
 */
export class LiveCloth {
  /** What the surface's vertices don't share with any other mesh is in `surface`. */
  readonly geometry: BufferGeometry;
  /** The same, for the parts made of metal. */
  readonly metal: BufferGeometry;
  /** Each garment by itself, in the order they were given, for those that aren't all made of one fabric. */
  readonly pieces: BufferGeometry[];
  readonly surface: ClothSurface;
  private readonly motion: ClothMotion;
  private readonly memory = new ClothMemory();

  constructor(private readonly renderer: WebGPURenderer, worn: readonly WornGarment[], body: readonly BodyPart[]) {
    const garments = worn.map(({ garment }) => garment);
    const cloth = layOutCloth(garments);
    const skin = layOutSurface(garments, cloth.starts);
    this.motion = new ClothMotion(worn, cloth, body, this.memory);
    this.surface = new ClothSurface(this.motion, cloth.count, skin, flatOf(garments), this.memory);
    this.geometry = toClothGeometry(garments.map(({ surface }) => surface.extras), skin.indices);
    this.pieces = skin.pieces.map(({ from, count }) => partOf(this.geometry, from, count));
    this.metal = this.geometry.clone().setIndex(new BufferAttribute(skin.metal, 1));
  }

  /** Moves the clothes on by `seconds`, in which his body went to where `wearer` says. */
  advance(seconds: number, wearer: Wearer): void {
    // When no time has gone by they stay where they are, but where they were before is there too by now: else they would smear for as long as time stands still.
    if (seconds === 0) return void this.renderer.compute(this.surface.passes);
    this.run(this.motion.advance(wearer, seconds, Math.max(1, Math.ceil(seconds / LONGEST_STEP - 1e-6))));
  }

  /** Lets the clothes hang still on him where he is now, for when he has been put there in one jump. */
  settle(wearer: Wearer): void {
    this.run(this.motion.settle(wearer, SETTLING_STEPS * LONGEST_STEP, SETTLING_STEPS));
    // Once more, so that the frame before this one also shows him here, and nothing trails behind the jump.
    this.renderer.compute(this.surface.passes);
  }

  dispose(): void {
    this.memory.release();
  }

  private run(motion: ComputeNode[]): void {
    this.renderer.compute([...motion, ...this.surface.passes]);
  }
}

/** Where each vertex of their surfaces was before they were worn. */
function flatOf(garments: readonly Garment[]): Float32Array {
  return Float32Array.from(garments.flatMap(({ surface }) => [...surface.extras['aCloth']!.array]));
}

/** Some of a geometry's triangles, on the same vertices. */
function partOf(whole: BufferGeometry, from: number, count: number): BufferGeometry {
  const part = new BufferGeometry();
  for (const [name, attribute] of Object.entries(whole.attributes)) part.setAttribute(name, attribute);
  part.setIndex(whole.index);
  part.setDrawRange(from, count);
  return part;
}
