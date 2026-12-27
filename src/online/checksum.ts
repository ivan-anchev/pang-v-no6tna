import type { MatchView } from '../match/match';

const [BASIS, PRIME] = [0x811c9dc5, 0x01000193];
const numbers = new Float64Array(1);
const bytes = new Uint8Array(numbers.buffer);

/** One number for how a match stands, down to the last digit. Two pages that play the same one have the same (FNV-1a, 32 bits). */
export function checksumOf({ men, phase, round, clock, health, wins, happenings }: MatchView): number {
  let sum = BASIS;
  const add = (value: number) => {
    numbers[0] = value;
    for (const byte of bytes) sum = Math.imul(sum ^ byte, PRIME);
  };
  const spell = (text: string) => [...text].forEach((letter) => add(letter.charCodeAt(0)));
  for (const value of [round, clock, phase.time, ...health, ...wins, happenings.length]) add(value);
  spell(phase.name);
  // Nothing that goes by how he is posed: in a breather that is what is shown of him, at the rate of each page's own pictures.
  for (const { place, headsFor, rise, doing } of men) {
    for (const value of [place, headsFor, rise]) add(value);
    spell(doing.legs + doing.hands);
  }
  return sum >>> 0;
}
