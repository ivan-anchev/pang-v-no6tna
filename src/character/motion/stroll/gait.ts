import type { Vec3 } from '../../../geometry/sdf';
import { freeArmAt } from '../../rig/loose-arms';
import type { Pose } from '../../rig/pose';
import { footAt, type Build, type Ground } from './on-stage';
import type { Footing, Tread } from './treads';

/** How a man walks when nothing hurries him. */
export interface Gait {
  /** How he holds himself, straight ahead and with both hands hanging. His free one hangs as the other does in a mirror. */
  carriage: Pose;
  tread: Tread;
  /** How far his hips go over the foot he stands on, in metres, and how far they and his chest turn with a step and against it, in radians. */
  sways: number;
  hipsTurn: number;
  chestTurns: number;
  /** How far his knees give over each foot he comes down on, in metres. */
  dips: number;
  /** How far each hand swings either way, in metres, and how much of that the one that holds his smoke does. */
  handsSwing: number;
  smokesQuietly: number;
}

/** So far apart his feet are at their furthest, in metres of his poses, that all of him swings as far as he does. */
const FULL_STRIDE = 0.62;
/** How far a hand that swings comes up, for each metre squared that it is off. */
const HAND_RISES = 0.9;

/** How he is posed on such feet as he walks over that `ground`. All of him goes by what his feet do, so whatever slows those stills the rest. */
export function strolling(gait: Gait, feet: Record<'L' | 'R', Footing>, ground: Ground, build: Build): Pose {
  const { carriage } = gait;
  const [left, right] = [feet.L, feet.R].map((footing) => ({ ...footAt(footing.print, ground, build), ...footing })) as [Placed, Placed];
  const strides = Math.max(-1, Math.min(1, (left.z - right.z) / FULL_STRIDE));
  const over = gait.sways * (off(right) - off(left));
  const smoking = swung(carriage.wristL, -strides * gait.handsSwing * gait.smokesQuietly);
  const free = swung(across(carriage.wristL), strides * gait.handsSwing);
  const held: Pose = {
    ...carriage,
    hips: [carriage.hips[0] + over, carriage.hips[1] - gait.dips * Math.max(off(left), off(right)), carriage.hips[2]],
    hipsTurn: [carriage.hipsTurn[0], -gait.hipsTurn * strides, carriage.hipsTurn[2] + over],
    torsoTurn: [carriage.torsoTurn[0], (gait.hipsTurn + gait.chestTurns) * strides, carriage.torsoTurn[2] - 1.4 * over],
    // His eyes stay on where he is going.
    neckTurn: [carriage.neckTurn[0], -gait.chestTurns * strides, carriage.neckTurn[2]],
    wristL: smoking,
    footL: [left.x, left.y + left.up / build.stature, left.z],
    footR: [right.x, right.y + right.up / build.stature, right.z],
    footTurnL: [left.heel, left.turn, 0],
    footTurnR: [right.heel, right.turn, 0],
  };
  return { ...held, ...freeArmAt(held, { shoulder: carriage.shoulderL, wrist: free, elbow: across(carriage.elbowL), back: across(carriage.backL) }) };
}

/** The same with both feet as far apart as they swing all of him, `ahead` the one in front, straight on and on the level. */
export function midStride(gait: Gait, ahead: 'L' | 'R'): Pose {
  const { apart, out, heel } = gait.tread;
  const foot = (side: 'L' | 'R'): Footing => {
    const [aside, inFront] = [side === 'L' ? 1 : -1, side === ahead];
    return { print: { along: aside * apart, near: (inFront ? 0.5 : -0.5) * FULL_STRIDE, up: 0, way: aside * out }, up: 0, heel: inFront ? 0 : heel, swung: null };
  };
  return strolling(gait, { L: foot('L'), R: foot('R') }, { along: 0, near: 0, up: 0, heading: 0 }, { stature: 1, side: 1 });
}

type Placed = ReturnType<typeof footAt> & Footing;

/** How far a foot is off the floor on its way, from 0 to 1. */
const off = ({ swung }: Footing): number => (swung === null ? 0 : Math.sin(Math.PI * swung) ** 2);
const across = ([x, y, z]: Vec3): Vec3 => [-x, y, z];
const swung = ([x, y, z]: Vec3, by: number): Vec3 => [x, y + HAND_RISES * by * by, z + by];
