import type { Vec3 } from '../../geometry/sdf';
import { CORNERS, type Corner, type Pair } from '../../fight/presence';
import type { Contestant } from '../../match/contestant';
import type { Happening } from '../../match/happenings';
import { Witness } from '../../match/witness';
import type { Take } from '../../stage/place';
import { takeOf, type Shot } from '../shot';
import { ALONE, BOTH, OPENING, type Cut } from './cuts';

/** How long goes by between two cuts that nobody sees, in seconds: enough for whoever had his guard up to let his hands sink. */
const UNSEEN = 1;
const STEP = 1 / 30;

/** Everything that is seen before a match: the film the game opens with, both men behind the choices, and the one who is being picked up close. */
export class TitleFilm {
  /** What the men do in it that can be heard, for whoever listens. */
  readonly happenings: Happening[] = [];
  private witnesses: Pair<Witness>;
  private cut: Cut = BOTH;
  private filmed: Take;
  /** The cuts that are still to come. */
  private next: readonly Cut[] = [];
  /** Seconds into the cut, and into all of it. */
  private time = 0;
  private passed = 0;

  /** `hasCut` hears of each cut, once both have been put where they stand in it. */
  constructor(readonly men: Pair<Contestant>, private readonly hasCut: () => void) {
    this.witnesses = this.watched();
    this.filmed = this.takeNow();
  }

  /** From the top, or from so many seconds into it. */
  play(from = 0): void {
    const [first, ...others] = OPENING;
    this.next = [...others, BOTH];
    this.turnTo(first!);
    this.time = from;
  }

  /** Whether it is still on, with nothing to choose from yet. */
  get isPlaying(): boolean {
    return this.next.length > 0;
  }

  /** Straight to both of them, as they stand before a fight. */
  rest(): void {
    this.next = [];
    this.turnTo(BOTH);
  }

  /** Shows one of them up close, or both if it is nobody in particular. */
  lookAt(corner: Corner | null): void {
    const cut = corner === null ? BOTH : ALONE[corner];
    if (cut !== this.cut) this.turnTo(cut);
  }

  /** Lets so many seconds go by for the men and for the film. */
  advance(seconds: number): void {
    this.time += seconds;
    this.passed += seconds;
    for (const man of this.men) man.advance(seconds);
    for (const witness of this.witnesses) for (const news of witness.watch(seconds)) this.happenings.push({ time: this.passed, ...news });
    if (this.time < this.cut.lasts) return;
    const [next, ...others] = this.next;
    this.next = others;
    this.turnTo(next!);
  }

  /** What the camera sees now. */
  get shot(): Shot {
    return this.cut.shot(this.time, this.lips);
  }

  /** From where all of the cut that is on is filmed, and who is in it. */
  get take(): Take {
    return this.filmed;
  }

  private get lips(): Pair<Vec3> {
    return [this.men[0].whereIs('lips'), this.men[1].whereIs('lips')];
  }

  /** What the light has to be on, in metres along the stage. */
  get middle(): number {
    const { places: [one, other], smokes } = this.cut;
    return smokes === undefined ? (one + other) / 2 : this.cut.places[smokes];
  }

  private turnTo(cut: Cut): void {
    [this.cut, this.time] = [cut, 0];
    for (const corner of CORNERS) {
      const man = this.men[corner];
      // With one of them having his smoke, the other is out of the picture, and would be heard having one of his own.
      man.standEasy(cut.smokes === undefined);
      man.takePlace(cut.places[corner], corner === 0 ? 'right' : 'left');
      for (let time = 0; time < UNSEEN; time += STEP) man.advance(STEP);
      if (cut.smokes === corner) man.end('won');
    }
    this.witnesses = this.watched();
    this.filmed = this.takeNow();
    this.hasCut();
  }

  private takeNow(): Take {
    const { shot, lasts, places } = this.cut;
    const lips = this.lips;
    return takeOf((time) => shot(time, lips), lasts, places);
  }

  private watched(): Pair<Witness> {
    return [new Witness(0, this.men[0], { charge: null }), new Witness(1, this.men[1], { charge: null })];
  }
}
