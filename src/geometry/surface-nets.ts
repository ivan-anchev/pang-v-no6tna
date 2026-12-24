import type { Sdf, Vec3 } from './sdf';

export interface SurfaceMesh {
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
}

export interface Bounds {
  min: Vec3;
  max: Vec3;
}

interface Grid {
  origin: Vec3;
  cell: number;
  nx: number;
  ny: number;
  nz: number;
  values: Float32Array;
}

const BLOCK = 8;
/** Smooth blends make distances slightly wrong; blocks are only skipped with this much room to spare. */
const SKIP_MARGIN = 1.6;

/** Extracts the zero surface of an SDF as an evenly spaced triangle mesh with exact gradient normals. */
export function meshSdf(sdf: Sdf, bounds: Bounds, cell: number): SurfaceMesh {
  const grid = sampleGrid(sdf, bounds, cell);
  const { cellVertex, positions } = placeVertices(grid);
  snapToSurface(sdf, positions, cell);
  return {
    positions,
    normals: surfaceNormals(sdf, positions, cell * 0.5),
    indices: connectQuads(grid, cellVertex, positions),
  };
}

function sampleGrid(sdf: Sdf, { min, max }: Bounds, cell: number): Grid {
  const nx = Math.ceil((max[0] - min[0]) / cell) + 1;
  const ny = Math.ceil((max[1] - min[1]) / cell) + 1;
  const nz = Math.ceil((max[2] - min[2]) / cell) + 1;
  const grid: Grid = { origin: min, cell, nx, ny, nz, values: new Float32Array(nx * ny * nz) };
  for (let k = 0; k < nz; k += BLOCK)
    for (let j = 0; j < ny; j += BLOCK)
      for (let i = 0; i < nx; i += BLOCK) fillBlock(sdf, grid, i, j, k);
  return grid;
}

function fillBlock(sdf: Sdf, grid: Grid, i0: number, j0: number, k0: number): void {
  const { origin, cell, nx, ny, nz, values } = grid;
  const half = (BLOCK / 2) * cell;
  const centre = sdf(origin[0] + i0 * cell + half, origin[1] + j0 * cell + half, origin[2] + k0 * cell + half);
  const farFromSurface = Math.abs(centre) > (half * Math.sqrt(3) + cell) * SKIP_MARGIN;
  for (let k = k0; k < Math.min(k0 + BLOCK, nz); k++)
    for (let j = j0; j < Math.min(j0 + BLOCK, ny); j++)
      for (let i = i0; i < Math.min(i0 + BLOCK, nx); i++)
        values[i + nx * (j + ny * k)] = farFromSurface
          ? centre
          : sdf(origin[0] + i * cell, origin[1] + j * cell, origin[2] + k * cell);
}

function placeVertices(grid: Grid): { cellVertex: Int32Array; positions: Float32Array } {
  const { origin, cell, nx, ny, nz, values } = grid;
  const cellVertex = new Int32Array(nx * ny * nz).fill(-1);
  const positions: number[] = [];
  const corner = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const base = i + nx * (j + ny * k);
        let inside = 0;
        for (let c = 0; c < 8; c++) {
          const value = values[base + (c & 1) + nx * (((c >> 1) & 1) + ny * (c >> 2))]!;
          corner[c] = value;
          if (value < 0) inside++;
        }
        if (inside === 0 || inside === 8) continue;
        const [x, y, z] = edgeCrossingCentroid(corner);
        cellVertex[base] = positions.length / 3;
        positions.push(origin[0] + (i + x) * cell, origin[1] + (j + y) * cell, origin[2] + (k + z) * cell);
      }
  return { cellVertex, positions: new Float32Array(positions) };
}

