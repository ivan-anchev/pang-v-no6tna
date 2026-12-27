import { describe, expect, it } from 'vitest';
import { FACINGS, TOWARDS, type Facing } from '../character/facing';
import { BIND_JOINTS } from '../character/rig/skeleton';
import { skinPositions } from '../character/rig/skinning';
import type { SkinnedPart } from '../character/skinned-part';
import { nearness, type Capsule } from '../geometry/capsule';
import type { Hit } from '../fight/referee';
import { FRAME, bareFlesh, no6tna, xiaoPang, type Man } from './men';
import { PART_BUILDERS as buildNo6tnas } from './no6tna/parts';
import { PART_BUILDERS as buildXiaoPangs } from './xiao-pang/parts';

/** What can knock a man out, and what it does to him. */
const BLOWS = {
  'hit in the head': { rising: 0, blow: { zone: 'head', force: 'heavy', height: 'high' } },
  'hit in the body': { rising: 0, blow: { zone: 'belly', force: 'heavy', height: 'high' } },
  'swept off his feet': { rising: 0, blow: { zone: 'legs', force: 'heavy', height: 'low' } },
  'knocked over': { rising: 0, blow: { zone: 'belly', force: 'heavy', height: 'high' } },
  'caught in the air': { rising: 0.25, blow: { zone: 'chest', force: 'heavy', height: 'high' } },
} as const satisfies Record<string, { rising: number; blow: Pick<Hit, 'zone' | 'force' | 'height'> }>;
type Name = keyof typeof BLOWS;
const NAMES = Object.keys(BLOWS) as Name[];

/** One moment of a knockout, all his bare flesh as it is on the stage then. */
class Seen {
  constructor(readonly time: number, private readonly parts: ReadonlyMap<string, readonly Capsule[]>) {}

  /** How high over the floor the lowest of some of him is, in metres. */
  lowest(bones: RegExp): number {
    return Math.min(...this.of(bones).flatMap(({ from, to, fromRadius, toRadius }) => [from[1] - fromRadius, to[1] - toRadius]));
  }

  /** How far some of him is from the nearest of some other. */
  gap(bones: RegExp, others: RegExp): number {
    return Math.min(...this.of(bones).flatMap((a) => this.of(others).map((b) => nearness(a, b).apart)));
  }

  private of(bones: RegExp): Capsule[] {
    return [...this.parts].filter(([bone]) => bones.test(bone)).flatMap(([, shapes]) => shapes);
  }
}

function knockOut(man: Man, facing: Facing, name: Name, across = 0): Seen[] {
  const { rising, blow } = BLOWS[name];
  man.takePlace(0, facing);
  if (rising) man.press('jump');
  man.advance(rising);
  man.take({ by: 0, on: 1, ...blow, way: [-TOWARDS[facing], 0, across], at: [0, 0, 0] }, { kind: 'beaten', knocksOver: name === 'knocked over' });
  const bones = [...new Set(man.flesh.map(({ bone }) => bone))];
  return Array.from({ length: Math.round(2.5 / FRAME) }, (_, frame) => {
    man.advance(FRAME);
    return new Seen((frame + 1) * FRAME, new Map(bones.map((bone) => [bone, bareFlesh(man, (of) => of === bone)])));
  });
}

/** How far flesh is pressed flat by his weight, in metres. */
const GIVES = 0.04;
/** What counts as lying on something, with his clothes in between. */
const RESTS = 0.03;

/** What a shoe gives on the floor, and the most air there may be under it, in metres. */
const TOUCHES = 0.015;

const SHOES = new Map([
  [xiaoPang, { L: buildXiaoPangs.shoeOutsoleL(), R: buildXiaoPangs.shoeOutsoleR() }],
  [no6tna, { L: buildNo6tnas.shoeOutsoleL(), R: buildNo6tnas.shoeOutsoleR() }],
]);

