import { nearness, type Capsule } from '../geometry/capsule';
import type { Pair } from '../fight/presence';
import { FACINGS, TOWARDS, opposite } from './facing';
import type { Figure } from './figure';

/** Nearer than this is touching, in metres. */
const TOUCHING = 0.001;
/** Further apart than any two men can touch. */
const OUT_OF_REACH = 2;

/**
 * How near two men can stand to each other: their trunks, knees and feet just don't touch, on their feet or down, whichever way
 * round they are. Their hands don't count, as they draw those in. Both have to be put in their places afterwards.
 */
export function nearestApart(one: Figure, other: Figure): number {
  return Math.max(...FACINGS.flatMap((facing) => {
    const [bodies, others] = [one.outlines(facing), other.outlines(opposite(facing))];
    return bodies.flatMap((body) => others.map((against) => touchingAt(body, against, TOWARDS[facing])));
  }));
}

/** How far off `other` has to be along the stage for the two to touch. */
function touchingAt(one: readonly Capsule[], other: readonly Capsule[], towards: 1 | -1): number {
  // Closing in by the least there is between them can't take them past the first touch.
  for (let apart = OUT_OF_REACH; ;) {
    const gap = Math.min(...other.map((part) => moved(part, towards * apart)).flatMap((part) => one.map((mine) => nearness(mine, part).apart)));
    if (gap < TOUCHING) return apart;
    apart -= gap;
  }
}

const moved = ({ from, to, ...radii }: Capsule, by: number): Capsule => ({ from: [from[0] + by, from[1], from[2]], to: [to[0] + by, to[1], to[2]], ...radii });

/** Lets neither man nearer to the other than `least` or further off than `most`, nor `floor` metres from the middle of the stage, and has each know where the other is. */
export function keepApart(men: Pair<Figure>, { least, most, floor }: { least: number; most: number; floor: number }): void {
  men.forEach((figure, i) => {
    const other = men[1 - i]!;
    const { place } = other;
    if (figure.facing === 'right') figure.keepWithin(Math.max(-floor, place - most), place - least, other);
    else figure.keepWithin(place + least, Math.min(floor, place + most), other);
  });
}
