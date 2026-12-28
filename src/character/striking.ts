import { Vector3 } from 'three';
import type { Limb } from '../fight/presence';
import type { Vec3 } from '../geometry/sdf';
import { blend } from '../geometry/vec';
import type { BodyPart } from './body/body-part';
import { LEADING_FOOT, postureFacing, type Facing } from './facing';
import { AT_REST, Animator, type Moment } from './motion/animator';
import type { Act, Stance } from './motion/act';
import type { Underway } from './motion/hands';
import type { MoveSet } from './motion/move-set';
import type { Blow } from './motion/range';
import { strikeWindow, type StrikeCourse } from './motion/strike-window';
import type { Rig } from './rig/rig';
import { BIND_JOINTS, type BoneName, type Finger, type Side } from './rig/skeleton';

const STANCES = ['standing', 'low', 'airborne'] as const satisfies readonly Stance[];

type Courses = Record<Stance, StrikeCourse>;

/** What he strikes with one way, and when. */
export interface Blows {
  /** In the bind pose. The last one ends in what goes ahead of the rest. */
  parts: readonly BodyPart[];
  /** All of the arm or leg that goes in behind that, from his elbow or his knee on. */
  limb: readonly BodyPart[];
  /** One after another in his combination. */
  when: readonly Courses[];
  /** With a drag of smoke behind it, if that makes another blow of it. */
  charged?: Courses;
}

/** When a blow that far into his combination is on its way. */
export const courseOf = (blows: Blows, { turn, stance, charged }: Pick<Underway, 'turn' | 'stance' | 'charged'>): StrikeCourse => (
  (charged && blows.charged) || blows.when[turn % blows.when.length]!
)[stance];

/** How thick a fist is round the line from the wrist to its front and round its knuckles, and a shoe round its sole, in metres. No more than they have: he is held where a blow lands, for everyone to see that it touches. */
const FIST = 0.018;
const KNUCKLES = 0.014;
const SHOE = 0.05;
/** How high the middle of its front is, in the bind pose. */
const MID_SHOE = 0.045;
/** How thick a knee is, in metres, and how much of the thigh and the shin goes in with it. */
const KNEE = { thick: 0.062, goes: 0.3 };

/** How long he has been in the air when he strikes from there, in seconds: he is on his way up. */
const ALOFT_FOR = 0.1;

/** How his legs hold him as he throws it, `time` seconds after he does. */
const HELD: Record<Stance, (time: number) => Partial<Moment>> = {
  standing: () => ({ legs: 'stand' }),
  low: () => ({ legs: 'crouch' }),
  airborne: (time) => ({ legs: 'jump', legsTime: ALOFT_FOR + time }),
};

/**
 * Works out from his moves what each of his blows lands with and when it is on its way, when he faces one way. That takes a
 * while, so it stops after each one for whoever has something better to do. The rig is left in one of them.
 */
export function* blowsFacing(facing: Facing, rig: Rig, moves: MoveSet, body: readonly BodyPart[]): Generator<void, Record<Blow, Blows>> {
  const animator = new Animator(moves);
  const take = (moment: Moment) => {
    animator.seek(moment);
    rig.apply(postureFacing(facing, rig.guards, animator.pose(), moves.guard));
  };
  // His fist is as big as it is in his guard, even if he has just opened it for something.
  take(AT_REST);
  function* blows(force: Blow): Generator<void, Blows> {
    const [striking, kicking] = [rig.guards === 'L' ? 'R' : 'L', LEADING_FOOT[facing] === 'L' ? 'R' : 'L'] as const;
    const punches = moves.strikesWith[force] === 'fist';
    const parts = punches ? fist(rig, striking) : legOf(body, kicking);
    const limb = punches ? [...body.filter(({ bone }) => bone === `forearm${striking}` || bone === `wristTwist${striking}`), ...parts] : parts;
    const { bone, to } = parts.at(-1)!;
    const reachIn = (which: Pick<Moment, 'turn' | 'charged'>, stance: Stance) => (time: number) => {
      take({ ...AT_REST, ...HELD[stance](time), hands: force, handsTime: time, ...which });
      return stretch(new Vector3(...to).applyMatrix4(rig.carriedBy(bone)), new Vector3().setFromMatrixPosition(rig.placement('hips')));
    };
    // Once he has landed, a strike from the air is over.
    const lasts = (act: Act, stance: Stance) => Math.min(act[stance].spentBy ?? act[stance].duration, stance === 'airborne' ? moves.jump.lands - ALOFT_FOR : Infinity);
    function* coursesOf(act: Act, which: Pick<Moment, 'turn' | 'charged'>): Generator<void, Courses> {
      const courses: Partial<Courses> = {};
      for (const stance of STANCES) {
        const course = strikeWindow(reachIn(which, stance), lasts(act, stance));
        // One that comes down on him goes on doing so after it is as far out as it gets.
        const until = act[stance].spentBy ?? course.until;
        courses[stance] = { ...course, until, recovers: act[stance].duration - (act[stance].lands ?? until) };
        yield;
      }
      return courses as Courses;
    }
    const when: Courses[] = [];
    for (const [turn, act] of moves.acts[force].entries()) when.push(yield* coursesOf(act, { turn }));
    return { parts, limb, when, ...(force === 'heavy' && { charged: yield* coursesOf(moves.charged, { charged: true }) }) };
  }
  return { light: yield* blows('light'), heavy: yield* blows('heavy') };
}

