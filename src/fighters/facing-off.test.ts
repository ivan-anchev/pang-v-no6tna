import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FACINGS, opposite } from '../character/facing';
import { handToCharacter } from '../character/hands/placement';
import { FINGERS, SIDES, type BoneName } from '../character/rig/skeleton';
import { RANGE, type Range } from '../character/motion/range';
import { leastDistance, placed } from '../character/testing/clearance';
import { hold, press, type Input, type Performer } from '../character/testing/performance';
import { across } from '../character/testing/range';
import { EMBER, LIP_END } from './no6tna/props/joint';
import { BODY as XIAO_PANGS_BODY } from './xiao-pang/body/build';
import { NEAREST, NO6TNA, XIAO_PANG } from './testing/opponents';
import { STICK_END } from './xiao-pang/props/iqos';

const [no6tna, xiaoPang] = [NO6TNA.performer, XIAO_PANG.performer];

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

  describe.each([['from as far off as it reaches', ({ onTheSpot, steps }: Range) => onTheSpot + steps, 0.29], ['as near as they get', () => NEAREST, 0.23]] as const)('%s', (_, distance, toHisAnkle) => {
    const kick = (inputs: readonly Input[], apart: number) => no6tna.perform(inputs, 1.2, facing, [-1, apart - NEAREST]);
    /** How near his kicking ankle comes to it. His shoe goes on for a hand's breadth and more. */
    const nearest = (inputs: readonly Input[], to: Vector3, apart: number) => Math.min(...kick(inputs, apart).map(({ joints }) => joints[`foot${side}`].distanceTo(to)));
    const waiting = () => xiaoPang.perform([], 0.01, opposite(facing))[0]!.joints;

    it('kicks him in the head', () => {
      const apart = distance(RANGE.heavy.standing);
      // The middle of his head is a hand's breadth over the joint it turns on.
      expect(nearest([press(0, 'heavy')], across(waiting().head, apart).add(new Vector3(0, 0.1, 0)), apart)).toBeLessThan(0.29);
    });

    it('sweeps his front foot from a crouch', () => {
      const apart = distance(RANGE.heavy.low);
      expect(nearest([hold(0, { crouch: true }), press(0.3, 'heavy')], across(waiting()[facing === 'left' ? 'footL' : 'footR'], apart), apart)).toBeLessThan(toHisAnkle);
    });

    it.each([
      ['high kick', 'standing', [press(0, 'heavy')]], ['sweep', 'low', [hold(0, { crouch: true }), press(0.3, 'heavy')]], ['flying kick', 'airborne', [press(0, 'jump'), press(0.1, 'heavy')]],
    ] as const)('throws no %s through his body', (_, stance, inputs) => {
      const apart = distance(RANGE.heavy[stance]);
      const leg = kick(inputs, apart).flatMap(({ joints: { [`shin${side}` as const]: knee, [`foot${side}` as const]: ankle } }) => [knee, knee.clone().lerp(ankle, 0.5), ankle]);
      waiting();
      expect(leastDistance(xiaoPang.rig, leg.map((point) => across(point, apart)), HIS_TRUNK)).toBeGreaterThan(0.05);
    });
  });
});
