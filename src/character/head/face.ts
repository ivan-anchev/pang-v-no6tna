import { Matrix4, Quaternion, Vector3, type Mesh } from 'three';
import { clamp, lerp } from '../../geometry/sdf';
import { createRandom } from '../../geometry/noise';
import type { Follower, Stance } from '../following';
import { BONE_INDEX } from '../rig/skeleton';
import type { Eye } from './eye';
import { ACTING_MOVES, FACE_MOVES } from './face-moves';

/** What he looks at where nobody has said: straight ahead at the height of another man's eyes, in metres. */
const AHEAD = new Vector3(0, 1.66, 2.2);
/** How far his eyes turn before they stop, sideways and up or down, in radians. */
const [SIDEWAYS, UPWARDS] = [0.5, 0.32];
/** Eyes are never still: every so often they jump this far to another part of what they look at. */
const GLANCE = { every: [0.5, 1.9], strays: 0.022 } as const;

/** What his face does by itself: the skin and what is `behind` his lips and lids make the expression he is in, and his eyes stay on what he looks at. */
export class Face implements Follower {
  private readonly random = createRandom(77);
  private stray: readonly [number, number] = [0, 0];
  private nextGlance = 1;

  constructor(private readonly shown: { skin: Mesh; behind: readonly Mesh[]; eyes: readonly Eye[] }) {}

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

  private show({ expression, matrices, gaze }: Stance): void {
    this.shown.skin.morphTargetInfluences = FACE_MOVES.map((name) => expression[name]);
    for (const mesh of this.shown.behind) mesh.morphTargetInfluences = ACTING_MOVES.map((name) => expression[name]);
    const [yaw, pitch] = turnTowards(gaze ?? AHEAD, matrices[BONE_INDEX.head]!);
    for (const eye of this.shown.eyes) eye.look(turnedEye(yaw + this.stray[0], pitch + this.stray[1]));
  }
}

/** Between his eyes, wherever his head is. */
export function eyesOf(head: Matrix4): Vector3 {
  return new Vector3(0, 1.742, 0.095).applyMatrix4(head);
}

/** How far his eyes turn in his head, to his left and up, to be on `at`. */
export function turnTowards(at: Vector3, head: Matrix4): [yaw: number, pitch: number] {
  const towards = at.clone().sub(eyesOf(head)).applyQuaternion(new Quaternion().setFromRotationMatrix(head).invert());
  const flat = Math.hypot(towards.x, towards.z);
  return [clamp(Math.atan2(towards.x, towards.z), -SIDEWAYS, SIDEWAYS), clamp(Math.atan2(towards.y, flat), -UPWARDS, UPWARDS)];
}

function turnedEye(yaw: number, pitch: number): Quaternion {
  const direction = new Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  return new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), direction);
}
