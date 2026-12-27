import type { Corner, Force, Pair, Zone } from '../fight/presence';
import type { Vec3 } from '../geometry/sdf';
import { HARDER } from '../match/blow';
import type { Happening, Spelled } from '../match/happenings';
import { CALLS } from '../match/rules';
import type { Man, Sound, Struck, Weight } from './sounds';

/** A sound to be heard: how loud, in decibels against how it was cut, how high, in how many seconds, and how far the music goes down for it, in decibels. */
export type Cue = { sound: Sound; level: number; pitch: number; after: number; ducks: number } & From;

type From =
  /** Somewhere on the stage. Out of the `mouth` of one of the men, it ends whatever he was saying. */
  | { from: 'stage'; at: Vec3; mouth?: Corner }
  /** The blow that ends a round rings out in full while the world around it goes slow. */
  | { from: 'last-blow'; at: Vec3 }
  /** What tells both men and everybody else how the match stands: it comes from all over the square, and time never slows it. */
  | { from: 'speakers' }
  /** What lands on the screen itself, with the picture and as dry as it. */
  | { from: 'screen' };

/** A sound on the stage that goes on for a while: how loud and how high it is just now, as in a cue, and where it comes from. */
export interface Ongoing {
  sound: Sound;
  at: Vec3;
  level: number;
  pitch: number;
}

/** Who has which corner. */
export const MEN: Pair<Man> = ['xiao-pang', 'no6tna'];
/** How much heavier than usual each is on the ground, in decibels, and how much lower he sounds there. */
const WEIGHT: Record<Man, { level: number; pitch: number }> = { 'xiao-pang': { level: 2, pitch: 0.92 }, no6tna: { level: -1.5, pitch: 1.08 } };

const STRUCK: Record<Zone, Struck> = { head: 'face', chest: 'body', belly: 'body', legs: 'legs' };

/** What each blow sounds like, and how much quieter than that. */
const SOUNDS: Record<Force, { as: Weight; level: number }> = { light: { as: 'light', level: 0 }, medium: { as: 'heavy', level: -3 }, heavy: { as: 'heavy', level: 0 } };

/** How often he is heard as he throws one, and as one gets through to him. */
const GRUNTS: Record<Force, number> = { light: 0.3, medium: 0.5, heavy: 0.95 };
const CRIES: Record<Force, number> = { light: 0.4, medium: 0.8, heavy: 1 };

/** How soon he who is hit cries out, and how soon after the blow he grits his teeth on that if it doesn't stop him, in seconds. */
const [CRIES_AFTER, GRITS_AFTER] = [0.03, 0.045];

/** What a drag adds to a blow, in decibels: the air it takes along, by how hard it is thrown, and the smoke that bursts where it lands. */
const CHARGED = { rush: { light: -6, medium: -3, heavy: 0 }, burst: { through: 0, guarded: -7 } };

/** How far the music makes room for a blow. */
const DUCKS = { landed: { light: 0, medium: -3, heavy: -5 }, guarded: { light: 0, medium: -1.5, heavy: -2.5 }, burst: { through: -8, guarded: -4 }, hurl: -7, belly: -12, slam: -7, last: -16 };

/** A hand that goes out for a hold makes next to no sound, so that one that catches nothing is only a faint swish, in decibels. */
const REACHES = { air: -7, cloth: -5 };
/** How loud a man is slammed, in decibels: less than what a belly does to him. One that ends a round rings on besides, and is the loudest of all. */
const SLAMS = { lands: -3, ringsOn: -1 };

/** How long a round takes for which the air is heard as it was cut, in seconds. A quicker one is higher, louder by so many decibels for twice as high, and drives his voice up a little too. */
const WHIRLS = { takes: 0.7, louder: 3, voice: 0.2 };
/** How fast a back slides over the paving that is heard as it was cut, in metres a second, and how many decibels louder a faster one gets at most: it goes on under everything else. */
const SCRAPES = { usual: 1.8, most: 0 };
/** How much louder a man draws and blows out, in decibels, when he has thrown the other one and has time for it. That is the joke, so the music waits as well. */
const HAS_TIME = { drew: 13, smoked: 6, ducks: -14 };

