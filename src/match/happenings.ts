import type { Foot } from '../character/facing';
import type { Beat } from '../character/motion/throw';
import type { Corner, Force, Height, Limb, SpecialName, Zone } from '../fight/presence';
import type { Vec3 } from '../geometry/sdf';
import type { ChargeLost } from './charge';
import type { Blow } from './match';

/** A man thrown on his back: `way` is down, `zone` what hits the floor first, `held` how long that holds both. */
export type Slam = Pick<Blow, 'by' | 'on' | 'at' | 'way' | 'zone' | 'damage' | 'held'>;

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

/** What can be heard of him who has walked off to the pillar: he begins, sighs with relief, is done and does himself up. */
export type AtThePillar = 'begins' | 'sighs' | 'ends' | 'zips';

/** What is spelled out on the screen as he asks for that, one character at a time: a digit, a dot, and two letters that are Cyrillic. */
export type Spelled = '4' | '.' | 'п' | 'х';

/** `time` is seconds since the match began, slow motion as long as it is seen to be. */
export type Happening = { time: number } & News;

export type News =
  /** A blow is on its way out, whether it will land or not, `charged` if he has smoked for it. `special` is which of the blows only he has it is, if it is one. */
  | ({ what: 'thrown'; force: Force; height: Height; with: Limb; special: SpecialName | null; charged: boolean } & Deed)
  /** It got through, or he took it on his guard. `on` is who, `zone` where on him, `way` which way it was going, and `damage` what it cost him. */
  | ({ what: 'landed' } & Blow)
  | ({ what: 'guarded' } & Blow)
  /** That blow has hurt `on` and not stopped him: he is on his way in with one of his own. It comes right after its `landed`. */
  | ({ what: 'shrugged-off' } & Blow)
  /** That was the blow that finished him, or the throw. It comes right after its `landed` or `slammed`. */
  | ({ what: 'knocked-out' } & (Blow | Slam))
  /** He goes for a hold on the other man, whether he gets one or not. `at` is his free hand. */
  | ({ what: 'reached' } & Deed)
  /** He has got hold of him, `at` that place on his clothes. */
  | ({ what: 'grabbed'; on: Corner } & Deed)
  /** He takes all the other man's weight on himself to throw him, or puts all of his own into it: it is too late to break it by then. */
  | ({ what: 'heaved'; on: Corner } & Deed)
  /** He has got as far as `beat` with his throw, `at` the hips of whoever that is about. */
  | ({ what: 'threw'; on: Corner; beat: Beat } & Deed)
  /** `by` was held and has shoved off `on`, who held him. */
  | ({ what: 'broke-free'; on: Corner } & Deed)
  /** The man who was thrown is on his back. What hits the floor when can be heard of besides, as in any fall. */
  | ({ what: 'slammed' } & Slam)
  /** A foot of his is back on the floor. */
  | ({ what: 'stepped'; foot: Foot } & Touch)
  /** Both his feet have left the floor, for a jump up, one over the other man, or a leap. */
  | ({ what: 'jumped'; how: 'jump' | 'over' | 'leap' } & Deed)
  /** He is back on his feet from one. */
  | ({ what: 'came-down' } & Touch)
  /** A part of him hits the floor in a fall, and again if it bounces. They come in the order they get there. */
  | ({ what: 'hit-the-floor'; zone: Zone } & Touch)
  /** Some of his back goes on over the floor, `speed` metres a second along it. It is told again and again for as long as he slides. */
  | ({ what: 'scraped'; zone: Zone } & Touch)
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
  /** He asks the other man for a moment, to walk off to the pillar, and is back from there. What he does in between that can be heard comes from whoever shows it. */
  | ({ what: 'breather-asked' } & Deed)
  | ({ what: 'breather-over' } & Deed)
  | ({ what: 'at-the-pillar'; does: AtThePillar } & Deed)
  /** The next character of what is spelled out has landed on the screen. */
  | { what: 'spelled'; says: Spelled }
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
