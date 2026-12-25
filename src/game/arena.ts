import type { PerspectiveCamera } from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import { FLOOR_LIMIT, meetEyes, nearestApart, type Fighter } from '../character';
import { ROSTER, type Contender } from '../fighters';
import { Effects } from '../effects';
import type { Pair } from '../fight/presence';
import type { MatchView } from '../match/match';
import type { Floor } from '../match/spacing';
import type { Filming } from '../stage/cameras';
import { Picture } from '../stage/picture';
import type { PlaceChoice } from '../stage/places';
import { createStage } from '../stage/stage';

const MAX_PIXEL_RATIO = 2;

/** Both men in the place they fight in, made ready before anybody sees them, and the picture that is taken of them. */
export class Arena {
  private constructor(private readonly renderer: WebGPURenderer, private readonly stage: ReturnType<typeof createStage>, private readonly picture: Picture, readonly fighters: Pair<Fighter>, private readonly effects: Effects, readonly floor: Floor, readonly filming: Filming | undefined) {}

  /** `says` hears what is being got ready. */
  static async open(renderer: WebGPURenderer, camera: PerspectiveCamera, choice: PlaceChoice, says: (step: string) => void): Promise<Arena> {
    const dress = (contender: Contender) => {
      says(`Dressing ${contender.title}`);
      return contender.create(renderer);
    };
    const fighters = [await dress(ROSTER[0]), await dress(ROSTER[1])] as const;
    const effects = new Effects(fighters);
    says('Setting the stage');
    const stage = createStage(renderer, FLOOR_LIMIT);
    const place = await choice.load();
    await stage.moveTo(place);
    const [one, other] = fighters.map(({ figure }) => figure) as [Fighter['figure'], Fighter['figure']];
    const floor = { limit: FLOOR_LIMIT, nearest: nearestApart(one, other) };
    for (const { object } of fighters) stage.scene.add(object);
    stage.scene.add(effects.object);
    stage.light(ROSTER.map(({ faces }) => faces));
    return new Arena(renderer, stage, new Picture(renderer, stage.scene, camera), fighters, effects, floor, place.filming);
  }

  /** Takes a first picture with everything in it that there will ever be, so that nothing has to be made while they fight. */
  async warmUp(): Promise<void> {
    for (const fighter of this.fighters) {
      fighter.settle();
      fighter.seenFrom(0);
    }
    await this.picture.prepare(1);
  }

  /** Puts both where they have been placed in one jump. */
  settle(): void {
    for (const fighter of this.fighters) fighter.settle();
  }

  /** Has clothes and hair follow for so many seconds. */
  show(seconds: number): void {
    meetEyes(this.fighters);
    for (const fighter of this.fighters) fighter.show(seconds);
  }

  /** How tired each of them is, from 0 to 1. */
  get tired(): Pair<number> {
    return this.effects.tired;
  }

  /** Shows what their match has just done to them and to the air round them, over so many seconds. */
  showFight(match: MatchView, seconds: number): void {
    this.effects.follow(match, seconds);
  }

  /** Takes the picture from where the camera is, sharpest `distance` metres away, with the light on what is `middle` metres along the stage. */
  take(camera: PerspectiveCamera, middle: number, distance: number): void {
    this.stage.follow(middle);
    for (const { figure, seenFrom } of this.fighters) seenFrom(Math.max(0, camera.position.distanceTo({ x: figure.place, y: 1.2, z: 0 }) - 0.3));
    this.picture.take(distance);
  }

  resize(width: number, height: number): void {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, MAX_PIXEL_RATIO));
    this.renderer.setSize(width, height);
    this.picture.resize();
  }
}
