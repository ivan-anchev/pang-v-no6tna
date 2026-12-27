import type { Matrix4, Vector3 } from 'three';
import type { Expression } from './head/face-moves';
import type { Fist } from './holdable';
import type { Pose } from './rig/pose';

/** How his body is right now, for whatever trails behind it. */
export interface Stance {
  /** For each bone, from the bind pose to where it is, in the space he walks about in. */
  matrices: readonly Matrix4[];
  pose: Pose;
  /** How much smoke he blows out: 1 as hard as he can, and more if it is thicker than usual. */
  smoke: number;
  /** The face his pose asks for, and his blinking on top. */
  expression: Expression;
  /** What he looks at, in the space he walks about in, or straight ahead. */
  gaze: Vector3 | null;
  /** The other man's hand on his clothes, in the space he walks about in, if it is there. */
  heldBy: Fist | null;
}

/** Something on or round him that takes its time to go where his body goes. */
export interface Follower {
  /** He has moved here over the last `seconds`. */
  advance: (seconds: number, stance: Stance) => void;
  /** He has been put here in one jump, and it is as if he had always been. */
  settle: (stance: Stance) => void;
  /** Gives back the memory it has on the graphics card, if it has any there of its own. */
  dispose?: () => void;
}
