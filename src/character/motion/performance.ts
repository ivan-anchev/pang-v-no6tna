import { smoothstep, type Vec3 } from '../../geometry/sdf';
import { add, normalize } from '../../geometry/vec';
import type { Arm } from '../rig/loose-arms';
import { addPose, type PartialPose, type Pose } from '../rig/pose';
import type { Side } from '../rig/skeleton';
import { bearingOf, bothArms, type Bearing } from './bearing';
import type { Course } from './courses';
import { swing } from './idle';
import { courseThrough, createMove } from './track';

/** One moment of a performance. Whatever it leaves out glides on between the moments that do say it. */
export interface Beat {
  time: number;
  pose?: PartialPose;
  L?: Partial<Arm>;
  R?: Partial<Arm>;
}

/** What a man does while nobody fights, by how many seconds into it. */
export type Performance = (time: number) => Bearing;

/** What of him is never still, whatever else he does. */
export interface Stirs {
  /** How long a breath takes him, in seconds, how far it lifts his shoulders and how far it fills him, in radians. */
  breath: { takes: number; lifts: number; fills: number };
  /** How far his weight wanders, in metres, and his head, in radians. */
  weight: number;
  head: number;
}

/** Goes through all the beats, in whatever order they are told, from his guard back into it in `lasts` seconds, and is never quite still. */
export function performing(guard: Pose, lasts: number, told: readonly Beat[], stirs: Stirs): Performance {
  const beats = told.toSorted((one, other) => one.time - other.time);
  const body = createMove(guard, lasts, beats.flatMap(({ time, pose }) => (pose ? [{ time, pose }] : [])));
  const { arms } = bearingOf(guard);
  const courses = { L: armThrough('L', arms.L, lasts, beats), R: armThrough('R', arms.R, lasts, beats) };
  return (time) => {
    const share = smoothstep(0, SETTLES_IN, time) * smoothstep(0, SETTLES_IN, lasts - time);
    return stirred({ pose: body.sample(time), arms: bothArms((side) => courses[side](time)) }, stirs, time, share);
  };
}

/** How long it takes until he moves as freely as he does, and to hold still for the fight again, in seconds. */
const SETTLES_IN = 1.2;

function armThrough(side: Side, guard: Arm, lasts: number, beats: readonly Beat[]): (time: number) => Arm {
  const through = (part: keyof Arm): Course => {
    const said = beats.flatMap(({ time, [side]: arm }) => (arm?.[part] ? [{ time, way: arm[part] }] : []));
    // Ways are only as long as one another once they are of length one, and a shoulder isn't a way.
    const asWay = part === 'shoulder' ? (value: Vec3) => value : normalize;
    return courseThrough([{ time: 0, way: guard[part] }, ...said, { time: lasts, way: guard[part] }].map(({ time, way }) => [time, asWay(way)]));
  };
  const courses = { shoulder: through('shoulder'), upper: through('upper'), lower: through('lower'), knuckles: through('knuckles'), back: through('back') };
  return (time) => ({ shoulder: courses.shoulder(time), upper: courses.upper(time), lower: courses.lower(time), knuckles: courses.knuckles(time), back: courses.back(time) });
}

/** How long after his chest each part of an arm comes along, in seconds: they hang from it. */
const LAGS = { upper: 0.18, lower: 0.34 };

/** He breathes, his weight wanders and his head with it, and his arms hang from all that. Nothing of it comes round at the same time as the rest. */
function stirred({ pose, arms }: Bearing, { breath, weight, head }: Stirs, time: number, share: number): Bearing {
  const breathes = (at: number) => share * (swing(at, breath.takes) + 0.25 * swing(at, breath.takes / 2, 1));
  const aside = (at: number) => share * (0.65 * swing(at, 3.7) + 0.35 * swing(at, 1.9, 2));
  const ahead = (at: number) => share * (0.6 * swing(at, 4.6, 1) + 0.4 * swing(at, 2.3));
  const hanging = (way: Vec3, lag: number, out: number): Vec3 => add(way, [out * 1.4 * weight * aside(time - lag) + 0.012 * breathes(time - lag), 0, -1.8 * weight * ahead(time - lag)]);
  return {
    pose: addPose(pose, {
      hips: [weight * aside(time), 0.003 * breathes(time), 0.7 * weight * ahead(time)],
      hipsTurn: [0, 1.2 * weight * ahead(time - 0.5), 0.8 * weight * aside(time)],
      torsoTurn: [-breath.fills * breathes(time), 0, -weight * aside(time - 0.15)],
      neckTurn: [0.6 * breath.fills * breathes(time), head * aside(time - 0.4), 0],
      headTurn: [head * ahead(time - 0.2), 0.6 * head * swing(time, 2.9, 0.5) * share, 0.7 * head * aside(time - 0.7)],
    }),
    arms: bothArms((side) => {
      const [arm, out] = [arms[side], side === 'L' ? 1 : -1];
      return {
        ...arm, shoulder: add(arm.shoulder, [breath.lifts * breathes(time - 0.05), 0, 0]),
        upper: hanging(normalize(arm.upper), LAGS.upper, out), lower: hanging(normalize(arm.lower), LAGS.lower, out),
      };
    }),
  };
}
