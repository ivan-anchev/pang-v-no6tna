import type { Sound } from './sounds';

/** A sound of the square that comes by itself: how many seconds lie between two of them, how loud it is, in decibels, and how far to either side it comes from. */
interface Visitor {
  sound: Sound;
  every: { least: number; most: number };
  level: { least: number; most: number };
  spread: number;
}

/** Birds in the trees on both sides, and the clock on the tower. */
const VISITORS: readonly Visitor[] = [
  { sound: 'bird', every: { least: 2.5, most: 9 }, level: { least: -15, most: -3 }, spread: 0.9 },
  { sound: 'bell', every: { least: 55, most: 130 }, level: { least: -11, most: -9 }, spread: 0 },
];
/** Which side of the picture the tower is on. */
const TOWER_SIDE = -0.35;

export interface Visit {
  sound: Sound;
  level: number;
  side: number;
}

/** What never stops: wind in the trees, and people and cars further off. Each is there twice, from two places in it, so that it comes from all round. */
export const BEDS: readonly (Visit & { from: number })[] = [
  { sound: 'air', level: -13, side: -0.8, from: 0 }, { sound: 'air', level: -13, side: 0.8, from: 0.45 },
  { sound: 'town', level: -10, side: -0.7, from: 0 }, { sound: 'town', level: -10, side: 0.7, from: 0.55 },
];

/** Says what else can be heard of the square as time goes by. */
export class Square {
  private readonly until = VISITORS.map(({ every }) => every.least + Math.random() * (every.most - every.least) * 0.5);

  /** Who comes in the next `seconds`. */
  visits(seconds: number): Visit[] {
    return VISITORS.flatMap(({ sound, every, level, spread }, i) => {
      this.until[i]! -= seconds;
      if (this.until[i]! > 0) return [];
      this.until[i] = between(every);
      return [{ sound, level: between(level), side: spread === 0 ? TOWER_SIDE : spread * (Math.random() * 2 - 1) }];
    });
  }
}

const between = ({ least, most }: { least: number; most: number }): number => least + (most - least) * Math.random();
