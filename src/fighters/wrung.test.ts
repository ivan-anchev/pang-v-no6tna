import { MathUtils, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FACINGS, postureFacing } from '../character/facing';
import type { MoveSet } from '../character/motion/move-set';
import { asWritten, type Posture } from '../character/rig/pose';
import type { Side } from '../character/rig/skeleton';
import { MOVES as NO6TNAS } from './no6tna/motion';
import { STATURE as NO6TNAS_STATURE } from './no6tna/stature';
import { MOVES as XIAO_PANGS } from './xiao-pang/motion';
import { createCharacterRig } from './xiao-pang/rig';
import { STATURE as XIAO_PANGS_STATURE } from './xiao-pang/stature';
import { throwing } from './throws/at-grips';

/** How far a shoulder blade may be turned, in degrees: nowhere else in the game is it more than 47. */
const BLADE = 48;
/** How far an upper arm may be turned about itself from his guard, in degrees. Any further and a sleeve is wrung round it, and tears as it is draped. */
const TURNS = { least: -80, most: 105 };
/** How far an elbow may be bent, in degrees from straight: nowhere else is it more than 141, and past that the sleeve is crushed in the crook of it. */
const BEND = 141;
/** How fast a palm may be turned over, in degrees a second. */
const PALM = 700;
/** He is looked at this often, in seconds. */
const LOOKS = 1 / 60;

const XIAO_PANG = { moves: XIAO_PANGS, guards: 'L', stature: XIAO_PANGS_STATURE } as const;
const NO6TNA = { moves: NO6TNAS, guards: 'R', stature: NO6TNAS_STATURE } as const;

const rig = createCharacterRig();
const jointsOf = (posture: Posture, side: Side) => {
  rig.apply(posture);
  const [shoulder, elbow, wrist] = ([`upperArm${side}`, `forearm${side}`, `hand${side}`] as const).map((bone) => new Vector3().setFromMatrixPosition(rig.placement(bone))) as [Vector3, Vector3, Vector3];
  return {
    blade: rig.bones[`clavicle${side}`].quaternion.clone(),
    arm: rig.bones[`upperArm${side}`].quaternion.clone(),
    bend: MathUtils.radToDeg(elbow.clone().sub(shoulder).angleTo(wrist.sub(elbow))),
  };
};

const angleOf = ({ w }: Quaternion) => MathUtils.radToDeg(2 * Math.acos(Math.min(1, Math.abs(w))));

/** How far an arm has turned about itself on the way from `guard`, whichever way is shorter. */
function turnedAboutItself(arm: Quaternion, guard: Quaternion, side: Side): number {
  const { x, y, z, w } = guard.clone().invert().multiply(arm);
  const about = new Vector3(x, y, z).dot(rig.bones[`forearm${side}`].position.clone().normalize());
  return MathUtils.radToDeg(2 * Math.atan2(about * Math.sign(w), Math.abs(w)));
}

const guardOf = ({ guard }: MoveSet, side: Side) => jointsOf(asWritten(guard), side).arm;

/** Every moment up to `until` an arm of his is out of its socket at, or wrung or crushed, with how far. */
function wrung(moves: MoveSet, side: Side, until: number, postureAt: (time: number) => Posture): string[] {
  const guard = guardOf(moves, side);
  const wrong: string[] = [];
  for (let time = 0; time <= until; time += LOOKS) {
    const { blade, arm, bend } = jointsOf(postureAt(time), side);
    const [raised, turned] = [angleOf(blade), turnedAboutItself(arm, guard, side)];
    if (raised > BLADE || turned < TURNS.least || turned > TURNS.most || bend > BEND) wrong.push(`${time.toFixed(2)} s: blade ${raised.toFixed(0)}, arm ${turned.toFixed(0)}, elbow ${bend.toFixed(0)}`);
  }
  return wrong;
}

describe.each([['Xiao Pang', XIAO_PANG, NO6TNA], ['No6tna', NO6TNA, XIAO_PANG]] as const)('%s, as he throws the other man', (_, thrower, thrown) => {
  describe.each(FACINGS)('facing %s', (facing) => {
    // As his poses are written, which is for a man who guards with his left.
    it.each([['holds him', 'R'], ['keeps guard', 'L']] as const)('has the arm that %s in its socket', (_, side) => {
      expect(wrung(thrower.moves, side, thrower.moves.throws.floor, (time) => throwing(thrower, thrown, time, facing))).toEqual([]);
    });
  });
});

const SPECIALS = [XIAO_PANG, NO6TNA].flatMap((man) => Object.values(man.moves.specials).map((special) => [special.called, man, special] as const));

describe.each(SPECIALS)('%s', (_, { moves, guards }, { act }) => {
  const { create, reach } = act.footwork!.standing!;
  describe.each(FACINGS)('facing %s', (facing) => {
    describe.each([['where he stands', 0], ['as far as he goes', reach.free]] as const)('%s', (_, distance) => {
      it.each([['free', 'R'], ['guard', 'L']] as const)('has his %s arm in its socket', (_, side) => {
        const move = create(distance);
        expect(wrung(moves, side, move.duration, (time) => postureFacing(facing, guards, move.sample(time), moves.guard))).toEqual([]);
      });
    });
  });
});

describe.each([['Xiao Pang', NO6TNA], ['No6tna', XIAO_PANG]] as const)('%s, as he is thrown', (_, { moves: { throws } }) => {
  it('has a hand that never flips over', () => {
    const palmAt = (time: number) => {
      rig.apply(asWritten(throws.goesDown(0).sample(time)));
      return rig.bones.wristTwistR.quaternion.clone();
    };
    const wrong: string[] = [];
    for (let time = LOOKS; time <= throws.floor; time += LOOKS) {
      const speed = MathUtils.radToDeg(palmAt(time - LOOKS).angleTo(palmAt(time))) / LOOKS;
      if (speed > PALM) wrong.push(`${time.toFixed(2)} s: ${speed.toFixed(0)}`);
    }
    expect(wrong).toEqual([]);
  });
});
