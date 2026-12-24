import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { LEADING_FOOT, type Facing } from '../../../character/facing';
import { handToCharacter } from '../../../character/hands/placement';
import { AT_REST, Animator, type Moment } from '../../../character/motion/animator';
import type { Vec3 } from '../../../geometry/sdf';
import { switchFeet } from '../../../character/rig/switched';
import { leastDistance, placed, type Part } from '../../../character/testing/clearance';
import { MOVES } from '../../xiao-pang/motion';
import { BODY } from '../body/build';
import { standingBody } from '../body/standing';
import { HEAD_SPACE } from '../head-seat';
import { carry } from '../motion/carriage';
import { createCharacterRig } from '../rig';
import { EMBER, alongJoint } from './joint';

const { hands } = standingBody();
const rig = createCharacterRig(hands);
const HEAD: Part = { bone: 'head', from: HEAD_SPACE.toCharacter([0, -3, 1]), to: HEAD_SPACE.toCharacter([0, 5, -1]), fromRadius: 0.085, toRadius: 0.095 };
/** All of him but the arm that holds it. */
const OBSTACLES: readonly Part[] = [...BODY.filter(({ bone }) => /^(spine|belly|paunch|chest|breast|thigh|(upperArm|forearm|wristTwist|hand)L)/.test(bone)), HEAD];

function pose(moment: Partial<Moment>, facing: Facing): void {
  const animator = new Animator(MOVES);
  animator.seek({ ...AT_REST, ...moment });
  const now = carry(animator.pose());
  rig.apply(LEADING_FOOT[facing] === rig.guards ? now : switchFeet(now, carry(MOVES.guard)), now);
}

const inHand = (point: Vec3) => placed(rig, 'handR', handToCharacter('R', point));

/** Every twentieth of a second of what he does with his arms, standing, down and in the air. */
const MOMENTS: Partial<Moment>[] = [
  {}, { legs: 'crouch', legsTime: 1 },
  ...(['light', 'heavy', 'trick'] as const).flatMap((act) => (['stand', 'crouch', 'jump'] as const).flatMap((legs) => (
    Array.from({ length: 14 }, (_, i) => ({ hands: act, handsTime: i / 20, legs, legsTime: legs === 'jump' ? i / 20 : 1 }))
  ))),
  ...(['walk-forward', 'walk-back', 'leap'] as const).flatMap((legs) => Array.from({ length: 14 }, (_, i) => ({ legs, legsTime: i / 20 }))),
];

describe('the joint', () => {
  it('is pinched between the tips of his thumb and his index finger, and by nothing else', () => {
    const middle = new Vector3(...handToCharacter('R', alongJoint(0)));
    const from = (finger: 'thumb' | 'index' | 'middle' | 'ring' | 'little') => new Vector3(...hands.fingers.R[finger][3]).distanceTo(middle);
    for (const finger of ['thumb', 'index'] as const) expect(from(finger)).toBeLessThan(0.018);
    for (const finger of ['middle', 'ring', 'little'] as const) expect(from(finger)).toBeGreaterThan(0.035);
  });

  it.each(['left', 'right'] as const)('never goes into him when he faces %s, and its ember never touches him', (facing) => {
    for (const moment of MOMENTS) {
      pose(moment, facing);
      const what = JSON.stringify(moment);
      expect(leastDistance(rig, [-2.4, -1, 1, 3].map((along) => inHand(alongJoint(along))), OBSTACLES), what).toBeGreaterThan(0.004);
      expect(leastDistance(rig, [inHand(EMBER)], OBSTACLES), what).toBeGreaterThan(0.03);
    }
  });
});
