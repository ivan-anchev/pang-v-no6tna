/** Connectivity helpers for indexed triangle meshes. */

export interface Edge {
  a: number;
  b: number;
  /** The vertices across from the edge, one per triangle that uses it. */
  opposite: number[];
}

export function collectEdges(indices: Uint32Array): Map<number, Edge> {
  const stride = indices.reduce((max, index) => Math.max(max, index), 0) + 1;
  const edges = new Map<number, Edge>();
  for (let t = 0; t < indices.length; t += 3)
    for (let corner = 0; corner < 3; corner++) {
      const a = indices[t + corner]!;
      const b = indices[t + ((corner + 1) % 3)]!;
      const opposite = indices[t + ((corner + 2) % 3)]!;
      const key = Math.min(a, b) * stride + Math.max(a, b);
      const edge = edges.get(key);
      if (edge) edge.opposite.push(opposite);
      else edges.set(key, { a, b, opposite: [opposite] });
    }
  return edges;
}

export interface Subdivision {
  indices: Uint32Array;
  /** The two parents of each vertex; an original vertex has itself twice. */
  parents: (readonly [number, number])[];
  /** Applies Loop's smoothing rules to per-vertex triples. */
  smooth: (positions: Float32Array) => Float32Array;
}

/** One level of Loop subdivision; the topology is worked out once and reused for every pose. */
export function subdivide(indices: Uint32Array, vertexCount: number): Subdivision {
  const stride = vertexCount;
  const edges = [...collectEdges(indices).values()];
  const midpoint = new Map(edges.map((edge, i) => [edgeKey(edge.a, edge.b, stride), vertexCount + i]));
  const rings = vertexRings(edges, vertexCount);
  return {
    indices: splitTriangles(indices, (a, b) => midpoint.get(edgeKey(a, b, stride))!),
    parents: [
      ...Array.from({ length: vertexCount }, (_, v) => [v, v] as const),
      ...edges.map(({ a, b }) => [a, b] as const),
    ],
    smooth: (positions) => smoothLoop(positions, edges, rings),
  };
}

function edgeKey(a: number, b: number, stride: number): number {
  return Math.min(a, b) * stride + Math.max(a, b);
}

function splitTriangles(indices: Uint32Array, midpoint: (a: number, b: number) => number): Uint32Array {
  const out = new Uint32Array(indices.length * 4);
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t]!, b = indices[t + 1]!, c = indices[t + 2]!;
    const ab = midpoint(a, b), bc = midpoint(b, c), ca = midpoint(c, a);
    out.set([a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca], t * 4);
  }
  return out;
}

interface Ring {
  neighbours: number[];
  /** Set when the vertex lies on an open edge: its two neighbours along it. */
  border: number[];
}

function vertexRings(edges: Edge[], vertexCount: number): Ring[] {
  const rings = Array.from({ length: vertexCount }, (): Ring => ({ neighbours: [], border: [] }));
  for (const { a, b, opposite } of edges) {
    rings[a]!.neighbours.push(b);
    rings[b]!.neighbours.push(a);
    if (opposite.length === 1) {
      rings[a]!.border.push(b);
      rings[b]!.border.push(a);
    }
  }
  return rings;
}

function smoothLoop(positions: Float32Array, edges: Edge[], rings: Ring[]): Float32Array {
  const out = new Float32Array((rings.length + edges.length) * 3);
  rings.forEach(({ neighbours, border }, v) => {
    const ring = border.length === 2 ? border : neighbours;
    const beta = border.length === 2 ? 1 / 8 : loopBeta(ring.length);
    for (let axis = 0; axis < 3; axis++) {
      let sum = 0;
      for (const neighbour of ring) sum += positions[neighbour * 3 + axis]!;
      out[v * 3 + axis] = positions[v * 3 + axis]! * (1 - beta * ring.length) + sum * beta;
    }
  });
  edges.forEach(({ a, b, opposite }, e) => {
    const [c, d] = opposite;
    for (let axis = 0; axis < 3; axis++) {
      const ends = positions[a * 3 + axis]! + positions[b * 3 + axis]!;
      out[(rings.length + e) * 3 + axis] =
        c === undefined || d === undefined || opposite.length > 2
          ? ends / 2
          : ends * 0.375 + (positions[c * 3 + axis]! + positions[d * 3 + axis]!) * 0.125;
    }
  });
  return out;
}

function loopBeta(valence: number): number {
  const c = 0.375 + 0.25 * Math.cos((2 * Math.PI) / valence);
  return (0.625 - c * c) / valence;
}

export function vertexNormals(positions: Float32Array, indices: Uint32Array): Float32Array {
  const normals = new Float32Array(positions.length);
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t]! * 3, b = indices[t + 1]! * 3, c = indices[t + 2]! * 3;
    const ux = positions[b]! - positions[a]!, uy = positions[b + 1]! - positions[a + 1]!, uz = positions[b + 2]! - positions[a + 2]!;
    const vx = positions[c]! - positions[a]!, vy = positions[c + 1]! - positions[a + 1]!, vz = positions[c + 2]! - positions[a + 2]!;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const corner of [a, b, c]) {
      normals[corner]! += nx;
      normals[corner + 1]! += ny;
      normals[corner + 2]! += nz;
    }
  }
  for (let v = 0; v < normals.length; v += 3) {
    const length = Math.hypot(normals[v]!, normals[v + 1]!, normals[v + 2]!) || 1;
    normals[v]! /= length;
    normals[v + 1]! /= length;
    normals[v + 2]! /= length;
  }
  return normals;
}

/** Drops triangles wholly outside `cut` (positive outside) and vertices nothing uses any more. */
export function compact(
  mesh: { positions: Float32Array; indices: Uint32Array },
  keepTriangle: (a: number, b: number, c: number) => boolean,
): { positions: Float32Array; indices: Uint32Array; source: number[] } {
  const remap = new Map<number, number>();
  const source: number[] = [];
  const indices: number[] = [];
  for (let t = 0; t < mesh.indices.length; t += 3) {
    const corners = [mesh.indices[t]!, mesh.indices[t + 1]!, mesh.indices[t + 2]!] as const;
    if (!keepTriangle(...corners)) continue;
    for (const corner of corners) {
      if (!remap.has(corner)) {
        remap.set(corner, source.length);
        source.push(corner);
      }
      indices.push(remap.get(corner)!);
    }
  }
  const positions = new Float32Array(source.length * 3);
  source.forEach((from, to) => positions.set(mesh.positions.subarray(from * 3, from * 3 + 3), to * 3));
  return { positions, indices: new Uint32Array(indices), source };
}
