import { lerp, smoothstep, type Vec3 } from '../geometry/sdf';
import { TOWARDS, opposite, postureFacing, type Facing } from './facing';
import { combinePoses, type Pose, type Posture } from './rig/pose';
import type { Side } from './rig/skeleton';

/** How long he takes to turn round, in seconds. */
export const TURN_TAKES = 0.24;

/** When on the way each foot steps, from 0 to 1, the one that will lead first, and how high it is carried, in metres. */
const STEPS = { first: { from: 0, to: 0.6 }, second: { from: 0.4, to: 1 }, lift: 0.05 };

/** Which way his chest is turned about the upright, in radians: nothing when he faces the camera, and through there he turns from one way to the other. */
const headingOf = (facing: Facing): number => (TOWARDS[facing] * Math.PI) / 2;

/** The same for a man who is only `share` of the way from having faced the other way. */
export const headingAt = (facing: Facing, share: number): number => lerp(headingOf(opposite(facing)), headingOf(facing), smoothstep(0, 1, share));

/** A foot on the stage: how far along it, how near the camera, how high, and which way it points. */
type Footing = [along: number, near: number, up: number, way: number];

/** A man who turns to face `facing`, `share` of the way from having faced the other way. His feet step round one after the other and stay where they stand meanwhile. */
export function postureTurning(facing: Facing, guards: Side, pose: Pose, guard: Pose, share: number, easily = 0): Posture {
  const [from, to] = [opposite(facing), facing];
  const [before, after] = [from, to].map((way) => postureFacing(way, guards, pose, guard, easily).pose) as [Pose, Pose];
  // The rig mirrors the poses of a man who guards with his right.
  const side = guards === 'R' ? -1 : 1;
  const gone = smoothstep(0, 1, share);
  const heading = headingAt(facing, share);
  const body = combinePoses([before, after], (a, b) => lerp(a, b, gone));

  const hips = (at: Pose, way: Facing) => onStage(at.hips, 0, headingOf(way), side);
  const middle = offStage(between(hips(before, from), hips(after, to), gone), heading, side);
  const leads = facing === 'left' ? 'footR' : 'footL';
  const placed = (foot: 'footL' | 'footR') => {
    const turn = foot === 'footL' ? 'footTurnL' : 'footTurnR';
    // His own right foot is the left one of poses written for a man who guards with his left.
    const his = side === 1 ? foot : foot === 'footL' ? 'footR' : 'footL';
    const { from: lifts, to: lands } = his === leads ? STEPS.first : STEPS.second;
    const stepped = smoothstep(lifts, lands, share);
    const footing = between(onStage(before[foot], before[turn][1], headingOf(from), side), onStage(after[foot], after[turn][1], headingOf(to), side), stepped);
    const { at, turned } = offStage(footing, heading, side);
    const up = at[1] + STEPS.lift * 16 * (stepped * (1 - stepped)) ** 2;
    return { [foot]: [at[0], up, at[2]], [turn]: [body[turn][0], turned, body[turn][2]] };
  };
  return { arms: pose, pose: { ...body, hips: middle.at, ...placed('footL'), ...placed('footR') } };
}

function onStage([x, y, z]: Vec3, turn: number, heading: number, side: number): Footing {
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
  return [side * x * cos + z * sin, -side * x * sin + z * cos, y, heading + side * turn];
}

function offStage([along, near, up, way]: Footing, heading: number, side: number): { at: Vec3; turned: number } {
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
  return { at: [side * (along * cos - near * sin), up, along * sin + near * cos], turned: side * (way - heading) };
}

const between = (a: Footing, b: Footing, share: number): Footing => [lerp(a[0], b[0], share), lerp(a[1], b[1], share), lerp(a[2], b[2], share), lerp(a[3], b[3], share)];
