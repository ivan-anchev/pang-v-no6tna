import { describe, expect, it } from 'vitest';
import { FACINGS, type Facing } from '../character/facing';
import { IDLE_LOOP } from '../character/motion/idle';
import { RANGE, type Blow } from '../character/motion/range';
import type { BodyBone, Side } from '../character/rig/skeleton';
import { keepApart } from '../character/standing-apart';
import { Exchange } from '../fight/exchange';
import type { Zone } from '../fight/presence';
import type { Hit } from '../fight/referee';
import { nearness, type Capsule } from '../geometry/capsule';
import { NEAREST, bareFlesh, faceOff, no6tna, xiaoPang, type Man } from './men';

const PAIRS = [[xiaoPang, no6tna], [no6tna, xiaoPang]] as const;
const FRAME = 1 / 60;

const STANCES = { standing: () => {}, low: (man: Man) => man.steer({ walk: null, crouch: true }) } satisfies Record<string, (man: Man) => void>;
type Down = keyof typeof STANCES;

/** The two of them so far apart, as they are on the stage. `pass` lets time go by, watched frame by frame. */
function standUp(one: Man, other: Man, facing: Facing, apart: number) {
  faceOff(one, other, facing, apart);
  for (const man of [one, other]) man.steer({ walk: null, crouch: false });
  const hits: Hit[] = [];
  const exchange = new Exchange([one, other], (hit) => hits.push(hit));
  const pass = (seconds: number, watch: () => void = () => {}) => {
    for (let i = 0; i < Math.round(seconds / FRAME); i++) {
      keepApart([one, other], { least: NEAREST, most: 3.4, floor: 4 });
      exchange.advance(FRAME);
      watch();
    }
  };
  return { hits, pass };
}

/** The joints and tips of his fingers and the ends of what he holds, on the stage. */
const handsOf = (man: Man): Capsule[] => man.rig.handsAt().map((at) => {
  const place = man.fromHisSpace(at);
  return { from: place, to: [place[0], place[1] + 1e-4, place[2]], fromRadius: 0.008, toRadius: 0.008 };
});
const gapBetween = (some: readonly Capsule[], others: readonly Capsule[]) => Math.min(...some.flatMap((a) => others.map((b) => nearness(a, b).apart)));

/** Keeps the least of what it is shown. */
function least() {
  let found = Infinity;
  return { see: (value: number) => { found = Math.min(found, value); }, get value() { return found; } };
}

/** On their own sides of the stage Xiao Pang faces right and No6tna left, and their free hands are the ones by their cheeks. */
describe('as near as they get, each on his side of the stage', () => {
  const facing = 'right';

  it.each([['on their feet', 'standing', 'standing'], ['both down', 'low', 'low'], ['Xiao Pang down', 'low', 'standing'], ['No6tna down', 'standing', 'low']] as const)('neither has his hands in the other: %s', (_, his, others) => {
    const { pass } = standUp(xiaoPang, no6tna, facing, NEAREST);
    STANCES[his](xiaoPang);
    STANCES[others](no6tna);
    const [hands, bodies] = [least(), least()];
    pass(0.4);
    pass(IDLE_LOOP / 2, () => {
      hands.see(gapBetween(handsOf(xiaoPang), handsOf(no6tna)));
      bodies.see(gapBetween(handsOf(xiaoPang), bareFlesh(no6tna)));
      bodies.see(gapBetween(handsOf(no6tna), bareFlesh(xiaoPang)));
    });
    expect(hands.value).toBeGreaterThan(0.01);
    expect(bodies.value).toBeGreaterThan(0.03);
  });

  it.each(PAIRS)('$name can smoke', (smoker, other) => {
    const { pass } = standUp(xiaoPang, no6tna, facing, NEAREST);
    const [hands, bodies] = [least(), least()];
    pass(0.1);
    smoker.press('trick');
    pass(1.7, () => {
      hands.see(gapBetween(handsOf(smoker), handsOf(other)));
      bodies.see(gapBetween(handsOf(smoker), bareFlesh(other)));
    });
    expect(hands.value).toBeGreaterThan(0.01);
    expect(bodies.value).toBeGreaterThan(0.03);
  });
});

