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
  /** Loop's smoothing rules: how each new vertex blends the original ones. */
  stencil: Stencil;
}

/** Points that are each a blend of other points: the ones point `i` takes from are at `start[i]` up to `start[i + 1]`. */
export interface Stencil {
  start: Uint32Array;
  from: Uint32Array;
  weight: Float32Array;
}

/** One term of a blend. */
export type Share = readonly [from: number, weight: number];

export function createStencil(blends: readonly (readonly Share[])[]): Stencil {
  const start = new Uint32Array(blends.length + 1);
  blends.forEach((blend, i) => (start[i + 1] = start[i]! + blend.length));
  const terms = blends.flat();
  return { start, from: Uint32Array.from(terms, ([from]) => from), weight: Float32Array.from(terms, ([, weight]) => weight) };
}

/** The blend that makes point `i`. */
export function blendAt({ start, from, weight }: Stencil, i: number): Share[] {
  return Array.from({ length: start[i + 1]! - start[i]! }, (_, n) => [from[start[i]! + n]!, weight[start[i]! + n]!]);
}

/** A blend of points that are themselves blends, in terms of what those are made of. */
export function blendOfBlends(blend: readonly Share[], stencil: Stencil): Share[] {
  const total = new Map<number, number>();
  for (const [point, share] of blend) for (const [from, weight] of blendAt(stencil, point)) total.set(from, (total.get(from) ?? 0) + weight * share);
  return [...total];
}

/** Works the blends out for per-point triples. */
export function applyStencil({ start, from, weight }: Stencil, points: Float32Array): Float32Array {
  const out = new Float32Array((start.length - 1) * 3);
  for (let i = 0; i < start.length - 1; i++)
    for (let term = start[i]!; term < start[i + 1]!; term++)
      for (let axis = 0; axis < 3; axis++) out[i * 3 + axis]! += points[from[term]! * 3 + axis]! * weight[term]!;
  return out;
}

/** One level of Loop subdivision; the topology is worked out once and reused for every pose. */
export function subdivide(indices: Uint32Array, vertexCount: number): Subdivision {
  const stride = vertexCount;
  const edges = [...collectEdges(indices).values()];
  const midpoint = new Map(edges.map((edge, i) => [edgeKey(edge.a, edge.b, stride), vertexCount + i]));
  const rings = vertexRings(edges, vertexCount);
  return {
    indices: splitTriangles(indices, (a, b) => midpoint.get(edgeKey(a, b, stride))!),
    stencil: createStencil([...rings.map(roundVertex), ...edges.map(alongEdge)]),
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

function roundVertex({ neighbours, border }: Ring, v: number): Share[] {
  const ring = border.length === 2 ? border : neighbours;
  const beta = border.length === 2 ? 1 / 8 : loopBeta(ring.length);
  return [[v, 1 - beta * ring.length], ...ring.map((neighbour): Share => [neighbour, beta])];
}

function alongEdge({ a, b, opposite }: Edge): Share[] {
  const [c, d] = opposite;
  if (c === undefined || d === undefined || opposite.length > 2) return [[a, 0.5], [b, 0.5]];
  return [[a, 0.375], [b, 0.375], [c, 0.125], [d, 0.125]];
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
