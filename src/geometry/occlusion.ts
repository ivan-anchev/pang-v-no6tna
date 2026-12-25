import { length, type Sdf } from './sdf';

/** Ambient light reaching each vertex, 0 to 1, judged by how fast the shape falls away along its normal. */
export function ambientLight(sdf: Sdf, positions: Float32Array, normals: Float32Array, reach: number): Float32Array {
  const steps = 5;
  return Float32Array.from({ length: positions.length / 3 }, (_, v) => {
    const i = v * 3;
    let blocked = 0;
    let weight = 1;
    let total = 0;
    for (let step = 1; step <= steps; step++) {
      const h = (reach * step) / steps;
      const d = sdf(positions[i]! + normals[i]! * h, positions[i + 1]! + normals[i + 1]! * h, positions[i + 2]! + normals[i + 2]! * h);
      blocked += weight * Math.min(1, Math.max(0, (h - d) / h));
      total += weight;
      weight *= 0.75;
    }
    return 1 - blocked / total;
  });
}

/** The same for a mesh whose shape nothing else describes: every vertex stands for a small disc, and shades those that see it within `reach`. */
export function ambientLightOfMesh({ positions, normals, indices }: { positions: Float32Array; normals: Float32Array; indices: Uint32Array }, reach: number): Float32Array {
  const areas = vertexAreas(positions, indices);
  const nearby = createNearby(positions, reach);
  return Float32Array.from(areas, (_, v) => {
    const [x, y, z] = [positions[v * 3]!, positions[v * 3 + 1]!, positions[v * 3 + 2]!];
    const [nx, ny, nz] = [normals[v * 3]!, normals[v * 3 + 1]!, normals[v * 3 + 2]!];
    let blocked = 0;
    for (const other of nearby(x, y, z)) {
      const o = other * 3;
      const [dx, dy, dz] = [positions[o]! - x, positions[o + 1]! - y, positions[o + 2]! - z];
      const away = dx * dx + dy * dy + dz * dz;
      if (away === 0 || away > reach * reach) continue;
      const far = Math.sqrt(away);
      const above = (dx * nx + dy * ny + dz * nz) / far;
      const facing = -(dx * normals[o]! + dy * normals[o + 1]! + dz * normals[o + 2]!) / far;
      if (above <= 0 || facing <= 0) continue;
      blocked += (areas[other]! * above * facing * (1 - far / reach)) / (Math.PI * away + areas[other]!);
    }
    return 1 - Math.min(1, blocked);
  });
}

function vertexAreas(positions: Float32Array, indices: Uint32Array): Float32Array {
  const areas = new Float32Array(positions.length / 3);
  const side = (from: number, to: number, axis: number) => positions[to * 3 + axis]! - positions[from * 3 + axis]!;
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [indices[t]!, indices[t + 1]!, indices[t + 2]!];
    const [ux, uy, uz, vx, vy, vz] = [side(a, b, 0), side(a, b, 1), side(a, b, 2), side(a, c, 0), side(a, c, 1), side(a, c, 2)];
    const third = length(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 6;
    for (const corner of [a, b, c]) areas[corner]! += third;
  }
  return areas;
}

/** Finds the vertices in the cells of a grid round a point. */
function createNearby(positions: Float32Array, cell: number): (x: number, y: number, z: number) => number[] {
  const cells = new Map<string, number[]>();
  const key = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const cellOf = (at: number) => Math.floor(at / cell);
  for (let v = 0; v < positions.length / 3; v++) {
    const at = key(cellOf(positions[v * 3]!), cellOf(positions[v * 3 + 1]!), cellOf(positions[v * 3 + 2]!));
    const inCell = cells.get(at);
    if (inCell) inCell.push(v);
    else cells.set(at, [v]);
  }
  const round = [-1, 0, 1];
  return (x, y, z) => round.flatMap((i) => round.flatMap((j) => round.flatMap((k) => cells.get(key(cellOf(x) + i, cellOf(y) + j, cellOf(z) + k)) ?? [])));
}