/** How much quieter than at the start of a fight the drum is as a man shows himself, and when he sets about it and has got there, in seconds. No6tna can be heard to flex his arm; Xiao Pang draws on his smoke. */
const ENTERS = { drum: -6, moves: 0.3, shows: 0.85 };

/** The winner has a laugh so long after the other man lies there, or the clock ran out. */
const LAUGHS_AFTER = { knockout: 1, time: 1.3 };

/** The letters of the secret come down like those of a film that takes itself seriously, each harder and lower than the last, and the dots between them only tick. The music stays back for all of it. */
const SPELLED: Record<Spelled, { sound: 'stamp' | 'tick' } & Tuning> = {
  4: { sound: 'stamp', level: -5, pitch: 1.14, ducks: -10 },
  п: { sound: 'stamp', level: -2.5, ducks: -12 },
  х: { sound: 'stamp', pitch: 0.86, ducks: -14 },
  '.': { sound: 'tick', ducks: -8 },
};

/** Where the clock tower is, behind them. */
const TOWER: Vec3 = [-33, 34, -98];

type Tuning = Partial<Pick<Cue, 'level' | 'pitch' | 'after' | 'ducks'>>;
const cue = (sound: Sound, from: From, { level = 0, pitch = 1, after = 0, ducks = 0 }: Tuning = {}): Cue => ({ sound, level, pitch, after, ducks, ...from });
const at = (place: Vec3): From => ({ from: 'stage', at: place });
const tell = (sound: Sound, how?: Tuning) => cue(sound, { from: 'speakers' }, how);

/** The bell strikes as many times as there have been rounds, up to so many, and so many seconds apart. Nobody says which round it is, so it stands clear of the music, and so does the drum that starts the fight: decibels. */
const STRIKES = { most: 3, apart: 0.52, level: 4, ducks: -8 };
const DRUM_DUCKS = -6;

/** Where each man's lips are. */
type Lips = (corner: Corner) => Vec3;
const outOf = (corner: Corner, what: 'effort' | 'pain' | 'out' | 'laugh' | 'huff' | 'winded' | 'sigh', lips: Lips, how?: Tuning) => cue(`${what}-${MEN[corner]}`, { from: 'stage', at: lips(corner), mouth: corner }, how);

/** What can be heard as he starts on his smoke, before he draws on it: only one of them has a button to press. */
export const lightsUp = (corner: Corner, lips: Vec3): Cue[] => (MEN[corner] === 'xiao-pang' ? [cue('click-xiao-pang', at(lips), { after: 0.05 })] : []);

/** A breath of a man who is `tired`, from 0 to 1. */
export const breathOf = (corner: Corner, lips: Vec3, tired: number): Cue => cue(`breath-${MEN[corner]}`, at(lips), { level: -9 * (1 - tired), pitch: 1 + 0.08 * tired });

/** What can be heard of the end of a round, from when the loser lies there or the clock has run out: when the screen says so too. */
export function callsOf({ how, winner }: { how: 'knockout' | 'time'; winner: Corner | null }, lips: Lips): Cue[] {
  const { end, winner: then } = CALLS[how];
  const ends = how === 'knockout' ? [tell('call-knock-out', { after: end })] : [tell('call-round', { after: end })];
  const goesTo = winner === null ? [tell('call-round', { after: then, level: -4 })] : [outOf(winner, 'laugh', lips, { after: LAUGHS_AFTER[how] })];
  return [...ends, ...goesTo];
}

/** What can be heard of a throw on its way. */
function beatOf({ by, on, at: where, beat }: Extract<Happening, { what: 'threw' }>, lips: Lips): Cue[] {
  const here = at(where);
  // Only one of them is ever swung round, and only the other is thrown up in the air.
  const cries = (sound: 'groan-xiao-pang' | 'yell-no6tna', how?: Tuning) => cue(sound, { from: 'stage', at: lips(on), mouth: on }, how);
  switch (beat.is) {
    case 'sweeps': return [cue('swing-leg', here, { level: -2 }), cue('legs-light', here, { level: -5 })];
    case 'takes-hold': return [cue(`grab-${MEN[on]}`, here)];
    case 'swings-round': {
      const higher = Math.sqrt(WHIRLS.takes / beat.takes);
      return [cue('whirl', here, { pitch: higher, level: WHIRLS.louder * Math.log2(higher) }), cries('groan-xiao-pang', { pitch: higher ** WHIRLS.voice })];
    }
    case 'lets-go': return [cue('hurl', here, { ducks: DUCKS.hurl }), outOf(by, 'effort', lips)];
    case 'comes-back': return [cries('yell-no6tna')];
    case 'bumps': return [cue('belly', here, { ducks: DUCKS.belly }), outOf(on, 'winded', lips, { after: 0.04 })];
    case 'tugs': return [cue(`grab-${MEN[by]}`, here, { level: -3 })];
  }
}

