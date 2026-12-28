import { BufferAttribute, BufferGeometry } from 'three';
import type { ComputeNode, WebGPURenderer } from 'three/webgpu';
import type { FleshPart } from '../body/body-part';
import type { Level } from '../detail';
import { toClothGeometry } from '../to-buffer-geometry';
import { aside } from '../aside';
import { letPageDraw } from '../let-page-draw';
import { ClothMemory } from './buffers';
import type { ClothesLayout, Run, Seen } from './layout';
import { ClothMotion, type Wearer } from './motion';
import { ClothSurface } from './surface';
import type { WornGarment } from './worn-garment';

/** The longest the cloth goes without being pulled back into shape, in seconds. */
const LONGEST_STEP = 1 / 110;
/** Steps the cloth gets to find its shape when he is put somewhere in one jump: so many rounds of so many. Each step of a round has passes of its own to be made ready, but every round uses the same. */
const SETTLING = { rounds: 4, steps: 6 };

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
  private level: Level = 'close';
  /** Every geometry that shows some of the cloth, with what is drawn of it. */
  private readonly seen: { geometry: BufferGeometry; triangles: Seen }[];

  private constructor(private readonly renderer: WebGPURenderer, { cloth, hanging, surface, flat, extras }: ClothesLayout, body: readonly FleshPart[]) {
    this.motion = new ClothMotion(hanging, cloth, body, this.memory);
    this.surface = new ClothSurface(this.motion, cloth.count, surface, flat, this.memory);
    this.geometry = toClothGeometry(surface.count, surface.indices, extras);
    this.pieces = surface.pieces.map(() => sharing(this.geometry));
    this.metal = this.geometry.clone().setIndex(new BufferAttribute(surface.metal, 1));
    const wholeAt = (level: Level) => endToEnd(surface.pieces.map((piece) => piece[level]));
    const all = { close: wholeAt('close'), afar: wholeAt('afar'), sparse: wholeAt('sparse') };
    this.seen = [{ geometry: this.geometry, triangles: all }, ...this.pieces.map((geometry, i) => ({ geometry, triangles: surface.pieces[i]! }))];
    this.draw('close');
  }

  /** The garments he wears, laid out and ready on the graphics card. He has to be settled before they are seen. */
  static async create(renderer: WebGPURenderer, worn: readonly WornGarment[], body: readonly FleshPart[]): Promise<LiveCloth> {
    const cloth = new LiveCloth(renderer, await aside('layOutClothes', worn.map(({ garment, drapes, thinned, knitted }) => ({ garment, drapes, thinned, knitted }))), body);
    await cloth.warmUp();
    return cloth;
  }

  /** Runs every pass once, each by itself: the first time they take long to get ready. */
  private async warmUp(): Promise<void> {
    for (const pass of [...this.motion.everyPass(SETTLING.steps), ...this.surface.passes.close, ...this.surface.passes.afar]) {
      this.renderer.compute(pass);
      await letPageDraw();
    }
  }

  /** Says how many of their triangles there is any use in drawing. */
  showAt(level: Level): void {
    if (level === this.level) return;
    if (level === 'close') this.renderer.compute(this.surface.closeOnly);
    this.draw(level);
  }

  private get passes(): ComputeNode[] {
    return this.surface.passes[this.level === 'close' ? 'close' : 'afar'];
  }

  private draw(level: Level): void {
    this.level = level;
    for (const { geometry, triangles } of this.seen) {
      const { from, count } = triangles[level];
      geometry.setDrawRange(from, count);
    }
  }

  /** Moves the clothes on by `seconds`, in which his body went to where `wearer` says. */
  advance(seconds: number, wearer: Wearer): void {
    // When no time has gone by they stay where they are, but where they were before is there too by now: else they would smear for as long as time stands still.
    if (seconds === 0) return void this.renderer.compute(this.passes);
    const steps = Math.max(1, Math.ceil(seconds / LONGEST_STEP - 1e-6));
    this.renderer.compute([...this.motion.advance(wearer, seconds, steps), ...this.passes]);
  }

  /** Lets the clothes hang still on him where he is now, for when he has been put there in one jump. */
  settle(wearer: Wearer): void {
    this.renderer.compute(this.motion.hangStill(wearer));
    for (let round = 0; round < SETTLING.rounds; round++) this.renderer.compute(this.motion.goOn(SETTLING.steps * LONGEST_STEP, SETTLING.steps));
    // Twice, so that the frame before this one also shows him here, and nothing trails behind the jump.
    for (let frame = 0; frame < 2; frame++) this.renderer.compute(this.passes);
  }

  dispose(): void {
    this.memory.release();
  }
}

const endToEnd = (runs: readonly Run[]): Run => ({ from: runs[0]!.from, count: runs.reduce((sum, { count }) => sum + count, 0) });

/** A geometry with the same vertices and triangles, to draw others of them than `whole` does. */
function sharing(whole: BufferGeometry): BufferGeometry {
  const part = new BufferGeometry();
  for (const [name, attribute] of Object.entries(whole.attributes)) part.setAttribute(name, attribute);
  part.setIndex(whole.index);
  return part;
}
