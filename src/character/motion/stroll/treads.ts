import { lerp, smoothstep } from '../../../geometry/sdf';
import type { Course, Spot } from './course';
import { printOf, type Build, type Print, type Prints } from './on-stage';

/** How he sets his feet down as he walks. */
export interface Tread {
  /** From one foot coming down to the other, and how long a foot is in the air, in seconds. */
  every: number;
  swings: number;
  /** How far to the side of him each foot comes down, in metres of his poses, and how far it points outwards, in radians. */
  apart: number;
  out: number;
}

type Side = 'L' | 'R';
interface Footfall {
  side: Side;
  lifts: number;
  lands: number;
  to: Print;
}

/** One foot at a moment of a walk. */
export interface Footing {
  print: Print;
  /** How high the ball of it is over the floor, in metres, and how far its heel is up, or its toes if that is below 0, in radians. */
  up: number;
  heel: number;
  /** How far on its way through the air it is, from 0 to 1, or nothing while it stands. */
  swung: number | null;
}

/** Where both feet are at any time of a walk. One that stands stays where it is. */
export type Treading = (time: number) => Record<Side, Footing>;

const across = (side: Side): Side => (side === 'L' ? 'R' : 'L');

/** Where a foot goes that he is to stand on, with his weight right over it, as he passes `spot`. */
const under = (side: Side, spot: Spot, { apart, out }: Tread, build: Build): Print => {
  const way = side === 'L' ? 1 : -1;
  return printOf([way * apart, 0, BALL_AHEAD], way * out, spot, build);
};
/** How far ahead of his weight the ball of a foot is that he stands on, in metres. */
const BALL_AHEAD = 0.05;

/** His feet stand together under him there. */
export const standingAt = (spot: Spot, tread: Tread, build: Build): Prints => ({ L: under('L', spot, tread, build), R: under('R', spot, tread, build) });

/** Walks off from where his feet are, after so many seconds, `leads` first. */
export function treadingFrom(from: Prints, course: Course, tread: Tread, build: Build, { leads, after, lasts }: { leads: Side; after: number; lasts: number }): Treading {
  const falls: Footfall[] = [];
  for (let [lifts, side] = [after, leads]; lifts < lasts; [lifts, side] = [lifts + tread.every, across(side)]) {
    const lands = lifts + tread.swings;
    falls.push({ side, lifts, lands, to: under(side, course(lands + stands(tread) / 2), tread, build) });
  }
  return through(from, falls);
}

/** Has been walking for a while, and ends with his feet on `to`, the last of them at `by` and the other a step before. */
export function treadingTo(to: Prints, course: Course, tread: Tread, build: Build, { last, by }: { last: Side; by: number }): Treading {
  const falls: Footfall[] = [];
  for (let [lands, side, left] = [by, last, 2]; lands > -2 * tread.every; [lands, side, left] = [lands - tread.every, across(side), left - 1]) {
    falls.unshift({ side, lifts: lands - tread.swings, lands, to: left > 0 ? to[side] : under(side, course(lands + stands(tread) / 2), tread, build) });
  }
  return through(standingAt(course(0), tread, build), falls);
}

/** How long a foot stands before it is lifted again, in seconds. */
const stands = ({ every, swings }: Tread): number => 2 * every - swings;

/** How high a foot is carried, in metres, how far its heel comes up behind him and its toes before it lands, in radians, and how long before it lifts and after it lands that goes on, in seconds. A step shorter than `full`, in metres, has less of it all. */
const ROLLS = { carried: 0.045, heel: 0.6, toes: 0.24, before: 0.2, after: 0.1, full: 0.55 };
/** From his heel to the ball of his foot, in metres. */
const SOLE = 0.17;

function through(from: Prints, falls: readonly Footfall[]): Treading {
  const footing = (side: Side, time: number): Footing => {
    const mine = falls.filter((fall) => fall.side === side);
    const at = mine.findLastIndex(({ lifts }) => lifts <= time);
    const [now, next] = [mine[at], mine[at + 1]];
    const was = mine[at - 1]?.to ?? from[side];
    const here = now?.to ?? from[side];
    const pushes = next ? 0.75 * strideShare(here, next.to) * smoothstep(next.lifts - ROLLS.before, next.lifts, time) * ROLLS.heel : 0;
    if (!now) return { print: here, up: 0, heel: pushes, swung: null };
    const share = strideShare(was, here);
    if (time >= now.lands) {
      const toes = share * ROLLS.toes * (1 - smoothstep(now.lands, now.lands + ROLLS.after, time));
      return { print: here, up: SOLE * Math.sin(toes), heel: pushes - toes, swung: null };
    }
    const swung = (time - now.lifts) / (now.lands - now.lifts);
    const heel = share * (ROLLS.heel * (0.75 + 0.25 * smoothstep(0, 0.25, swung)) * (1 - smoothstep(0.2, 0.7, swung)) - ROLLS.toes * smoothstep(0.5, 0.95, swung));
    const over = smoothstep(0, 1, swung);
    return {
      print: { along: lerp(was.along, here.along, over), near: lerp(was.near, here.near, over), way: lerp(was.way, here.way, over) },
      up: ROLLS.carried * lerp(0.5, 1, share) * 16 * (swung * (1 - swung)) ** 2 + SOLE * Math.sin(Math.max(0, -heel)),
      heel, swung,
    };
  };
  return (time) => ({ L: footing('L', time), R: footing('R', time) });
}

const strideShare = (from: Print, to: Print): number => Math.min(1, Math.hypot(to.along - from.along, to.near - from.near) / ROLLS.full);
