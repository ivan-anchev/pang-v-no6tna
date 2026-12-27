import type { Dash, Held, Press } from '../../match/contestant';
import type { Controls } from './controls';
import { DoubleTap } from './double-tap';

/** The buttons of a pad laid out like most of them, by number: see https://w3c.github.io/gamepad/#remapping. */
const BUTTONS: Record<Press, readonly number[]> = { jump: [0, 12], trick: [1], light: [2], heavy: [3], special: [4, 5] };
const DOWN = 13;
const [LEFT, RIGHT] = [14, 15];
/** How far the stick has to be pushed to count, from 0 to 1: up takes more, as a thumb that walks drifts up. */
const PUSHED = { aside: 0.45, down: 0.55, up: 0.7 };

/** What this reads of a pad. */
export interface PadState {
  axes: readonly number[];
  buttons: readonly { pressed: boolean }[];
}

/** One player's gamepad, whichever is plugged in at his number. Pads don't say when a button goes down, so `look` has to be called for every picture, with when that is in milliseconds. */
export class Pad implements Controls {
  held: Held = { walk: null, crouch: false };
  private down = new Set<Press>();
  private pressed: { press: Press | Dash; at: number }[] = [];
  private readonly walked = new DoubleTap();

  constructor(private readonly read: () => PadState | null | undefined) {}

  look(at: number): void {
    const pad = this.read();
    const isDown = (button: number) => pad?.buttons[button]?.pressed ?? false;
    const [x = 0, y = 0] = pad?.axes ?? [];
    const [left, right] = [isDown(LEFT) || x < -PUSHED.aside, isDown(RIGHT) || x > PUSHED.aside];
    const walk = left === right ? null : left ? 'left' : 'right';
    if (walk && walk !== this.held.walk && this.walked.hear(walk, at)) this.pressed.push({ press: `dash-${walk}`, at });
    this.held = { walk, crouch: isDown(DOWN) || y > PUSHED.down };
    const now = new Set((Object.keys(BUTTONS) as Press[]).filter((press) => BUTTONS[press].some(isDown) || (press === 'jump' && y < -PUSHED.up)));
    this.pressed.push(...[...now].filter((press) => !this.down.has(press)).map((press) => ({ press, at })));
    this.down = now;
  }

  takePresses(): (Press | Dash)[] {
    return this.pressed.splice(0).map(({ press }) => press);
  }

  forget(before: number): void {
    this.pressed = this.pressed.filter(({ at }) => at >= before);
  }
}
