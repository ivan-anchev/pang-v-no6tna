import type { Facing } from '../../character/facing';
import type { Contender } from '../../fighters';
import type { Corner, Pair } from '../../fight/presence';
import type { Why } from '../../online/meeting';
import { Menu, action, type Line } from './choices';
import { element, say } from './element';
import { resultScreen, type Overlay } from './overlays';

/** An overlay that changes while it is up. */
export interface Live<Shows> extends Overlay {
  show: (now: Shows) => void;
}

/** What it is that is waited for, for somebody who plays the other man. */
export const waitsFor = (wanted: Contender): string => `Waiting for someone to pick ${wanted.title}`;

export const onTheClock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** Nobody has picked the other man yet. It is shown how many seconds that has been. */
export function waitingScreen(wanted: Contender, meanwhile: () => void, back: () => void): Live<number> {
  const clock = element('p', 'since');
  const menu = new Menu([action('Fight the computer meanwhile', meanwhile), action('Back', back)], 0, { back });
  const says = element('h2', '', waitsFor(wanted));
  says.setAttribute('role', 'status');
  return { node: element('section', 'overlay pause waits', element('div', 'choices', says, clock, menu.node)), move: (how) => menu.move(how), show: (seconds) => say(clock, onTheClock(seconds)) };
}

/** Who wants another match by now. */
export interface Wants {
  me: boolean;
  him: boolean;
}

/** The end of a match with somebody elsewhere. Another one starts once both want it. */
export function onlineResultScreen(men: Pair<Contender>, winner: Corner, wins: Pair<number>, free: Facing | null, him: Contender, again: () => void, leave: () => void): Live<Wants> {
  const { node, move } = resultScreen(men, winner, wins, free, again, leave);
  const wants = element('p', 'wants');
  wants.setAttribute('role', 'status');
  node.append(wants);
  return { node, move, show: (want) => say(wants, want.him ? `${him.title} wants a rematch` : want.me ? `Waiting for ${him.title} to want one too` : '') };
}

/** Why it is over, said to whoever is still there. */
export type Ending = Why | 'won' | 'away';
const SAYS: Record<Ending, readonly [title: string, note: string]> = {
  won: ['He’s gone', 'You win.'],
  gone: ['He’s gone', 'He has left, or lost his connection.'],
  cut: ['Your connection is gone', 'Nothing gets through from here any more.'],
  apart: ['This match can’t go on', 'The two computers no longer agree on what happened in it. That is nobody’s fault, and nobody’s win.'],
  old: ['There is a newer version', 'Load the page again to play online.'],
  full: ['Too many fights today', 'Try again tomorrow. Against the computer you can go on for as long as you like.'],
  unreachable: ['Can’t get through', 'Playing online isn’t there right now. Against the computer it works without.'],
  away: ['Nobody was playing', 'You did nothing for two minutes, so the match was left.'],
};
const TRIES_AGAIN: Partial<Record<Ending, string>> = { won: 'Find someone else', gone: 'Find someone else', cut: 'Try again', apart: 'Find someone else', away: 'Find someone', unreachable: 'Try again' };

/** There is nobody to play any more. One press looks for somebody else, where that makes sense. */
export function endedScreen(why: Ending, again: () => void, back: () => void): Overlay {
  const [title, note] = SAYS[why];
  const label = TRIES_AGAIN[why];
  const first: Line[] = why === 'old' ? [action('Load it again', () => location.reload())] : label ? [action(label, again)] : [];
  const menu = new Menu([...first, action('Back to the start', back)], 0, { back });
  const says = element('h2', '', title);
  says.setAttribute('role', 'alert');
  return { node: element('section', 'overlay pause ended', element('div', 'choices', says, element('p', 'why', note), menu.node)), move: (how) => menu.move(how) };
}
