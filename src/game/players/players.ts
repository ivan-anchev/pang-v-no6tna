import { across, type Pair } from '../../fight/presence';
import { Computer } from '../../match/computer';
import type { Driver } from '../../match/driver';
import { CHEEKY, PATIENT, type Temper } from '../../match/skills';
import type { SetupHere } from '../setup';
import { Person, type Controls } from './controls';
import { Pad, type PadState } from './gamepad';
import { Keyboard } from './keyboard';
import { PLAYER_KEYS } from './keys';

/** How each of them plays when the computer has him. */
const TEMPERS: Pair<Temper> = [PATIENT, CHEEKY];
/** How long before orders are taken again a press may come and still count then, in seconds: one just before the bell is meant for it. */
export const EARLY = 0.1;

/** What this reads of a key that goes down or comes up. */
export type KeyNews = Pick<KeyboardEvent, 'type' | 'code' | 'timeStamp' | 'repeat' | 'metaKey' | 'ctrlKey' | 'altKey'>;

/** All that can be played with in front of the page: both halves of the keyboard and two gamepads. */
export class Players {
  private readonly keyboards = [new Keyboard(PLAYER_KEYS[0]), new Keyboard(PLAYER_KEYS[1])] as const;
  private readonly pads: Pair<Pad>;
  /** Whoever is in front of the page, with everything there is. */
  readonly anybody: Person;
  private hasPressedAPad = false;

  constructor(private readonly plugged: () => readonly (PadState | null)[]) {
    this.pads = [new Pad(() => plugged()[0]), new Pad(() => plugged()[1])];
    this.anybody = new Person([this.keyboards[0], withoutBreather(this.keyboards[1]), ...this.pads]);
  }

  /** Whether anybody has pressed something on a gamepad yet. */
  get useAPad(): boolean {
    return this.hasPressedAPad;
  }

  /** Who plays each man. Alone, a player has every key of both and either gamepad, so he can walk with one set and strike with the other. */
  sitDown({ against, plays, strength }: SetupHere): Pair<Driver> {
    const [one, other]: Pair<Driver> = against === 'here'
      ? [new Person([this.keyboards[0], this.pads[0]]), new Person([this.keyboards[1], this.pads[1]])]
      : [this.anybody, new Computer(strength, TEMPERS[across(plays)], Math.floor(Math.random() * 2 ** 32))];
    return plays === 0 ? [one, other] : [other, one];
  }

  /** Returns whether the key is one of theirs. What goes down together with Ctrl, Alt or Cmd is meant for the browser, but whatever comes up is up. */
  hear({ type, code, timeStamp, repeat, metaKey, ctrlKey, altKey }: KeyNews): boolean {
    if (type === 'keydown' && isShortcut({ metaKey, ctrlKey, altKey })) return false;
    // A Mac never says what came up while Cmd was down.
    if (type === 'keyup' && code.startsWith('Meta')) this.letGo();
    return this.keyboards.map((keyboard) => keyboard.hear(type as 'keydown' | 'keyup', code, timeStamp, repeat)).includes(true);
  }

  /** Looks at the gamepads, for every picture. */
  look(at: number): void {
    for (const pad of this.pads) pad.look(at);
    this.hasPressedAPad ||= this.plugged().some((pad) => pad?.buttons.some(({ pressed }) => pressed));
  }

  /** Nobody takes orders now, `at` so many milliseconds: what was pressed doesn't go off later. What is held still is. */
  waitForOrders(at: number): void {
    for (const each of [...this.keyboards, ...this.pads]) each.forget(at - EARLY * 1000);
  }

  /** Nothing is held any more. */
  letGo(): void {
    for (const keyboard of this.keyboards) keyboard.letGo();
  }
}

/** Somebody alone has two smoke keys, and asks for a breather with the first player's only: 4, P and H, whichever hand he walks with. */
const withoutBreather = (controls: Controls): Controls => ({
  get held() {
    return controls.held;
  },
  takePresses: () => controls.takePresses().filter((press) => press !== 'breather'),
  forget: (before) => controls.forget(before),
});

export const isShortcut = ({ metaKey, ctrlKey, altKey }: Pick<KeyNews, 'metaKey' | 'ctrlKey' | 'altKey'>): boolean => metaKey || ctrlKey || altKey;
