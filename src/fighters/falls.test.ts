import { Euler } from 'three';
import { describe, expect, it } from 'vitest';
import { FACINGS, TOWARDS, type Facing } from '../character/facing';
import { REELS_FROM_IT, type Effect } from '../fight/exchange';
import type { Hit } from '../fight/referee';
import { RUN_OVER, STEP } from '../match/rules';
import { isAt, matchOf, nobody, playing, toRound, until } from './matches';
import { FRAME, NEAREST, bareFlesh, no6tna, standUp, xiaoPang, type Man } from './men';

const MEN = [xiaoPang, no6tna];
const PAIRS = [[no6tna, xiaoPang], [xiaoPang, no6tna]] as const;

interface Falls {
  rising: number;
  blow: Pick<Hit, 'zone' | 'force'> & Partial<Pick<Hit, 'height'>>;
  effect?: Effect;
}

/** What takes a man off his feet. */
const FALLS = {
  'swept': { rising: 0, blow: { zone: 'legs', force: 'heavy' } },
  'knocked down on his feet': { rising: 0, blow: { zone: 'head', force: 'heavy' }, effect: { kind: 'falls' } },
  'kicked in the belly': { rising: 0, blow: { zone: 'belly', force: 'heavy' }, effect: { kind: 'falls' } },
  'kneed from below': { rising: 0, blow: { zone: 'chest', force: 'heavy', height: 'rising' }, effect: { kind: 'falls' } },
  'sent flying': { rising: 0, blow: { zone: 'chest', force: 'heavy' }, effect: { kind: 'falls', sends: RUN_OVER.sends } },
  'hit in the air': { rising: 0.25, blow: { zone: 'head', force: 'heavy' } },
  'hit in the air just before he lands': { rising: 0.5, blow: { zone: 'chest', force: 'light' } },
} as const satisfies Record<string, Falls>;
/** Only Xiao Pang runs a man over, so nobody does it to him. */
const fallsOf = (man: Man): (keyof typeof FALLS)[] => (Object.keys(FALLS) as (keyof typeof FALLS)[]).filter((name) => name !== 'sent flying' || man === no6tna);

/** One moment of a fall, with him where he is. */
interface Moment {
  time: number;
  lowest: (bones: RegExp) => number;
  knees: number;
  rise: number;
  /** How far his head is ahead of his hips, in metres. */
  leansIn: number;
  backFoot: number;
  canBeHit: boolean;
}

/** How high off the floor the lowest of each part of him is right now, in metres. */
function lowestOf(man: Man): (bones: RegExp) => number {
  const flesh = new Map(man.flesh.map(({ bone }) => bone)
    .map((bone) => [bone, bareFlesh(man, (of) => of === bone).flatMap(({ from, to, fromRadius, toRadius }) => [from[1] - fromRadius, to[1] - toRadius])]));
  return (bones) => Math.min(...[...flesh].filter(([bone]) => bones.test(bone)).flatMap(([, heights]) => heights));
}

/** Everything he goes through from the blow until he stands in his guard again. */
function fall(man: Man, facing: Facing, { rising, blow, effect = REELS_FROM_IT }: Falls, across = 0): Moment[] {
  man.takePlace(0, facing);
  if (rising) man.press('jump');
  man.advance(rising);
  man.take({ by: 0, on: 1, height: 'high', ...blow, way: [-TOWARDS[facing], 0, across], at: [0, 0, 0] }, effect);
  const moments: Moment[] = [];
  for (let time = 0; man.doing.legs === 'reel'; time += FRAME) {
    man.advance(FRAME);
    moments.push({
      time,
      lowest: lowestOf(man),
      knees: Math.min(...(['shinL', 'shinR'] as const).map((bone) => new Euler().setFromQuaternion(man.rig.bones[bone].quaternion, 'XYZ').x)),
      rise: man.rise,
      leansIn: TOWARDS[facing] * (man.onStage('head', [0, 1.7, 0.05])[0] - man.onStage('hips', [0, 0.96, 0])[0]),
      backFoot: man.feet.back,
      canBeHit: man.presence.canBeHit,
    });
  }
  return moments;
}