/** Where each man's blows are meant to land on one who stands in his guard. */
const LANDS_ON: Record<string, Record<Blow, Record<Down, readonly Zone[]>>> = {
  'Xiao Pang': { light: { standing: ['head'], low: ['belly', 'legs'] }, heavy: { standing: ['chest', 'belly'], low: ['belly', 'legs'] } },
  'No6tna': { light: { standing: ['head'], low: ['belly', 'legs'] }, heavy: { standing: ['head'], low: ['legs'] } },
};
/** What goes out to the other man: his free arm, or his leg from the knee down. */
const limbOf = (man: Man, blow: Blow): ((bone: BodyBone) => boolean) => {
  const free: Side = man.rig.guards === 'L' ? 'R' : 'L';
  const behind: Side = man.facing === 'right' ? 'R' : 'L';
  const names = man === no6tna && blow === 'heavy' ? new RegExp(`^(shin|foot|toes)${behind}`) : new RegExp(`^(forearm|hand)${free}`);
  return (bone) => names.test(bone);
};
/** A shoe gives this much as it lands, in metres. */
const GIVES = 0.03;

describe.each(PAIRS)('$name strikes', (attacker, other) => {
  describe.each(FACINGS)('facing %s', (facing) => {
    describe.each(['light', 'heavy'] as const)('a %s', (blow) => {
      it.each(['standing', 'low'] as const)('lands once and where it should from right up close, from as far as it reaches and from in between, and goes no further in: %s', (stance) => {
        const { onTheSpot, steps } = RANGE[blow][stance];
        const furthest = onTheSpot + steps - 0.03;
        for (const share of [0, 0.25, 0.5, 0.75, 1]) {
          const apart = NEAREST + share * (furthest - NEAREST);
          const { hits, pass } = standUp(attacker, other, facing, apart);
          STANCES[stance](attacker);
          pass(0.4);
          attacker.press(blow);
          const gap = least();
          const limb = limbOf(attacker, blow);
          pass(0.8, () => gap.see(gapBetween(bareFlesh(attacker, limb), bareFlesh(other))));
          const where = `${apart.toFixed(2)} m apart`;
          expect(hits, where).toMatchObject([{ by: 0, on: 1, force: blow }]);
          expect(LANDS_ON[attacker.name]![blow][stance], where).toContain(hits[0]!.zone);
          expect(gap.value, where).toBeGreaterThan(-GIVES);
          pass(0.6);
          expect(Math.abs(attacker.place - other.place), where).toBeGreaterThan(NEAREST);
          expect(gapBetween(bareFlesh(attacker), bareFlesh(other)), where).toBeGreaterThan(0);
        }
      });

      it('lands from a jump on the spot, right up close', () => {
        const { hits, pass } = standUp(attacker, other, facing, NEAREST);
        pass(0.1);
        attacker.press('jump');
        pass(0.1);
        attacker.press(blow);
        pass(0.8);
        expect(hits).toMatchObject([{ by: 0, on: 1, force: blow }]);
        expect(Math.abs(attacker.place - other.place)).toBeGreaterThan(NEAREST - 0.01);
      });
    });
  });
});

/** The top of the skull, whatever hair or cap is on it, in metres over the floor. */
const crown = (man: Man) => Math.max(...bareFlesh(man, (bone) => bone === 'head').flatMap(({ from, to, fromRadius, toRadius }) => [from[1] + fromRadius, to[1] + toRadius]));

it('has Xiao Pang the taller by 3 to 5 cm as they stand in their guards', () => {
  for (const facing of FACINGS) {
    faceOff(xiaoPang, no6tna, facing, 1.6);
    expect(crown(xiaoPang) - crown(no6tna)).toBeGreaterThan(0.03);
    expect(crown(xiaoPang) - crown(no6tna)).toBeLessThan(0.055);
  }
});
