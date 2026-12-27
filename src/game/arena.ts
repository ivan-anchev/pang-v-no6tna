import type { PerspectiveCamera } from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import { FLOOR_LIMIT, Touch, meetEyes, nearestApart, type Fighter } from '../character';
import { ROSTER } from '../fighters';
import { Effects } from '../effects';
import type { Pair } from '../fight/presence';
import { Listener } from '../match/happenings';
import type { MatchView } from '../match/match';
import type { Floor } from '../match/spacing';
import type { Lit } from '../stage/lights';
import type { Moment } from '../stage/pace';
import type { Readiness } from './readiness';
import { Sway } from './sway';
import type { Venue } from './venue';

/** Both men in the place they fight in, and the picture that is taken of them. */
export class Arena {
  private readonly listener = new Listener();
  private readonly touch: Touch;

  private constructor(private readonly venue: Venue, readonly fighters: Pair<Fighter>, private readonly effects: Effects, private readonly sway: Sway, readonly floor: Floor) {
    this.touch = new Touch([fighters[0].figure, fighters[1].figure]);
  }

  /** Gets both men ready to be seen there. Whatever is there already can be filmed meanwhile. In a `calm` one blows shake them less, for whoever wants less motion. */
  static async open(renderer: WebGPURenderer, venue: Venue, ready: Readiness, calm: boolean): Promise<Arena> {
    const fighters = [await ready.once('first man', ROSTER[0].create(renderer)), await ready.once('second man', ROSTER[1].create(renderer))] as const;
    const [effects, sway] = [new Effects(fighters), new Sway(calm)];
    sway.stands.forEach((stand, corner) => stand.add(fighters[corner]!.object));
    const floor = { limit: FLOOR_LIMIT, nearest: nearestApart(fighters[0].figure, fighters[1].figure), clearBeyond: venue.clearBeyond };
    for (const fighter of fighters) {
      fighter.settle();
      fighter.seenFrom(0);
    }
    await ready.once('both', venue.letIn([...sway.stands, effects.object]));
    return new Arena(venue, fighters, effects, sway, floor);
  }

  /** Puts both where they have been placed in one jump. */
  settle(): void {
    this.touch.settle();
    for (const fighter of this.fighters) fighter.settle();
    this.sway.stop();
  }

  /** The fight is about to go on, from where it has them itself: where a picture has brought them to touch each other is only for that. */
  letFightGoOn(): void {
    this.touch.release();
  }

  /** Brings them to where they touch each other, and has clothes and hair follow, for so many seconds. */
  show(seconds: number): void {
    this.touch.follow(seconds);
    meetEyes(this.fighters);
    for (const fighter of this.fighters) fighter.show(seconds);
  }

  /** How tired each of them is, from 0 to 1. */
  get tired(): Pair<number> {
    return this.effects.tired;
  }

  /** Shows what their match has just done to them and to whoever watches, over so many seconds, and to the air round them, over as many as `passed`. */
  showFight(match: MatchView, seconds: number, passed: number): void {
    this.effects.care = this.venue.hairs;
    this.effects.follow(match, seconds, passed);
    this.sway.follow(match, passed);
    if (this.listener.hear(match).some(({ what }) => what === 'knocked-out')) this.venue.startle();
  }

  /** Takes the picture from where the camera is, with the light on what is `lit`, at such a `moment`. */
  take(camera: PerspectiveCamera, lit: Lit, moment: Moment): void {
    for (const { figure, seenFrom } of this.fighters) seenFrom(Math.max(0, camera.position.distanceTo({ x: figure.shownAt.along, y: 1.2, z: figure.shownAt.near }) - 0.3), this.venue.hairs, this.venue.sparseClothes);
    this.venue.take(lit, moment);
  }
}
