import { Matrix3, Vector3, type Matrix4 } from 'three';
import { Plume } from '../../effects/smoke/plume';
import type { SmokeLook } from '../../effects/smoke/smoke-material';
import type { Vec3 } from '../../geometry/sdf';
import type { Follower, Stance } from '../following';
import type { HeadSpace } from '../head/head-space';
import { BONE_INDEX } from '../rig/skeleton';
import { Wind } from './wind';

/** Metres a second at his lips when he blows as hard as he does. */
const BREATH_SPEED = 2.4;
/** Which way he blows, against his face: straight ahead and a little down. */
const AHEAD = new Vector3(0, -0.12, 1);

/** The smoke a man breathes out, from between his lips. It stays in the air where he left it, until he moves through it or it drifts away. */
export class Breath implements Follower {
  private readonly plume: Plume;
  private readonly wind = new Wind();
  private lipsWere = new Vector3();

  constructor(look: SmokeLook, private readonly space: HeadSpace, private readonly lips: Vec3) {
    this.plume = new Plume(look);
  }

  /** Goes on him, and has him as its parent. */
  get object() {
    return this.plume.object;
  }

  settle(stance: Stance): void {
    this.plume.clear();
    this.lipsWere = this.lipsOf(stance);
    this.wind.settle(stance, this.him);
  }

  advance(seconds: number, stance: Stance): void {
    this.wind.advance(seconds, stance, this.him);
    this.plume.advance(seconds, (at, velocity, time) => this.wind.blow(at, velocity, time));
    const [lips, { matrices, smoke }] = [this.lipsOf(stance), stance];
    const ahead = AHEAD.clone().transformDirection(matrices[BONE_INDEX.head]!).applyMatrix3(new Matrix3().setFromMatrix4(this.him)).normalize();
    this.plume.breathe(seconds, [this.lipsWere, lips], ahead.multiplyScalar(BREATH_SPEED * (0.45 + 0.55 * smoke)), smoke);
    this.lipsWere = lips;
    this.plume.show();
  }

  private lipsOf({ matrices }: Stance): Vector3 {
    return new Vector3(...this.space.toCharacter(this.lips)).applyMatrix4(matrices[BONE_INDEX.head]!).applyMatrix4(this.him);
  }

  /** From where he walks about to the stage. */
  private get him(): Matrix4 {
    const him = this.object.parent!;
    him.updateWorldMatrix(true, false);
    return him.matrixWorld;
  }
}
