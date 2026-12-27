import { Vector3, type Matrix4 } from 'three';
import type { HeldAt } from './holdable';
import { BIND_JOINTS, type BodyBone, type Side } from './rig/skeleton';

/** How far up his shin from the joint of his ankle a hand closes round it, in metres. */
const ABOVE_THE_JOINT = 0.03;

/**
 * Where a man who is swung by his ankles is held by the other's free hand. He faces that one, so it is the leg on the side of his own
 * free hand. `onStage` says where one of his bones has taken what is fixed to it.
 */
export function ankleHeld(guards: Side, onStage: (bone: BodyBone) => Matrix4): HeldAt {
  const side = guards === 'L' ? 'R' : 'L';
  const shin = onStage(`shin${side}`);
  const [knee, ankle] = [new Vector3(...BIND_JOINTS[`shin${side}`]), new Vector3(...BIND_JOINTS[`foot${side}`])];
  const out = ankle.clone().sub(knee).normalize();
  const at = ankle.addScaledVector(out, -ABOVE_THE_JOINT).applyMatrix4(shin);
  return { at, out: out.transformDirection(shin), up: new Vector3(0, 0, 1).transformDirection(shin) };
}
