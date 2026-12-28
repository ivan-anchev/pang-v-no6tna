import { SHOWS, type Frame, type Picture } from './picture';

/** How clothes can be wrong: he comes through them, he shows in an opening that isn't one of theirs, or they lie on him where he should be bare. */
export const FAULTS = ['through', 'opening', 'over'] as const;
export type Fault = (typeof FAULTS)[number];

export interface Patch {
  fault: Fault;
  /** How large it looks, in square centimetres. */
  area: number;
  /** How far past the edge of his clothes the furthest of it belongs, up them or down from them, in metres. */
  furthest: number;
}

/** How far up a sleeve or a leg he may be seen at its very edge, and how far down from there one may hang, in metres. */
const EDGE = { up: 0.02, down: 0.025 };
/** Cloth this close in front of him lies on him, in metres. Any further, and it is another part of him that it is on. */
const LIES_ON = 0.04;
/** As far as cloth slides over the place on him that it was cut for, in metres. Any further away, and it belongs elsewhere on him. */
const SLIDES = 0.15;
/** He has come through cloth that was cut for a place this near and is this close behind him, in metres. Any further, and it is up a limb that points this way. */
const CAME_THROUGH = { apart: 0.12, ahead: -0.07 };
/** Where cloth is all round him, no more of what is seen of him than this share of it may be seen. */
const BARE = 0.1;

/**
 * Every patch of a picture where his clothes are wrong. A sleeve that slides up a raised arm, a look into the leg of his
 * shorts, and a hand laid on his shirt aren't.
 */
export function faultsIn({ size, shows, hidden, ahead, apart }: Picture, { grain }: Pick<Frame, 'grain'>): Patch[] {
  const shut = shutIn(size, shows, hidden);
  const isWrong: Record<Fault, (pixel: number) => boolean> = {
    through: (pixel) => shows[pixel] === SHOWS.him && hidden[pixel]! > EDGE.up && ahead[pixel]! < 0 && ahead[pixel]! > CAME_THROUGH.ahead && apart[pixel]! < CAME_THROUGH.apart,
    opening: (pixel) => shut[pixel] === 1,
    over: (pixel) => shows[pixel] === SHOWS.cloth && hidden[pixel]! < -EDGE.down && ahead[pixel]! < LIES_ON && apart[pixel]! < SLIDES,
  };
  return FAULTS.flatMap((fault) => patches(size, isWrong[fault]).map((pixels) => (
    { fault, area: pixels.length * (grain * 100) ** 2, furthest: pixels.reduce((most, pixel) => Math.max(most, Math.abs(hidden[pixel]!)), 0) }
  )));
}

/** Where he is seen with none of what may be seen of him beside it: there is cloth all round. */
function shutIn(size: number, shows: Uint8Array, hidden: Float32Array): Uint8Array {
  const shut = new Uint8Array(size * size);
  for (const patch of patches(size, (pixel) => shows[pixel] === SHOWS.him)) {
    const bare = patch.filter((pixel) => hidden[pixel]! <= EDGE.up);
    if (bare.length < BARE * patch.length) for (const pixel of patch) shut[pixel] = 1;
  }
  return shut;
}

/** All pixels that are like that, each with the ones next to it. */
function patches(size: number, belongs: (pixel: number) => boolean): number[][] {
  const seen = new Uint8Array(size * size);
  const found: number[][] = [];
  for (let first = 0; first < seen.length; first++) {
    if (seen[first] || !belongs(first)) continue;
    const patch = [first];
    seen[first] = 1;
    for (const pixel of patch)
      for (const next of [pixel - 1, pixel + 1, pixel - size, pixel + size]) {
        if (seen[next] || !belongs(next)) continue;
        seen[next] = 1;
        patch.push(next);
      }
    found.push(patch);
  }
  return found;
}
