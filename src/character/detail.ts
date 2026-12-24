import { BufferAttribute, type BufferGeometry } from 'three';

/** Draws a geometry with all of its triangles, or only with the few that show from far away. */
export class Detail {
  private readonly all: number;

  constructor(private readonly geometry: BufferGeometry, private readonly fromAfar: Uint32Array) {
    const all = geometry.index!.array;
    this.all = all.length;
    geometry.setIndex(new BufferAttribute(Uint32Array.from([...all, ...fromAfar]), 1));
    this.show(true);
  }

  show(close: boolean): void {
    if (close) this.geometry.setDrawRange(0, this.all);
    else this.geometry.setDrawRange(this.all, this.fromAfar.length);
  }
}
