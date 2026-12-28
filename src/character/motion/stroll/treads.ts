import { lerp, smoothstep } from '../../../geometry/sdf';
import { turnBetween, type Course, type Spot } from './course';
import { printOf, type Build, type Lie, type Print, type Prints } from './on-stage';

/** How he sets his feet down as he walks. */
export interface Tread {
  /** From one foot coming down to the other, in metres, and how much of the time a foot is in the air, from 0 to 1. Past a half he runs. */
  stride: number;
  swings: number;
  /** How high a foot is carried, in metres, and how far its heel comes up behind him, in radians. */
  carried: number;
  heel: number;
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
  /** How high the ball of it is over the ground, in metres, and how far its heel is up, or its toes if that is below 0, in radians. */
  up: number;
  heel: number;
  /** How far on its way through the air it is, from 0 to 1, or nothing while it stands. */
  swung: number | null;
}

/** Where both feet are at any time of a walk. One that stands stays where it is. */
export type Treading = (time: number) => Record<Side, Footing>;

const across = (side: Side): Side => (side === 'L' ? 'R' : 'L');

/** Where a foot goes that he is to stand on, with his weight right over it, as he passes `spot`. */
const under = (side: Side, spot: Spot, { apart, out }: Pick<Tread, 'apart' | 'out'>, build: Build, lie: Lie): Print => {
  const way = side === 'L' ? 1 : -1;
  return printOf([way * apart, 0, BALL_AHEAD], way * out, spot, build, lie);
};
/** How far ahead of his weight the ball of a foot is that he stands on, in metres. */
const BALL_AHEAD = 0.05;

/** His feet stand side by side under him there. */
export const standingAt = (spot: Spot, stance: Pick<Tread, 'apart' | 'out'>, build: Build, lie: Lie): Prints => ({ L: under('L', spot, stance, build, lie), R: under('R', spot, stance, build, lie) });

/** How far his sole reaches behind the ball of his foot and ahead of it, with some to spare, in metres. */
const SOLE_REACHES = [-0.24, 0.13] as const;
/** How finely a foot looks for a better place, and how far, in metres. */
const STEPS_ASIDE = Array.from({ length: 13 }, (_, i) => i * 0.02).flatMap((by) => [by, -by]);

/** The nearest place ahead or behind where all of the sole is on the same level: nobody treads on an edge. */
function clearOfEdges(print: Print, lie: Lie): Print {
  const ahead = (by: number) => ({ along: print.along + by * Math.sin(print.way), near: print.near + by * Math.cos(print.way) });
  const lieAhead = (by: number) => lie(ahead(by).along, ahead(by).near);
  const by = STEPS_ASIDE.find((aside) => lieAhead(aside + SOLE_REACHES[0]) === lieAhead(aside + SOLE_REACHES[1]))!;
  return { ...print, ...ahead(by), up: lieAhead(by) };
}

/** Goes from where his feet are to where they are to stand, `leads` first, from `after` until `by`, in seconds, in as many steps as `metres` that far takes him. */
export function treadingOver(from: Prints, to: Prints, course: Course, tread: Tread, build: Build, { leads, after, by, metres, lie }: { leads: Side; after: number; by: number; metres: number; lie: Lie }): Treading {
  const steps = Math.round(metres / tread.stride) + 2;
  // The last of them lands just then.
  const every = (by - after) / (steps - 1 + 2 * tread.swings);
  const swings = 2 * every * tread.swings;
  const falls = Array.from({ length: steps }, (_, i): Footfall => {
    const side = i % 2 === 0 ? leads : across(leads);
    const [lifts, lands] = [after + i * every, after + i * every + swings];
    return { side, lifts, lands, to: i >= steps - 2 ? to[side] : clearOfEdges(under(side, course(lands + every - swings / 2), tread, build, lie), lie) };
  });
  return through(from, falls, tread);
}

/** How far its toes come up before a foot lands, in radians, and how long before it lifts and after it lands it rolls, in seconds. A step shorter than `full`, in metres, has less of it all. */
const ROLLS = { toes: 0.24, before: 0.16, after: 0.08, full: 0.55 };
/** How far on its way through the air a foot has to be up on a step, or may start down from one, from 0 to 1. */
const CLEARS = 0.42;
/** From his heel to the ball of his foot, in metres. */
const SOLE = 0.17;

function through(from: Prints, falls: readonly Footfall[], { carried, heel: kicks }: Tread): Treading {
  const footing = (side: Side, time: number): Footing => {
    const mine = falls.filter((fall) => fall.side === side);
    const at = mine.findLastIndex(({ lifts }) => lifts <= time);
    const [now, next] = [mine[at], mine[at + 1]];
    const was = mine[at - 1]?.to ?? from[side];
    const here = now?.to ?? from[side];
    const pushes = next ? 0.75 * strideShare(here, next.to) * smoothstep(next.lifts - ROLLS.before, next.lifts, time) * kicks : 0;
    if (!now) return { print: here, up: 0, heel: pushes, swung: null };
    const share = strideShare(was, here);
    if (time >= now.lands) {
      const toes = share * ROLLS.toes * (1 - smoothstep(now.lands, now.lands + ROLLS.after, time));
      return { print: here, up: SOLE * Math.sin(toes), heel: pushes - toes, swung: null };
    }
    const swung = (time - now.lifts) / (now.lands - now.lifts);
    const heel = share * (kicks * (0.75 + 0.25 * smoothstep(0, 0.25, swung)) * (1 - smoothstep(0.2, 0.7, swung)) - ROLLS.toes * smoothstep(0.5, 0.95, swung));
    const over = smoothstep(0, 1, swung);
    const climbs = here.up > was.up ? smoothstep(0, CLEARS, swung) : smoothstep(1 - CLEARS, 1, swung);
    return {
      print: { along: lerp(was.along, here.along, over), near: lerp(was.near, here.near, over), up: lerp(was.up, here.up, climbs), way: was.way + over * turnBetween(was.way, here.way) },
      up: carried * lerp(0.5, 1, share) * 16 * (swung * (1 - swung)) ** 2 + SOLE * Math.sin(Math.max(0, -heel)),
      heel, swung,
    };
  };
  return (time) => ({ L: footing('L', time), R: footing('R', time) });
}

const strideShare = (from: Print, to: Print): number => Math.min(1, Math.hypot(to.along - from.along, to.near - from.near) / ROLLS.full);
