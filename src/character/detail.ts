import { BufferAttribute, type BufferGeometry } from 'three';

/** How much of him is drawn: all there is, what can be told from afar, or no more than gives him his outline. */
export type Level = 'close' | 'afar' | 'sparse';

/** Draws a geometry with all of its triangles, or only with the few that show from far away. */
export class Detail {
  private readonly all: number;

  constructor(private readonly geometry: BufferGeometry, private readonly fromAfar: Uint32Array) {
    const all = geometry.index!.array;
    this.all = all.length;
    const both = new Uint32Array(all.length + fromAfar.length);
    both.set(all);
    both.set(fromAfar, all.length);
    geometry.setIndex(new BufferAttribute(both, 1));
    this.show(true);
  }

  show(close: boolean): void {
    if (close) this.geometry.setDrawRange(0, this.all);
    else this.geometry.setDrawRange(this.all, this.fromAfar.length);
  }
}
