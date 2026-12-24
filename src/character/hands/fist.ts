import type { SkinnedMesh } from 'three';
import type { Follower, Stance } from '../following';

/** Corrects the skin of the right fist as it opens. */
export class Fist implements Follower {
  constructor(private readonly skin: SkinnedMesh) {}

  settle(stance: Stance): void {
    this.advance(0, stance);
  }

  advance(_seconds: number, { pose }: Stance): void {
    this.skin.morphTargetInfluences = [pose.openR[0]];
  }
}
