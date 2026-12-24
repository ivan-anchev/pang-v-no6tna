import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FACINGS, type Facing } from '../character/facing';
import { handToCharacter } from '../character/hands/placement';
import { FINGERS, SIDES, type BoneName } from '../character/rig/skeleton';
import { guardReach, nearestApart } from '../character/standing-apart';
import { leastDistance, placed } from '../character/testing/clearance';
import { Performer, hold, press, type Input } from '../character/testing/performance';
import { MOVES as NO6TNAS } from './no6tna/motion';
import { performer as no6tna } from './no6tna/motion/testing/performer';
import { EMBER, LIP_END } from './no6tna/props/joint';
import { BODY as XIAO_PANGS_BODY } from './xiao-pang/body/build';
import { MOVES as XIAO_PANGS } from './xiao-pang/motion';
import { STICK_END } from './xiao-pang/props/iqos';
import { createCharacterRig as createXiaoPangsRig } from './xiao-pang/rig';

const xiaoPang = new Performer(XIAO_PANGS, createXiaoPangsRig());

/** How far apart the two of them start, and how near they get to each other, in metres. */
const START = 1.8;
const NEAREST = nearestApart(guardReach(no6tna.rig, NO6TNAS), guardReach(xiaoPang.rig, XIAO_PANGS));

const opposite = (facing: Facing): Facing => (facing === 'left' ? 'right' : 'left');
/** Where a point of one man's is for the other, who faces him from so far off. */
const across = ({ x, y, z }: Vector3, apart: number) => new Vector3(-x, y, apart - z);

const HAND_BONES: readonly BoneName[] = SIDES.flatMap((side) => [`hand${side}` as const, ...FINGERS.flatMap((finger) => [`${finger}1${side}`, `${finger}2${side}`, `${finger}3${side}`] as const)]);

/** The joints of his hands, and points on what he holds, as he was last posed. */
const handsOf = ({ rig }: Performer, held: readonly Vector3[]) => [...HAND_BONES.map((bone) => new Vector3().setFromMatrixPosition(rig.placement(bone))), ...held];

const HIS_TRUNK = XIAO_PANGS_BODY.filter(({ bone }) => /^(spine|belly|chest|breast)/.test(bone));

describe.each(FACINGS)('No6tna facing %s, across from Xiao Pang', (facing) => {
  const side = facing === 'left' ? 'L' : 'R';

  it.each([['on their feet', false, false], ['both down', true, true], ['one down', true, false], ['the other down', false, true]])('keeps his hands out of the other guard, %s', (_, one, other) => {
    no6tna.perform([hold(0, { crouch: one })], 0.5, facing);
    xiaoPang.perform([hold(0, { crouch: other })], 0.5, opposite(facing));
    const his = handsOf(no6tna, [LIP_END, EMBER].map((end) => placed(no6tna.rig, 'handR', handToCharacter('R', end))));
    const theirs = handsOf(xiaoPang, [placed(xiaoPang.rig, 'handL', handToCharacter('L', STICK_END))]).map((point) => across(point, NEAREST));
    expect(Math.min(...his.flatMap((a) => theirs.map((b) => a.distanceTo(b))))).toBeGreaterThan(0.04);
  });

  describe.each([['where they start', START], ['as near as they get', NEAREST]])('%s', (_, apart) => {
    const kick = (inputs: readonly Input[]) => no6tna.perform(inputs, 1.2, facing, [-1, apart - NEAREST]);
    /** How near his kicking ankle comes to it. His shoe goes on for a hand's breadth and more. */
    const nearest = (inputs: readonly Input[], to: Vector3) => Math.min(...kick(inputs).map(({ joints }) => joints[`foot${side}`].distanceTo(to)));
    const waiting = () => xiaoPang.perform([], 0.01, opposite(facing))[0]!.joints;

    it('kicks him in the head', () => {
      // The middle of his head is a hand's breadth over the joint it turns on.
      expect(nearest([press(0, 'heavy')], across(waiting().head, apart).add(new Vector3(0, 0.1, 0)))).toBeLessThan(0.29);
    });

    it('sweeps his front foot from a crouch', () => {
      expect(nearest([hold(0, { crouch: true }), press(0.3, 'heavy')], across(waiting()[facing === 'left' ? 'footL' : 'footR'], apart))).toBeLessThan(0.23);
    });

    it.each([
      ['high kick', [press(0, 'heavy')]], ['sweep', [hold(0, { crouch: true }), press(0.3, 'heavy')]], ['flying kick', [press(0, 'jump'), press(0.1, 'heavy')]],
    ] as const)('throws no %s through his body', (_, inputs) => {
      const leg = kick(inputs).flatMap(({ joints: { [`shin${side}` as const]: knee, [`foot${side}` as const]: ankle } }) => [knee, knee.clone().lerp(ankle, 0.5), ankle]);
      waiting();
      expect(leastDistance(xiaoPang.rig, leg.map((point) => across(point, apart)), HIS_TRUNK)).toBeGreaterThan(0.05);
    });
  });
});
