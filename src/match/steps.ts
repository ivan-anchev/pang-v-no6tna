import { STEP } from './rules';

/** Turns the time that passes between two pictures into steps of a match, so that it goes on alike however many pictures are drawn. */
export class Steps {
  /** Seconds that have gone by and are still to be played. */
  private due = 0;

  /** How many steps to play now that so many more seconds have gone by. */
  take(seconds: number): number {
    this.due += seconds;
    // Whole steps nearest to it, or every now and then a picture would show one more or one less than its neighbours.
    const steps = Math.max(0, Math.round(this.due / STEP));
    this.due -= steps * STEP;
    return steps;
  }
}
