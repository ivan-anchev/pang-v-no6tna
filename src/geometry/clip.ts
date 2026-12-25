import type { Share } from './topology';

/** What is left of a mesh: triangles between points that are each a blend of its vertices. */
export interface Clipped {
  blends: Share[][];
  indices: Uint32Array;
}

/** Cuts a mesh along the line where `past`, given for each vertex, crosses 0, and leaves out what is over it. */
export function clip(indices: Uint32Array, past: ArrayLike<number>): Clipped {
  const blends: Share[][] = [];
  const kept = new Map<string, number>();
  const point = (name: string, blend: Share[]) => {
    if (!kept.has(name)) kept.set(name, blends.push(blend) - 1);
    return kept.get(name)!;
  };
  const corner = (v: number) => point(`${v}`, [[v, 1]]);
  const crossing = (a: number, b: number) => {
    const [from, to] = a < b ? [a, b] : [b, a];
    const share = past[from]! / (past[from]! - past[to]!);
    return point(`${from}-${to}`, [[from, 1 - share], [to, share]]);
  };
  const left: number[] = [];
  for (let t = 0; t < indices.length; t += 3) {
    const outline: number[] = [];
    for (const side of [0, 1, 2]) {
      const [here, next] = [indices[t + side]!, indices[t + ((side + 1) % 3)]!];
      if (past[here]! <= 0) outline.push(corner(here));
      if (past[here]! <= 0 !== past[next]! <= 0) outline.push(crossing(here, next));
    }
    for (let i = 2; i < outline.length; i++) left.push(outline[0]!, outline[i - 1]!, outline[i]!);
  }
  return { blends, indices: Uint32Array.from(left) };
}
