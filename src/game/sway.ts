import { Group, Vector3 } from 'three';
import type { Pair } from '../fight/presence';
import { Listener } from '../match/happenings';
import type { MatchView } from '../match/match';
import { impactOf, type Impact, type Weight } from './impact';

/** How far a blow shakes him who takes it off what struck him, in metres at the height of a man's chest. */
const TREMBLES: Record<Weight, number> = { light: 0.01, medium: 0.018, heavy: 0.025, big: 0.04, last: 0.04 };
const CHEST = 1.3;
/** How often he trembles in a second: there and back within four pictures, or it couldn't be seen. */
const OFTEN = 15;
/** How much of all this there is for whoever wants less motion. */
const CALM = 0.3;

const UP = new Vector3(0, 1, 0);

/**
 * How he who took a blow trembles for as long as it holds him, hard at first and then less and less: off what struck him and back onto it,
 * never into it. That comes on top of how he gives way to it, which is his own doing. He is swayed as a whole about where he stands, with
 * everything he wears, and only in the picture: the fight knows nothing of it.
 */
export class Sway {
  /** Holds each man in the picture. */
  readonly stands: Pair<Group> = [new Group(), new Group()];
  private readonly listener = new Listener();
  private impact: Impact | null = null;
  /** Seconds since it landed. */
  private time = 0;

  constructor(private readonly calm = false) {}

  stop(): void {
    this.impact = null;
    for (const { position, quaternion } of this.stands) {
      position.setScalar(0);
      quaternion.identity();
    }
  }

  /** Shows him as he is `seconds` of the match later. */
  follow(match: MatchView, seconds: number): void {
    this.time += seconds;
    for (const news of this.listener.hear(match)) {
      const impact = impactOf(news);
      if (!impact) continue;
      this.stop();
      [this.impact, this.time] = [impact, 0];
    }
    if (this.impact) this.tilt(this.impact, match.men[this.impact.on].place, this.tremble(this.impact));
  }

  /** How far off what struck him he is, in metres at his chest. */
  private tremble({ weight, share, held }: Impact): number {
    const off = (1 - Math.cos(2 * Math.PI * OFTEN * this.time)) / 2;
    return TREMBLES[weight] * share * (this.calm ? CALM : 1) * Math.max(0, 1 - this.time / held) * off;
  }

  /** Leans him by so many metres at his chest, about where he stands, the way the blow went. */
  private tilt({ on, way: [x, , z] }: Impact, place: number, metres: number): void {
    const { quaternion, position } = this.stands[on];
    const foot = new Vector3(place, 0, 0);
    quaternion.setFromAxisAngle(UP.clone().cross(new Vector3(x, 0, z)).normalize(), metres / CHEST);
    position.copy(foot).sub(foot.clone().applyQuaternion(quaternion));
  }
}
