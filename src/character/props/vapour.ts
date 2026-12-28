import { Matrix3, Vector3, type Matrix4 } from 'three';
import type { Stirs } from '../../effects/in-the-air';
import { Puffs, type PuffLook } from '../../effects/puffs';
import { createRandom } from '../../geometry/noise';
import type { Follower, Stance } from '../following';
import { Wind } from './wind';

/** What it is like. */
export interface VapourLook extends PuffLook {
  /** How many puffs are let go each second at full strength. */
  perSecond: number;
}

/** What lets it go. Places are where he walks about. */
export interface VapourSource {
  /** How much, from 0 to 1. */
  strength: (stance: Stance) => number;
  /** Where puffs start. */
  from: (stance: Stance) => Vector3;
  /** How fast one is let go, and which way. `random` goes from 0 to 1. */
  velocity: (stance: Stance, random: () => number) => Vector3;
  /** Sets which way a puff wanders. Puffs with much the same number stay together. */
  seed: (random: () => number) => number;
}

/** Smoke that a man lets go of. It stays in the air where he left it, until he moves through it or it drifts away. */
export class Vapour implements Follower {
  private readonly random = createRandom(23);
  private readonly puffs: Puffs;
  private readonly wind = new Wind();
  private due = 0;
  /** Where the last picture had them start. */
  private startedAt = new Vector3();

  constructor(private readonly look: VapourLook, private readonly source: VapourSource) {
    this.puffs = new Puffs(look, this.random);
  }

  /** Goes on him, and has him as its parent. */
  get object() {
    return this.puffs.object;
  }

  settle(stance: Stance): void {
    this.puffs.clear();
    this.startedAt = this.source.from(stance).applyMatrix4(this.him);
    this.wind.settle(stance, this.him);
  }

  advance(seconds: number, stance: Stance): void {
    this.wind.advance(seconds, stance, this.him);
    this.puffs.advance(seconds, this.stirs);
    this.letGo(seconds, stance);
    this.puffs.show();
  }

  /** Lets go of what is due, spread evenly over the time and the way since the last picture. All at once, it would come in clumps. */
  private letGo(seconds: number, stance: Stance): void {
    const perPicture = seconds * this.look.perSecond * this.source.strength(stance);
    const now = this.source.from(stance).applyMatrix4(this.him);
    this.due += perPicture;
    for (; this.due >= 1; this.due--) {
      const share = Math.min(1, (this.due - 1) / perPicture);
      const velocity = this.source.velocity(stance, this.random).applyMatrix3(new Matrix3().setFromMatrix4(this.him));
      this.puffs.add(now.clone().lerp(this.startedAt, share), velocity, { seed: this.source.seed(this.random), ago: seconds * share, stirs: this.stirs });
    }
    this.startedAt = now;
  }

  private readonly stirs: Stirs = (at, velocity, seconds) => this.wind.blow(at, velocity, seconds);

  /** From where he walks about to the stage. */
  private get him(): Matrix4 {
    const him = this.object.parent!;
    him.updateWorldMatrix(true, false);
    return him.matrixWorld;
  }
}
