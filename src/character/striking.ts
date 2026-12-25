import { Vector3 } from 'three';
import type { Force } from '../fight/presence';
import type { BodyPart } from './body/body-part';
import { LEADING_FOOT, postureFacing, type Facing } from './facing';
import { AT_REST, Animator, type Moment } from './motion/animator';
import type { Stance } from './motion/act';
import type { MoveSet } from './motion/move-set';
import { strikeWindow, type StrikeWindow } from './motion/strike-window';
import type { Rig } from './rig/rig';
import { BIND_JOINTS, type BoneName, type Side } from './rig/skeleton';

const FORCES = ['light', 'heavy'] as const satisfies readonly Force[];
const STANCES = ['standing', 'low', 'airborne'] as const satisfies readonly Stance[];

/** What he strikes with one way, and when. */
export interface Blows {
  /** In the bind pose. The last one ends in what goes ahead of the rest. */
  parts: readonly BodyPart[];
  when: Record<Stance, StrikeWindow>;
}

/** How thick a fist is round the line from the wrist to its front, and a shoe round its sole, in metres. */
const FIST = 0.03;
const SHOE = 0.045;
/** Where the tip of a shoe is, in the bind pose. */
const TIP = { y: 0.045, z: 0.125 };

/** How his legs hold him as he throws it, `time` seconds after he does. In the air he does it on his way up. */
const HELD: Record<Stance, (time: number) => Partial<Moment>> = {
  standing: () => ({ legs: 'stand' }),
  low: () => ({ legs: 'crouch' }),
  airborne: (time) => ({ legs: 'jump', legsTime: 0.1 + time }),
};

/** Works out from his moves what each of his blows lands with and when it is on its way, when he faces one way. The rig is left in one of them. */
export function blowsFacing(facing: Facing, rig: Rig, moves: MoveSet, body: readonly BodyPart[]): Record<Force, Blows> {
  const animator = new Animator(moves);
  const blows = (force: Force): Blows => {
    const parts = moves.strikesWith[force] === 'fist' ? fist(rig, rig.guards === 'L' ? 'R' : 'L') : leg(body, LEADING_FOOT[facing] === 'L' ? 'R' : 'L');
    const { bone, to } = parts.at(-1)!;
    const reachIn = (stance: Stance) => (time: number) => {
      animator.seek({ ...AT_REST, ...HELD[stance](time), hands: force, handsTime: time });
      rig.apply(postureFacing(facing, rig.guards, animator.pose(), moves.guard));
      return stretch(new Vector3(...to).applyMatrix4(rig.carriedBy(bone)), new Vector3().setFromMatrixPosition(rig.placement('hips')));
    };
    return { parts, when: Object.fromEntries(STANCES.map((stance) => [stance, strikeWindow(reachIn(stance), moves.acts[force][stance].duration)])) as Record<Stance, StrikeWindow> };
  };
  return Object.fromEntries(FORCES.map((force) => [force, blows(force)])) as Record<Force, Blows>;
}

/** How far out he has it: ahead of him, or as far to a side, as a sweep is still on its way there. Behind him it is less than nothing. */
function stretch(at: Vector3, hips: Vector3): number {
  const ahead = at.z - hips.z;
  return ahead < 0 ? ahead : hips.z + Math.hypot(at.x - hips.x, ahead);
}

/** From his wrist to the front of his fingers. */
function fist(rig: Rig, side: Side): BodyPart[] {
  const front: BoneName = `middle2${side}`;
  const knuckles = new Vector3().setFromMatrixPosition(rig.placement(front)).applyMatrix4(rig.carriedBy(front).invert());
  return [{ bone: `hand${side}`, from: BIND_JOINTS[`hand${side}`], to: knuckles.toArray(), fromRadius: FIST, toRadius: FIST }];
}

/** His shin, and his shoe down to its tip. */
function leg(body: readonly BodyPart[], side: Side): BodyPart[] {
  const [ankle, ball] = [BIND_JOINTS[`foot${side}`], BIND_JOINTS[`toes${side}`]];
  return [
    ...body.filter(({ bone }) => bone === `shin${side}`),
    { bone: `foot${side}`, from: ankle, to: ball, fromRadius: SHOE, toRadius: SHOE },
    { bone: `toes${side}`, from: ball, to: [ball[0], TIP.y, TIP.z], fromRadius: SHOE, toRadius: SHOE },
  ];
}
