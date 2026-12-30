// @module-tag slow
import { expect, test } from 'vitest';
import type { Pair } from '../fight/presence';
import type { Happening } from '../match/happenings';
import { randomFrom } from '../match/random';
import type { Match } from '../match/match';
import { PretendPage, type Draws } from './testing/pretend-page';
import { PretendTime, pretendLine, type Weather } from './testing/pretend-line';

/** How many matches are played. `pnpm test:online` plays hundreds, which takes half an hour. */
const MATCHES = Number(import.meta.env['VITE_MATCHES'] ?? 2);
/** The first of them, so that a few computers' cores can share hundreds. */
const FROM = Number(import.meta.env['VITE_MATCHES_FROM'] ?? 0);
/** With so many of them everything has happened that can. */
const ENOUGH = 20;
/** Nobody waits longer than this for a match of best of three to be over, in seconds: every round to the bell, a few of them drawn. */
const LASTS_AT_MOST = 900;

const LINES: readonly Weather[] = [
  { takes: 20, jitter: 5, stalls: { chance: 0, upTo: 0 } },
  { takes: 20, jitter: 40, stalls: { chance: 0.01, upTo: 600 } },
  { takes: 80, jitter: 10, stalls: { chance: 0.002, upTo: 1500 } },
  { takes: 80, jitter: 60, stalls: { chance: 0.01, upTo: 400 } },
  { takes: 150, jitter: 10, stalls: { chance: 0, upTo: 0 } },
  { takes: 150, jitter: 80, stalls: { chance: 0.004, upTo: 3000 } },
];
const SCREENS: readonly Draws[] = [
  { every: 1000 / 60, hangs: { chance: 0, upTo: 0 } },
  { every: 1000 / 120, hangs: { chance: 0.001, upTo: 300 } },
  { every: 1000 / 60, hangs: { chance: 0.004, upTo: 900 } },
  { every: 1000 / 144, hangs: { chance: 0, upTo: 0 } },
  { every: 1000 / 33, hangs: { chance: 0.002, upTo: 200 } },
];

/** All that has happened in a match until it was over, as one of the pages has seen it. */
const outcome = (match: Match) => ({ health: match.health, wins: match.wins, rounds: match.round, happenings: match.happenings.slice(0, match.happenings.findIndex(({ what }) => what === 'match-over')).map(({ what, time }) => `${what} ${time}`), winner: match.phase.name === 'finished' ? match.phase.winner : null });

/** Two pages on a line of their own, each with its own clock for pictures. */
function twoPages(seed: number): { time: PretendTime; pages: Pair<PretendPage> } {
  const chance = randomFrom(seed);
  const some = <T>(all: readonly T[]) => all[Math.floor(chance() * all.length)]!;
  const [time, line] = [new PretendTime(), LINES[seed % LINES.length]!];
  const pages: [PretendPage, PretendPage] = [
    new PretendPage(time, 0, some(SCREENS), seed * 10 + 1, pretendLine(time, line, seed * 10 + 3, (message) => pages[1].hear(message))),
    new PretendPage(time, 1, some(SCREENS), seed * 10 + 2, pretendLine(time, line, seed * 10 + 4, (message) => pages[0].hear(message))),
  ];
  return { time, pages };
}

/** Lets time go by until so much is true on both pages. */
function until(so: (page: PretendPage) => boolean, time: PretendTime, pages: Pair<PretendPage>): void {
  const from = time.now;
  while (!pages.every(so)) {
    time.goOn();
    if (pages.some(({ bout }) => bout?.hasComeApart)) throw new Error(`The two pages came apart ${((time.now - from) / 1000).toFixed(1)} s in`);
    if (time.now - from > LASTS_AT_MOST * 1000) throw new Error('It hangs');
  }
}

const isFinished = ({ bout }: PretendPage) => bout?.match.phase.name === 'finished';

const seen = new Set<Happening['what']>();

test(`two pages play ${MATCHES} matches alike to the last digit, over a line that dawdles, stalls and stutters`, { timeout: 60_000 + MATCHES * 120_000 }, () => {
  // Every pair of pages plays two in a row, the second of which begins as both have asked for it.
  for (let seed = FROM / 2; seed < (FROM + MATCHES) / 2; seed++) {
    const { time, pages } = twoPages(seed);
    for (const page of pages) page.open();
    for (const isAgain of [false, true]) {
      if (isAgain) {
        const before = pages.map(({ bout }) => bout!.match);
        pages[seed % 2]!.askAgain();
        until(({ bout }) => bout!.want.me || bout!.want.him, time, pages);
        expect(pages[(seed + 1) % 2]!.bout!.want).toEqual({ me: false, him: true });
        pages[(seed + 1) % 2]!.askAgain();
        until(({ bout }) => !before.includes(bout!.match), time, pages);
      }
      until(isFinished, time, pages);
      const [one, other] = pages.map(({ bout }) => outcome(bout!.match));
      expect(one, `match ${seed}${isAgain ? ' again' : ''}`).toEqual(other);
      expect(one!.winner).not.toBeNull();
      for (const { what } of pages[0].bout!.match.happenings) seen.add(what);
    }
    if (import.meta.env['VITE_MATCHES']) console.log(`${seed}: ${(time.now / 1000).toFixed(0)} s, held back ${pages.map(({ delay }) => delay).join('/')} ticks, waited ${pages.map(({ waited }) => waited.toFixed(1)).join('/')} s, ${pages[0].bout!.match.wins.join(':')}`);
  }
  const all: readonly Happening['what'][] = ['entered', 'landed', 'guarded', 'shrugged-off', 'knocked-out', 'grabbed', 'broke-free', 'slammed', 'charged', 'charge-spent', 'charge-lost', 'breather-asked', 'breather-over', 'match-over'];
  if (MATCHES >= ENOUGH) expect(all.filter((what) => !seen.has(what))).toEqual([]);
});

test('two pages that no longer play the same match know within two seconds', () => {
  const { time, pages } = twoPages(0);
  for (const page of pages) page.open();
  until(({ bout }) => bout !== null && bout.match.phase.name === 'fighting', time, pages);
  pages[1].bout!.match.health[0] -= 1e-9;
  const from = time.now;
  while (!pages.every(({ bout }) => bout!.hasComeApart)) time.goOn();
  expect(time.now - from).toBeLessThan(2000);
});
