import { Matrix4, Quaternion, Vector3, type Mesh, type Object3D } from 'three';
import { clamp, lerp } from '../../geometry/sdf';
import { createRandom } from '../../geometry/noise';
import type { Follower, Stance } from '../following';
import { BONE_INDEX } from '../rig/skeleton';
import { FACE_MOVES } from './face-moves';
import { turnOfHead } from './head-space';

/** What he looks at: another man's eyes, this far in front of him and at this height, in metres. */
const OPPONENT = { away: 2.2, height: 1.66 };
/** How far his eyes turn before they stop, sideways and up or down, in radians. */
const [SIDEWAYS, UPWARDS] = [0.5, 0.32];
/** Eyes are never still: every so often they jump this far to another part of what they look at. */
const GLANCE = { every: [0.5, 1.9], strays: 0.022 } as const;

/** What his face does by itself: the skin makes the expression he is in, and his eyes stay on whoever is in front of him. */
export class Face implements Follower {
  private readonly random = createRandom(77);
  private stray: readonly [number, number] = [0, 0];
  private nextGlance = 1;

  /** Its skin, with whatever grows on it, and its eyes. */
  constructor(private shown: { skins: readonly Mesh[]; eyes: readonly Object3D[] }) {}

  /** Makes the same faces with another skin and other eyes. */
  showOn(shown: Face['shown']): void {
    this.shown = shown;
  }

  settle(stance: Stance): void {
    this.stray = [0, 0];
    this.show(stance);
  }

  advance(seconds: number, stance: Stance): void {
    this.nextGlance -= seconds;
    if (this.nextGlance <= 0) {
      this.nextGlance = lerp(...GLANCE.every, this.random());
      this.stray = [this.random() - 0.5, this.random() - 0.5].map((share) => share * 2 * GLANCE.strays) as [number, number];
    }
    this.show(stance);
  }

  private show({ expression, matrices }: Stance): void {
    for (const skin of this.shown.skins) skin.morphTargetInfluences = FACE_MOVES.map((name) => expression[name]);
    const [yaw, pitch] = lookingAhead(matrices[BONE_INDEX.head]!);
    for (const eye of this.shown.eyes) eye.quaternion.copy(turnedEye(yaw + this.stray[0], pitch + this.stray[1]));
  }
}

/** How far his eyes turn in his head, to his left and up, to stay on whoever is in front of him. */
export function lookingAhead(head: Matrix4): [yaw: number, pitch: number] {
  const from = new Vector3(0, 1.742, 0.095).applyMatrix4(head);
  const towards = new Vector3(0, OPPONENT.height - from.y, OPPONENT.away).applyQuaternion(turnOfHead(head).invert());
  const flat = Math.hypot(towards.x, towards.z);
  return [clamp(Math.atan2(towards.x, towards.z), -SIDEWAYS, SIDEWAYS), clamp(Math.atan2(towards.y, flat), -UPWARDS, UPWARDS)];
}

function turnedEye(yaw: number, pitch: number): Quaternion {
  const direction = new Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  return new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), direction);
}