/** How far his clothes keep the lowest of him off the floor, at the most, with nothing lifting him, in metres. */
const TOUCHES = 0.04;
/** How deep a sole may sink into its own tread, and flesh be pressed flat by his weight, in metres. */
const GIVES = 0.02;

/** How soon his weight has all of his back and his seat on the floor, and for how long he lies there before he starts to get up, in seconds. */
const [FLAT_WITHIN, LIES_FOR] = [0.04, 0.24];

/** Everything from when his back comes down. */
function expectToLieFlat(moments: Pick<Moment, 'time' | 'lowest'>[]): void {
  const since = moments[0]!.time;
  for (const { time, lowest } of moments.filter(({ time }) => time - since > FLAT_WITHIN && time - since < LIES_FOR)) {
    for (const part of [/^chest/, /^hips/]) expect(lowest(part), `${part} ${(time - since).toFixed(2)} s after his back came down`).toBeLessThan(TOUCHES);
  }
}

describe.each(MEN)('$name goes down', (man) => {
  describe.each(FACINGS)('facing %s', (facing) => {
    it.each(fallsOf(man))('%s: lies on his back and gets up, never through the floor, his knees bending the right way', (name) => {
      for (const across of [-0.7, 0, 0.7]) {
        const moments = fall(man, facing, FALLS[name], across);
        expect(Math.min(...moments.map(({ lowest }) => lowest(/./)))).toBeGreaterThan(-GIVES);
        const lying = moments.filter(({ lowest }) => lowest(/^chest/) < 0.03 && lowest(/^head/) < 0.06);
        expect(lying.length * FRAME).toBeGreaterThan(0.15);
        expect(Math.min(...moments.map(({ knees }) => knees))).toBeGreaterThan(-0.02);
      }
    });

    it.each(fallsOf(man))('%s: has something on the floor all the way from there to his feet, as if nothing held him up but that', (name) => {
      for (const across of [-0.7, 0, 0.7]) {
        const moments = fall(man, facing, FALLS[name], across);
        const lies = moments.findIndex(({ lowest, rise }) => rise < -0.6 && lowest(/^(chest|hips)/) < TOUCHES);
        for (const { time, lowest } of moments.slice(lies)) expect(lowest(/./), `${time.toFixed(2)} s after the blow, ${across} across`).toBeLessThan(TOUCHES);
      }
    });

    it.each(fallsOf(man))('%s: has all of his back and his seat on the floor at once, and leaves them there until he starts to get up', (name) => {
      for (const across of [-0.7, 0, 0.7]) {
        const moments = fall(man, facing, FALLS[name], across);
        expectToLieFlat(moments.slice(moments.findIndex(({ lowest }) => lowest(/^chest/) < TOUCHES)));
      }
    });

    it('is not lifted by a blow that knocks him down on his feet: his back foot stays down until he is falling', () => {
      const moments = fall(man, facing, FALLS['knocked down on his feet'], 0.5);
      expect(Math.max(...moments.map(({ rise }) => rise))).toBeLessThan(0.05);
      for (const { rise, backFoot } of moments.filter(({ time }) => time < 0.3)) expect(backFoot, `with his hips ${rise} m up`).toBeLessThan(0.1);
    });
  });

  describe.runIf(man === xiaoPang)('with all his weight', () => {
    const touching = (moments: Moment[], part: RegExp) => moments.find(({ lowest }) => lowest(part) < TOUCHES)!.time;

    it.each(['knocked down on his feet', 'kicked in the belly', 'kneed from below'] as const)('%s: comes down on his seat, then on his back, and on his head last', (name) => {
      for (const facing of FACINGS) {
        const moments = fall(man, facing, FALLS[name]);
        const [seat, back, head] = [/^hips/, /^chest/, /^head/].map((part) => touching(moments, part)) as [number, number, number];
        expect(back - seat).toBeGreaterThan(0.05);
        expect(head - back).toBeGreaterThan(0.03);
      }
    });

    it.each([['kicked in the belly', 0.35], ['kneed from below', 0.35], ['knocked down on his feet', -Infinity]] as const)('%s: folds over what gets him in the body, and leaves his head behind for one that gets him there', (name, ahead) => {
      const moments = fall(man, 'right', FALLS[name]);
      const lean = Math.max(...moments.filter(({ time }) => time > FRAME && time < touching(moments, /^hips/)).map(({ leansIn }) => leansIn));
      if (ahead > 0) expect(lean).toBeGreaterThan(ahead);
      else expect(lean).toBeLessThan(0.05);
    });
  });

  it.runIf(fallsOf(man).includes('sent flying')).each(FACINGS)('flies when a man runs him over, facing %s: well off the floor, flat onto his back, and on over the stone for a bit', (facing) => {
    const back = (): number => -TOWARDS[facing] * man.place;
    const hips = (): number => -TOWARDS[facing] * man.whereIs('hips')[0];
    man.takePlace(0, facing);
    man.take({ by: 0, on: 1, zone: 'chest', force: 'heavy', height: 'high', way: [-TOWARDS[facing], 0, 0], at: [0, 0, 0] }, { kind: 'falls', sends: RUN_OVER.sends });
    const [seen, from] = [[] as { off: number; hips: number; lies: boolean }[], hips()];
    while (man.doing.legs === 'reel') {
      man.advance(FRAME);
      const lowest = lowestOf(man);
      seen.push({ off: lowest(/./), hips: hips() - from, lies: lowest(/^chest/) < TOUCHES });
    }
    const lands = seen.findIndex(({ lies }) => lies);
    expect(seen.filter(({ off }) => off > 0.06).length * FRAME, 'seconds with all of him off the floor').toBeGreaterThan(0.2);
    expect(seen[lands]!.hips, 'metres through the air').toBeGreaterThan(1.2);
    const slides = Math.max(...seen.map((moment) => moment.hips)) - seen[lands]!.hips;
    expect(slides, 'metres over the stone').toBeGreaterThan(0.15);
    expect(slides, 'metres over the stone').toBeLessThan(0.6);
    expect(back()).toBeCloseTo(RUN_OVER.sends, 1);
  });

  it('is up again in about 1.3 s when he is swept', () => {
    expect(Math.abs(fall(man, 'right', FALLS.swept).at(-1)!.time / 1.3 - 1)).toBeLessThan(0.15);
  });

  it.each(FACINGS)('has the camera take in his head while he lies there, facing %s', (facing) => {
    fall(man, facing, FALLS.swept);
    expect(man.farEnd).toBe(man.place);
    man.take({ by: 0, on: 1, zone: 'legs', force: 'heavy', height: 'low', way: [-TOWARDS[facing], 0, 0], at: [0, 0, 0] }, REELS_FROM_IT);
    man.advance(0.55);
    const [forehead] = man.onStage('head', [0, 1.7, 0.05]);
    expect(Math.abs(man.farEnd - forehead)).toBeLessThan(0.25);
    expect(Math.abs(man.farEnd - man.place)).toBeGreaterThan(0.8);
  });

  it.each(fallsOf(man))('%s: can be hit again only once he is on his feet', (name) => {
    const moments = fall(man, 'left', FALLS[name]);
    const again = moments.findIndex(({ canBeHit }) => canBeHit);
    expect(moments.slice(0, again).at(-1)!.lowest(/^head/)).toBeGreaterThan(1);
    expect(moments.slice(again).every(({ canBeHit }) => canBeHit)).toBe(true);
    expect(moments.at(-1)!.time - moments[again]!.time).toBeLessThan(0.2);
  });
});


