import type { Links } from '../outfit/cloth-links';
import { NOT_ON_RIM, type Garment, type GarmentCloth } from '../outfit/garment';

/**
 * Several garments laid end to end in the arrays the graphics card reads, so that one pass moves them all.
 * Four numbers go together everywhere, because that is how it reads them fastest.
 */
export interface ClothLayout {
  /** Vertices of the coarse cloths, and where each garment's start. */
  count: number;
  starts: number[];
  /** Per vertex: how strongly it is drawn to the way it hangs, how that is damped, how far it can swing, and its limb. */
  traits: Float32Array;
  /** Per vertex: where its links start, where the ones along threads end, where they all end, and the room for clothes underneath in tenths of a millimetre. */
  spans: Uint32Array;
  /** Per link: the vertex at the other end, how far off it should be, and how hard the fabric pulls when it is further and pushes when it is nearer. */
  links: Float32Array;
}

export interface SurfaceLayout {
  count: number;
  /** Where each garment's surface starts. */
  starts: number[];
  indices: Uint32Array;
  /** Per vertex: where its blend starts and ends, then where the triangles round it start and end. */
  spans: Uint32Array;
  /** Per term of a blend: the vertex of the cloth, and its weight. */
  blends: Float32Array;
  /** Per triangle round a vertex: its other two corners, in order. */
  corners: Uint32Array;
  /** Vertices on turned-in edges: which, whose facing they share, the vertex above them if they are on the rim, and how far in they lie in micrometres. */
  turned: Uint32Array;
}

/** Swings a second of the loosest cloth and of the tightest, and how soon they die away: at 1 it never swings past. */
const SWINGS = { loosest: 2.6, tightest: 10, damping: 0.42 };
/** The give of cloth that hangs as freely as any here, in metres. */
const LOOSEST_GIVE = 0.045;
/** The share of the way fabric goes, each time round, to where a link wants it. Loops of yarn hardly stretch, but bunch up easily. */
const THREAD = { pull: 1, push: 0.35 };
const CREASE = { pull: 0.12, push: 0.2 };

export function layOutCloth(garments: readonly Garment[]): ClothLayout {
  const cloths = garments.map(({ cloth }) => cloth);
  const counts = cloths.map(({ hold }) => hold.length);
  const starts = runningTotal(counts);
  const count = counts.reduce((sum, n) => sum + n, 0);
  const traits = new Float32Array(count * 4);
  const spans = new Uint32Array(count * 4);
  const links: number[] = [];
  cloths.forEach((cloth, g) => {
    const from = starts[g]!;
    linksByVertex(cloth).forEach(({ threads, others }, v) => {
      const at = links.length / 4;
      for (const { to, rest, pull, push } of [...threads, ...others]) links.push(from + to, rest, pull, push);
      spans.set([at, at + threads.length, links.length / 4, Math.round(cloth.overHips * 1e4)], (from + v) * 4);
      const give = cloth.give[v]! * (1 - cloth.hold[v]!);
      const swings = SWINGS.tightest + (SWINGS.loosest - SWINGS.tightest) * Math.min(1, give / LOOSEST_GIVE);
      const turning = 2 * Math.PI * swings;
      traits.set([turning * turning, 2 * SWINGS.damping * turning, give, cloth.limb[v]!], (from + v) * 4);
    });
  });
  return { count, starts, traits, spans, links: Float32Array.from(links) };
}

interface Link {
  to: number;
  rest: number;
  pull: number;
  push: number;
}

function linksByVertex({ hold, links: { stretch, bend, body, firmness } }: GarmentCloth): { threads: Link[]; others: Link[] }[] {
  const byVertex = Array.from({ length: hold.length }, () => ({ threads: [] as Link[], others: [] as Link[] }));
  const add = ({ a, b, rest }: Links, kind: 'threads' | 'others', strength: (i: number) => Pick<Link, 'pull' | 'push'>) => {
    rest.forEach((length, i) => {
      const [from, to] = [a[i]!, b[i]!];
      byVertex[from]![kind].push({ to, rest: length, ...strength(i) });
      byVertex[to]![kind].push({ to: from, rest: length, ...strength(i) });
    });
  };
  add(stretch, 'threads', () => THREAD);
  add(bend, 'others', () => CREASE);
  add(body, 'others', (i) => ({ pull: 0, push: firmness[i]! }));
  return byVertex;
}

export function layOutSurface(garments: readonly Garment[], clothStarts: readonly number[]): SurfaceLayout {
  const surfaces = garments.map(({ surface }) => surface);
  const counts = surfaces.map(({ stencil }) => stencil.start.length - 1);
  const starts = runningTotal(counts);
  const count = counts.reduce((sum, n) => sum + n, 0);
  const spans = new Uint32Array(count * 4);
  const [indices, blends, corners, turned]: number[][] = [[], [], [], []];
  surfaces.forEach(({ indices: triangles, stencil, outerCount, turned: lip }, g) => {
    const from = starts[g]!;
    const around = trianglesRound(triangles, outerCount);
    for (let v = 0; v < counts[g]!; v++) {
      const [blendAt, cornersAt] = [blends!.length / 2, corners!.length / 2];
      for (let term = stencil.start[v]!; term < stencil.start[v + 1]!; term++) blends!.push(clothStarts[g]! + stencil.from[term]!, stencil.weight[term]!);
      for (const corner of around[v] ?? []) corners!.push(from + corner);
      spans.set([blendAt, blends!.length / 2, cornersAt, corners!.length / 2], (from + v) * 4);
    }
    for (const index of triangles) indices!.push(from + index);
    lip.nearest.forEach((nearest, i) => {
      const above = lip.rimBelow[i]!;
      turned!.push(from + outerCount + i, from + nearest, above === NOT_ON_RIM ? NOT_ON_RIM : from + above, Math.round(lip.inward[i]! * 1e6));
    });
  });
  return {
    count, starts, spans,
    indices: Uint32Array.from(indices!), blends: Float32Array.from(blends!), corners: Uint32Array.from(corners!), turned: Uint32Array.from(turned!),
  };
}

/** For each outer vertex, the other two corners of every outer triangle it belongs to, one after the other. */
function trianglesRound(indices: Uint32Array, outerCount: number): number[][] {
  const around = Array.from({ length: outerCount }, (): number[] => []);
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [indices[t]!, indices[t + 1]!, indices[t + 2]!];
    if (Math.max(a, b, c) >= outerCount) continue;
    around[a]!.push(b, c);
    around[b]!.push(c, a);
    around[c]!.push(a, b);
  }
  return around;
}

function runningTotal(counts: readonly number[]): number[] {
  let total = 0;
  return counts.map((count) => {
    const start = total;
    total += count;
    return start;
  });
}
