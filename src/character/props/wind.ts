import { Vector3, type Matrix4 } from 'three';
import type { Stance } from '../following';
import { BIND_JOINTS, BONE_INDEX, type BodyBone } from '../rig/skeleton';

/** What pushes air about when he moves, and from how near it, in metres. */
const PADDLES: readonly { bone: BodyBone; reach: number }[] = [
  { bone: 'handL', reach: 0.13 }, { bone: 'handR', reach: 0.13 }, { bone: 'forearmL', reach: 0.14 }, { bone: 'forearmR', reach: 0.14 },
  { bone: 'head', reach: 0.2 }, { bone: 'chest', reach: 0.28 }, { bone: 'shinL', reach: 0.2 }, { bone: 'shinR', reach: 0.2 },
];
/** How soon air next to him moves as fast as he does, per second. */
const PICKS_UP = 16;
/** The share of that which goes round him instead of along with him. */
const CURLS = 0.55;

/** The air his body drags with it. `him` leads from where he walks about to the stage, where all of it is told. */
export class Wind {
  private readonly at = PADDLES.map(() => new Vector3());
  private readonly velocity = PADDLES.map(() => new Vector3());

  settle(stance: Stance, him: Matrix4): void {
    PADDLES.forEach(({ bone }, i) => {
      this.at[i]!.copy(placeOf(bone, stance).applyMatrix4(him));
      this.velocity[i]!.set(0, 0, 0);
    });
  }

  advance(seconds: number, stance: Stance, him: Matrix4): void {
    if (seconds === 0) return;
    PADDLES.forEach(({ bone }, i) => {
      const now = placeOf(bone, stance).applyMatrix4(him);
      this.velocity[i]!.copy(now).sub(this.at[i]!).divideScalar(seconds);
      this.at[i]!.copy(now);
    });
  }

  /** Changes the velocity of something light at `place`. */
  blow(place: Vector3, velocity: Vector3, seconds: number): void {
    PADDLES.forEach(({ reach }, i) => {
      const [away, wind] = [place.clone().sub(this.at[i]!), this.velocity[i]!];
      const near = Math.exp(-away.lengthSq() / (reach * reach));
      if (near < 0.01) return;
      const round = away.clone().normalize().multiplyScalar(wind.length() * CURLS);
      velocity.lerp(wind.clone().multiplyScalar(1 - CURLS).add(round), near * (1 - Math.exp(-PICKS_UP * seconds)) * Math.min(1, wind.length()));
    });
  }
}

function placeOf(bone: BodyBone, { matrices }: Stance): Vector3 {
  return new Vector3(...BIND_JOINTS[bone]).applyMatrix4(matrices[BONE_INDEX[bone]]!);
}
