import { Vector3 } from 'three';
import { handToCharacter } from '../../../character/hands/placement';
import { breathOf } from '../../../character/props/breath';
import { Vapour, type VapourLook } from '../../../character/props/vapour';
import { BONE_INDEX } from '../../../character/rig/skeleton';
import { HEAD_SPACE, LIPS } from '../head-seat';
import { EMBER } from './joint';

/** A thread that goes straight up, then curls and thins out over his head. */
const WISP: VapourLook = {
  most: 340, perSecond: 170, drag: 2.2, rises: 0.24, wanders: 0.075, lasts: [1.2, 2],
  size: { from: 0.0036, grows: 0.024, perSecond: 0.7 }, colour: [0.78, 0.81, 0.87], opacity: 0.13,
};

/** Thicker and whiter than vapour, and it hangs about. */
const BREATH: VapourLook = {
  most: 420, perSecond: 230, drag: 2.7, rises: 0.09, wanders: 0.07, lasts: [1.1, 2.3],
  size: { from: 0.007, grows: 0.15, perSecond: 1.5 }, colour: [0.8, 0.82, 0.86], opacity: 0.17,
};

/** What he breathes out after a pull. */
export const createBreath = () => new Vapour(BREATH, breathOf(HEAD_SPACE, LIPS));

/** The smoke that comes off the joint while it burns by itself. */
export function createSmoke(): Vapour {
  const ember = new Vector3(...handToCharacter('R', EMBER));
  /** How far it rises between two pictures, over which those let go in one are spread. */
  const step = WISP.rises / 60;
  let drifting = 0;
  return new Vapour(WISP, {
    strength: () => 1,
    puff: ({ matrices }, random) => {
      const scatter = () => (random() - 0.5) * 0.02;
      const at = ember.clone().applyMatrix4(matrices[BONE_INDEX.handR]!);
      at.y += step * random();
      return { at, velocity: new Vector3(scatter(), scatter(), scatter()) };
    },
    // Each puff goes much the same way as the one before it, so that they make one thread.
    seed: (random) => (drifting += 0.035 + 0.02 * random()),
  });
}
