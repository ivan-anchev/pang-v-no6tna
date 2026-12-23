/** Plain-array geometry that builders return, so it can cross from a worker to the page. */
export interface PartGeometry {
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
  /** Extra per-vertex shader inputs, by attribute name. */
  extras: Record<string, { array: Float32Array; size: number }>;
}

export interface SkinnedPart extends PartGeometry {
  skinIndices: Uint16Array;
  skinWeights: Float32Array;
  /** Bind-space offsets for each further pose the part was shaped in. */
  morphs: { positions: Float32Array; normals: Float32Array }[];
}
