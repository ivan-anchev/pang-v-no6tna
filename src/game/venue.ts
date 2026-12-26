import type { Object3D } from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import { FLOOR_LIMIT } from '../character';
import { ROSTER } from '../fighters';
import { Picture } from '../stage/picture';
import type { Place } from '../stage/place';
import { createStage, type Stage } from '../stage/stage';
import type { MatchCamera } from './match-camera';
import type { Readiness } from './readiness';

const MAX_PIXEL_RATIO = 2;

/** The place they fight in, lit, and the picture that is taken of it. It can be filmed before anybody is there. */
export class Venue {
  private constructor(private readonly renderer: WebGPURenderer, private readonly camera: MatchCamera, private readonly stage: Stage, private readonly picture: Picture) {}

  /** Gets it ready to be filmed, starting with what the camera sees now. */
  static async open(renderer: WebGPURenderer, camera: MatchCamera, place: Place, ready: Readiness): Promise<Venue> {
    const stage = createStage(renderer, FLOOR_LIMIT);
    await ready.once('stage', stage.moveTo(place));
    stage.light(ROSTER.map(({ faces }) => faces));
    const venue = new Venue(renderer, camera, stage, new Picture(renderer, stage, camera.camera));
    venue.picture.keepsPace = false;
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

  /** Takes the picture the camera sees, with the light on what is `middle` metres along the stage. */
  take(middle: number): void {
    this.stage.follow(middle);
    this.picture.take(this.camera.focus);
  }

  private fitToWindow(): void {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, MAX_PIXEL_RATIO));
    this.renderer.setSize(innerWidth, innerHeight);
    this.picture.resize();
    this.camera.resize(innerWidth, innerHeight);
  }
}
