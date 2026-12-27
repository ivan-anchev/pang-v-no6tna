import { lerp, smoothstep } from '../../../geometry/sdf';

/** A spot on the stage, in metres along it and near the camera, and which way whoever stands there faces: 0 is towards the camera, and it grows to his left. */
export interface Spot {
  along: number;
  near: number;
  heading: number;
}

/** Where a man is at any time of a walk, in seconds. */
export type Course = (time: number) => Spot;

/** How he gets from standing one way to walking another, or the other way round: how long he turns for, how long he stands meanwhile, and how long he then takes to be up to his pace, in seconds. */
export interface Turn {
  takes: number;
  waits: number;
  getsGoing: number;
}

/** How finely a course is worked out, in seconds. */
const STEP = 1 / 120;
/** How often it is aimed again at where it should end. Each time it misses by far less than before. */
const AIMS = 12;

/** Turns away from where he stands, goes straight over to another spot and turns there as he is to stand, all in `lasts` seconds. */
export function walkingOver(from: Spot, to: Spot, { leaves, arrives, lasts }: { leaves: Turn; arrives: Turn; lasts: number }): Course {
  const [along, near] = [to.along - from.along, to.near - from.near];
  let [way, speed] = [nearest(Math.atan2(along, near), from.heading), Math.hypot(along, near) / lasts];
  const walk = () => {
    const stands = nearest(to.heading, way);
    const headingAt = (time: number) => lerp(lerp(from.heading, way, smoothstep(0, leaves.takes, time)), stands, smoothstep(lasts - arrives.takes, lasts, time));
    const paceAt = (time: number) => speed * smoothstep(leaves.waits, leaves.waits + leaves.getsGoing, time) * smoothstep(arrives.waits, arrives.waits + arrives.getsGoing, lasts - time);
    return spotsAlong(from, headingAt, paceAt, lasts);
  };
  let spots = walk();
  for (let i = 0; i < AIMS; i++) {
    const end = spots.at(-1)!;
    const [gotAlong, gotNear] = [end.along - from.along, end.near - from.near];
    way += nearest(Math.atan2(along, near) - Math.atan2(gotAlong, gotNear), 0);
    speed *= Math.hypot(along, near) / Math.hypot(gotAlong, gotNear);
    spots = walk();
  }
  return between(spots);
}

function spotsAlong(from: Spot, headingAt: (time: number) => number, paceAt: (time: number) => number, lasts: number): Spot[] {
  const spots = [from];
  for (let i = 0; i < Math.round(lasts / STEP); i++) {
    const { along, near } = spots.at(-1)!;
    const [way, goes] = [headingAt((i + 0.5) * STEP), STEP * paceAt((i + 0.5) * STEP)];
    spots.push({ along: along + goes * Math.sin(way), near: near + goes * Math.cos(way), heading: headingAt((i + 1) * STEP) });
  }
  return spots;
}

const between = (spots: readonly Spot[]): Course => (time) => {
  const at = Math.min(Math.max(0, time / STEP), spots.length - 1);
  const [one, other] = [spots[Math.floor(at)]!, spots[Math.ceil(at)]!];
  const share = at - Math.floor(at);
  return { along: lerp(one.along, other.along, share), near: lerp(one.near, other.near, share), heading: lerp(one.heading, other.heading, share) };
};

/** The same way, turned as few times round as it takes to be nearest to another. */
const nearest = (way: number, to: number): number => way + 2 * Math.PI * Math.round((to - way) / (2 * Math.PI));

/** From facing one way to facing another, the short way round. */
export const turnBetween = (from: number, to: number): number => nearest(to - from, 0);