/** How high over the floor the lowest of a shoe is as he wears it, or the lowest of what is behind his ankle, in metres. */
function lowestOf({ positions, skinIndices, skinWeights }: SkinnedPart, { rig }: Man, part: 'sole' | 'heel'): number {
  const worn = new Float32Array(positions.length);
  skinPositions(positions, { indices: skinIndices, weights: skinWeights }, rig.skinMatrices(), worn);
  const heights = [...worn.keys()].filter((i) => i % 3 === 1 && (part === 'sole' || positions[i + 1]! < BIND_JOINTS.footL[2])).map((i) => worn[i]!);
  return rig.stature * heights.reduce((lowest, height) => Math.min(lowest, height));
}

describe.each([xiaoPang, no6tna])('$name is knocked out', (man) => {
  describe.each(NAMES)('%s', (name) => {
    it.each(FACINGS)('never goes through the floor, wherever it comes from, facing %s', (facing) => {
      for (const across of [-0.6, 0, 0.6])
        for (const seen of knockOut(man, facing, name, across)) expect(seen.lowest(/./), `${seen.time.toFixed(2)} s, across ${across}`).toBeGreaterThan(-GIVES);
    });

    it.each(FACINGS)('lies with all his weight on the floor and nothing in the air, facing %s', (facing) => {
      const still = knockOut(man, facing, name).at(-1)!;
      for (const part of [/^head/, /^hips/, /^(chest|clavicle|upperArm)/]) expect(still.lowest(part), String(part)).toBeLessThan(RESTS);
      for (const side of ['L', 'R']) {
        // Whatever isn't on the floor lies on the rest of him.
        const arm = new RegExp(`^(forearm|wristTwist)${side}`);
        expect(Math.min(still.lowest(arm), still.gap(arm, /^(hips|spine|belly|chest|paunch|thigh)/)), `arm ${side}`).toBeLessThan(RESTS);
      }
    });

    it.each(FACINGS)('rests both feet on the floor in his shoes, on his heels if he lies on his back, facing %s', (facing) => {
      knockOut(man, facing, name);
      for (const [side, shoe] of Object.entries(SHOES.get(man)!))
        expect(Math.abs(lowestOf(shoe, man, name === 'hit in the body' ? 'sole' : 'heel')), side).toBeLessThan(TOUCHES);
    });

    it('has his seat or his shoulders on the floor before his head', () => {
      const moments = knockOut(man, 'right', name);
      const down = (part: RegExp) => moments.find((seen) => seen.lowest(part) < RESTS)!.time;
      expect(down(/^head/)).toBeGreaterThan(Math.min(down(/^hips/), down(/^(chest|clavicle|upperArm)/)) + 0.03);
    });
  });

  // One that knocks No6tna over throws him through the air.
  it.each(NAMES.filter((name) => BLOWS[name].rising === 0 && !(name === 'knocked over' && man === no6tna)))('%s: never lies flat on the air', (name) => {
    for (const seen of knockOut(man, 'left', name))
      if (Math.abs(seen.lowest(/^chest/) - seen.lowest(/^hips/)) < 0.12) expect(seen.lowest(/^hips/)).toBeLessThan(0.12);
  });

  it('falls another way for a blow to his head, his body and his legs, and one in the air', () => {
    // Knocked over he ends up as he does out of the air.
    const lying = NAMES.filter((name) => name !== 'knocked over').map((name) => {
      knockOut(man, 'right', name);
      return man.onStage('head', [0, 1.7, 0]).concat(man.onStage('handL', [0.7, 1.4, 0]), man.onStage('shinL', [0.1, 0.5, 0]));
    });
    for (const [i, one] of lying.entries())
      for (const other of lying.slice(i + 1)) expect(Math.max(...one.map((at, axis) => (axis % 3 === 0 ? 0 : Math.abs(at - other[axis]!))))).toBeGreaterThan(0.05);
  });
});
