import { smoothstep } from '../../../geometry/sdf';
import { BIND_JOINTS } from '../../rig/skeleton';
import type { StandingBody } from './stand';

const [, JOINT_HEIGHT, JOINT_DEPTH] = BIND_JOINTS.upperArmL;
/** Everything above this is lowered towards it, and everything behind that is brought forward towards it: a little below his shoulder joints, and a little behind them. */
const LEVEL = JOINT_HEIGHT - 0.035;
const BACK = JOINT_DEPTH - 0.028;

/** MakeHuman's man holds his shoulders square. How much of their height and of their roundness behind another man lacks, 0 to 1. */
export interface ShoulderSlope {
  lower: number;
  flatter: number;
}

/** The same body with shoulders that slope down from the neck. They stay as wide as they were, and their joints where they are. */
export function slopingShoulders(body: StandingBody, { lower, flatter }: ShoulderSlope): StandingBody {
  const positions = body.positions.slice();
  for (let i = 0; i < positions.length; i += 3) {
    const [x, y, z] = [positions[i]!, positions[i + 1]!, positions[i + 2]!];
    const pastNeck = smoothstep(0.08, 0.17, Math.abs(x));
    if (y > LEVEL) positions[i + 1] = LEVEL + (y - LEVEL) * (1 - lower * pastNeck);
    if (z < BACK) positions[i + 2] = BACK + (z - BACK) * (1 - flatter * pastNeck * smoothstep(LEVEL - 0.12, LEVEL, y));
  }
  return { ...body, positions };
}
