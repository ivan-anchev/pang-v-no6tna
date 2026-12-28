import { describe, expect, it } from 'vitest';
import type { Beat } from '../character/motion/throw';
import { ROSTER } from '../fighters';
import { CORNERS, ZONES, across, type Corner, type Force } from '../fight/presence';
import type { Vec3 } from '../geometry/sdf';
import type { Happening, News } from '../match/happenings';
import { MEN, breathOf, callsOf, cuesOf, lightsUp, streamAt, type Cue } from './cues';
import { BEDS } from './square';
import sources from './takes/sources.json';
import { filesOf } from './takes';

const FORCES = ['light', 'medium', 'heavy'] as const satisfies readonly Force[];
const HERE: Vec3 = [0.4, 1.2, 0];
const lips = (corner: Corner): Vec3 => [corner, 1.6, 0];

const deeds = CORNERS.map((by) => ({ by, at: HERE }));
const LIMBS = ['fist', 'leg', 'knee', 'shoulder'] as const;
const blows = deeds.flatMap(({ by, at }) => FORCES.flatMap((force) => ZONES.map((zone) => ({ by, at, on: by === 0 ? 1 : 0, zone, force, height: 'high', way: [1, 0, 0], damage: 5, inARow: 1, held: 0.05, big: false, charged: false, special: null } as const))));

const BEATS: readonly Beat[] = [...(['sweeps', 'takes-hold', 'lets-go', 'comes-back', 'bumps', 'tugs'] as const).map((is) => ({ is })), { is: 'swings-round', takes: 0.7 }];

/** One of each kind of thing that can happen, for each man, each force and each part of him. A new kind has to be added before this compiles. */
const ALL: { [What in News['what']]: Extract<News, { what: What }>[] } = {
  entered: deeds.map((deed) => ({ what: 'entered', ...deed })),
  thrown: deeds.flatMap((deed) => FORCES.flatMap((force) => LIMBS.map((limb) => ({ what: 'thrown', ...deed, force, height: 'high', with: limb, special: null, charged: true } as const)))),
  landed: blows.map((blow) => ({ what: 'landed', ...blow, guarded: false })),
  guarded: blows.map((blow) => ({ what: 'guarded', ...blow, guarded: true })),
  'shrugged-off': blows.map((blow) => ({ what: 'shrugged-off', ...blow, guarded: false })),
  'knocked-out': blows.map((blow) => ({ what: 'knocked-out', ...blow, guarded: false })),
  reached: deeds.map((deed) => ({ what: 'reached', ...deed })),
  grabbed: deeds.map((deed) => ({ what: 'grabbed', ...deed, on: across(deed.by) })),
  heaved: deeds.map((deed) => ({ what: 'heaved', ...deed, on: across(deed.by) })),
  threw: deeds.flatMap((deed) => BEATS.map((beat) => ({ what: 'threw', ...deed, on: across(deed.by), beat } as const))),
  'broke-free': deeds.map((deed) => ({ what: 'broke-free', ...deed, on: across(deed.by) })),
  slammed: deeds.map((deed) => ({ what: 'slammed', ...deed, on: across(deed.by), zone: 'chest', way: [0, -1, 0], damage: 12, held: 0.12 })),
  stepped: deeds.map((deed) => ({ what: 'stepped', ...deed, foot: 'front', speed: 0.3 })),
  jumped: deeds.flatMap((deed) => (['jump', 'over', 'leap'] as const).map((how) => ({ what: 'jumped', ...deed, how } as const))),
  'came-down': deeds.map((deed) => ({ what: 'came-down', ...deed, speed: 4 })),
  scraped: deeds.map((deed) => ({ what: 'scraped', ...deed, zone: 'chest', speed: 1 })),
  'hit-the-floor': deeds.flatMap((deed) => ZONES.map((zone) => ({ what: 'hit-the-floor', ...deed, zone, speed: 1 } as const))),
  smoked: deeds.map((deed) => ({ what: 'smoked', ...deed })),
  drew: deeds.map((deed) => ({ what: 'drew', ...deed })),
  charged: deeds.map((deed) => ({ what: 'charged', ...deed })),
  'charge-spent': blows.flatMap((blow) => [true, false].map((guarded) => ({ what: 'charge-spent', ...blow, charged: true, guarded } as const))),
  'charge-lost': deeds.flatMap((deed) => (['floored', 'time', 'round'] as const).map((how) => ({ what: 'charge-lost', ...deed, how } as const))),
  'breather-asked': deeds.map((deed) => ({ what: 'breather-asked', ...deed })),
  'breather-over': deeds.map((deed) => ({ what: 'breather-over', ...deed })),
  'at-the-pillar': deeds.flatMap((deed) => (['begins', 'sighs', 'ends', 'zips'] as const).map((does) => ({ what: 'at-the-pillar', ...deed, does } as const))),
  spelled: (['4', '.', 'п', 'х'] as const).map((says) => ({ what: 'spelled', says })),
  'round-called': [1, 2, 3, 4, 5].map((round) => ({ what: 'round-called', round })),
  'fight-called': [{ what: 'fight-called', round: 1 }],
  'round-over': [0, 1, null].flatMap((winner) => (['knockout', 'time'] as const).map((how) => ({ what: 'round-over', round: 1, how, winner: winner as Corner | null } as const))),
  'match-over': CORNERS.map((winner) => ({ what: 'match-over', winner })),
};
const every = Object.entries(ALL).flatMap(([what, all]) => all.map((news) => [what, news] as const));
/** With as little to say as they ever have, and with everything. */
const [quiet, talkative] = [() => 0.999, () => 0];
/** The first comes with his breath, which is heard, and the second is smoke that thins out. A slide goes on, and so is no one sound. A man who asks for a moment says so with his hand, and is back without a word. */
const SILENT: ReadonlySet<News['what']> = new Set(['charged', 'charge-lost', 'scraped', 'breather-asked', 'breather-over']);
const heard = (news: News, chance = quiet): Cue[] => cuesOf({ time: 0, ...news } as Happening, lips, chance);

