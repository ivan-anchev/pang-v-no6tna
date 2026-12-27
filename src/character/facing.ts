import { backOnChest, seenFromChest } from './motion/on-chest';
import { blend } from '../geometry/vec';
import type { Build } from './motion/stroll';
import { armsAcross } from './rig/loose-arms';
import { asWritten, type Pose, type Posture } from './rig/pose';
import type { Side } from './rig/skeleton';
import { switchFeet } from './rig/switched';

/** Which way he faces along the stage, as the side camera sees it. */
export const FACINGS = ['left', 'right'] as const;
export type Facing = (typeof FACINGS)[number];

export const opposite = (facing: Facing): Facing => (facing === 'left' ? 'right' : 'left');

/** Which way along the stage's x that is. */
export const TOWARDS: Record<Facing, -1 | 1> = { left: -1, right: 1 };

/** The foot he puts in front, so that his chest and face are open to the side camera. */
export const LEADING_FOOT: Record<Facing, Side> = { left: 'R', right: 'L' };

/** How the poses of a man that tall, who guards with the hand on side `guards`, get onto the stage while he faces that way. */
export function builtFor(facing: Facing, { guards, stature }: { guards: Side; stature: number }): Build {
  const [mirrored, switched] = [guards === 'R', LEADING_FOOT[facing] !== guards];
  return { stature, side: mirrored === switched ? 1 : -1, switched };
}

/** The side of him that the side camera is on. */
export const NEAR_SIDE: Record<Facing, Side> = { left: 'L', right: 'R' };

/** His two feet, by which of them that is. */
export const FEET = ['front', 'back'] as const;
export type Foot = (typeof FEET)[number];

/**
 * A pose for a man who faces that way, and guards with the hand on side `guards`. As written, it puts the foot in front that goes
 * with that hand. `guard` is how he stands ready, and `easily` how far he is through with fighting, from 0 to 1.
 */
export function postureFacing(facing: Facing, guards: Side, pose: Pose, guard: Pose, easily = 0): Posture {
  return LEADING_FOOT[facing] === guards ? { pose, arms: pose } : { pose: switchFeet(pose, guard, easily), arms: loosened(pose) };
}

/**
 * The same for one who isn't fighting, as far as `easily` says, from 0 to 1. His hands have nothing to guard then: either arm hangs from
 * his chest and goes where that goes, whichever foot he has in front.
 */
export function postureAway(facing: Facing, guards: Side, pose: Pose, guard: Pose, easily: number): Posture {
  if (LEADING_FOOT[facing] === guards) return { ...asWritten(pose), swings: true };
  const switched = switchFeet(pose, guard, easily);
  const trunk = Object.fromEntries((['hips', 'hipsTurn', 'torsoTurn'] as const).map((channel) => [channel, blend(pose[channel], switched[channel], easily)]));
  return { pose: switched, arms: backOnChest({ ...seenFromChest(pose), ...trunk }), swings: true };
}

/** Whichever arm hangs loose does what is written for that side of him, not for that hand. */
function loosened(pose: Pose): Pose {
  const [, loose] = pose.openR;
  return loose === 0 ? pose : backOnChest(armsAcross(seenFromChest(pose), loose));
}
