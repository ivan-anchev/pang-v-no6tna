import { lerp, smoothstep } from '../../../geometry/sdf';

/** A spot on the stage, in metres along it and near the camera, and which way whoever stands there faces: 0 is towards the camera, and it grows to his left. */
export interface Spot {
  along: number;
  near: number;
  heading: number;
}

/** Where a man is at any time of a walk, in seconds. */
export type Course = (time: number) => Spot;

/** How he gets from standing one way to walking another. */
export interface Turn {
  /** Which way he walks once he has turned. */
  heading: number;
  /** How long he turns for, how long he stands before he takes his first steps, and how long he then takes to be up to his pace, in seconds. */
  takes: number;
  waits: number;
  getsGoing: number;
}

/** How finely a course is worked out, in seconds. */
const STEP = 1 / 120;

/** Turns away from where he stands and walks off that way, at so many metres a second. */
export const walkingOff = (from: Spot, turn: Turn, speed: number, lasts: number): Course => alongTheWay(from, turn, speed, lasts);

/** The other way round: gets to where he is to stand after `lasts` seconds, from the way `turn` has him come. */
export function comingTo(to: Spot, turn: Turn, speed: number, lasts: number): Course {
  const back = alongTheWay(to, turn, -speed, lasts);
  return (time) => back(lasts - time);
}

function alongTheWay(from: Spot, { heading, takes, waits, getsGoing }: Turn, speed: number, lasts: number): Course {
  const headingAt = (time: number) => lerp(from.heading, heading, smoothstep(0, takes, time));
  const spots = [from];
  for (let time = 0; time < lasts; time += STEP) {
    const { along, near } = spots.at(-1)!;
    const [way, goes] = [headingAt(time + STEP / 2), STEP * speed * smoothstep(waits, waits + getsGoing, time + STEP / 2)];
    spots.push({ along: along + goes * Math.sin(way), near: near + goes * Math.cos(way), heading: headingAt(time + STEP) });
  }
  return (time) => {
    const at = Math.min(Math.max(0, time / STEP), spots.length - 1);
    const [one, other] = [spots[Math.floor(at)]!, spots[Math.ceil(at)]!];
    const share = at - Math.floor(at);
    return { along: lerp(one.along, other.along, share), near: lerp(one.near, other.near, share), heading: lerp(one.heading, other.heading, share) };
  };
}
