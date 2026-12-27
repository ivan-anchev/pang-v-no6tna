import { opposite, type Facing } from '../character/facing';
import { across, type Corner, type Pair } from '../fight/presence';
import { NOTHING, type Held, type Orders } from '../match/contestant';
import type { Driver } from '../match/driver';
import { Match } from '../match/match';
import { ROUND_TIME, STEP } from '../match/rules';
import { sideOf, type Floor } from '../match/spacing';
import { NEAREST, no6tna, xiaoPang } from './men';

/** Matches between the two of them, played from scripts, for tests. */

export const FLOOR: Floor = { limit: 4, nearest: NEAREST, clearBeyond: { left: 0.8, right: 1.6 } };
export const MEN = { 'Xiao Pang': 0, No6tna: 1 } as const satisfies Record<string, Corner>;

/** What a player does at some moment of a round: `towards` and `away` are from the other man, wherever he is. */
export interface Plays {
  walk?: 'towards' | 'away' | undefined;
  crouch?: boolean | undefined;
  presses?: readonly (Orders['presses'][number] | 'dash-towards' | 'dash-away')[] | undefined;
}

/** Someone who plays from a script. It is given the seconds of the round that have gone by, and asked once for each step. */
export const playing = (script: (time: number) => Plays | undefined): Driver => ({
  next: (match, corner): Orders => {
    const { walk, crouch = false, presses = [] } = script(match.phase.time) ?? {};
    const away: Facing = sideOf(corner, match.men) === 1 ? 'right' : 'left';
    const wayOf = (goes: 'towards' | 'away'): Facing => (goes === 'away' ? away : opposite(away));
    const held: Held = { walk: walk ? wayOf(walk) : null, crouch };
    const asked = presses.map((press): Orders['presses'][number] => (press === 'dash-towards' ? `dash-${wayOf('towards')}` : press === 'dash-away' ? `dash-${wayOf('away')}` : press));
    return { held, presses: asked };
  },
});

export const nobody: Driver = { next: () => NOTHING };

/** Whether something that happens at `at` seconds happens in this step. */
export const isAt = (time: number, at: number): boolean => time >= at - STEP / 2 && time < at + STEP / 2;

/** Whether something that happens over and over does so in this step. */
export const every = (time: number, seconds: number): boolean => Math.round(time / STEP) % Math.round(seconds / STEP) === 0;

/** A match in which the players sit in the corners of their men: `mine` plays the man in `corner`. */
export const matchOf = (corner: Corner, mine: Driver, others: Driver = nobody): Match => new Match([xiaoPang, no6tna], inCorners(corner, mine, others), FLOOR);

const inCorners = (corner: Corner, mine: Driver, others: Driver): Pair<Driver> => (corner === 0 ? [mine, others] : [others, mine]);

/** Has both stand wherever a test wants them from the moment the round starts, `corner` on that side of the other. */
export function toRound(match: Match, corner: Corner, { apart, side = 'left', middle = 0 }: { apart: number; side?: Facing; middle?: number }): void {
  until(match, () => match.phase.name === 'fighting', 5);
  const at = side === 'left' ? -1 : 1;
  match.men[corner].takePlace(middle + (at * apart) / 2, side === 'left' ? 'right' : 'left');
  match.men[across(corner)].takePlace(middle - (at * apart) / 2, side);
}

/** Has a round that is being fought go on from where only so many seconds of it are left. */
export function skipTo(match: Match, left: number): void {
  if (match.phase.name !== 'fighting') throw new Error(`No round is being fought: ${JSON.stringify(match.phase)}`);
  match.phase.time = ROUND_TIME - left;
}

/** Lets a match go on for so many seconds, watched step by step. */
export function letPass(match: Match, seconds: number, watch: () => void = () => {}): void {
  for (let i = 0; i < Math.round(seconds / STEP); i++) {
    match.step();
    watch();
  }
}

/** Lets a match go on until something is so, which it has to be within so many seconds. */
export function until(match: Match, isSo: () => boolean, seconds: number): void {
  for (let i = 0; i < seconds / STEP; i++) {
    if (isSo()) return;
    match.step();
  }
  if (!isSo()) throw new Error(`Still not so after ${seconds} s: ${JSON.stringify(match.phase)}`);
}

/** From when on he is told to go for a hold until he has one, at the most, in seconds. */
const GETS_ONE = 1;

/** A match in which he has just got hold of the other man, who does nothing about it. */
export function grabbing(corner: Corner, stand: Parameters<typeof toRound>[2]): Match {
  const match = matchOf(corner, playing((time) => ({ presses: isAt(time, 0.3) ? ['light', 'heavy'] : [] })), nobody);
  toRound(match, corner, stand);
  until(match, () => match.happenings.some(({ what }) => what === 'grabbed'), GETS_ONE);
  return match;
}
