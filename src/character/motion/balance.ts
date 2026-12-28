import { Vector3 } from 'three';
import type { Force } from '../../fight/presence';
import { clamp, smoothstep, type Vec3 } from '../../geometry/sdf';
import { Lagging } from '../body/lagging';
import { addPose, mixed, type PartialPose, type Pose } from '../rig/pose';
import { backOnChest, seenFromChest } from './on-chest';

/** How much of his balance a blow costs him. */
const COSTS: Record<Force, number> = { light: 0.5, medium: 0.8, heavy: 0.95 };
/** How soon after a blow he starts to sway from it, and how long until most of that is over, in seconds. */
const SWAYS = { after: 0.22, for: 0.62 };
/** How often he rocks back and forth meanwhile, a second. */
const ROCKS = 1.25;

/** His trunk goes on turning after a blow of his own, and swings back once. */
const TURNS_ON = { perSecond: 2.1, damping: 0.42 };
/** How much of what it lags behind shows, and the most it may be, in radians. */
const FOLLOWS = { share: 0.32, most: 0.2 };

/** Less than this of either can't be seen, in radians. */
const NOTHING = 0.0005;
/** So far off his feet, from 0 to 1, he has no balance left to find. */
const LOST_AT = 0.2;

/** How high his hips are when he has none of his balance to lose, down on his haunches, and all of it, in metres. */
const TIPS = { from: 0.68, to: 0.9 };

/** How well he stands: a blow takes that from him for a moment, whether he gets it or throws it, and he has to find it again. It goes on top of what he does and holds nobody up. */
export class Balance {
  /** How much of it he has lost, from 0 to 1, and which way the blow was going that took it, as his poses see it. */
  private lost = 0;
  private way: Vec3 = [0, 0, -1];
  private time = 0;
  private readonly trunk = new Lagging(TURNS_ON);

  take(force: Force, way: Vec3): void {
    this.lost = Math.min(1, this.left() + COSTS[force]);
    [this.way, this.time] = [way, 0];
  }

  /** Puts him at rest, for when he is moved in one jump. */
  settle(pose: Pose): void {
    this.lost = 0;
    this.trunk.settle(turnOfTrunk(pose));
  }

  advance(deltaSeconds: number, pose: Pose): void {
    this.time += deltaSeconds;
    this.trunk.advance(deltaSeconds, turnOfTrunk(pose));
  }

  /** `pose` as that leaves him, `freely` from 0 to 1: a man who strikes pulls himself together for it, and one who lies on the floor has nothing to keep up. */
  apply(pose: Pose, freely: number): Pose {
    const share = freely * Math.max(0, 1 - pose.kick[2] / LOST_AT) * smoothstep(TIPS.from, TIPS.to, pose.hips[1]);
    if (share === 0 || (this.left() < NOTHING && this.trunk.behind.length() < NOTHING)) return pose;
    // His guard goes along with his chest.
    return backOnChest(addPose(seenFromChest(pose), mixed([[this.goingOn(), share], [this.reeling(), share]])));
  }

  private left(): number {
    return this.lost * Math.exp(-Math.max(0, this.time - SWAYS.after) / SWAYS.for);
  }

  private goingOn(): PartialPose {
    const { x: pitch, y: yaw } = this.trunk.behind;
    const on = (behind: number) => FOLLOWS.most * Math.tanh((FOLLOWS.share * behind) / FOLLOWS.most);
    // His eyes stay on the other man.
    return { torsoTurn: [on(pitch), on(yaw), 0], neckTurn: [0, -on(yaw) * 0.7, 0], headTurn: [-on(pitch) * 0.5, 0, 0] };
  }

  private reeling(): PartialPose {
    const gone = this.left() * smoothstep(SWAYS.after * 0.4, SWAYS.after * 1.8, this.time);
    const swing = 2 * Math.PI * ROCKS * (this.time - SWAYS.after);
    const [rock, late, side] = [Math.cos(swing), Math.cos(swing - 0.9), Math.sin(swing * 0.8 + this.way[0])];
    return {
      hips: [0.028 * gone * side, -0.045 * gone, -0.032 * gone * rock],
      hipsTurn: [0.04 * gone * rock, 0.05 * gone * side, 0.03 * gone * side],
      torsoTurn: [0.1 * gone - 0.11 * gone * late, -0.06 * gone * side, -0.09 * gone * side],
      neckTurn: [0.06 * gone * late, 0, 0.05 * gone * late],
      headTurn: [0.12 * gone + 0.08 * gone * rock, 0.06 * gone * side, 0.09 * gone * side],
      wristL: [0.02 * gone * side, -0.085 * gone, -0.05 * gone - 0.02 * gone * late],
      upperArmR: [-0.12 * gone, -0.2 * gone - 0.05 * gone * late, 0],
      forearmR: [-0.25 * gone, 0, 0],
      footTurnL: [0, 0, 0.12 * gone * side],
      footTurnR: [0.08 * gone * clamp(rock, 0, 1), 0, 0.08 * gone * side],
      face: [0.45 * gone, 0.3 * gone, 0],
      mouth: [0, 0.35 * gone, 0],
    };
  }
}

/** How far his chest is turned, forwards and about the upright. */
const turnOfTrunk = ({ hipsTurn, torsoTurn }: Pose) => new Vector3(hipsTurn[0] + torsoTurn[0], hipsTurn[1] + torsoTurn[1], 0);
