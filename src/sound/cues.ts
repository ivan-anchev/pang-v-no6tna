import type { Corner, Force, Pair, Zone } from '../fight/presence';
import type { Vec3 } from '../geometry/sdf';
import type { Happening } from '../match/happenings';
import { CALLS } from '../match/rules';
import { ROUNDS, type Man, type Sound, type Struck } from './sounds';

/** A sound to be heard: how loud, in decibels against how it was cut, how high, and in how many seconds. */
export type Cue = { sound: Sound; level: number; pitch: number; after: number } & From;

type From =
  /** Somewhere on the stage. Out of the `mouth` of one of the men, it ends whatever he was saying. */
  | { from: 'stage'; at: Vec3; mouth?: Corner }
  /** The blow that ends a round rings out in full while the world around it goes slow. */
  | { from: 'last-blow'; at: Vec3 }
  /** The loudspeakers on the square. */
  | { from: 'speakers' };

/** Who has which corner. */
export const MEN: Pair<Man> = ['xiao-pang', 'no6tna'];
/** How much heavier than usual each is on the ground, in decibels, and how much lower he sounds there. */
const WEIGHT: Record<Man, { level: number; pitch: number }> = { 'xiao-pang': { level: 2, pitch: 0.92 }, no6tna: { level: -1.5, pitch: 1.08 } };

const STRUCK: Record<Zone, Struck> = { head: 'face', chest: 'body', belly: 'body', legs: 'legs' };

/** How often he is heard as he throws one, and as one gets through to him. */
const GRUNTS: Record<Force, number> = { light: 0.3, heavy: 0.95 };
const CRIES: Record<Force, number> = { light: 0.4, heavy: 1 };

/** The winner has a laugh so long after the other man lies there, or the clock ran out. */
const LAUGHS_AFTER = { knockout: 1, time: 1.3 };

/** Where the clock tower is, behind them. */
const TOWER: Vec3 = [-33, 34, -98];

type Tuning = Partial<Pick<Cue, 'level' | 'pitch' | 'after'>>;
const cue = (sound: Sound, from: From, { level = 0, pitch = 1, after = 0 }: Tuning = {}): Cue => ({ sound, level, pitch, after, ...from });
const at = (place: Vec3): From => ({ from: 'stage', at: place });
const say = (sound: Sound, after = 0) => cue(sound, { from: 'speakers' }, { after });

/** Where each man's lips are. */
type Lips = (corner: Corner) => Vec3;
const outOf = (corner: Corner, what: 'effort' | 'pain' | 'out' | 'laugh', lips: Lips, how?: Tuning) => cue(`${what}-${MEN[corner]}`, { from: 'stage', at: lips(corner), mouth: corner }, how);

/** What can be heard as he starts on his smoke: the button of the one, and then each draws on his own. */
export const lightsUp = (corner: Corner, lips: Vec3): Cue[] => {
  const draw = cue(`draw-${MEN[corner]}`, { from: 'stage', at: lips, mouth: corner }, { after: 0.24 });
  return MEN[corner] === 'xiao-pang' ? [cue('click-xiao-pang', at(lips), { after: 0.05 }), draw] : [draw];
};

/** A breath of a man who is `tired`, from 0 to 1. */
export const breathOf = (corner: Corner, lips: Vec3, tired: number): Cue => cue(`breath-${MEN[corner]}`, at(lips), { level: -9 * (1 - tired), pitch: 1 + 0.08 * tired });

/** What can be heard of the end of a round, from when the loser lies there or the clock has run out: when the screen says so too. */
export function callsOf({ how, winner }: { how: 'knockout' | 'time'; winner: Corner | null }, lips: Lips): Cue[] {
  const end = say(how === 'knockout' ? 'say-knock-out' : 'say-time', CALLS[how].end);
  return [end, winner === null ? say('say-draw', CALLS[how].winner) : outOf(winner, 'laugh', lips, { after: LAUGHS_AFTER[how] })];
}

/** Something fast is loud: decibels against how loud it is at its `usual` speed. */
const byForce = (speed: number, usual: number) => Math.max(-14, Math.min(4, 20 * Math.log10(speed / usual)));

/** What can be heard of something that has happened. `chance` goes from 0 to 1, and `lips` says where each man's are. */
export function cuesOf(news: Happening, lips: Lips, chance: () => number): Cue[] {
  const voiceOf = (corner: Corner, what: 'effort' | 'pain' | 'out', how?: Tuning) => outOf(corner, what, lips, how);
  switch (news.what) {
    case 'thrown': {
      const { by, force, with: limb } = news;
      const swing = limb === 'leg' ? cue('swing-leg', at(news.at), { level: force === 'light' ? -5 : 0 }) : cue(`swing-${force}`, at(news.at));
      return [swing, cue('cloth', at(news.at)), ...(chance() < GRUNTS[force] ? [voiceOf(by, 'effort', { level: force === 'light' ? -5 : 0 })] : [])];
    }
    case 'landed': {
      const { on, force } = news;
      return [cue(`${STRUCK[news.zone]}-${force}`, at(news.at)), ...(chance() < CRIES[force] ? [voiceOf(on, 'pain', { level: force === 'light' ? -4 : 0, after: 0.03 })] : [])];
    }
    case 'guarded': return [cue(`guard-${news.force}`, at(news.at))];
    case 'knocked-out': return [cue('last-blow', { from: 'last-blow', at: news.at }), voiceOf(news.on, 'out', { after: 0.06 })];
    case 'stepped': return [cue(`step-${MEN[news.by]}`, at(news.at), { level: byForce(news.speed, 1.1) })];
    case 'jumped': return [cue('push-off', at(news.at)), voiceOf(news.by, 'effort', { level: -3 })];
    case 'came-down': {
      const { level, pitch } = WEIGHT[MEN[news.by]];
      return [cue('landing', at(news.at), { level: level + byForce(news.speed, 4), pitch })];
    }
    case 'hit-the-floor': {
      const { level, pitch } = WEIGHT[MEN[news.by]];
      const isTrunk = news.zone === 'chest' || news.zone === 'belly';
      return [cue(isTrunk ? 'fall-body' : 'fall-limb', at(news.at), { level: level + byForce(news.speed, isTrunk ? 2.2 : 2.6), pitch })];
    }
    case 'smoked': return [cue(`smoke-${MEN[news.by]}`, { from: 'stage', at: news.at, mouth: news.by })];
    case 'round-called': {
      const round = ROUNDS[news.round - 1];
      return [say(round ? `say-${round}` : 'say-round', 0.15)];
    }
    case 'fight-called': return [say('say-fight')];
    // Nobody calls a knockout before the loser lies there.
    case 'round-over': return news.how === 'time' ? callsOf(news, lips) : [];
    // The clock on the tower has the last word.
    case 'match-over': return [cue('bell', at(TOWER))];
  }
}
