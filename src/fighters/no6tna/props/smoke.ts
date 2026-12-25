import { Vector3 } from 'three';
import { handToCharacter } from '../../../character/hands/placement';
import { breathOf } from '../../../character/props/breath';
import { Vapour, type VapourLook } from '../../../character/props/vapour';
import { BONE_INDEX } from '../../../character/rig/skeleton';
import { HEAD_SPACE, LIPS } from '../head-seat';
import { EMBER } from './joint';

/** A thread that goes straight up, then curls and thins out over his head. */
const WISP: VapourLook = {
  most: 340, perSecond: 170, drag: 1.1, rises: 0.24, wanders: 0.075, lasts: [1.2, 2],
  size: { from: 0.0036, grows: 0.024, perSecond: 0.7 }, colour: [0.47, 0.6, 0.8], opacity: 0.15,
};

/** Thick at his lips, and it hangs about: it rolls out over the other man's head, opens up and is carried off. */
const BREATH: VapourLook = {
  most: 190, perSecond: 105, drag: 2.3, rises: 0.07, wanders: 0.06, lasts: [1.6, 3.6],
  size: { from: 0.014, grows: 0.3, perSecond: 0.95 }, colour: [0.52, 0.66, 0.82], opacity: 0.19,
};

/** What he breathes out after a pull. */
export const createBreath = () => new Vapour(BREATH, breathOf(HEAD_SPACE, LIPS));

/** The smoke that comes off the joint while it burns by itself. */
export function createSmoke(): Vapour {
  const ember = new Vector3(...handToCharacter('R', EMBER));
  let drifting = 0;
  return new Vapour(WISP, {
    strength: () => 1,
    from: ({ matrices }) => ember.clone().applyMatrix4(matrices[BONE_INDEX.handR]!),
    velocity: (_, random) => {
      const scatter = () => (random() - 0.5) * 0.02;
      return new Vector3(scatter(), scatter(), scatter());
    },
    // Each puff goes much the same way as the one before it, so that they make one thread.
    seed: (random) => (drifting += 0.035 + 0.02 * random()),
  });
}
