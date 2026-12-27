import type { Object3D } from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import { FLOOR_LIMIT } from '../character';
import { ROSTER } from '../fighters';
import type { Lit } from '../stage/lights';
import type { Moment } from '../stage/pace';
import { keepPick, keptPick, type Picked } from '../stage/picked';
import { Picture } from '../stage/picture';
import type { Place, Take } from '../stage/place';
import { createStage, type Stage } from '../stage/stage';
import type { MatchCamera } from './match-camera';
import type { Readiness } from './readiness';

/** The place they fight in, lit, and the picture that is taken of it. It can be filmed before anybody is there. */
export class Venue {
  private constructor(private readonly camera: MatchCamera, private readonly stage: Stage, private readonly picture: Picture, readonly clearBeyond: Place['clearBeyond']) {}

  /** Gets it ready to be filmed, starting with what the camera sees now. */
  static async open(renderer: WebGPURenderer, camera: MatchCamera, place: Place, ready: Readiness): Promise<Venue> {
    const stage = createStage(renderer, FLOOR_LIMIT);
    await ready.once('stage', stage.moveTo(place));
    stage.light(ROSTER.map(({ faces }) => faces));
    const venue = new Venue(camera, stage, new Picture(renderer, stage, camera.camera), place.clearBeyond);
    venue.picture.keepsPace = false;
    venue.picture.picked = keptPick();
    venue.fitToWindow();
    addEventListener('resize', () => venue.fitToWindow());
    await ready.once('light', venue.picture.prepare(camera.focus));
    return venue;
  }

  /** Has others in it as well, once they can be drawn without holding up the picture. From then on the picture has to keep pace. */
  async letIn(newcomers: readonly Object3D[]): Promise<void> {
    this.stage.scene.add(...newcomers);
    await this.picture.getReadyFor(newcomers);
    this.picture.keepsPace = true;
  }

  /** A man has been knocked out in front of whoever watches there. */
  startle(): void {
    this.stage.startle();
  }

  /** Whoever watches there keeps clear of the men in that take, from the cut it begins with. With `null` everybody is there. */
  keepClear(take: Take | null): void {
    this.stage.keepClear(take);
  }

  /** Shows the pillar behind the men as wet as that, from 0, dry, to 1. */
  wetPillar(share: number): void {
    this.stage.wetPillar(share);
  }

  /** Whether it has more pictures to finish than it can. Better let time go by than ask for another. */
  get isBehind(): boolean {
    return this.picture.isBehind;
  }

  /** How good a picture whoever plays wants. */
  get picked(): Picked {
    return this.picture.picked;
  }

  pick(picked: Picked): void {
    this.picture.picked = picked;
    keepPick(picked);
  }

  /** How many of the men's hairs there is time for from afar, as a share of them all. */
  get hairs(): number {
    return this.picture.hairs;
  }

  /** Whether there is only time for the outline and the largest folds of their clothes from afar. */
  get sparseClothes(): boolean {
    return this.picture.sparseClothes;
  }

  /** Takes the picture the camera sees, with the light on what is `lit`. The `moment` says whether it may change in how good it is. */
  take(lit: Lit, moment: Moment = 'calm'): void {
    this.stage.follow(lit);
    this.picture.take(this.camera.focus, moment);
  }

  private fitToWindow(): void {
    this.picture.resize(innerWidth, innerHeight);
    this.camera.resize(innerWidth, innerHeight);
  }
}
