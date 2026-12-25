import { expect, it } from 'vitest';
import { BLOWS } from '../character/testing/blows';
import { Performer, hold, press, struck, type Input } from '../character/testing/performance';
import { MOVES } from './xiao-pang/motion';
import { createCharacterRig } from './xiao-pang/rig';

const man = () => new Performer(MOVES, createCharacterRig());
const [blow] = Object.values(BLOWS);

/** Performances that start out alike, and part sooner or later. */
const TAKES: readonly (readonly [string, readonly Input[], number])[] = [
  ['a heavy as he walks', [hold(0, { walk: 'forward' }), press(0.2, 'heavy')], 1],
  ['one that is hit in the middle of it', [hold(0, { walk: 'forward' }), press(0.2, 'heavy'), struck(0.4, blow!)], 1],
  ['one that is hit later', [hold(0, { walk: 'forward' }), press(0.2, 'heavy'), struck(0.5, blow!)], 1],
  ['the same again, for longer', [hold(0, { walk: 'forward' }), press(0.2, 'heavy'), struck(0.5, blow!)], 1.2],
  ['the same again, for less', [hold(0, { walk: 'forward' }), press(0.2, 'heavy'), struck(0.5, blow!)], 0.6],
  ['a light instead', [hold(0, { walk: 'forward' }), press(0.2, 'light')], 0.6],
  ['nothing at all', [], 0.6],
];

it('measures a performance the same after one that started like it as it does afresh', () => {
  const warm = man();
  for (const [name, inputs, seconds] of TAKES) {
    const afresh = man();
    expect(warm.perform(inputs, seconds), name).toEqual(afresh.perform(inputs, seconds));
    expect(warm.rig.placement('handR'), `${name}, as it leaves him`).toEqual(afresh.rig.placement('handR'));
  }
  const [room, other] = [[-1, 1] as const, 0.9];
  const walk = [hold(0, { walk: 'forward' })];
  warm.perform(walk, 0.8);
  expect(warm.perform(walk, 0.8, undefined, room, other), 'with someone in his way').toEqual(man().perform(walk, 0.8, undefined, room, other));
  const { switched } = warm.waysRound;
  expect(warm.perform(walk, 0.8, switched), 'the other way round').toEqual(man().perform(walk, 0.8, switched));
});
