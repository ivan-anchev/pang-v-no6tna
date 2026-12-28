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
export function coarserTriangles(surface: Surface, cell: number): Uint32Array {
  const standsFor = standIns(surface, cell);
  const { indices } = surface;
  const triangles: number[] = [];
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [standsFor[indices[t]!]!, standsFor[indices[t + 1]!]!, standsFor[indices[t + 2]!]!];
    if (a !== b && b !== c && c !== a) triangles.push(a, b, c);
  }
  return Uint32Array.from(triangles);
}

/** Which vertex each of them becomes. Those in one place, on either side of a seam or an edge, all go to one other place, or the surface would tear there. */
function standIns({ positions, normals, uvs }: Surface, cell: number): Uint32Array {
  const kindOf = (v: number) => {
    const facing = [0, 1, 2].map((axis) => Math.round(normals[v * 3 + axis]!));
    const pictured = uvs ? [0, 1].map((axis) => Math.round(uvs[v * 2 + axis]! / SAME_SIDE)) : [];
    return [...facing, ...pictured].join();
  };
  const standsFor = new Uint32Array(positions.length / 3);
  const kept = new Map<string, ReadonlyMap<string, number>>();
  for (const together of samePlaces(positions)) {
    const kinds = together.map(kindOf);
    const at = [0, 1, 2].map((axis) => Math.round(positions[together[0]! * 3 + axis]! / cell));
    const key = [at.join(), ...[...kinds].sort()].join(';');
    if (!kept.has(key)) kept.set(key, new Map(together.map((v, i) => [kinds[i]!, v])));
    together.forEach((v, i) => (standsFor[v] = kept.get(key)!.get(kinds[i]!)!));
  }
  return standsFor;
}

/** The vertices, with those that are in the same place together. */
function samePlaces(positions: Float32Array): Iterable<number[]> {
  const places = new Map<string, number[]>();
  for (let v = 0; v < positions.length / 3; v++) {
    const place = positions.subarray(v * 3, v * 3 + 3).join();
    const together = places.get(place);
    if (together) together.push(v);
    else places.set(place, [v]);
  }
  return places.values();
}
