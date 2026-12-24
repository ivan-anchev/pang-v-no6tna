import { collectEdges } from '../../geometry/topology';

/** Cloth as it was cut out: a mesh with nothing pulling on it yet. */
export interface Fabric {
  positions: Float32Array;
  indices: Uint32Array;
}

/** How a fabric behaves between two of its vertices. */
export interface Weave {
  /** How much longer the fabric is cut than the shape it starts in. */
  slack: (a: number, b: number) => number;
  /** How strongly the fabric resists folding over a few centimetres, from 0 to 1. */
  firmness: (a: number, b: number) => number;
}

/** Pairs of vertices and how far apart the fabric wants them. */
export interface Links {
  a: Uint32Array;
  b: Uint32Array;
  rest: Float32Array;
}

export interface ClothLinks {
  /** Along the threads: these hardly stretch. */
  stretch: Links;
  /** Across each edge, against sharp creases. */
  bend: Links;
  /** Between vertices further apart, which only ever push: the body of a thick knit, which makes few, broad folds. */
  body: Links;
  /** One for each link in `body`. */
  firmness: Float32Array;
}

/** How many edges apart the vertices are that firmness acts between. */
const BODY_REACH = 3;

export function linkCloth(fabric: Fabric, { slack, firmness }: Weave): ClothLinks {
  const edges = [...collectEdges(fabric.indices).values()];
  const spans = acrossRings(edges, fabric.positions.length / 3);
  return {
    stretch: createLinks(edges.map(({ a, b }) => [a, b]), fabric, slack),
    bend: createLinks(
      edges.flatMap(({ opposite: [c, d] }): [number, number][] => (c === undefined || d === undefined ? [] : [[c, d]])),
      fabric, slack,
    ),
    body: createLinks(spans, fabric, slack),
    firmness: Float32Array.from(spans, ([a, b]) => firmness(a, b)),
  };
}

/** Pairs every vertex with those `BODY_REACH` edges away from it, each pair once. */
function acrossRings(edges: readonly { a: number; b: number }[], count: number): [number, number][] {
  const neighbours = Array.from({ length: count }, (): number[] => []);
  for (const { a, b } of edges) {
    neighbours[a]!.push(b);
    neighbours[b]!.push(a);
  }
  return neighbours.flatMap((_, v) => {
    const seen = new Set([v]);
    let ring = [v];
    for (let step = 0; step < BODY_REACH; step++) {
      ring = [...new Set(ring.flatMap((at) => neighbours[at]!))].filter((at) => !seen.has(at));
      ring.forEach((at) => seen.add(at));
    }
    return ring.filter((far, i) => far > v && i % 3 === 0).map((far): [number, number] => [v, far]);
  });
}

function createLinks(pairs: [number, number][], { positions }: Fabric, slack: Weave['slack']): Links {
  const rest = pairs.map(([a, b]) => {
    const length = Math.hypot(
      positions[a * 3]! - positions[b * 3]!,
      positions[a * 3 + 1]! - positions[b * 3 + 1]!,
      positions[a * 3 + 2]! - positions[b * 3 + 2]!,
    );
    return length * slack(a, b);
  });
  return {
    a: Uint32Array.from(pairs, ([a]) => a),
    b: Uint32Array.from(pairs, ([, b]) => b),
    rest: Float32Array.from(rest),
  };
}
