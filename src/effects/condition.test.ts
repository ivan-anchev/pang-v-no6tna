import { describe, expect, it } from 'vitest';
import type { Happening } from '../match/happenings';
import { FULL_HEALTH } from '../match/rules';
import { Condition } from './condition';

const swing = { time: 0, what: 'thrown', by: 0, at: [0, 1, 0], force: 'heavy', height: 'high', with: 'fist', special: null, charged: false} as const satisfies Happening;
/** Throws one heavy blow a second for so long. */
const fight = (man: Condition, seconds: number, health = FULL_HEALTH) => {
  for (let i = 0; i < seconds; i++) man.advance(1, [swing], health);
};

describe('how a man holds up', () => {
  it('his own blows tire him and the other man’s don’t', () => {
    const [mine, his] = [new Condition(0), new Condition(1)];
    fight(mine, 10);
    fight(his, 10);
    expect(mine.tired).toBeGreaterThan(0.3);
    expect(his.tired).toBe(0);
  });

  it('he gets his breath back, but less of it with little health left', () => {
    const [fresh, worn] = [new Condition(0), new Condition(0)];
    fight(fresh, 10);
    fight(worn, 10, 10);
    for (const [man, health] of [[fresh, FULL_HEALTH], [worn, 10]] as const) man.advance(60, [], health);
    expect(fresh.tired).toBe(0);
    expect(worn.tired).toBeGreaterThan(0.5);
  });

  it('he sweats while he is tired, and stays wet for a while after', () => {
    const man = new Condition(0);
    fight(man, 40);
    const { wet } = man;
    expect(wet).toBeGreaterThan(0.3);
    man.advance(20, [], FULL_HEALTH);
    expect(man.wet).toBeGreaterThan(wet / 2);
  });
});
