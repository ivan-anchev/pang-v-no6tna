import { describe, expect, it } from 'vitest';
import { CORNERS } from '../fight/presence';
import { Computer } from '../match/computer';
import { CHEEKY, PATIENT, STRENGTHS, type Strength } from '../match/skills';
import { MEN, every, matchOf, playing, until } from './matches';

/** How many matches each two strengths play. The same ones every time, so a few do; `VITE_MATCHES=200` plays more. */
const MATCHES = Number(import.meta.env['VITE_MATCHES'] ?? 8);
/** Longer than any match, in seconds. */
const LONGEST = 600;

/** Has two strengths play a match, each man for one of them in turn, and says whether the first one won. */
function beats(one: Strength, other: Strength, seed: number): boolean {
  const corner = CORNERS[seed % 2]!;
  const [mine, others] = corner === 0 ? [PATIENT, CHEEKY] : [CHEEKY, PATIENT];
  const match = matchOf(corner, new Computer(one, mine, 2 * seed + 1), new Computer(other, others, 2 * seed + 2));
  until(match, () => match.phase.name === 'finished', LONGEST);
  return match.phase.name === 'finished' && match.phase.winner === corner;
}

it.each(STRENGTHS.slice(1).map((strength, i) => [strength, STRENGTHS[i]!] as const))('%s beats %s more often than not', (strength, below) => {
  const won = Array.from({ length: MATCHES }, (_, seed) => beats(strength, below, seed)).filter(Boolean).length;
  console.info(`${strength} won ${won} of ${MATCHES} against ${below}`);
  expect(won).toBeGreaterThan(MATCHES / 2);
}, 30_000 + 20_000 * MATCHES);

/** People with one idea: they walk at the other man, and hammer at the quick punch, go for one throw after the other, or throw what only they have again and again. */
const ONE_IDEA = {
  punches: playing((time) => ({ walk: 'towards', presses: every(time, 0.2) ? ['light'] : [] })),
  throws: playing((time) => ({ walk: 'towards', presses: every(time, 0.6) ? ['light', 'heavy'] : [] })),
  specials: playing((time) => ({ walk: 'towards', presses: every(time, 0.5) ? ['special'] : [] })),
};
const TRIES = 10;

describe.each([['punches', 'medium', 6], ['punches', 'hard', 9], ['throws', 'medium', 6], ['throws', 'hard', 9], ['specials', 'medium', 6], ['specials', 'hard', 9]] as const)('someone who only walks forward and %s', (idea, strength, least) => {
  it.each(Object.entries(MEN))(`as %s loses to ${strength} at least ${least} times in ${TRIES}`, (_, corner) => {
    const lost = Array.from({ length: TRIES }, (_, seed) => {
      const match = matchOf(corner, ONE_IDEA[idea], new Computer(strength, corner === 0 ? CHEEKY : PATIENT, seed + 1));
      until(match, () => match.phase.name === 'finished', LONGEST);
      return !match.hasWon(corner);
    }).filter(Boolean).length;
    expect(lost).toBeGreaterThanOrEqual(least);
  }, 30_000 + 20_000 * TRIES);
});