/** These come so often that the same one again would be noticed. */
const OFTEN = /^(face|body|legs|guard|grab|huff|slam|winded|shove|grunt|ram|step|swing|effort|pain|out|laugh|breath|landing|fall|cloth|rush|smoke-burst|belly|hurl|whirl|yell|groan|stamp|tick)/;

describe('what is heard of a match', () => {
  /** A knockout is only called once the loser lies there. */
  it.each(every.filter(([, news]) => (news.what !== 'round-over' || news.how === 'time') && !SILENT.has(news.what) && !(news.what === 'at-the-pillar' && news.does === 'begins')))('%s is never silent', (_, news) => {
    const cues = heard(news);
    expect(cues.length).toBeGreaterThan(0);
    expect(Math.max(...cues.map(({ level }) => level))).toBeGreaterThan(-20);
  });

  it('everything that is asked for is there, and often in several takes', () => {
    const all = [...every.flatMap(([, news]) => heard(news, talkative)), ...ALL['round-over'].flatMap((end) => callsOf(end, lips)), ...CORNERS.flatMap((corner) => [...lightsUp(corner, HERE), breathOf(corner, HERE, 1)])].map(({ sound }) => sound);
    for (const sound of new Set([...all, ...BEDS.map((bed) => bed.sound), 'bird' as const])) {
      expect(filesOf(sound).length, sound).toBeGreaterThanOrEqual(OFTEN.test(sound) ? 3 : 1);
    }
  });

  it('a blow is heard where it lands, and he who takes it from his own mouth', () => {
    const [blow, cry] = heard({ ...ALL.landed[0]!, force: 'heavy' });
    expect(blow).toMatchObject({ from: 'stage', at: HERE });
    expect(cry).toMatchObject({ from: 'stage', mouth: ALL.landed[0]!.on, at: lips(ALL.landed[0]!.on) });
  });

  it('each of what they strike with goes through the air its own way', () => {
    const swings = LIMBS.map((limb) => heard({ ...ALL.thrown[0]!, force: 'heavy', with: limb, charged: false })[0]!.sound);
    expect(new Set(swings).size).toBe(LIMBS.length);
  });

  it('a shoulder doesn\'t land like a fist, unless on a guard', () => {
    const lands = (what: 'landed' | 'guarded', special: 'shoulder-charge' | null) => heard({ ...ALL[what][0]!, zone: 'belly', force: 'heavy', special } as News)[0]!.sound;
    expect(lands('landed', 'shoulder-charge')).not.toBe(lands('landed', null));
    expect(lands('guarded', 'shoulder-charge')).toBe(lands('guarded', null));
  });

  it('he whom a blow doesn\'t stop grits his teeth: it is the last that is heard from his mouth', () => {
    const blow = { ...ALL.landed[0]!, on: MEN.indexOf('xiao-pang') as 0 | 1, by: MEN.indexOf('no6tna') as 0 | 1 };
    const said = [...heard(blow, talkative), ...heard({ ...blow, what: 'shrugged-off' }, talkative)].filter((cue) => cue.from === 'stage' && cue.mouth === blow.on).toSorted((one, other) => one.after - other.after);
    expect(said.map(({ sound }) => sound)).toEqual(['pain-xiao-pang', 'grunt-xiao-pang']);
  });

  it('a blow that was smoked for rushes on its way, and lands like the next harder one', () => {
    const thrown = { ...ALL.thrown[0]!, force: 'light' } as const;
    expect(heard({ ...thrown, charged: true }).map(({ sound }) => sound)).toContain('rush');
    expect(heard({ ...thrown, charged: false }).map(({ sound }) => sound)).not.toContain('rush');
    const light = { ...ALL.landed[0]!, force: 'light' } as const;
    expect(heard({ ...light, charged: true })).toEqual(heard({ ...light, force: 'medium' }));
  });

  it('smoke bursts louder off a man than off his guard', () => {
    const [through, guarded] = [false, true].map((guarded) => heard({ ...ALL['charge-spent'][0]!, guarded })[0]!.level) as [number, number];
    expect(through - guarded).toBeGreaterThan(4);
  });

  it('a hand that closes on a man sounds like what he wears, and his back on the stone like his weight', () => {
    for (const what of ['grabbed', 'slammed'] as const) expect(new Set(ALL[what].map((news) => heard(news)[0]!.sound)).size, what).toBe(2);
  });

  it('each time he is swung round quicker, the air is higher and louder, and so is his voice', () => {
    const [slow, quick] = [0.7, 0.35].map((takes) => heard({ ...ALL.threw[0]!, beat: { is: 'swings-round', takes } })) as [Cue[], Cue[]];
    expect(quick[0]!.level).toBeGreaterThan(slow[0]!.level);
    for (const i of [0, 1]) expect(quick[i]!.pitch).toBeGreaterThan(slow[i]!.pitch);
  });

  it('a belly makes the music go down further than any blow, short of the last', () => {
    const ducksOf = (news: News) => Math.min(...heard(news).map(({ ducks }) => ducks));
    const belly = ducksOf(ALL.threw.find(({ beat }) => beat.is === 'bumps')!);
    for (const news of [...ALL.landed, ...ALL['charge-spent'], ...ALL.slammed]) expect(belly).toBeLessThan(ducksOf(news));
    expect(belly).toBeGreaterThan(ducksOf(ALL['knocked-out'][0]!));
  });

  it('nobody but the bell and the drum call a round, so the music gives way to every stroke of them', () => {
    const strikes = ALL['round-called'].map((news) => heard(news));
    expect(strikes.map((each) => each.length)).toEqual([1, 2, 3, 3, 3]);
    for (const { from, ducks } of [...strikes.flat(), ...heard(ALL['fight-called'][0]!)]) expect({ from, givesWay: ducks <= -6 }).toEqual({ from: 'speakers', givesWay: true });
  });

  it('a hand that goes out for a hold is only a faint swish, and nobody has to say anything for it', () => {
    for (const news of ALL.reached) {
      const cues = heard(news, talkative);
      expect(cues.every((cue) => cue.from === 'stage' && cue.mouth === undefined && cue.level < -3)).toBe(true);
    }
  });

  it('a man whom a throw beats is never heard to be punched', () => {
    const { held, ...slam } = ALL.slammed[0]!;
    const sounds = heard({ ...slam, held, what: 'knocked-out' }).map(({ sound }) => sound);
    expect(sounds).not.toContain('last-blow');
    expect(sounds.some((sound) => sound.startsWith('slam'))).toBe(true);
  });

  it('something fast is louder than something slow', () => {
    const [slow] = heard({ ...ALL.stepped[0]!, speed: 0.5 });
    const [fast] = heard({ ...ALL.stepped[0]!, speed: 1.5 });
    expect(fast!.level).toBeGreaterThan(slow!.level + 5);
  });

  it('each letter of the secret is stamped down harder and lower than the last, the dots only tick, and the music stays back for all of it', () => {
    const [four, dot, pe, ha] = ALL.spelled.map((news) => heard(news)[0]!) as [Cue, Cue, Cue, Cue];
    for (const [lighter, heavier] of [[four, pe], [pe, ha]] as const) {
      expect(heavier.level).toBeGreaterThan(lighter.level);
      expect(heavier.pitch).toBeLessThan(lighter.pitch);
      expect(heavier.ducks).toBeLessThan(lighter.ducks);
    }
    expect([four, dot, pe, ha].map(({ sound }) => sound)).toEqual(['stamp', 'tick', 'stamp', 'stamp']);
    for (const { from, after, ducks } of [four, dot, pe, ha]) expect({ from, after, givesWay: ducks <= -6 }).toEqual({ from: 'screen', after: 0, givesWay: true });
  });

  it('a man at the pillar sighs in his own voice, and everything else that is heard of him there has been cut', () => {
    const heardOf = (by: Corner) => ALL['at-the-pillar'].filter((news) => news.by === by).flatMap((news) => heard(news));
    expect(CORNERS.map((by) => heardOf(by)[0])).toEqual([expect.objectContaining({ sound: 'sigh-xiao-pang', mouth: 0 }), expect.objectContaining({ sound: 'sigh-no6tna', mouth: 1 })]);
    for (const { sound } of [streamAt(HERE), ...CORNERS.flatMap(heardOf)]) expect(filesOf(sound), sound).toHaveLength(1);
  });

  it('each man has his own voice', () => {
    expect(ROSTER.map(({ name }) => name)).toEqual(MEN);
    const voices = CORNERS.map((on) => heard({ ...ALL['knocked-out'][0]!, on }).find((cue) => cue.from === 'stage' && cue.mouth === on)!.sound);
    expect(new Set(voices).size).toBe(2);
  });
});

describe('where sounds are from', () => {
  const listed: Record<string, { title: string; author: string; source: string; licence: string }[]> = sources;
  const files = Object.keys(import.meta.glob('./takes/*.flac')).map((path) => path.replace(/^.*\/|\.flac$/g, ''));

  it('every take says whose recordings it is made of, and that they are in the public domain', () => {
    expect(Object.keys(listed).toSorted()).toEqual(files.toSorted());
    for (const [take, from] of Object.entries(listed)) {
      expect(from.length, take).toBeGreaterThan(0);
      for (const { title, author, source, licence } of from) expect({ title: !!title, author: !!author, source: source.startsWith('https://'), licence }, take).toEqual({ title: true, author: true, source: true, licence: 'CC0 1.0' });
    }
  });
});
