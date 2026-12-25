import type { Facing } from '../../character';
import type { Held, Press } from '../../match/contestant';
import type { Controls } from './controls';
import type { KeyMap } from './keys';

/** One player's keys on a keyboard. Two of these can listen to the same one. */
export class Keyboard implements Controls {
  /** Keys that are down, in the order they went. */
  private readonly down = new Set<string>();
  private pressed: Press[] = [];
  private readonly walks: ReadonlyMap<string, Facing>;
  private readonly presses: ReadonlyMap<string, Press>;

  constructor(private readonly keys: KeyMap) {
    this.walks = new Map((Object.entries(keys.walk) as [Facing, string][]).map(([way, code]) => [code, way]));
    this.presses = new Map((Object.entries(keys.press) as [Press, string][]).map(([press, code]) => [code, press]));
  }

  /** Hears a key go down or come up. Returns whether it is one of his. */
  hear(type: 'keydown' | 'keyup', code: string): boolean {
    const press = this.presses.get(code);
    if (!press && !this.walks.has(code) && code !== this.keys.crouch) return false;
    if (type === 'keyup') this.down.delete(code);
    else if (!this.down.has(code)) {
      this.down.add(code);
      if (press) this.pressed.push(press);
    }
    return true;
  }

  /** Keys let go of in another window are never reported, so none counts as down any more. */
  letGo(): void {
    this.down.clear();
    this.pressed = [];
  }

  /** With both directions down, the later one wins. */
  get held(): Held {
    const walk = [...this.down].findLast((code) => this.walks.has(code));
    return { walk: walk ? this.walks.get(walk)! : null, crouch: this.down.has(this.keys.crouch) };
  }

  takePresses(): Press[] {
    return this.pressed.splice(0);
  }
}
