/** Plain-array geometry that builders return, so it can cross from a worker to the page. */
export interface PartGeometry {
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
  /** Extra per-vertex shader inputs, by attribute name. */
  extras: Record<string, { array: Float32Array; size: number }>;
}

export interface SkinnedPart extends PartGeometry {
  /** The same part in fewer triangles, for when it is too far off to tell. */
  coarseIndices?: Uint32Array;
  skinIndices: Uint16Array;
  skinWeights: Float32Array;
  /** Bind-space offsets for each further pose the part was shaped in. */
  morphs: Morph[];
}

export interface Morph {
  positions: Float32Array;
  normals: Float32Array;
  /** Changes to the part's `color` extra, which must then have four channels. */
  colours: Float32Array;
}

/** Two parts drawn as one. Both need the same extras and as many morphs. */
export function joinSkinned(a: SkinnedPart, b: SkinnedPart): SkinnedPart {
  const verticesOfA = a.positions.length / 3;
  return {
    positions: joinFloats(a.positions, b.positions),
    normals: joinFloats(a.normals, b.normals),
    indices: Uint32Array.from([...a.indices, ...b.indices.map((index) => index + verticesOfA)]),
    extras: Object.fromEntries(Object.entries(a.extras).map(([name, { array, size }]) => [name, { array: joinFloats(array, b.extras[name]!.array), size }])),
    skinIndices: Uint16Array.from([...a.skinIndices, ...b.skinIndices]),
    skinWeights: joinFloats(a.skinWeights, b.skinWeights),
    morphs: a.morphs.map((morph, i) => {
      const other = b.morphs[i]!;
      return {
        positions: joinFloats(morph.positions, other.positions),
        normals: joinFloats(morph.normals, other.normals),
        colours: joinFloats(morph.colours, other.colours),
      };
    }),
  };
}

function joinFloats(a: Float32Array, b: Float32Array): Float32Array {
  const joined = new Float32Array(a.length + b.length);
  joined.set(a);
  joined.set(b, a.length);
  return joined;
}
