import { characterFingerJoints } from './hands/build-hand';
import { Rig } from './rig/rig';

/** The rig with his own hands on it. */
export function createCharacterRig(): Rig {
  return new Rig(characterFingerJoints());
}
