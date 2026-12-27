import { clamp, lerp, smoothstep } from '../../geometry/sdf';
import type { MatchView } from '../../match/match';
import { FULL_HEALTH, ROUND_TIME, WINS_NEEDED } from '../../match/rules';

/** Each goes round for as long as it is wanted. */
export type LoopName = 'title' | 'fight' | 'match-point';

/** How the music goes just now. Levels are in decibels against how it was cut. */
export interface Mood {
  /** Which goes round. None is whichever it was. */
  loop: LoopName | null;
  /** How loud its drums and bass are, and everything over them. */
  beat: number;
  tune: number;
  /** What is higher than this is kept back, in hertz. */
  below: number;
  /** How fast it is played, and so how high. */
  pitch: number;
}

const OPEN = 20000;
/** Before the first blow the beat lies further back, and it is all a little dull. */
const HELD_BACK = { beat: -11, tune: -4, below: 1500 };
/** How far back the beat is as a fight begins. By its end it is all there, in so many steps. */
const STEPS = 20;
const BEGINS = { beat: -6.5, tune: -2, below: 5200 };
/** From how many seconds before the end of a round it is played faster, by how much, and how much more beat there is. */
const LAST = { seconds: 10, pitch: 1.05, beat: 2.5 };
/** Once a round is over it goes under, for the man on the ground to be heard. */
const OVER = { beat: -26, tune: -20, below: 500 };

/** While one of them is off to the pillar it makes a little room for what there is to hear of him. */
const AWAY = { beat: -8, tune: -6 };

/** On the first screen. */
export const AT_REST: Mood = { loop: 'title', beat: 0, tune: 0, below: OPEN, pitch: 1 };

/** Once somebody has won the match its last piece comes out into the open again, a little further back than in the fight. */
const WON: Mood = { loop: 'match-point', beat: -2, tune: -2, below: OPEN, pitch: 1 };

/** Behind the pause screen it goes on, as if from the next room. */
export const fromNextDoor = (mood: Mood): Mood => ({ ...mood, beat: mood.beat - 9, tune: mood.tune - 7, below: 480 });

export const isSameMood = (one: Mood, other: Mood): boolean => one.loop === other.loop && one.beat === other.beat && one.tune === other.tune && one.below === other.below && one.pitch === other.pitch;

/** Whether one of them has walked off and the fight waits for him. */
export const isAway = ({ breather }: Pick<MatchView, 'breather'>): boolean => breather !== null && !breather.isBack;

/** It builds as a round gets on, by the clock or by how badly one of them is doing, and is another one when somebody can win the match. */
export function moodOf({ phase, clock, health, wins, breather }: Pick<MatchView, 'phase' | 'clock' | 'health' | 'wins' | 'breather'>): Mood {
  if (phase.name === 'finished') return WON;
  if (phase.name === 'over') return { loop: null, pitch: 1, ...OVER };
  const loop = Math.max(...wins) === WINS_NEEDED - 1 ? 'match-point' : 'fight';
  if (phase.name === 'ready' || phase.name === 'entering') return { loop, pitch: 1, ...HELD_BACK };
  const heat = inSteps(clamp(Math.max(1.25 * (1 - clock / ROUND_TIME), 1 - Math.min(...health) / FULL_HEALTH), 0, 1));
  const last = inSteps(smoothstep(LAST.seconds, LAST.seconds - 1.5, clock));
  const room = isAway({ breather }) ? AWAY : { beat: 0, tune: 0 };
  return {
    loop,
    beat: lerp(BEGINS.beat, 0, heat) + LAST.beat * last + room.beat,
    tune: lerp(BEGINS.tune, 0, heat) + room.tune,
    below: BEGINS.below * (OPEN / BEGINS.below) ** heat,
    pitch: lerp(1, LAST.pitch, last),
  };
}

const inSteps = (share: number): number => Math.round(share * STEPS) / STEPS;