/** What can be heard of a man who has walked off to the pillar. The stream itself goes on from when he begins until he ends: see `streamAt`. */
function pillarCuesOf({ by, does, at: where }: Extract<Happening, { what: 'at-the-pillar' }>, lips: Lips): Cue[] {
  switch (does) {
    case 'begins': return [];
    case 'sighs': return [outOf(by, 'sigh', lips)];
    // It stops, and then it doesn't quite.
    case 'ends': return [cue('last-drops', at(where), { after: 0.12 })];
    case 'zips': return [cue('zip', at(where))];
  }
}

/** The stream against the pillar there. */
export const streamAt = (where: Vec3): Ongoing => ({ sound: 'stream', at: where, level: 0, pitch: 1 });

/** A drag, or the smoke of it, of a man who has all the time in the world, as the other is in the air or on his back. */
export const unhurried = (cue: Cue, what: 'drew' | 'smoked'): Cue => ({ ...cue, level: cue.level + HAS_TIME[what], ducks: HAS_TIME.ducks });

/** The one sound of a man who slides over the paving there, so many metres a second fast. */
export const scrapeOf = (corner: Corner, where: Vec3, speed: number): Ongoing => ({ sound: 'scrape', at: where, level: WEIGHT[MEN[corner]].level + byForce(speed, SCRAPES.usual, SCRAPES.most), pitch: WEIGHT[MEN[corner]].pitch });

/** Something fast is loud: decibels against how loud it is at its `usual` speed, and `most` of them. */
const byForce = (speed: number, usual: number, most = 4) => Math.max(-14, Math.min(most, 20 * Math.log10(speed / usual)));

/** One that was smoked for sounds like the next harder one. */
const soundsLike = ({ force, charged }: { force: Force; charged: boolean }): Force => (charged ? HARDER[force] : force);

