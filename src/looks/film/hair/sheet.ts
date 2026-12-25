import { BufferAttribute, BufferGeometry } from 'three';
import { closeRings } from '../../../geometry/close-rings';
import type { Vec3 } from '../../../geometry/sdf';

/** One point of a lock of hair. */
export interface HairPoint {
  at: Vec3;
  /** Which lock this is and how far across it, in locks: whole numbers are where two meet. */
  across: number;
  /** Centimetres from the root. */
  along: number;
  /** From 0 in the furrow between two locks to 1 on the back of one. */
  raised: number;
}

/** Hair as a sheet of points, row after row from the roots to the ends. `round` closes every row into a ring. */
export function hairSheet(rows: number, columns: number, round: boolean, pointAt: (row: number, column: number) => HairPoint): BufferGeometry {
  const points = Array.from({ length: rows * columns }, (_, i) => pointAt(Math.floor(i / columns), i % columns));
  const positions = Float32Array.from(points.flatMap(({ at }) => at));
  const indices: number[] = [];
  for (let row = 0; row < rows - 1; row++)
    for (let column = 0; column < columns - 1; column++) {
      const [here, below] = [row * columns + column, (row + 1) * columns + column];
      indices.push(here, below, here + 1, here + 1, below, below + 1);
    }
  const geometry = new BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  if (round) closeRings(geometry, rows, columns);
  geometry.setAttribute('tangent', new BufferAttribute(waysAlong(points, rows, columns), 4));
  geometry.setAttribute('aLock', new BufferAttribute(Float32Array.from(points.flatMap(({ across, along, raised }) => [across, along, raised])), 3));
  return geometry;
}

/** Which way the hair runs at each point, from its roots to its ends. */
function waysAlong(points: readonly HairPoint[], rows: number, columns: number): Float32Array<ArrayBuffer> {
  const ways = new Float32Array(points.length * 4);
  points.forEach((_, i) => {
    const row = Math.floor(i / columns);
    const [before, after] = [points[i - (row > 0 ? columns : 0)]!.at, points[i + (row < rows - 1 ? columns : 0)]!.at];
    const way = after.map((value, axis) => value - before[axis]!);
    const length = Math.hypot(...way) || 1;
    ways.set([...way.map((value) => value / length), 1], i * 4);
  });
  return ways;
}
