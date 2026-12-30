// @module-tag slow
import { expect, it } from 'vitest';
import { CORNERS } from '../../fight/presence';
import { Computer } from '../../match/computer';
import { CHEEKY, PATIENT, STRENGTHS, type Strength } from '../../match/skills';
import { isWonBy, lastsAtMost } from './one-idea';

/** How many matches each two strengths play. The same ones every time, so a few do; `VITE_MATCHES=200` plays more. */
const MATCHES = Number(import.meta.env['VITE_MATCHES'] ?? 8);

/** Has two strengths play a match, each man for one of them in turn, and says whether the first one won. */
function beats(one: Strength, other: Strength, seed: number): boolean {
  const corner = CORNERS[seed % 2]!;
  const [mine, others] = corner === 0 ? [PATIENT, CHEEKY] : [CHEEKY, PATIENT];
  return isWonBy(corner, new Computer(one, mine, 2 * seed + 1), new Computer(other, others, 2 * seed + 2));
}

it.each(STRENGTHS.slice(1).map((strength, i) => [strength, STRENGTHS[i]!] as const))('%s beats %s more often than not', (strength, below) => {
  const won = Array.from({ length: MATCHES }, (_, seed) => beats(strength, below, seed)).filter(Boolean).length;
  console.info(`${strength} won ${won} of ${MATCHES} against ${below}`);
  expect(won).toBeGreaterThan(MATCHES / 2);
}, lastsAtMost(MATCHES));
