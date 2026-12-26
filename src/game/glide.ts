/** How soon something that follows has made most of its way, in seconds: up to more, and down to less. */
interface Lags { up: number; down: number }

/** A number that follows another: it sets off softly, comes in softly, and never goes past it. */
export class Glide {
  private speed = 0;

  constructor(private readonly lags: Lags, public at = 0) {}

  jumpTo(to: number): void {
    [this.at, this.speed] = [to, 0];
  }

  /** Goes on towards `to` for so many seconds. However many pictures those are cut into, it gets as far. */
  follow(to: number, seconds: number): void {
    const pull = 2 / (to > this.at ? this.lags.up : this.lags.down);
    const [off, left] = [this.at - to, Math.exp(-pull * seconds)];
    const swing = this.speed + pull * off;
    this.at = to + (off + swing * seconds) * left;
    this.speed = (this.speed - pull * swing * seconds) * left;
  }
}
