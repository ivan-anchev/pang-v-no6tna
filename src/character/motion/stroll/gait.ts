import { lerp, type Vec3 } from '../../../geometry/sdf';
import type { Pose } from '../../rig/pose';
import type { Arm } from '../../rig/loose-arms';
import { bothArms, type Bearing } from '../bearing';
import { footAt, type Build, type Ground } from './on-stage';
import type { Footing, Tread } from './treads';

/** How a man walks or runs. */
export interface Gait {
  /** How he holds himself, straight ahead. His arms are said apart. */
  carriage: Pose;
  tread: Tread;
  /** How far his hips go over the foot he stands on, in metres, and how far they and his chest turn with a step and against it, in radians. */
  sways: number;
  hipsTurn: number;
  chestTurns: number;
  /** How far his knees give over each foot he comes down on, in metres. */
  dips: number;
  arms: Swing;
  /** How much of that the arm does that holds his smoke. */
  smokesQuietly: number;
}

/** How his arms swing from his shoulders, behind him and ahead: how far each goes, in radians from hanging straight down, and how far its elbow is bent there. */
export interface Swing {
  behind: number;
  ahead: number;
  bends: { behind: number; ahead: number };
  /** How far his elbows are out from his sides, and how far his hands come in across him in front, in radians. */
  out: number;
  across: number;
}

/** How far apart his feet are for all of him to swing about as far as he does, as a share of his stride. */
const FULL_STRIDE = 0.55;

/** How he is posed on such feet as he walks over that `ground`. All of him goes by what his feet do, so whatever slows those stills the rest. */
export function strolling(gait: Gait, feet: Record<'L' | 'R', Footing>, ground: Ground, build: Build): Bearing {
  const { carriage } = gait;
  const [left, right] = [feet.L, feet.R].map((footing) => ({ ...footAt(footing.print, ground, build), ...footing })) as [Placed, Placed];
  const strides = Math.tanh((left.z - right.z) / (FULL_STRIDE * gait.tread.stride));
  const over = gait.sways * (off(right) - off(left));
  // With his feet switched it is the other arm that goes with a foot: his arms stay his own.
  const leads = build.switched ? -strides : strides;
  return {
    pose: {
      ...carriage,
      hips: [carriage.hips[0] + over, carriage.hips[1] - gait.dips * Math.max(off(left), off(right)), carriage.hips[2]],
      hipsTurn: [carriage.hipsTurn[0], -gait.hipsTurn * strides, carriage.hipsTurn[2] + over],
      torsoTurn: [carriage.torsoTurn[0], (gait.hipsTurn + gait.chestTurns) * strides, carriage.torsoTurn[2] - 1.4 * over],
      // His eyes stay on where he is going.
      neckTurn: [carriage.neckTurn[0], -gait.chestTurns * strides, carriage.neckTurn[2]],
      footL: [left.x, left.y + left.up / build.stature, left.z],
      footR: [right.x, right.y + right.up / build.stature, right.z],
      footTurnL: [left.heel, left.turn, 0],
      footTurnR: [right.heel, right.turn, 0],
    },
    arms: bothArms((side) => swung(gait.arms, side === 'L' ? -leads * gait.smokesQuietly : leads)),
  };
}

type Placed = ReturnType<typeof footAt> & Footing;

/** How far a foot is off the floor on its way, from 0 to 1. */
const off = ({ swung }: Footing): number => (swung === null ? 0 : Math.sin(Math.PI * swung) ** 2);

/** An arm on its way from behind him, at -1, to ahead, at 1: his elbow bends as the hand comes up in front. */
function swung({ behind, ahead, bends, out, across }: Swing, at: number): Arm {
  const share = (at + 1) / 2;
  const [upper, bend] = [lerp(behind, ahead, share), lerp(bends.behind, bends.ahead, share)];
  const pointing = (angle: number, aside: number): Vec3 => [Math.sin(aside), -Math.cos(aside) * Math.cos(angle), Math.cos(aside) * Math.sin(angle)];
  const lower = pointing(upper + bend, lerp(out, -across, share));
  return { shoulder: [0, 0.12 * at, 0], upper: pointing(upper, out), lower, knuckles: lower, back: [1, 0.15, -0.1] };
}
