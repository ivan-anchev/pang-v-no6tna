import type { Foot } from '../character/facing';
import type { Corner, Force, Height, Zone } from '../fight/presence';
import type { Vec3 } from '../geometry/sdf';
import type { ChargeLost } from './charge';
import type { Blow } from './match';

/*
 * What happens in a match that can be heard, felt or seen: for sounds and effects to hang on, without knowing the rules. It is
 * worked out from what the men do and changes nothing. Places are in metres on the stage, as three.js has them there: x along it,
 * y up from the floor, z towards the side camera.
 */

/** Something `by` one of the men, `at` a place on the stage. */
interface Deed {
  by: Corner;
  at: Vec3;
}

/** Something of his has come down on the floor. `speed` is the fastest it came down on the way, in metres a second: a step about 1, a jump 4 and more. */
interface Touch extends Deed {
  speed: number;
}

/** `time` is seconds since the match began, slow motion as long as it is seen to be. */
export type Happening = { time: number } & News;

export type News =
  /** A fist or a foot is on its way out, whether it will land or not, `charged` if he has smoked for it. */
  | ({ what: 'thrown'; force: Force; height: Height; with: 'fist' | 'leg'; charged: boolean } & Deed)
  /** It got through, or he took it on his guard. `on` is who, `zone` where on him, `way` which way it was going, and `damage` what it cost him. */
  | ({ what: 'landed' } & Blow)
  | ({ what: 'guarded' } & Blow)
  /** That was the blow that finished him. It comes right after its `landed`. */
  | ({ what: 'knocked-out' } & Blow)
  /** A foot of his is back on the floor. */
  | ({ what: 'stepped'; foot: Foot } & Touch)
  /** Both his feet have left the floor, for a jump up, one over the other man, or a leap. */
  | ({ what: 'jumped'; how: 'jump' | 'over' | 'leap' } & Deed)
  /** He is back on his feet from one. */
  | ({ what: 'came-down' } & Touch)
  /** A part of him hits the floor in a fall, and again if it bounces. They come in the order they get there. */
  | ({ what: 'hit-the-floor'; zone: Zone } & Touch)
  /** He starts to pull on what he smokes, `at` his lips. */
  | ({ what: 'drew' } & Deed)
  /** A drag has given him more behind his next blow, `at` his lips as the smoke leaves them. Smoking again gives it to him afresh. */
  | ({ what: 'charged' } & Deed)
  /** That blow has touched the other man, `guarded` or not. It comes right after its `landed` or `guarded`. */
  | ({ what: 'charge-spent' } & Blow)
  /** It is gone without one, `at` the middle of him. */
  | ({ what: 'charge-lost'; how: ChargeLost } & Deed)
  /** He starts to blow out smoke, `at` his lips. */
  | ({ what: 'smoked' } & Deed)
  /** It is his turn to show himself before the first round, `at` the place he stands in. */
  | ({ what: 'entered' } & Deed)
  /** Both are in their places for a round, and are told to fight. */
  | { what: 'round-called'; round: number }
  | { what: 'fight-called'; round: number }
  | { what: 'round-over'; round: number; how: 'knockout' | 'time'; winner: Corner | null }
  | { what: 'match-over'; winner: Corner };

/** Hands out what has happened in a match since it was last asked, however many steps ago that was. A new match starts afresh. */
export class Listener {
  private match: HasHappenings | null = null;
  private heard = 0;

  hear(match: HasHappenings): readonly Happening[] {
    if (match !== this.match) [this.match, this.heard] = [match, 0];
    const news = match.happenings.slice(this.heard);
    this.heard = match.happenings.length;
    return news;
  }
}

interface HasHappenings {
  /** Everything so far, in order. It only ever gets longer. */
  readonly happenings: readonly Happening[];
}
