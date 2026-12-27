import { fewerTriangles } from '../../geometry/fewer';
import { clamp } from '../../geometry/sdf';
import { applyStencil, vertexNormals } from '../../geometry/topology';
import type { Garment, GarmentSurface } from './garment';

/** A garment's surface in fewer triangles, on some of its own vertices. */
export interface Thinned {
  /** For further off than its single stitches can be told. */
  afar: Uint32Array;
  /** No more than gives him his outline and his largest folds: for computers that are too slow for more. */
  sparse: Uint32Array;
}

/** What is left of the triangles. */
const SHARES = { afar: 0.15, sparse: 0.05 };
/**
 * Seams and zips are drawn by how far each point is from one, which only comes out right where that is even across every triangle.
 * So they count as ridges: as steep as this next to one, and flat from `width` metres away on.
 */
const RIDGE = { steepness: 4, width: 0.012 };

/** Leaves out what lies flat however the garment hangs. Its hems, seams and folds stay, all those of any of its `drapes`. */
export function thinOut({ surface }: Garment, drapes: readonly Float32Array[]): Thinned {
  const cloth = surface.indices.filter((_, corner) => cornersAround(surface.indices, corner).every((v) => v < surface.outerCount));
  const hanging = drapes.map((drape) => placeSurface(surface, cloth, drape));
  const all = surface.indices.length / 3;
  const [afar, sparse] = fewerTriangles(surface.indices, [...hanging, withSeamsRaised(surface)], [all * SHARES.afar, all * SHARES.sparse], cloth);
  return { afar: afar!, sparse: sparse! };
}

function cornersAround(indices: Uint32Array, corner: number): Uint32Array {
  const first = corner - (corner % 3);
  return indices.subarray(first, first + 3);
}

/** Where every vertex is once the cloth hangs like `drape`, as `ClothSurface` works it out for what is seen. */
function placeSurface({ stencil, outerCount, off }: GarmentSurface, cloth: Uint32Array, drape: Float32Array): Float32Array {
  const at = applyStencil(stencil, drape);
  const facing = vertexNormals(at.subarray(0, outerCount * 3), cloth);
  off.nearest.forEach((nearest, i) => {
    for (let axis = 0; axis < 3; axis++) at[(outerCount + i) * 3 + axis]! += facing[nearest * 3 + axis]! * off.out[i]!;
  });
  return at;
}

/** The garment as it was cut out, with a ridge along every seam and its zip, and its ribbing raised. */
function withSeamsRaised({ indices, extras }: GarmentSurface): Float32Array {
  const [cut, finish, zip] = [extras['aCloth']!.array, extras['aFinish']!.array, extras['aZip']!.array];
  const flat = cut.filter((_, i) => i % 4 !== 3);
  const facing = vertexNormals(flat, indices);
  return flat.map((place, i) => {
    const vertex = Math.floor(i / 3);
    const [seam, ribbed] = finish.subarray(vertex * 3);
    const [fromSeam, fromZip] = [clamp(seam!, -RIDGE.width, RIDGE.width), Math.min(Math.abs(zip[vertex * 2]!), RIDGE.width)];
    return place + facing[i]! * ((fromSeam + fromZip) * RIDGE.steepness + ribbed! * RIDGE.width);
  });
}
