import { interleave, type Interleaved } from '../interleaved';
import type { Level } from '../detail';
import type { Links } from '../outfit/cloth-links';
import { NOT_ON_RIM, type Garment, type GarmentCloth } from '../outfit/garment';
import type { WornGarment } from './worn-garment';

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
  /** Per link: the vertex at the other end, how far off it was cut to be, and how hard the fabric pulls when it is further and pushes when it is nearer. */
  links: Float32Array;
}

export interface SurfaceLayout {
  count: number;
  /** Where each garment's surface starts. */
  starts: number[];
  /** All triangles, garment by garment, and after them the fewer ones for each further level. */
  indices: Uint32Array;
  /** The vertices of the cloth itself that have to face the right way for what shows from afar. */
  seenFromAfar: Uint32Array;
  /** Which of `indices` belong to each garment. */
  pieces: Seen[];
  /** Per vertex: where its blend starts and ends, then where the triangles round it start and end. */
  spans: Uint32Array;
  /** Per term of a blend: the vertex of the cloth, and its weight. */
  blends: Float32Array;
  /** Per triangle round a vertex: its other two corners, in order. */
  corners: Uint32Array;
  /** The triangles made of metal. */
  metal: Uint32Array;
  /** Vertices that stand off the cloth: which, whose facing they go by, the vertex above them if they are on the rim, and how far out they stand in micrometres, plus `OUT_FROM`. */
  off: Uint32Array;
}

/** What is drawn of some of the triangles at each level. */
export type Seen = Record<Level, Run>;

/** So many of a list, `from` one on. */
export interface Run {
  from: number;
  count: number;
}

/** How a garment hangs and which bones carry it, per vertex of its cloth. */
export interface HangingLayout {
  count: number;
  /** How many ways it was draped, one after the other in `places`. */
  drapes: number;
  places: Float32Array;
  bones: Uint32Array;
  shares: Float32Array;
}

/** Everything about several garments that the graphics card has to be told before they can be worn. */
export interface ClothesLayout {
  cloth: ClothLayout;
  hanging: HangingLayout[];
  surface: SurfaceLayout;
  /** Per vertex of the surface: where it was before it was worn. */
  flat: Float32Array;
  extras: Interleaved;
}

/** In the order their triangles lie in. */
const LEVELS = ['close', 'afar', 'sparse'] as const satisfies readonly Level[];
/** Added to how far out a vertex stands, which can be less than nothing. */
export const OUT_FROM = 1e5;

/** Swings a second of the loosest cloth and of the tightest, and how soon they die away: at 1 it never swings past. */
const SWINGS = { loosest: 2.6, tightest: 10, damping: 0.42 };
/** The give of cloth that hangs as freely as any here, in metres. */
const LOOSEST_GIVE = 0.045;
/** The share of the way fabric goes, each time round, to where a link wants it. Loops of yarn hardly stretch, but bunch up easily. */
const THREAD = { pull: 1, push: 0.35 };
const CREASE = { pull: 0.12, push: 0.2 };

export function layOutClothes(worn: readonly Pick<WornGarment, 'garment' | 'drapes' | 'thinned' | 'knitted'>[]): ClothesLayout {
  const garments = worn.map(({ garment }) => garment);
  const cloth = layOutCloth(garments);
  const extras = garments.map(({ surface }) => surface.extras);
  return {
    cloth,
    hanging: worn.map(layOutHanging),
    surface: layOutSurface(worn, cloth.starts),
    flat: endToEnd(worn.map(({ garment, knitted }) => knitted ?? garment.surface.extras.aCloth!.array)),
    extras: interleave(extras),
  };
}

function layOutHanging({ garment: { cloth: { hold, skin } }, drapes }: Pick<WornGarment, 'garment' | 'drapes'>): HangingLayout {
  const count = hold.length;
  const places = new Float32Array(count * drapes.length * 4);
  drapes.forEach((drape, d) => {
    for (let v = 0; v < count; v++) for (let axis = 0; axis < 3; axis++) places[(d * count + v) * 4 + axis] = drape[v * 3 + axis]!;
  });
  return { count, drapes: drapes.length, places, bones: Uint32Array.from(skin.indices), shares: skin.weights };
}

