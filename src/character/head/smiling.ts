/** Seconds in which a smile comes, and in which it goes again. */
const [COMES, GOES] = [0.12, 0.9];

/** A smile is quick to come and slow to go: it stays a while after whatever earned it is over. */
export class Smiling {
  /** How much of his smile shows, from 0 to 1. */
  shown = 0;

  settle(earned: number): void {
    this.shown = earned;
  }

  advance(seconds: number, earned: number): void {
    const time = earned > this.shown ? COMES : GOES;
    this.shown += (earned - this.shown) * (1 - Math.exp(-seconds / time));
  }
}
