interface Surface {
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
  /** Where on its picture each vertex is, if it has one. Vertices far apart there stay apart here. */
  uvs?: Float32Array;
}

/** Share of the picture within which two vertices are on the same side of a seam. */
const SAME_SIDE = 0.1;

/**
 * The same surface in fewer triangles, on some of the same vertices: those that share a cell and face much the
 * same way become one of them. Too rough for close by, and all that can be seen from far off.
 */
export function coarserTriangles({ positions, normals, indices, uvs }: Surface, cell: number): Uint32Array {
  const kept = new Map<string, number>();
  const standsFor = Uint32Array.from({ length: positions.length / 3 }, (_, v) => {
    const at = [0, 1, 2].map((axis) => Math.round(positions[v * 3 + axis]! / cell));
    const facing = [0, 1, 2].map((axis) => Math.round(normals[v * 3 + axis]!));
    const pictured = uvs ? [0, 1].map((axis) => Math.round(uvs[v * 2 + axis]! / SAME_SIDE)) : [];
    const key = [...at, ...facing, ...pictured].join();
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
