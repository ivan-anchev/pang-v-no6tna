import type { Facing } from '../../character';
import type { Dash, Held, Press } from '../../match/contestant';
import type { Controls } from './controls';
import { DoubleTap } from './double-tap';
import type { KeyMap } from './keys';

/** One player's keys on a keyboard. Two of these can listen to the same one. */
export class Keyboard implements Controls {
  /** Keys that are down, in the order they went. */
  private readonly down = new Set<string>();
  /** Which of those nobody has asked about yet, and which came up again before anybody did. They stay down until then: with few pictures a second, a short tap can fall between two. */
  private readonly unasked = new Set<string>();
  private readonly tapped = new Set<string>();
  private pressed: (Press | Dash)[] = [];
  private readonly walked = new DoubleTap();
  private readonly walks: ReadonlyMap<string, Facing>;
  private readonly presses: ReadonlyMap<string, Press>;

  constructor(private readonly keys: KeyMap) {
    this.walks = new Map((Object.entries(keys.walk) as [Facing, string][]).map(([way, code]) => [code, way]));
    this.presses = new Map((Object.entries(keys.press) as [Press, string][]).map(([press, code]) => [code, press]));
  }

  /** Hears a key go down or come up, `at` so many milliseconds. Returns whether it is one of his. */
  hear(type: 'keydown' | 'keyup', code: string, at: number): boolean {
    const press = this.presses.get(code);
    if (!press && !this.walks.has(code) && code !== this.keys.crouch) return false;
    if (type === 'keyup') this.comeUp(code);
    else this.goDown(code, press, at);
    return true;
  }

  private goDown(code: string, press: Press | undefined, at: number): void {
    if (this.down.has(code) && !this.tapped.delete(code)) return;
    this.down.add(code);
    this.unasked.add(code);
    const way = this.walks.get(code);
    if (press) this.pressed.push(press);
    if (way && this.walked.hear(way, at)) this.pressed.push(`dash-${way}`);
  }

  private comeUp(code: string): void {
    if (this.unasked.has(code)) this.tapped.add(code);
    else this.down.delete(code);
  }

  /** Keys let go of in another window are never reported, so none counts as down any more. */
  letGo(): void {
    for (const each of [this.down, this.unasked, this.tapped]) each.clear();
    this.walked.forget();
    this.pressed = [];
  }

  /** With both directions down, the later one wins. */
  get held(): Held {
    const walk = [...this.down].findLast((code) => this.walks.has(code));
    return { walk: walk ? this.walks.get(walk)! : null, crouch: this.down.has(this.keys.crouch) };
  }

  takePresses(): (Press | Dash)[] {
    for (const code of this.tapped) this.down.delete(code);
    for (const each of [this.unasked, this.tapped]) each.clear();
    return this.pressed.splice(0);
  }
}
