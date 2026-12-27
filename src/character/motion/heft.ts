import { Vector3 } from 'three';
import type { Vec3 } from '../../geometry/sdf';
import { Lagging } from '../body/lagging';
import { addPose, type Pose } from '../rig/pose';

/** Sways a couple of times a second, and is still after one swing. */
const SWAY = { perSecond: 2.4, damping: 0.55 };
/** How far his chest tips for every metre his hips get ahead of it, and for every metre they drop from under it, in radians. */
const TIPS = { along: 1.5, down: 0.9 };
/** The furthest it tips, in radians. */
const GIVE = 0.13;
/** His left hand is placed in the air, so it has to be carried along: how high above the bend it is, and how much the head stays level. */
const HAND_ABOVE_BEND = 0.32;
const HEAD_LEVELS = 0.6;

/** The weight of his upper body: it is left behind when his hips set off and goes on when they stop. Nothing waits for it. */
export class Heft {
  private readonly bulk = new Lagging(SWAY);

  /** Puts it at rest, for when he is moved in one jump. */
  settle(pose: Pose, place: number): void {
    this.bulk.settle(hipsAt(pose, place));
  }

  advance(deltaSeconds: number, pose: Pose, place: number): void {
    this.bulk.advance(deltaSeconds, hipsAt(pose, place));
  }

  /** Once he has been taken off his feet, his hips no longer carry the rest of him. `freely` is how much of him is his own to swing, from 0 to 1. */
  weighDown(pose: Pose, freely: number): Pose {
    const { y, z } = this.bulk.behind;
    const tip = freely * (1 - pose.kick[2]) * GIVE * Math.tanh((TIPS.along * z - TIPS.down * y) / GIVE);
    const carried: Vec3 = [0, 0, tip * HAND_ABOVE_BEND];
    return addPose(pose, { torsoTurn: [tip, 0, 0], headTurn: [-tip * HEAD_LEVELS, 0, 0], wristL: carried });
  }
}

const hipsAt = ({ hips }: Pose, place: number) => new Vector3(hips[0], hips[1], hips[2] + place);
