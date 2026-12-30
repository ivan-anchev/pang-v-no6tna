// @module-tag slow
import { describe, expect, it } from 'vitest';
import { shutGuardOf } from '../character/body/targets';
import { FACINGS, type Facing } from '../character/facing';
import type { MoveSet } from '../character/motion/move-set';
import { RANGE, type Blow } from '../character/motion/range';
import { nearness, type Capsule } from '../geometry/capsule';
import { Man, NEAREST, bareFlesh, no6tna, standUp, xiaoPang } from './men';
import { MOVES as NO6TNAS } from './no6tna/motion';
import { MOVES as XIAO_PANGS } from './xiao-pang/motion';

const FIGHTERS = [{ man: xiaoPang, moves: XIAO_PANGS, other: no6tna }, { man: no6tna, moves: NO6TNAS, other: xiaoPang }] as const;

/** Every blow thrown from the floor: which of the acts of that force it is. */
const BLOWS = [
  { name: 'a straight', force: 'light', turn: 0, low: false }, { name: 'one to the body', force: 'light', turn: 1, low: false }, { name: 'a hook', force: 'light', turn: 2, low: false },
  { name: 'a low light', force: 'light', turn: 0, low: true }, { name: 'a heavy', force: 'heavy', turn: 0, low: false }, { name: 'a low heavy', force: 'heavy', turn: 0, low: true },
  { name: 'a charged heavy', force: 'heavy', turn: 0, low: false, charged: true }, { name: 'a charged low heavy', force: 'heavy', turn: 0, low: true, charged: true },
] as const satisfies readonly { name: string; force: Blow; turn: number; low: boolean; charged?: true }[];

/** How far a fist or a shoe may be from what it has hit as it lands, and how far in it, in metres: a fold of his shirt, or what an arc is off a straight line between two looks at it, and what it dents. A quick punch that is all the way out he brings the rest of the way while it holds them both: `pauses.test.ts` has that. */
const TOUCHES = { gap: { light: 0.05, heavy: 0.007 }, dent: 0.02 };
/** How far it may be in any of his flesh then: up close his forearm or his hand can be in between. */
const GIVES = 0.07;
/** The first punch of a string pushes them so much further apart than they can get. */
const PUSHED = 0.05;
/** How much less far than the furthest a blow is thrown from. */
const SAFELY = 0.04;

/** Him with only one of the acts of that force. */
const withOnly = (man: Man, moves: MoveSet, force: Blow, turn: number) => new Man(man.name, man.rig, { ...moves, acts: { ...moves.acts, [force]: [moves.acts[force][turn]!] } }, man.flesh);

const least = (some: readonly Capsule[], others: readonly Capsule[]) => Math.min(...some.flatMap((one) => others.map((other) => nearness(one, other).apart)));

/** What there is of him to touch: his clothes, and his arms if he has shut them in front of him. */
const surfaceOf = (man: Man, guarded: boolean): Capsule[] => [
  ...man.presence.targets.map(({ shape }) => shape),
  ...(guarded ? shutGuardOf(man.flesh) : []).map(({ part: { bone, from, to, ...thick } }) => ({ from: man.onStage(bone, from), to: man.onStage(bone, to), ...thick })),
];

/** How far his fist or foot is from what there is to touch of the other man, and from his bare flesh, as his blow has just landed. */
function atContact(man: Man, other: Man, facing: Facing, apart: number, blow: (typeof BLOWS)[number], guarded: boolean) {
  const { force, low } = blow;
  let seen: { touches: number; dents: number } | undefined;
  const { pass } = standUp(man, other, facing, apart, () => {
    const { shapes } = man.presence.strike!;
    seen ??= { touches: least(shapes, surfaceOf(other, guarded)), dents: least(shapes, bareFlesh(other, () => true)) };
  });
  for (const each of [man, other]) each.steer({ walk: null, crouch: low });
  other.brace(guarded);
  man.charge('charged' in blow);
  pass(0.4);
  man.press(force);
  pass(0.7);
  other.brace(false);
  man.charge(false);
  return seen;
}

describe.each(FIGHTERS)('as a blow of $man.name lands', ({ man, moves, other }) => {
  describe.each(BLOWS)('$name', (blow) => {
    const { force, turn, low } = blow;
    const { onTheSpot, steps } = RANGE[force][low ? 'low' : 'standing'];
    const furthest = onTheSpot + (force === 'heavy' ? steps : 0) - SAFELY;
    it.each(FACINGS.flatMap((facing) => [{ facing, on: 'him' }, { facing, on: 'his guard' }] as const))('it rests on $on, facing $facing', ({ facing, on }) => {
      const striker = withOnly(man, moves, force, turn);
      for (const share of [0, 0.5, 1]) {
        const nearest = NEAREST + (turn > 0 ? PUSHED : 0);
        const apart = nearest + share * (furthest - nearest);
        const seen = atContact(striker, other, facing, apart, blow, on === 'his guard');
        const where = `${apart.toFixed(2)} m apart`;
        expect(seen, where).toBeDefined();
        expect(seen!.touches, where).toBeLessThan(TOUCHES.gap[force]);
        expect(seen!.touches, where).toBeGreaterThan(-TOUCHES.dent);
        expect(seen!.dents, where).toBeGreaterThan(-GIVES);
      }
    });
  });
});
