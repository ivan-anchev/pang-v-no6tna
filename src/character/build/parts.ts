import { coarserTriangles } from '../../geometry/coarser';
import type { SkinnedPart } from '../skinned-part';

/** What each of a fighter's `PART_BUILDERS` makes, under the same names. */
export type BuiltParts<Builders extends Record<string, () => unknown>> = { [Name in keyof Builders]: ReturnType<Builders[Name]> };

/** Adds triangles about `cell` metres across, to draw from far away. */
export function withCoarse(part: SkinnedPart, cell: number): SkinnedPart {
  return { ...part, coarseIndices: coarserTriangles(part, cell) };
}
