/** Hears when keys that do something only together are all down, whichever goes first. */
export class Chord {
  /** When each key that is down went, in milliseconds. */
  private readonly downSince = new Map<string, number>();

  /** Of each of the `sets` one key has to be down, and all have to have gone down `within` so many seconds. */
  constructor(private readonly sets: readonly (readonly string[])[], private readonly within: number) {}

  /** A key goes down or comes up `at` so many milliseconds. Returns whether that makes all of them. */
  hear(type: 'keydown' | 'keyup', code: string, at: number): boolean {
    if (type === 'keyup') this.downSince.delete(code);
    if (type === 'keyup' || this.downSince.has(code) || !this.sets.some((set) => set.includes(code))) return false;
    this.downSince.set(code, at);
    return this.sets.every((set) => set.some((key) => at - (this.downSince.get(key) ?? -Infinity) <= this.within * 1000));
  }

  /** None counts as down any more. */
  letGo(): void {
    this.downSince.clear();
  }
}
