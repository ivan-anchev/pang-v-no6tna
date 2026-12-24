import type { Vector3 } from 'three';
import { smoothstep } from '../../geometry/sdf';
import type { Rig } from '../rig/rig';
import { BONE_INDEX } from '../rig/skeleton';
import { mixWeights, type SkinWeights } from '../rig/skinning';
import { Lagging } from './lagging';

/** Lets the front of a jacket follow the paunch under it, down to just above the hem, which stays on his hips. */
export function bindToPaunch(positions: Float32Array, skin: SkinWeights): SkinWeights {
  const count = positions.length / 3;
  const paunch: SkinWeights = { indices: new Uint16Array(count * 4), weights: new Float32Array(count * 4) };
  for (let v = 0; v < count; v++) {
    paunch.indices[v * 4] = BONE_INDEX.paunch;
    paunch.weights[v * 4] = 1;
  }
  return mixWeights(skin, paunch, (v) => {
    const [x, y, z] = [positions[v * 3]!, positions[v * 3 + 1]!, positions[v * 3 + 2]!];
    return 0.8 * smoothstep(0.0, 0.15, z) * smoothstep(0.24, 0.1, Math.abs(x)) * smoothstep(0.96, 1.07, y) * smoothstep(1.36, 1.18, y);
  });
}

/** Swings a couple of times a second and is still within two or three swings. */
const SWING = { perSecond: 2.7, damping: 0.42 };
/** Furthest it gets from where it rests, in metres. */
const GIVE = 0.02;

/** His belly lags behind his body a little and catches up again. */
export class Paunch {
  private readonly bulk = new Lagging(SWING);

  constructor(private readonly rig: Rig) {}

  /** Puts it at rest, for when he is moved in one jump. */
  settle(place: number): void {
    this.bulk.settle(this.rests(place));
    this.show();
  }

  /** Moves it on after the body has been posed. `place` is how far forward he stands. */
  update(deltaSeconds: number, place: number): void {
    this.bulk.advance(deltaSeconds, this.rests(place));
    this.show();
  }

  private rests(place: number): Vector3 {
    const resting = this.rig.restingPaunch();
    resting.z += place;
    return resting;
  }

  private show(): void {
    const swing = this.bulk.behind;
    const distance = swing.length();
    // Gives freely at first, then less and less.
    if (distance > 0) swing.multiplyScalar((GIVE * Math.tanh(distance / GIVE)) / distance);
    this.rig.swingPaunch(swing);
  }
}
