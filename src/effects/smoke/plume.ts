import { Group, type Vector3 } from 'three';
import type { Stirs } from '../in-the-air';
import { Billows } from './billows';
import { Jet } from './jet';
import { Sheet } from './sheet';
import type { SmokeLook } from './smoke-material';

/** Smoke that is breathed out: streaks of it from far off, and billows from near. */
export class Plume {
  readonly object = new Group();
  private readonly jet = new Jet();
  private readonly sheet: Sheet;
  private readonly billows: Billows;

  constructor(look: SmokeLook) {
    [this.sheet, this.billows] = [new Sheet(look), new Billows(look)];
    this.object.add(this.sheet.object, this.billows.object);
  }

  clear(): void {
    this.sheet.clear();
    this.billows.clear();
    this.show();
  }

  /** Lets go of what is breathed out in so many `seconds`: `velocity` is how it leaves the lips, which were in the first place before and are in the second now, and `strength` how much of it there is, from 0 to 1. */
  breathe(seconds: number, lips: readonly [Vector3, Vector3], velocity: Vector3, strength: number): void {
    if (strength === 0) {
      this.jet.endBreath();
      this.sheet.endBreath();
      return;
    }
    for (const mouthful of this.jet.breathe(seconds, lips, velocity, strength)) {
      this.sheet.add(mouthful);
      this.billows.add(mouthful);
    }
  }

  advance(seconds: number, stirs: Stirs): void {
    this.jet.advance(seconds);
    this.sheet.advance(seconds, this.jet, stirs);
    this.billows.advance(seconds, this.jet, stirs);
  }

  /** Has the next picture show it as it is now. */
  show(): void {
    this.sheet.show();
    this.billows.show();
  }
}
