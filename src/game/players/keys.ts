import type { Facing } from '../../character';
import type { Press } from '../../match/contestant';

/** Which keys do what, by where they are on the keyboard: a letter printed on them may be another one. */
export interface KeyMap {
  walk: Record<Facing, string>;
  crouch: string;
  press: Record<Press, string>;
}

/** Two people fit at one keyboard: one has its left half, and the other the arrows, with the other hand on the keys above them. */
export const PLAYER_KEYS: readonly [KeyMap, KeyMap] = [
  { walk: { left: 'KeyA', right: 'KeyD' }, crouch: 'KeyS', press: { jump: 'KeyW', light: 'KeyF', heavy: 'KeyG', trick: 'KeyH', special: 'KeyT' } },
  { walk: { left: 'ArrowLeft', right: 'ArrowRight' }, crouch: 'ArrowDown', press: { jump: 'ArrowUp', light: 'KeyK', heavy: 'KeyL', trick: 'Semicolon', special: 'KeyO' } },
];

/** With his own smoke key, what a player holds down for the secret: see `Breather`. Either of the first two will do. It is told to nobody. */
export const BREATHER_KEYS: readonly (readonly string[])[] = [['Digit4', 'Numpad4'], ['KeyP']];

const ARROWS: Record<string, string> = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Semicolon: ';' };

/** What a key is called on most keyboards. */
export const keyName = (code: string): string => ARROWS[code] ?? code.replace('Key', '');