function edgeCrossingCentroid(corner: Float32Array): Vec3 {
  let x = 0, y = 0, z = 0, count = 0;
  for (let a = 0; a < 8; a++)
    for (let axis = 1; axis <= 4; axis <<= 1) {
      if (a & axis) continue;
      const va = corner[a]!;
      const vb = corner[a | axis]!;
      if (va < 0 === vb < 0) continue;
      const t = va / (va - vb);
      x += (a & 1) + (axis === 1 ? t : 0);
      y += ((a >> 1) & 1) + (axis === 2 ? t : 0);
      z += (a >> 2) + (axis === 4 ? t : 0);
      count++;
    }
  return [x / count, y / count, z / count];
}

/** Two steps down the gradient, each limited to a cell so vertices never swap places. */
export function snapToSurface(sdf: Sdf, positions: Float32Array, cell: number): void {
  for (let v = 0; v < positions.length; v += 3) {
    const [gx, gy, gz] = gradient(sdf, positions[v]!, positions[v + 1]!, positions[v + 2]!, cell * 0.25);
    const slope = Math.max(gx * gx + gy * gy + gz * gz, 0.25);
    for (let step = 0; step < 2; step++) {
      const d = sdf(positions[v]!, positions[v + 1]!, positions[v + 2]!);
      const move = Math.max(-cell, Math.min(cell, d / slope)) * 0.8;
      positions[v]! -= gx * move;
      positions[v + 1]! -= gy * move;
      positions[v + 2]! -= gz * move;
    }
  }
}

/** Which way the surface faces at points on it, judged from the shape `e` around each. */
export function surfaceNormals(sdf: Sdf, positions: Float32Array, e: number): Float32Array {
  const normals = new Float32Array(positions.length);
  for (let v = 0; v < positions.length; v += 3) {
    const g = gradient(sdf, positions[v]!, positions[v + 1]!, positions[v + 2]!, e);
    const length = Math.hypot(...g) || 1;
    for (let axis = 0; axis < 3; axis++) normals[v + axis] = g[axis]! / length;
  }
  return normals;
}

/** Slope along x, y and z from the corners of a small tetrahedron: a third fewer samples than going each way along each axis. */
function gradient(sdf: Sdf, x: number, y: number, z: number, reach: number): Vec3 {
  const e = reach / Math.sqrt(3);
  const a = sdf(x + e, y - e, z - e), b = sdf(x - e, y - e, z + e);
  const c = sdf(x - e, y + e, z - e), d = sdf(x + e, y + e, z + e);
  return [(a - b - c + d) / (4 * e), (c - a - b + d) / (4 * e), (b - a - c + d) / (4 * e)];
}

function connectQuads(grid: Grid, cellVertex: Int32Array, positions: Float32Array): Uint32Array {
  const { nx, ny, nz, values } = grid;
  const strides = [1, nx, nx * ny] as const;
  const indices: number[] = [];
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const base = i + nx * (j + ny * k);
        const inside = values[base]! < 0;
        for (let axis = 0; axis < 3; axis++) {
          if (inside === values[base + strides[axis]!]! < 0) continue;
          const u = strides[(axis + 1) % 3]!;
          const v = strides[(axis + 2) % 3]!;
          const a = cellVertex[base - u - v]!, b = cellVertex[base - v]!;
          const c = cellVertex[base]!, d = cellVertex[base - u]!;
          if (inside) pushQuad(indices, positions, a, b, c, d);
          else pushQuad(indices, positions, d, c, b, a);
        }
      }
  return new Uint32Array(indices);
}

/** Splits along the shorter diagonal, which keeps triangles well shaped. */
function pushQuad(out: number[], positions: Float32Array, a: number, b: number, c: number, d: number): void {
  if (squaredDistance(positions, a, c) <= squaredDistance(positions, b, d)) out.push(a, b, c, a, c, d);
  else out.push(b, c, d, b, d, a);
}

function squaredDistance(positions: Float32Array, a: number, b: number): number {
  const dx = positions[a * 3]! - positions[b * 3]!;
  const dy = positions[a * 3 + 1]! - positions[b * 3 + 1]!;
  const dz = positions[a * 3 + 2]! - positions[b * 3 + 2]!;
  return dx * dx + dy * dy + dz * dz;
}