/** When he comes down again from the bounce, from the slam, which doesn't stop him, and how long he then lies on all of his back at the least, in seconds. */
const COMES_DOWN_AGAIN = 0.33;
const STAYS_DOWN = new Map([[xiaoPang, 0.1], [no6tna, 0.2]]);

describe.each(PAIRS)('$name throws the other', (_, other) => {
  it.each(FACINGS)('onto his seat or his back with the slam, and after one bounce he lies on all of it until he starts to get up, facing %s', (side) => {
    const by = other === no6tna ? 0 : 1;
    const match = matchOf(by, playing((time) => ({ presses: isAt(time, 0.3) ? ['light', 'heavy'] : [] })), nobody);
    toRound(match, by, { apart: 1, side });
    until(match, () => match.happenings.some(({ what }) => what === 'slammed'), 3);
    expect(lowestOf(other)(/^chest|^hips/)).toBeLessThan(TOUCHES);
    const moments: Pick<Moment, 'time' | 'lowest'>[] = [];
    for (let time = 0; time < COMES_DOWN_AGAIN + STAYS_DOWN.get(other)!; time += STEP) {
      match.step();
      moments.push({ time, lowest: lowestOf(other) });
    }
    expectToLieFlat(moments.filter(({ time }) => time > COMES_DOWN_AGAIN));
  });
});