/** How far out he has it: ahead of him, or as far to a side, as a sweep is still on its way there. Behind him it is less than nothing. */
function stretch(at: Vector3, hips: Vector3): number {
  const ahead = at.z - hips.z;
  return ahead < 0 ? ahead : hips.z + Math.hypot(at.x - hips.x, ahead);
}

/** Along his knuckles, and from his wrist to the front of his fingers. */
function fist(rig: Rig, side: Side): BodyPart[] {
  const hand = `hand${side}` as const;
  const knuckle = (finger: Finger): Vec3 => {
    const bone: BoneName = `${finger}2${side}`;
    return new Vector3().setFromMatrixPosition(rig.placement(bone)).applyMatrix4(rig.carriedBy(hand).invert()).toArray();
  };
  return [
    { bone: hand, from: knuckle('index'), to: knuckle('little'), fromRadius: KNUCKLES, toRadius: KNUCKLES },
    { bone: hand, from: BIND_JOINTS[hand], to: knuckle('middle'), fromRadius: FIST, toRadius: FIST },
  ];
}

export const across = (side: Side): Side => (side === 'L' ? 'R' : 'L');

/** What he throws one of the blows only he has with, facing that way: the parts that can land, and all of what goes in behind them. The leg is the one behind him, and the shoulder that of the hand he doesn't guard with. */
export function limbOf(limb: Limb, body: readonly BodyPart[], facing: Facing, guards: Side): Pick<Blows, 'parts' | 'limb'> {
  const [back, free] = [across(LEADING_FOOT[facing]), across(guards)];
  const parts = limb === 'knee' ? kneeOf(back) : limb === 'shoulder' ? body.filter(({ bone }) => bone === `clavicle${free}` || bone === `upperArm${free}`) : legOf(body, back);
  return { parts, limb: parts };
}

/** The front of his knee and what is next to it of his thigh and his shin, on one side. */
function kneeOf(side: Side): BodyPart[] {
  const [hip, knee, ankle] = [BIND_JOINTS[`thigh${side}`], BIND_JOINTS[`shin${side}`], BIND_JOINTS[`foot${side}`]];
  return [
    { bone: `shin${side}`, from: blend(knee, ankle, KNEE.goes), to: knee, fromRadius: KNEE.thick, toRadius: KNEE.thick },
    { bone: `thigh${side}`, from: blend(knee, hip, KNEE.goes), to: knee, fromRadius: KNEE.thick, toRadius: KNEE.thick },
  ];
}

/** His shin, and his shoe, on one side. */
export function legOf(body: readonly BodyPart[], side: Side): BodyPart[] {
  const [x, , z] = BIND_JOINTS[`toes${side}`];
  return [
    ...body.filter(({ bone }) => bone === `shin${side}`),
    { bone: `foot${side}`, from: BIND_JOINTS[`foot${side}`], to: [x, MID_SHOE, z], fromRadius: SHOE, toRadius: SHOE },
  ];
}
