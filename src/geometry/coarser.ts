/**
 * The same surface in fewer triangles, on some of the same vertices: those that share a cell and face much the
 * same way become one of them. Too rough for close by, and all that can be seen from far off.
 */
export function coarserTriangles({ positions, normals, indices }: { positions: Float32Array; normals: Float32Array; indices: Uint32Array }, cell: number): Uint32Array {
  const kept = new Map<string, number>();
  const standsFor = Uint32Array.from({ length: positions.length / 3 }, (_, v) => {
    const at = [0, 1, 2].map((axis) => Math.round(positions[v * 3 + axis]! / cell));
    const facing = [0, 1, 2].map((axis) => Math.round(normals[v * 3 + axis]!));
    const key = [...at, ...facing].join();
    const first = kept.get(key);
    if (first === undefined) kept.set(key, v);
    return first ?? v;
  });
  const triangles: number[] = [];
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [standsFor[indices[t]!]!, standsFor[indices[t + 1]!]!, standsFor[indices[t + 2]!]!];
    if (a !== b && b !== c && c !== a) triangles.push(a, b, c);
  }
  return Uint32Array.from(triangles);
}
