import { beforeEach, describe, expect, it } from 'vitest';
import { BIND_JOINTS } from '../character/rig/skeleton';
import { distance } from '../geometry/vec';
import { deviceClearance } from './xiao-pang/motion/testing/clearance';
import { jointClearance, limbClearance, lowestSole } from './no6tna/motion/testing/clearance';
import { no6tna, standUp, xiaoPang, type Man } from './men';

const FAR_APART = 1.9;
/** Longer than either takes to come round again, in seconds. */
const LONG_ENOUGH = 20;
const HAS_SUNK = 1;
const IS_READY = 0.75;

/** Metres his fists may be from where he guards with them, as he sways, and the furthest any part of him goes from one picture to the next. */
const [IN_GUARD, GLIDES] = [0.095, 0.09];

const fistsOf = (man: Man) => (['handL', 'handR'] as const).map((hand) => man.onStage(hand, BIND_JOINTS[hand]));
const highest = (man: Man) => Math.max(...fistsOf(man).map(([, y]) => y));

describe.each([[xiaoPang, no6tna], [no6tna, xiaoPang]] as const)('$name standing about before a fight', (man, other) => {
  let pass: ReturnType<typeof standUp>['pass'];
  beforeEach(() => {
    man.standEasy(false);
    ({ pass } = standUp(man, other, man === xiaoPang ? 'right' : 'left', FAR_APART));
  });

  it('keeps his hands down, but for a smoke, and never quite still', () => {
    const ready = highest(man);
    man.standEasy(true);
    pass(HAS_SUNK);
    const heights: number[] = [];
    let was = man.onStage('head', [0, 1.6, 0]);
    let moved = 0;
    pass(LONG_ENOUGH, () => {
      heights.push(highest(man));
      const now = man.onStage('head', [0, 1.6, 0]);
      moved += distance(now, was);
      was = now;
    });
    const down = heights.filter((height) => height < ready - 0.15).length / heights.length;
    expect(down).toBeGreaterThan(0.75);
    expect(moved / LONG_ENOUGH).toBeGreaterThan(0.01);
  });

  it('keeps what he smokes and his limbs clear of himself, and his soles on the floor', () => {
    man.standEasy(true);
    pass(HAS_SUNK);
    pass(LONG_ENOUGH, () => {
      if (man === xiaoPang) expect(deviceClearance(man.pose, { withHead: man.pose.stickToLips[0] === 0 })).toBeGreaterThan(0.01);
      else {
        expect(jointClearance(man.rig, { withHead: man.pose.stickToLips[0] === 0 }).joint).toBeGreaterThan(0.01);
        expect(limbClearance(man.rig).value).toBeGreaterThan(-0.005);
      }
      expect(lowestSole(man.rig)).toBeGreaterThan(-0.01);
    });
  });

  it('gets into his guard from any moment of it, in one go and without a jump', () => {
    const guard = fistsOf(man);
    for (const after of [1, 4.3, 6.5, 10.2, 14]) {
      man.standEasy(true);
      pass(after);
      man.standEasy(false);
      let was = fistsOf(man);
      pass(IS_READY, () => {
        const now = fistsOf(man);
        now.forEach((fist, i) => expect(distance(fist, was[i]!), `${after} s into it`).toBeLessThan(GLIDES));
        was = now;
      });
      pass(0.1);
      fistsOf(man).forEach((fist, i) => expect(distance(fist, guard[i]!), `${after} s into it`).toBeLessThan(IN_GUARD));
    }
  });

  it('goes on from where he was when he is put somewhere else', () => {
    man.standEasy(true);
    pass(6.4);
    const was = man.pose;
    man.takePlace(1, man.facing);
    Object.entries(man.pose).forEach(([channel, value]) => expect(distance(value, was[channel as keyof typeof was]), channel).toBeLessThan(0.12));
  });
});
