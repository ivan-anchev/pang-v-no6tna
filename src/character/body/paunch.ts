import { Vector3 } from 'three';
import { smoothstep } from '../../geometry/sdf';
import type { Rig } from '../rig/rig';
import { BONE_INDEX } from '../rig/skeleton';
import { mixWeights, type SkinWeights } from '../rig/skinning';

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
const STIFFNESS = (2 * Math.PI * 2.7) ** 2;
const DAMPING = 2 * 0.42 * Math.sqrt(STIFFNESS);
const STEP = 1 / 240;
/** Furthest it gets from where it rests, in metres. */
const GIVE = 0.02;

/** His belly lags behind his body a little and catches up again. */
export class Paunch {
  private readonly at: Vector3;
  private readonly velocity = new Vector3();
  private readonly anchor: Vector3;
  private spare = 0;

  constructor(private readonly rig: Rig) {
    this.anchor = rig.restingPaunch();
    this.at = this.anchor.clone();
  }

  /** Puts it at rest, for when he is moved in one jump. */
  settle(place: number): void {
    this.follow(place);
    this.at.copy(this.anchor);
    this.velocity.set(0, 0, 0);
    this.show();
  }

  /** Moves it on after the body has been posed. `place` is how far forward he stands. */
  update(deltaSeconds: number, place: number): void {
    const from = this.anchor.clone();
    this.follow(place);
    this.spare += deltaSeconds;
    const steps = Math.floor(this.spare / STEP);
    this.spare -= steps * STEP;
    for (let i = 1; i <= steps; i++) {
      const pull = from.clone().lerp(this.anchor, i / steps).sub(this.at).multiplyScalar(STIFFNESS);
      const carried = this.anchor.clone().sub(from).divideScalar(steps * STEP);
      this.velocity.addScaledVector(pull, STEP).addScaledVector(this.velocity.clone().sub(carried), -DAMPING * STEP);
      this.at.addScaledVector(this.velocity, STEP);
    }
    this.show();
  }

  private follow(place: number): void {
    this.anchor.copy(this.rig.restingPaunch());
    this.anchor.z += place;
  }

  private show(): void {
    const swing = this.at.clone().sub(this.anchor);
    const distance = swing.length();
    // Gives freely at first, then less and less.
    if (distance > 0) swing.multiplyScalar((GIVE * Math.tanh(distance / GIVE)) / distance);
    this.rig.swingPaunch(swing);
  }
}
