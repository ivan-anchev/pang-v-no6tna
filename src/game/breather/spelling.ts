import { clamp, smoothstep } from '../../geometry/sdf';
import type { Breather } from '../../match/breather';
import type { Spelled } from '../../match/happenings';

const DOTS = ['.', '.', '.', '.'] as const;
/** The three keys it is asked for with, as they are said out loud: a digit, and two letters that are Cyrillic, however much they look like others. */
const SPELLS: readonly Spelled[] = ['4', ...DOTS, 'п', ...DOTS, 'х'];

/** When the first of them lands, and how long after each the next one does, in seconds: a letter has a beat to itself, the dots tick on. */
const LANDS = { from: 0.3, afterLetter: 0.36, afterDot: 0.16 };
const landsAt = (i: number): number => SPELLS.slice(0, i).reduce((time, says) => time + (says === '.' ? LANDS.afterDot : LANDS.afterLetter), LANDS.from);

/** Every character in its order, and how many seconds into it all it lands. */
export const SPELLING: readonly { says: Spelled; lands: number }[] = SPELLS.map((says, i) => ({ says, lands: landsAt(i) }));

/** How long each takes to land, and how long all of it stays then and takes to fade, in seconds. */
const TAKES = { landing: 0.16, staying: 1, fading: 0.5 };
const FADES = SPELLING.at(-1)!.lands + TAKES.staying;

/** What is written over the picture. */
export interface Writing {
  /** How far each character has landed, from 0, not there yet, to 1, in the order they are spelled in. */
  landed: readonly number[];
  /** How much of it all is to be seen, from 0 to 1. */
  shows: number;
}

/** What is written as one of them walks off, or nothing before, after, and from the moment somebody has seen enough. */
export function writingOf(breather: Breather | null): Writing | null {
  if (!breather || breather.isBack || breather.time > FADES + TAKES.fading) return null;
  const { time } = breather;
  return { landed: SPELLING.map(({ lands }) => clamp((time - lands) / TAKES.landing, 0, 1)), shows: 1 - smoothstep(FADES, FADES + TAKES.fading, time) };
}
