import type { Facing } from '../character/facing';
import type { Orders } from '../match/contestant';
import { STEP } from '../match/rules';

/** Everything one player asks for in one tick: nothing else he does gets to the match. */
export interface Tick {
  orders: Orders;
  /** Whether he doesn't want to watch any longer: see `Match.hurry`. */
  hurries: boolean;
  /** Whether he wants another match, now that this one is over. */
  wantsAgain: boolean;
}

/** How many steps of a match a tick is, and how long that is in seconds: as long as a picture on most screens. */
export const TICK_STEPS = 4;
export const TICK = TICK_STEPS * STEP;

const PRESSES = ['light', 'heavy', 'trick', 'jump', 'special', 'dash-left', 'dash-right', 'breather'] as const satisfies readonly Orders['presses'][number][];
const WALKS: readonly (Facing | null)[] = [null, 'left', 'right'];
/** More in one tick than anybody has fingers for are left out. */
export const MOST_PRESSES = 7;

/** One byte says what is held and how many presses come after it, each a byte of its own. */
const [CROUCHES, HURRIES, AGAIN, PRESSES_FROM] = [1 << 2, 1 << 3, 1 << 4, 5];

export function written(ticks: readonly Tick[]): number[] {
  return ticks.flatMap(({ orders: { held, presses }, hurries, wantsAgain }) => [
    WALKS.indexOf(held.walk) | (held.crouch ? CROUCHES : 0) | (hurries ? HURRIES : 0) | (wantsAgain ? AGAIN : 0) | (presses.length << PRESSES_FROM),
    ...presses.map((press) => PRESSES.indexOf(press)),
  ]);
}

/** Reads what `written` wrote. It comes from somebody else's computer: throws if it is anything else. */
export function readTicks(bytes: Uint8Array): Tick[] {
  const ticks: Tick[] = [];
  for (let at = 0; at < bytes.length;) {
    const first = bytes[at]!;
    const walk = WALKS[first & 3];
    const presses = Array.from(bytes.subarray(at + 1, at + 1 + (first >> PRESSES_FROM)), (code) => PRESSES[code]);
    if (walk === undefined || presses.length < first >> PRESSES_FROM || !presses.every((press) => press !== undefined)) throw new Error('What came from the other page are no orders');
    ticks.push({ orders: { held: { walk, crouch: (first & CROUCHES) !== 0 }, presses }, hurries: (first & HURRIES) !== 0, wantsAgain: (first & AGAIN) !== 0 });
    at += 1 + presses.length;
  }
  return ticks;
}
