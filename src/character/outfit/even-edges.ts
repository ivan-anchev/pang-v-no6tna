import { applyStencil, blendAt, blendOfBlends, collectEdges, createStencil, type Share, type Stencil } from '../../geometry/topology';

/** How far along an edge a vertex looks for its neighbours, in evening radii. Further off they count for next to nothing. */
const FAR = 2.5;

/**
 * Makes every open edge of a surface run evenly: each of its vertices becomes a blend of those along the edge, less the further
 * off they lie, where `radius` metres is far. The threads of the cloth are much coarser than a hem, which would show as corners.
 */
export function evenEdges(stencil: Stencil, indices: Uint32Array, cloth: Float32Array, radius: number): Stencil {
  if (radius === 0) return stencil;
  const flat = applyStencil(stencil, cloth);
  const alongEdge = neighboursAlongEdges(indices);
  return createStencil(Array.from({ length: stencil.start.length - 1 }, (_, v) => {
    const beside = alongEdge.get(v);
    return beside?.length === 2 ? blendOfBlends(near(v, alongEdge, flat, radius), stencil) : blendAt(stencil, v);
  }));
}

function neighboursAlongEdges(indices: Uint32Array): Map<number, number[]> {
  const beside = new Map<number, number[]>();
  for (const { a, b, opposite } of collectEdges(indices).values()) {
    if (opposite.length > 1) continue;
    for (const [from, to] of [[a, b], [b, a]] as const) beside.set(from, [...(beside.get(from) ?? []), to]);
  }
  return beside;
}

/** The vertices along the edge on both sides of one, and how much each counts: together 1. */
function near(vertex: number, alongEdge: ReadonlyMap<number, readonly number[]>, flat: Float32Array, radius: number): Share[] {
  const apart = (a: number, b: number) => Math.hypot(flat[a * 3]! - flat[b * 3]!, flat[a * 3 + 1]! - flat[b * 3 + 1]!, flat[a * 3 + 2]! - flat[b * 3 + 2]!);
  const counts = new Map([[vertex, 1]]);
  for (const first of alongEdge.get(vertex)!) {
    let [before, at, way] = [vertex, first, apart(vertex, first)];
    while (way < FAR * radius && at !== vertex) {
      counts.set(at, (counts.get(at) ?? 0) + Math.exp(-0.5 * (way / radius) ** 2));
      const next = alongEdge.get(at)!.find((v) => v !== before);
      if (next === undefined) break;
      [before, at, way] = [at, next, way + apart(at, next)];
    }
  }
  const total = [...counts.values()].reduce((sum, count) => sum + count, 0);
  return [...counts].map(([v, count]): Share => [v, count / total]);
}
