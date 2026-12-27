import { Euler } from 'three';
import { describe, expect, it } from 'vitest';
import { FACINGS, TOWARDS, type Facing } from '../character/facing';
import { REELS_FROM_IT, type Effect } from '../fight/exchange';
import type { Hit } from '../fight/referee';
import { FRAME, NEAREST, bareFlesh, no6tna, standUp, xiaoPang, type Man } from './men';

const MEN = [xiaoPang, no6tna];
const PAIRS = [[no6tna, xiaoPang], [xiaoPang, no6tna]] as const;

interface Falls {
  rising: number;
  blow: Pick<Hit, 'zone' | 'force'>;
  effect?: Effect;
}

/** What takes a man off his feet. */
const FALLS = {
  'swept': { rising: 0, blow: { zone: 'legs', force: 'heavy' } },
  'knocked down on his feet': { rising: 0, blow: { zone: 'head', force: 'heavy' }, effect: { kind: 'falls' } },
  'hit in the air': { rising: 0.25, blow: { zone: 'head', force: 'heavy' } },
  'hit in the air just before he lands': { rising: 0.5, blow: { zone: 'chest', force: 'light' } },
} as const satisfies Record<string, Falls>;

/** One moment of a fall, with him where he is. */
interface Moment {
  time: number;
  lowest: (bones: RegExp) => number;
  knees: number;
  rise: number;
  backFoot: number;
  canBeHit: boolean;
}

/** Everything he goes through from the blow until he stands in his guard again. */
function fall(man: Man, facing: Facing, { rising, blow, effect = REELS_FROM_IT }: Falls, across = 0): Moment[] {
  man.takePlace(0, facing);
  if (rising) man.press('jump');
  man.advance(rising);
  man.take({ by: 0, on: 1, ...blow, height: 'high', way: [-TOWARDS[facing], 0, across], at: [0, 0, 0] }, effect);
  const moments: Moment[] = [];
  for (let time = 0; man.doing.legs === 'reel'; time += FRAME) {
    man.advance(FRAME);
    const flesh = new Map(man.flesh.map(({ bone }) => bone)
      .map((bone) => [bone, bareFlesh(man, (of) => of === bone).flatMap(({ from, to, fromRadius, toRadius }) => [from[1] - fromRadius, to[1] - toRadius])]));
    moments.push({
      time,
      lowest: (bones) => Math.min(...[...flesh].filter(([bone]) => bones.test(bone)).flatMap(([, heights]) => heights)),
      knees: Math.min(...(['shinL', 'shinR'] as const).map((bone) => new Euler().setFromQuaternion(man.rig.bones[bone].quaternion, 'XYZ').x)),
      rise: man.rise,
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

describe.each(MEN)('$name goes down', (man) => {
  describe.each(FACINGS)('facing %s', (facing) => {
    it.each(Object.keys(FALLS) as (keyof typeof FALLS)[])('%s: lies on his back and gets up, never through the floor, his knees bending the right way', (name) => {
      for (const across of [-0.7, 0, 0.7]) {
        const moments = fall(man, facing, FALLS[name], across);
        expect(Math.min(...moments.map(({ lowest }) => lowest(/./)))).toBeGreaterThan(-GIVES);
        const lying = moments.filter(({ lowest }) => lowest(/^chest/) < 0.03 && lowest(/^head/) < 0.06);
        expect(lying.length * FRAME).toBeGreaterThan(0.15);
        expect(Math.min(...moments.map(({ knees }) => knees))).toBeGreaterThan(-0.02);
      }
    });

    it.each(Object.keys(FALLS) as (keyof typeof FALLS)[])('%s: has something on the floor all the way from there to his feet, as if nothing held him up but that', (name) => {
      for (const across of [-0.7, 0, 0.7]) {
        const moments = fall(man, facing, FALLS[name], across);
        const lies = moments.findIndex(({ lowest, rise }) => rise < -0.6 && lowest(/^(chest|hips)/) < TOUCHES);
        for (const { time, lowest } of moments.slice(lies)) expect(lowest(/./), `${time.toFixed(2)} s after the blow, ${across} across`).toBeLessThan(TOUCHES);
      }
    });

    it('is not lifted by a blow that knocks him down on his feet: his back foot stays down until he is falling', () => {
      const moments = fall(man, facing, FALLS['knocked down on his feet'], 0.5);
      expect(Math.max(...moments.map(({ rise }) => rise))).toBeLessThan(0.05);
      for (const { rise, backFoot } of moments.filter(({ time }) => time < 0.3)) expect(backFoot, `with his hips ${rise} m up`).toBeLessThan(0.1);
    });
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

  it.each(Object.keys(FALLS) as (keyof typeof FALLS)[])('%s: can be hit again only once he is on his feet', (name) => {
    const moments = fall(man, 'left', FALLS[name]);
    const again = moments.findIndex(({ canBeHit }) => canBeHit);
    expect(moments.slice(0, again).at(-1)!.lowest(/^head/)).toBeGreaterThan(1);
    expect(moments.slice(again).every(({ canBeHit }) => canBeHit)).toBe(true);
    expect(moments.at(-1)!.time - moments[again]!.time).toBeLessThan(0.2);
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
