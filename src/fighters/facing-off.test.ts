import { describe, expect, it } from 'vitest';
import { FACINGS } from '../character/facing';
import { RANGE, strikesFrom, type Blow } from '../character/motion/range';
import type { BodyBone, Side } from '../character/rig/skeleton';
import type { Zone } from '../fight/presence';
import { nearness, type Capsule } from '../geometry/capsule';
import { FISTS_PASS } from '../match/rules';
import { A_WHILE, NEAREST, bareFlesh, faceOff, no6tna, standUp, xiaoPang, type Man } from './men';

const PAIRS = [[xiaoPang, no6tna], [no6tna, xiaoPang]] as const;

const STANCES = { standing: () => {}, low: (man: Man) => man.steer({ walk: null, crouch: true }) } satisfies Record<string, (man: Man) => void>;
type Down = keyof typeof STANCES;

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

/** How near his own bare chest his fingers may come: they rest on what he wears, and press into it a little. */
const OWN_CLOTHES = 0.012;
/** How far fingers keep from other fingers, in metres. */
const CLEAR = 0.0045;

/** On their own sides of the stage their free hands are the ones by their cheeks, and once one has jumped over the other they are the ones in front. */
describe.each([['each on his side of the stage', 'right'], ['with their sides swapped', 'left']] as const)('as near as they get, %s', (_, facing) => {
  const apart = NEAREST + FISTS_PASS;

  it.each([['on their feet', 'standing', 'standing'], ['both down', 'low', 'low'], ['Xiao Pang down', 'low', 'standing'], ['No6tna down', 'standing', 'low']] as const)('neither has his hands in the other: %s', (__, his, others) => {
    const { pass } = standUp(xiaoPang, no6tna, facing, apart);
    STANCES[his](xiaoPang);
    STANCES[others](no6tna);
    const [hands, bodies] = [least(), least()];
    pass(0.4);
    pass(A_WHILE / 2, () => {
      hands.see(gapBetween(handsOf(xiaoPang), handsOf(no6tna)));
      bodies.see(gapBetween(handsOf(xiaoPang), bareFlesh(no6tna)));
      bodies.see(gapBetween(handsOf(no6tna), bareFlesh(xiaoPang)));
    });
    expect(hands.value).toBeGreaterThan(CLEAR);
    expect(bodies.value).toBeGreaterThan(0.03);
  });

  it.each(PAIRS)('$name can smoke', (smoker, other) => {
    const { pass } = standUp(xiaoPang, no6tna, facing, apart);
    const [hands, bodies] = [least(), least()];
    pass(0.1);
    smoker.press('trick');
    pass(1.7, () => {
      hands.see(gapBetween(handsOf(smoker), handsOf(other)));
      bodies.see(gapBetween(handsOf(smoker), bareFlesh(other)));
    });
    expect(hands.value).toBeGreaterThan(CLEAR);
    expect(bodies.value).toBeGreaterThan(0.03);
  });
});

describe.each(FACINGS)('two weary men facing each other, %s', (facing) => {
  it('hold their heavy hands out of each other and off their own bellies', () => {
    const { pass } = standUp(xiaoPang, no6tna, facing, NEAREST + FISTS_PASS);
    const men = [xiaoPang, no6tna] as const;
    for (const man of men) man.tire(1);
    const [others, own] = [least(), least()];
    pass(1);
    pass(A_WHILE, () => {
      others.see(gapBetween(handsOf(xiaoPang), handsOf(no6tna)));
      for (const [man, other] of [men, [no6tna, xiaoPang] as const]) {
        others.see(gapBetween(handsOf(man), bareFlesh(other)));
        own.see(gapBetween(handsOf(man), bareFlesh(man, (bone) => ['hips', 'spine', 'chest', 'neck', 'head'].includes(bone))));
      }
    });
    for (const man of men) man.tire(0);
    expect(others.value).toBeGreaterThan(CLEAR);
    expect(own.value).toBeGreaterThan(OWN_CLOTHES);
  }, 20_000);

  it.each(PAIRS)('can be reached by $name from as far off as fresh ones', (attacker, other) => {
    for (const blow of ['light', 'heavy'] as const) {
      const { hits, pass } = standUp(attacker, other, facing, strikesFrom(blow, 'standing') + RANGE[blow].standing.steps);
      for (const man of [attacker, other]) man.tire(1);
      pass(1.5);
      attacker.press(blow);
      pass(0.8);
      for (const man of [attacker, other]) man.tire(0);
      expect(hits, blow).toMatchObject([{ by: 0, on: 1, force: blow }]);
    }
  });
});

/** Where each man's blows are meant to land on one who stands in his guard. */
const LANDS_ON: Record<string, Record<Blow, Record<Down, readonly Zone[]>>> = {
  'Xiao Pang': { light: { standing: ['head'], low: ['belly', 'legs'] }, heavy: { standing: ['head'], low: ['belly', 'chest', 'head'] } },
  // Right up close his fist can catch the shoulder in front on its way.
  'No6tna': { light: { standing: ['head', 'chest'], low: ['belly', 'legs'] }, heavy: { standing: ['head'], low: ['legs'] } },
};
/** What goes out to the other man: his free arm, or his leg from the knee down. */
const limbOf = (man: Man, blow: Blow): ((bone: BodyBone) => boolean) => {
  const free: Side = man.rig.guards === 'L' ? 'R' : 'L';
  const behind: Side = man.facing === 'right' ? 'R' : 'L';
  const names = man === no6tna && blow === 'heavy' ? new RegExp(`^(shin|foot|toes)${behind}`) : new RegExp(`^(forearm|hand)${free}`);
  return (bone) => names.test(bone);
};
/** A shoe gives this much as it lands, or as the leg that has swept him brushes past his foot, in metres. Right up close, a forearm coming over the top is as far in his shoulder for a picture as he goes down. */
const GIVES = 0.065;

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

      it('lands out of a crouch however the other man sways meanwhile', () => {
        for (let wait = 0.3; wait < A_WHILE; wait += 0.45) {
          const { hits, pass } = standUp(attacker, other, facing, 1.4);
          STANCES.low(attacker);
          pass(wait);
          attacker.press('heavy');
          pass(0.5);
          expect(hits, `after ${wait.toFixed(2)} s`).toMatchObject([{ by: 0, on: 1, force: 'heavy' }]);
        }
      });

      it('lands from a jump on the spot, right up close', () => {
        const { hits, pass } = standUp(attacker, other, facing, NEAREST);
        pass(0.1);
        attacker.press('jump');
        // A heavy lands as he comes down: on his way up he is over the other man's head before it does.
        pass(blow === 'heavy' ? 0.3 : 0.1);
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