function endToEnd(arrays: readonly Float32Array[]): Float32Array {
  const joined = new Float32Array(arrays.reduce((sum, { length }) => sum + length, 0));
  arrays.reduce((from, array) => {
    joined.set(array, from);
    return from + array.length;
  }, 0);
  return joined;
}

function layOutCloth(garments: readonly Garment[]): ClothLayout {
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

function layOutSurface(worn: readonly Pick<WornGarment, 'garment' | 'thinned'>[], clothStarts: readonly number[]): SurfaceLayout {
  const surfaces = worn.map(({ garment: { surface } }) => surface);
  const counts = surfaces.map(({ stencil }) => stencil.start.length - 1);
  const starts = runningTotal(counts);
  const count = counts.reduce((sum, n) => sum + n, 0);
  const spans = new Uint32Array(count * 4);
  const [metal, blends, corners, off]: number[][] = [[], [], [], []];
  surfaces.forEach(({ indices: cloth, metal: teeth, stencil, outerCount, off: standing }, g) => {
    const from = starts[g]!;
    const around = trianglesRound([cloth, teeth], outerCount, standing);
    for (let v = 0; v < counts[g]!; v++) {
      const [blendAt, cornersAt] = [blends!.length / 2, corners!.length / 2];
      for (let term = stencil.start[v]!; term < stencil.start[v + 1]!; term++) blends!.push(clothStarts[g]! + stencil.from[term]!, stencil.weight[term]!);
      for (const corner of around[v] ?? []) corners!.push(from + corner);
      spans.set([blendAt, blends!.length / 2, cornersAt, corners!.length / 2], (from + v) * 4);
    }
    for (const index of teeth) metal!.push(from + index);
    standing.nearest.forEach((nearest, i) => {
      const above = standing.rimBelow[i]!;
      off!.push(from + outerCount + i, from + nearest, above === NOT_ON_RIM ? NOT_ON_RIM : from + above, OUT_FROM + Math.round(standing.out[i]! * 1e6));
    });
  });
  const triangles = worn.map(({ garment: { surface }, thinned }, g) => {
    const placed = (indices: Uint32Array) => indices.map((v) => starts[g]! + v);
    return { close: placed(surface.indices), afar: placed(thinned.afar), sparse: placed(thinned.sparse) };
  });
  const lists = LEVELS.flatMap((level) => triangles.map((each) => each[level]));
  const runs = runsOf(lists);
  const runAt = (level: Level, garment: number) => runs[LEVELS.indexOf(level) * worn.length + garment]!;
  return {
    count, starts, spans,
    seenFromAfar: Uint32Array.from(new Set([...triangles.flatMap(({ afar }) => [...afar]), ...off!.filter((_, i) => i % 4 === 1)])).sort(),
    pieces: worn.map((_, g) => ({ close: runAt('close', g), afar: runAt('afar', g), sparse: runAt('sparse', g) })),
    indices: Uint32Array.from(lists.flatMap((list) => [...list])), metal: Uint32Array.from(metal!), blends: Float32Array.from(blends!), corners: Uint32Array.from(corners!), off: Uint32Array.from(off!),
  };
}

/**
 * For each vertex of the cloth itself, the other two corners of every triangle of it that the vertex belongs to, one after the
 * other; and the same for what is sewn on. Turned-in edges take their facing from the cloth and get none.
 */
function trianglesRound(pieces: readonly Uint32Array[], outerCount: number, { out }: Garment['surface']['off']): number[][] {
  const around = Array.from({ length: outerCount + out.length }, (): number[] => []);
  const turnedIn = (v: number) => v >= outerCount && out[v - outerCount]! < -0.001;
  for (const indices of pieces)
    for (let t = 0; t < indices.length; t += 3) {
      const [a, b, c] = [indices[t]!, indices[t + 1]!, indices[t + 2]!];
      if (turnedIn(a) || turnedIn(b) || turnedIn(c)) continue;
      around[a]!.push(b, c);
      around[b]!.push(c, a);
      around[c]!.push(a, b);
    }
  return around;
}

/** Where each of several lists is once they lie end to end. */
const runsOf = (lists: readonly Uint32Array[]): Run[] => runningTotal(lists.map(({ length }) => length)).map((from, i) => ({ from, count: lists[i]!.length }));

function runningTotal(counts: readonly number[]): number[] {
  let total = 0;
  return counts.map((count) => {
    const start = total;
    total += count;
    return start;
  });
}
