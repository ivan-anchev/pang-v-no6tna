import type { Vector3 } from 'three';
import type { GripName, Throw } from './motion/throw';

/** A hand on somebody's clothes. */
export interface Fist {
  /** Where on the stage it is, in metres. */
  at: Vector3;
  /** How far it has closed on them, or has yet to let go, from 0 to 1. */
  share: number;
}

/** A place on a man to hold him by. */
export interface HeldAt { at: Vector3; out: Vector3; up: Vector3 }

/** What a man has to know of the other to get hold of him and throw him. All of it is on the stage, in metres. */
export interface Holdable {
  /** Where along it he is, and where the spot is that his poses go by. */
  readonly place: number;
  readonly stands: number;
  /** Where he is taken hold of, and which way is straight out of him there and up along it. */
  heldAt: (by: GripName) => HeldAt;
  /** Counts up whenever he moves. */
  readonly moment: number;
  /** His hand on the other man, if it is there. */
  readonly fist: Fist | null;
  /** Is thrown, and gets up `nearer` to him who does it than he stood. */
  goDown: (by: Throw, nearer: number) => void;
}
