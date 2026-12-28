import { coarserTriangles } from '../../geometry/coarser';
import type { PartGeometry } from '../skinned-part';

/** What each of a fighter's builders makes, under the same names. */
export type BuiltParts<Builders extends Record<string, (made: never) => unknown>> = { [Name in keyof Builders]: ReturnType<Builders[Name]> };

/** Adds triangles about `cell` across, in what the part is measured in, to draw from far away. */
export function withCoarse<Part extends PartGeometry>(part: Part, cell: number): Part {
  return { ...part, coarseIndices: coarserTriangles(part, cell) };
}
