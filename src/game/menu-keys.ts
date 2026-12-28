/** What can be asked of a menu. */
export type MenuMove = 'up' | 'down' | 'left' | 'right' | 'choose' | 'back';

const KEYS: Record<string, MenuMove> = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  Enter: 'choose', NumpadEnter: 'choose', Space: 'choose', KeyF: 'choose', Escape: 'back',
};
export const menuMoveOf = (code: string): MenuMove | undefined => KEYS[code];

/** How long a screen has to have been up for somebody to choose something on it, in seconds: he may still be hammering at the fight. */
const SEEN_AFTER = 0.5;
export const counts = (move: MenuMove, upFor: number): boolean => move !== 'choose' || upFor >= SEEN_AFTER;

/** The same on a gamepad: its cross, the button at the bottom, and Start. */
const BUTTONS: readonly [number, MenuMove][] = [[12, 'up'], [13, 'down'], [14, 'left'], [15, 'right'], [0, 'choose'], [9, 'back']];

/** Tells what has just been pressed on any of the pads for a menu. */
export class MenuPads {
  private down = new Set<MenuMove>();

  look(pads: readonly (Gamepad | null)[]): MenuMove[] {
    const now = new Set(BUTTONS.filter(([button]) => pads.some((pad) => pad?.buttons[button]?.pressed)).map(([, move]) => move));
    const fresh = [...now].filter((move) => !this.down.has(move));
    this.down = now;
    return fresh;
  }
}
