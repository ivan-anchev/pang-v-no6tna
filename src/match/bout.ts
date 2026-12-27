import type { Match } from './match';
import { STEP } from './rules';
import { Steps } from './steps';

/** What some seconds on the clock on the wall have come to in a match: how many went by on the stage, and for how many of those the men moved. */
export interface Passed {
  passed: number;
  moved: number;
}

/** One match after another between the same two, wherever they sit: it takes in what they want, and lets the match go on by it. */
export interface Bout {
  /** The one that is on. */
  readonly match: Match;
  goOn: (seconds: number) => Passed;
  /** Somebody here doesn't want to watch any longer. */
  hurry: () => void;
}

/** Plays one step more, on top of what has passed by now. */
export function playStep(match: Match, { passed, moved }: Passed): Passed {
  return { passed: passed + STEP * match.pace, moved: moved + match.step() };
}

/** A match that is played on this computer alone. */
export class BoutHere implements Bout {
  private readonly steps = new Steps();

  constructor(readonly match: Match) {}

  goOn(seconds: number): Passed {
    let so: Passed = { passed: 0, moved: 0 };
    for (let left = this.steps.take(seconds); left > 0; left--) so = playStep(this.match, so);
    return so;
  }

  hurry(): void {
    this.match.hurry();
  }
}
