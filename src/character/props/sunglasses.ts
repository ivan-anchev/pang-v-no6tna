import { Group, Mesh, type Material } from 'three';
import { Detail } from '../detail';
import type { PartGeometry } from '../skinned-part';
import { toBufferGeometry } from '../to-buffer-geometry';

/** A pair of sunglasses, in head space. */
export class Sunglasses {
  readonly object = new Group();
  private readonly details: readonly Detail[];

  constructor(parts: { frame: PartGeometry; lenses: PartGeometry }, materials: { frame: Material; lens: Material }) {
    const [frame, lenses] = [new Mesh(toBufferGeometry(parts.frame), materials.frame), new Mesh(toBufferGeometry(parts.lenses), materials.lens)];
    frame.castShadow = frame.receiveShadow = true;
    this.object.add(frame, lenses);
    this.details = [{ part: parts.frame, mesh: frame }, { part: parts.lenses, mesh: lenses }].flatMap(({ part, mesh }) => (part.coarseIndices ? [new Detail(mesh.geometry, part.coarseIndices)] : []));
  }

  seenClose(close: boolean): void {
    for (const detail of this.details) detail.show(close);
  }
}
