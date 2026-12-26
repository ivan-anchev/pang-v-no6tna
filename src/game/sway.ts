import { Group, Vector3 } from 'three';
import { type Corner, type Pair } from '../fight/presence';
import { Listener } from '../match/happenings';
import type { MatchView } from '../match/match';
import { impactOf, type Impact, type Weight } from './impact';

/** How far a blow shakes him who takes it to either side of where it holds him, and how far he who struck still leans into it meanwhile, both in metres at the height of a man's chest. */
const TREMBLES: Record<Weight, number> = { light: 0.01, medium: 0.018, heavy: 0.025, big: 0.04, last: 0.04 };
const LEANS: Record<Weight, number> = { light: 0.006, medium: 0.012, heavy: 0.018, big: 0.025, last: 0.025 };
const CHEST = 1.3;
/** How often he trembles in a second: there and back within four pictures, or it couldn't be seen. */
const OFTEN = 15;
/** How soon the lean is gone once they move again, in seconds. */
const LETS_GO = 0.05;
/** How much of all this there is for whoever wants less motion. */
const CALM = 0.3;

const UP = new Vector3(0, 1, 0);

/**
 * What a blow does to both men for as long as it holds them: he who took it trembles, hard at first and then less and less, and the other
 * leans on into him. Each man is swayed as a whole about where he stands, with everything he wears, and only in the picture: the fight
 * goes by what they do, and knows nothing of it.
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

  /** Shows them as they are `seconds` of the match later. */
  follow(match: MatchView, seconds: number): void {
    this.time += seconds;
    for (const news of this.listener.hear(match)) {
      const impact = impactOf(news);
      if (impact) [this.impact, this.time] = [impact, 0];
    }
    if (!this.impact) return;
    const { by, on } = this.impact;
    this.tilt(by, match, this.lean);
    this.tilt(on, match, this.lean + this.tremble);
  }

  /** How far both have gone the way of the blow, so that what struck him stays on him. */
  private get lean(): number {
    const { weight, held } = this.impact!;
    const done = Math.min(1, this.time / held);
    return LEANS[weight] * done * (2 - done) * Math.exp(-Math.max(0, this.time - held) / LETS_GO);
  }

  private get tremble(): number {
    const { weight, share, held } = this.impact!;
    return TREMBLES[weight] * share * Math.max(0, 1 - this.time / held) * Math.cos(2 * Math.PI * OFTEN * this.time);
  }

  /** Leans one of them by so many metres at his chest, the way the blow went. */
  private tilt(corner: Corner, { men }: MatchView, metres: number): void {
    const { stands, impact, calm } = this;
    const [x, , z] = impact!.way;
    const axis = UP.clone().cross(new Vector3(x, 0, z)).normalize();
    const foot = new Vector3(men[corner].place, 0, 0);
    const { quaternion, position } = stands[corner];
    quaternion.setFromAxisAngle(axis, (metres * (calm ? CALM : 1)) / CHEST);
    position.copy(foot).sub(foot.clone().applyQuaternion(quaternion));
  }
}
