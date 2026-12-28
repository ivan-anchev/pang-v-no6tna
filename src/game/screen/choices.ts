import { element } from './element';
import type { MenuMove } from '../menu-keys';

/** One line of a menu: some things to pick one of, or something to do. */
export interface Line {
  node: HTMLElement;
  /** Whether it can be got to now. */
  isOpen: () => boolean;
  move: (by: -1 | 1) => void;
  choose: () => void;
}

/** Things to pick one of, side by side. */
export function pickOne<Value extends string>(label: string, options: readonly { value: Value; label: string }[], from: Value, picked: (value: Value) => void, isOpen = () => true): Line {
  let at = options.findIndex(({ value }) => value === from);
  const buttons = options.map((option, i) => {
    const button = element('button', 'option', option.label);
    button.type = 'button';
    button.tabIndex = -1;
    button.addEventListener('click', () => pick(i));
    return button;
  });
  const pick = (i: number) => {
    at = i;
    buttons.forEach((button, each) => button.setAttribute('aria-pressed', String(each === at)));
    picked(options[at]!.value);
  };
  const node = element('div', 'line', element('span', 'label', label), element('div', 'options', ...buttons));
  node.setAttribute('role', 'group');
  node.setAttribute('aria-label', label);
  pick(at);
  const move = (by: -1 | 1) => pick(Math.min(options.length - 1, Math.max(0, at + by)));
  return { node, isOpen, move, choose: () => pick((at + 1) % options.length) };
}

/** How many steps there are from nothing to all of it. */
const STEPS = 10;

/** How much of something there is, from 0 to 1. */
export function level(label: string, from: number, changed: (share: number) => void): Line {
  let at = Math.round(from * STEPS);
  const ticks = Array.from({ length: STEPS }, (_, i) => {
    const tick = element('i', 'tick');
    tick.addEventListener('click', () => set(i + 1));
    return tick;
  });
  const gauge = element('div', 'level', ...ticks);
  gauge.setAttribute('role', 'slider');
  gauge.setAttribute('aria-label', label);
  gauge.setAttribute('aria-valuemax', String(STEPS));
  const show = () => {
    gauge.setAttribute('aria-valuenow', String(at));
    ticks.forEach((tick, i) => tick.classList.toggle('on', i < at));
  };
  const set = (to: number) => {
    at = Math.min(STEPS, Math.max(0, to));
    show();
    changed(at / STEPS);
  };
  show();
  return { node: element('div', 'line', element('span', 'label', label), gauge), isOpen: () => true, move: (by) => set(at + by), choose: () => {} };
}

/** Something to do. */
export function action(label: string, run: () => void, className = 'action'): Line {
  const node = element('button', className, label);
  node.type = 'button';
  node.tabIndex = -1;
  node.addEventListener('click', run);
  return { node, isOpen: () => true, move: () => {}, choose: run };
}

/** What a menu tells of itself: that somebody wants to go back, and that another line has been gone to. */
interface Tells {
  back?: () => void;
  wentTo?: () => void;
}

/** Lines one under the other, gone through with the arrows, a gamepad or a pointer. */
export class Menu {
  readonly node: HTMLElement;
  private on: number;

  constructor(private readonly lines: readonly Line[], start: number, private readonly tells: Tells = {}) {
    this.on = start;
    this.node = element('div', 'menu', ...lines.map(({ node }) => node));
    lines.forEach(({ node }, i) => node.addEventListener('pointerenter', () => this.goTo(i)));
    this.show();
  }

  /** Which line it is on. */
  get at(): number {
    return this.on;
  }

  goTo(i: number): void {
    if (i === this.on || !this.lines[i]!.isOpen()) return;
    this.on = i;
    this.show();
    this.tells.wentTo?.();
  }

  move(how: MenuMove): void {
    const line = this.lines[this.on]!;
    if (how === 'left') line.move(-1);
    else if (how === 'right') line.move(1);
    else if (how === 'choose') line.choose();
    else if (how === 'back') this.tells.back?.();
    else this.step(how === 'up' ? -1 : 1);
    this.refresh();
  }

  /** Greys out what can't be got to. */
  refresh(): void {
    for (const { node, isOpen } of this.lines) node.classList.toggle('shut', !isOpen());
  }

  private step(by: -1 | 1): void {
    for (let i = this.on + by; i >= 0 && i < this.lines.length; i += by) if (this.lines[i]!.isOpen()) return this.goTo(i);
  }

  private show(): void {
    this.lines.forEach(({ node }, each) => node.classList.toggle('at', each === this.on));
    this.refresh();
  }
}
