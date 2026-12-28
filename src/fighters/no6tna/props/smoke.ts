import { Vector3 } from 'three';
import { handToCharacter } from '../../../character/hands/placement';
import { Breath } from '../../../character/props/breath';
import { Vapour, type VapourLook } from '../../../character/props/vapour';
import { BONE_INDEX } from '../../../character/rig/skeleton';
import { HEAD_SPACE, LIPS } from '../head-seat';
import { EMBER, EMBER_ALONG, alongAtHisLips, isAtHisLips } from './joint';

/** A thread that goes straight up, then curls and thins out over his head. */
const WISP: VapourLook = {
  most: 340, perSecond: 170, drag: 1.1, rises: 0.24, wanders: 0.075, lasts: [1.2, 2],
  size: { from: 0.0036, grows: 0.024, perSecond: 0.7 }, high: 1, colour: [0.47, 0.6, 0.8], opacity: 0.3,
};

/** What he breathes out after a pull. */
export const createBreath = () => new Breath({ lasts: 2.6, thick: 0.52, billowThick: 1.35, colour: [0.86, 0.91, 0.97] }, HEAD_SPACE, LIPS);

/** The smoke that comes off the joint while it burns by itself. */
export function createSmoke(): Vapour {
  const ember = new Vector3(...handToCharacter('R', EMBER));
  let drifting = 0;
  return new Vapour(WISP, {
    strength: () => 1,
    from: (stance) => (isAtHisLips(stance) ? alongAtHisLips(EMBER_ALONG, stance) : ember.clone().applyMatrix4(stance.matrices[BONE_INDEX.handR]!)),
    velocity: (_, random) => {
      const scatter = () => (random() - 0.5) * 0.02;
      return new Vector3(scatter(), scatter(), scatter());
    },
    // Each puff goes much the same way as the one before it, so that they make one thread.
    seed: (random) => (drifting += 0.035 + 0.02 * random()),
  });
}