describe.each(MEN)('$name on the floor', (man) => {
  /** Seconds from the blow until his chest is on the floor, and until he can be hit again, or how long he was watched for. */
  const downFor = (asks: boolean, effect: Effect = REELS_FROM_IT) => {
    man.takePlace(0, 'right');
    man.take({ by: 0, on: 1, zone: 'legs', force: 'heavy', height: 'low', way: [-1, 0, 0], at: [0, 0, 0] }, effect);
    let [floored, time] = [0, 0];
    for (; !man.presence.canBeHit && time < 3; time += FRAME) {
      if (asks && Math.abs(time - 0.2) < FRAME / 2) man.press('light');
      man.advance(FRAME);
      if (!floored && bareFlesh(man, (bone) => bone === 'chest').some(({ from, fromRadius }) => from[1] - fromRadius < 0.03)) floored = time;
    }
    return { floored, up: time };
  };

  it('falls no faster if he asks for something meanwhile, but is up in two thirds of the time', () => {
    const [waits, asks] = [downFor(false), downFor(true)];
    // To the picture: he may be seen to touch down in the one before or after.
    expect(Math.abs(asks.floored - waits.floored)).toBeLessThan(1.5 * FRAME);
    expect((asks.up - asks.floored) / (waits.up - waits.floored)).toBeGreaterThan(0.6);
    expect((asks.up - asks.floored) / (waits.up - waits.floored)).toBeLessThan(0.75);
  });

  it('stays down if he was knocked out, whatever he asks for', () => {
    expect(downFor(true, { kind: 'beaten' }).up).toBeGreaterThan(2.9);
  });
});

describe.each(PAIRS)('$name takes the other off his feet', (attacker, other) => {
  it.each(FACINGS)('goes over him while he is down, hits him again once he is up, and stays out of his way, facing %s', (facing) => {
    const { hits, pass: letPass } = standUp(attacker, other, facing, NEAREST + 0.1);
    let nearest = Infinity;
    const pass = (seconds: number) => letPass(seconds, () => {
      // He goes in with his weight to knock him down, and for a punch.
      if (other.isDown && attacker.isFree) nearest = Math.min(nearest, Math.abs(attacker.place - other.place));
    });
    attacker.steer({ walk: null, crouch: true });
    pass(0.4);
    attacker.press('heavy');
    pass(0.75);
    expect(hits).toMatchObject([{ force: 'heavy' }]);
    expect(other.isDown).toBe(true);
    // Walks up to where he fell, and punches down at him.
    attacker.steer({ walk: facing, crouch: false });
    pass(0.4);
    attacker.press('light');
    pass(REELS_FROM_IT.held + 0.25);
    expect(hits.length).toBe(1);
    pass(0.75);
    attacker.press('light');
    pass(0.3);
    attacker.steer({ walk: null, crouch: false });
    expect(hits.length).toBe(2);
    // A man on the floor rocks a little nearer than he will stand, with nothing of him in the way.
    expect(nearest).toBeGreaterThan(NEAREST - 0.056);
    expect(Math.abs(attacker.place - other.place)).toBeGreaterThan(NEAREST - 0.001);
  });
});
