/** How long a press made too early is kept, in seconds. */
const KEPT_FOR = 0.15;

/** The last press that came too early to act on. It is there to be taken for a moment, and then forgotten. */
export class Remembered<Press> {
  private kept: { press: Press; age: number } | null = null;

  keep(press: Press): void {
    this.kept = { press, age: 0 };
  }

  advance(deltaSeconds: number): void {
    if (!this.kept) return;
    this.kept.age += deltaSeconds;
    if (this.kept.age > KEPT_FOR) this.kept = null;
  }

  has(wanted: (press: Press) => boolean): boolean {
    return this.kept !== null && wanted(this.kept.press);
  }

  /** Hands over what is kept, if it is `wanted` now. */
  take(wanted: (press: Press) => boolean = () => true): Press | null {
    if (!this.kept || !wanted(this.kept.press)) return null;
    const { press } = this.kept;
    this.kept = null;
    return press;
  }

  forget(): void {
    this.kept = null;
  }
}