/** What can be heard of something that has happened. `chance` goes from 0 to 1, and `lips` says where each man's are. */
export function cuesOf(news: Happening, lips: Lips, chance: () => number): Cue[] {
  const voiceOf = (corner: Corner, what: 'effort' | 'pain' | 'out' | 'huff' | 'winded', how?: Tuning) => outOf(corner, what, lips, how);
  switch (news.what) {
    case 'thrown': {
      const { by, charged, with: limb } = news;
      const force = soundsLike(news);
      const swing = limb === 'fist' ? cue(`swing-${SOUNDS[force].as}`, at(news.at)) : cue(`swing-${limb}`, at(news.at), { level: force === 'light' ? -5 : 0 });
      return [swing, cue('cloth', at(news.at)), ...(charged ? [cue('rush', at(news.at), { level: CHARGED.rush[news.force] })] : []), ...(chance() < GRUNTS[force] ? [voiceOf(by, 'effort', { level: force === 'light' ? -5 : 0 })] : [])];
    }
    case 'landed': {
      const { on } = news;
      const force = soundsLike(news);
      const { as, level } = SOUNDS[force];
      return [cue(news.special === 'shoulder-charge' ? 'ram' : `${STRUCK[news.zone]}-${as}`, at(news.at), { level, ducks: DUCKS.landed[force] }), ...(chance() < CRIES[force] ? [voiceOf(on, 'pain', { level: force === 'light' ? -4 : 0, after: CRIES_AFTER })] : [])];
    }
    // He grits his teeth on whatever cry that blow got out of him. Only Xiao Pang keeps coming.
    case 'shrugged-off': return [cue('grunt-xiao-pang', { from: 'stage', at: lips(news.on), mouth: news.on }, { after: GRITS_AFTER })];
    case 'guarded': {
      const force = soundsLike(news);
      return [cue(`guard-${SOUNDS[force].as}`, at(news.at), { level: SOUNDS[force].level, ducks: DUCKS.guarded[force] })];
    }
    case 'charge-spent': {
      const how = news.guarded ? 'guarded' : 'through';
      return [cue('smoke-burst', at(news.at), { level: CHARGED.burst[how], ducks: DUCKS.burst[how] })];
    }
    case 'knocked-out': {
      const rings: From = { from: 'last-blow', at: news.at };
      const ends = 'force' in news ? cue('last-blow', rings, { ducks: DUCKS.last }) : cue(`slam-${MEN[news.on]}`, rings, { level: SLAMS.ringsOn, ducks: DUCKS.last });
      return [ends, voiceOf(news.on, 'out', { after: 0.06 })];
    }
    case 'reached': return [cue('swing-light', at(news.at), { level: REACHES.air }), cue('cloth', at(news.at), { level: REACHES.cloth })];
    // It is what the held man wears that is heard, and a little of his breath.
    case 'grabbed': return [cue(`grab-${MEN[news.on]}`, at(news.at)), voiceOf(news.on, 'huff', { after: 0.04 })];
    case 'heaved': return [voiceOf(news.by, 'effort', { level: -5 })];
    case 'threw': return beatOf(news, lips);
    case 'broke-free': return [cue('shove-off', at(news.at)), voiceOf(news.by, 'effort', { level: -6 })];
    case 'slammed': return [cue(`slam-${MEN[news.on]}`, at(news.at), { level: SLAMS.lands, ducks: DUCKS.slam }), voiceOf(news.on, 'winded', { after: 0.05 })];
    case 'stepped': return [cue(`step-${MEN[news.by]}`, at(news.at), { level: byForce(news.speed, 1.1) })];
    case 'jumped': return [cue('push-off', at(news.at)), voiceOf(news.by, 'effort', { level: -3 })];
    case 'came-down': {
      const { level, pitch } = WEIGHT[MEN[news.by]];
      return [cue('landing', at(news.at), { level: level + byForce(news.speed, 4), pitch })];
    }
    case 'hit-the-floor': {
      const { level, pitch } = WEIGHT[MEN[news.by]];
      const isTrunk = news.zone === 'chest' || news.zone === 'belly';
      return [cue(isTrunk ? 'fall-body' : 'fall-limb', at(news.at), { level: level + (isTrunk ? byForce(news.speed, 2.2, 1) : byForce(news.speed, 2.6)), pitch })];
    }
    case 'smoked': return [cue(`smoke-${MEN[news.by]}`, { from: 'stage', at: news.at, mouth: news.by })];
    case 'drew': return [cue(`draw-${MEN[news.by]}`, { from: 'stage', at: news.at, mouth: news.by })];
    // He has it as he breathes out, which can be heard. Smoke that thins out makes no sound. A slide goes on: see `scrapeOf`. A man who asks for a moment says so with his hand.
    case 'charged': case 'charge-lost': case 'scraped': case 'breather-asked': case 'breather-over': return [];
    case 'at-the-pillar': return pillarCuesOf(news, lips);
    case 'spelled': {
      const { sound, ...how } = SPELLED[news.says];
      return [cue(sound, { from: 'screen' }, how)];
    }
    // A drum as his name comes up, and then whatever he does.
    case 'entered': return [tell('call-fight', { level: ENTERS.drum }), cue('swing-leg', at(news.at), { level: ENTERS.drum }), cue('cloth', at(news.at), { after: ENTERS.moves }), ...(MEN[news.by] === 'no6tna' ? [voiceOf(news.by, 'effort', { after: ENTERS.shows, level: -5 })] : [])];
    case 'round-called': return Array.from({ length: Math.min(news.round, STRIKES.most) }, (_, i) => tell('call-round', { after: i * STRIKES.apart, level: STRIKES.level, ducks: STRIKES.ducks }));
    case 'fight-called': return [tell('call-fight', { ducks: DRUM_DUCKS })];
    // Nobody calls a knockout before the loser lies there.
    case 'round-over': return news.how === 'time' ? callsOf(news, lips) : [];
    // The clock on the tower has the last word.
    case 'match-over': return [cue('bell', at(TOWER))];
  }
}
