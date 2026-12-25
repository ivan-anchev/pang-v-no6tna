import type { BufferGeometry } from 'three';

/** For a sheet whose rows each go all the way round: the first and the last point of a row are the same place, so they get to face the same way. */
export function closeRings(geometry: BufferGeometry, rows: number, columns: number): void {
  const normals = geometry.getAttribute('normal');
  for (let row = 0; row < rows; row++) {
    const [first, last] = [row * columns, row * columns + columns - 1];
    const sum = [0, 1, 2].map((axis) => normals.getComponent(first, axis) + normals.getComponent(last, axis));
    const length = Math.hypot(...sum) || 1;
    for (const end of [first, last]) normals.setXYZ(end, sum[0]! / length, sum[1]! / length, sum[2]! / length);
  }
}
