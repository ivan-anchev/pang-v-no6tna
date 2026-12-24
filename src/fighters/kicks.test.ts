import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Facing } from '../character/facing';
import { hold, press, type Input } from '../character/testing/performance';
import { performer } from './no6tna/motion/testing/performer';
import { jointsOf } from './xiao-pang/motion/testing/performance';
import { Animator } from '../character/motion/animator';
import { MOVES as XIAO_PANGS } from './xiao-pang/motion';

/** How far apart the two of them start, in metres. */
const APART = 1.8;
const xiaoPang = jointsOf(new Animator(XIAO_PANGS));
/** Where something of Xiao Pang's is for the man who faces him from there. */
const facedFrom = ({ x, y, z }: Vector3) => new Vector3(-x, y, APART - z);

describe.each(['left', 'right'] as const satisfies readonly Facing[])('No6tna facing %s, across from Xiao Pang', (facing) => {
  const foot = facing === 'left' ? 'footL' : 'footR';
  /** How near his kicking ankle comes to it. His shoe goes on for a hand's breadth and more. */
  const nearest = (inputs: readonly Input[], to: Vector3) => Math.min(...performer.perform(inputs, 1.2, facing).map(({ joints }) => joints[foot].distanceTo(to)));

  it('kicks him in the head', () => {
    // The middle of his head is a hand's breadth over the joint it turns on.
    expect(nearest([press(0, 'heavy')], facedFrom(xiaoPang.head).add(new Vector3(0, 0.1, 0)))).toBeLessThan(0.25);
  });

  it('sweeps his front foot from a crouch', () => {
    expect(nearest([hold(0, { crouch: true }), press(0.3, 'heavy')], facedFrom(xiaoPang.footL))).toBeLessThan(0.3);
  });
});
