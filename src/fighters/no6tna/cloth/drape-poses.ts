import type { Drapes } from '../../../character/cloth/worn-garment';
import { FACINGS, postureFacing, type Facing } from '../../../character/facing';
import { AT_REST, Animator, type Moment } from '../../../character/motion/animator';
import { highestAt } from '../../../character/motion/flight';
import { nowAt } from '../../../character/motion/pace';
import { STRAIGHT_AT_HIM } from '../../../character/motion/reel';
import { atFullReach } from '../../../character/motion/special';
import { midStride } from '../../../character/motion/stroll';
import { freeArmAt } from '../../../character/rig/loose-arms';
import { addPose, type Pose, type Posture } from '../../../character/rig/pose';
import type { Vec3 } from '../../../geometry/sdf';
import { throwing } from '../../throws/at-grips';
import { ANKLES_THROWS } from '../../throws/round-by-the-ankles';
import { BELLY_THROWN } from '../../throws/up-and-belly';
import { MOVES } from '../motion';
import { GETS_UP, OFF_HIS_FEET } from '../motion/moves/falls';
import { LUNGES, LUNGING_KICK } from '../motion/moves/lunging-kick';
import { RISES, RISING_KNEE } from '../motion/moves/rising-knee';
import { FLYING_KICK, HIGH_KICK, JUMP, LAST_LIGHT, LIGHT, LUNGING_KICK as LUNGE_TEMPO, OVER, RISING_KNEE as KNEE_TEMPO, SWEEP } from '../motion/timing';
import { STATURE } from '../stature';
import { MOVES as XIAO_PANGS } from '../../xiao-pang/motion';
import { STATURE as XIAO_PANGS_STATURE } from '../../xiao-pang/stature';

/** The pose garments are stored in. Every drape starts from it, so folds stay where they were as he moves. */
export const BASE_DRAPE = MOVES.guard;

/** How he holds himself partway through each of the things he does. */
function partway<Name extends string>(moments: Record<Name, Partial<Moment>>): Record<Name, Pose> {
  return Object.fromEntries((Object.entries(moments) as [Name, Partial<Moment>][]).map(([name, moment]) => {
    const animator = new Animator(MOVES);
    animator.seek({ ...AT_REST, ...moment });
    return [name, animator.pose()];
  })) as Record<Name, Pose>;
}

const facing = (way: Facing, pose: Pose): Posture => postureFacing(way, 'R', pose, MOVES.guard);

/** Either way round, one builder each: his trunk and legs are quite another shape with the other foot in front. */
const bothWays = <Name extends string>(poses: Record<Name, Pose | ((way: Facing) => Posture)>) => Object.fromEntries<readonly Posture[]>(
  (Object.entries(poses) as [Name, Pose | ((way: Facing) => Posture)][]).flatMap(([name, pose]) => FACINGS.map((way) => [`${name} ${way}`, [typeof pose === 'function' ? pose(way) : facing(way, pose)]])),
) as Drapes<`${Name} ${Facing}`>;

/** Standing about before a match, his hands down, `time` seconds into passing the time. */
const passingTime = (time: number): Pose => addPose(MOVES.guard, MOVES.idle.easy(time));
const ON_BACK_LEG = passingTime(0);

/** So many seconds into the throw he does, his hand on the other man, and into the one that is done to him. */
const throwingHim = (time: number) => (way: Facing): Posture =>
  throwing({ moves: MOVES, guards: 'R', stature: STATURE }, { moves: XIAO_PANGS, guards: 'L', stature: XIAO_PANGS_STATURE }, time, way);
const thrown = (time: number): Pose => XIAO_PANGS.throws.goesDown(XIAO_PANGS.throws.comesNearer).sample(time);

/** So many seconds after a shoulder charge has run into him and sent him flying. */
const runOver = (time: number): Pose => MOVES.reels.aloft.create(-1.5 / STATURE, STRAIGHT_AT_HIM, 0, true).sample(time);

/** One of the two away for a moment, and what the one who waits for him does. */
const { asks, gait, atThePillar, waits } = MOVES.breather;
/** How that is shown, with nothing of the fight left in him. */
const awayFromIt = (pose: Pose) => (way: Facing): Posture => postureFacing(way, 'R', pose, MOVES.guard, 1);

/** Both forearms out in front of him. */
const CLEAR = { wrist: [0.17, 1.1, 0.34], elbow: [0.5, -0.6, -1], back: [0.95, 0, 0.1] } satisfies Record<string, Vec3>;
const across = ([x, y, z]: Vec3): Vec3 => [-x, y, z];
/** The same with his hands clear of his shirt. Down where he has them at the pillar they would take the front of it along on their way there. */
const handsClear = (pose: Pose): Pose => ({
  ...pose, wristL: CLEAR.wrist, elbowL: CLEAR.elbow, knucklesL: [0, 0, 1], backL: CLEAR.back,
  ...freeArmAt(pose, { shoulder: pose.shoulderL, wrist: across(CLEAR.wrist), elbow: across(CLEAR.elbow), back: across(CLEAR.back) }),
});

/** Partway through his lunging kick. */
const lunging = (drawn: number): Pose => atFullReach(LUNGING_KICK, LUNGE_TEMPO, drawn);
const KNEE_UP = atFullReach(RISING_KNEE, KNEE_TEMPO, RISES.top);

const DOWN: Partial<Moment> = { legs: 'crouch', legsTime: 0 };
const ALOFT: Partial<Moment> = { legs: 'jump', legsTime: highestAt(JUMP) };
/** Partway through his kicks, by when each moment was drawn, so that how fast they go now makes no difference. */
const highKick = (drawn: number): Partial<Moment> => ({ hands: 'heavy', handsTime: nowAt(HIGH_KICK.pace, drawn) });
const sweep = (drawn: number): Partial<Moment> => ({ ...DOWN, hands: 'heavy', handsTime: nowAt(SWEEP.pace, drawn) });
/** So many seconds after a sweep has landed, so that how long he winds up for it makes no difference either. */
const afterSweep = (seconds: number): Partial<Moment> => ({ ...DOWN, hands: 'heavy', handsTime: SWEEP.lands + seconds });
/** With a drag of smoke behind it, his leg goes round past him before he has it back, and a sweep turns him further still. */
const CHARGED = { hands: 'heavy', charged: true } satisfies Partial<Moment>;
const KICKED_PAST: Partial<Moment> = { ...CHARGED, handsTime: 0.34 };
/** So many seconds after a sweep has him flat on his back. */
const floored = (seconds: number): Partial<Moment> => ({ reel: { name: 'sweep', time: OFF_HIS_FEET.down + seconds } });
/** From when he is swept off his feet until he is over them again. */
const ON_HIS_BACK = {
  falling: { reel: { name: 'sweep', time: 0.22 } },
  lying: floored(0.07),
  rockingBack: floored(0.36),
  sitting: floored(GETS_UP.sits),
  /** One knee going down: the shirt that lay in his lap falls straight again. */
  comingUp: floored(0.61),
  squatting: floored(GETS_UP.squats),
} satisfies Record<string, Partial<Moment>>;

/** Smoking once he has won. */
const AT_EASE: Partial<Moment> = { legs: 'won', legsTime: 2.2 };
const LONG_HIT: Partial<Moment> = { legs: 'won', legsTime: 1.6 };
const BLOWING_OUT: Partial<Moment> = { legs: 'won', legsTime: 2.9 };
const OVER_HIM: Partial<Moment> = { legs: 'over', legsTime: highestAt(OVER) };
/** Knocked out: down on his seat, down on one knee, and lying there, by what put him there. */
const OUT_COLD = {
  seated: { reel: { name: 'knockout-high', time: 0.57 } },
  outCold: { reel: { name: 'knockout-high', time: 2 } },
  onHisKnee: { reel: { name: 'knockout-body', time: 0.48 } },
  onHisSide: { reel: { name: 'knockout-body', time: 2 } },
  sweptAway: { reel: { name: 'knockout-low', time: 2 } },
  shotDown: { reel: { name: 'knockout-aloft', time: 2 } },
} satisfies Record<string, Partial<Moment>>;

/** What each garment is draped in besides `BASE_DRAPE`. In between, cloth blends towards whichever the body is nearest. */
export const SHIRT_DRAPES = {
  ...bothWays({
    ...partway({
      punching: { hands: 'light', handsTime: LIGHT.lands },
      punchingHisBody: { hands: 'light', handsTime: LIGHT.lands, turn: 1 },
      hooking: { hands: 'light', handsTime: LAST_LIGHT.lands, turn: 2 },
      chambered: highKick(0.325),
      kicking: highKick(0.42),
      folding: highKick(0.505),
      down: DOWN,
      punchingLow: { ...DOWN, hands: 'light', handsTime: LIGHT.lands },
      kickedPast: KICKED_PAST,
      sweeping: sweep(0.41),
      sweptRound: { ...afterSweep(0.15), charged: true },
      backFromSweep: afterSweep(0.3),
      backFromRound: { ...afterSweep(0.3), charged: true },
      aloft: ALOFT,
      punchingAloft: { ...ALOFT, hands: 'light', handsTime: LIGHT.lands },
      kickingAloft: { ...ALOFT, hands: 'heavy', handsTime: FLYING_KICK.lands + 0.02 },
      landing: { legs: 'jump', legsTime: JUMP.touches + 0.07 },
      drawing: { hands: 'trick', handsTime: 0.4 },
      shut: { legs: 'shut' },
      shutLow: { legs: 'shut-low' },
      curled: OVER_HIM,
      atEase: AT_EASE,
      longHit: LONG_HIT,
      blowingOut: BLOWING_OUT,
      flexing: { legs: 'enters', legsTime: 1 },
      forAir: { legs: 'lost', legsTime: 1.2 },
      spent: { legs: 'lost', legsTime: 1.75 },
      thrownBack: { reel: { name: 'head-heavy', time: 0.125 } },
      foldedOver: { reel: { name: 'body-heavy', time: 0.18 } },
      thrownBackLow: { ...DOWN, reel: { name: 'head-heavy', time: 0.24 } },
      foldedOverLow: { ...DOWN, reel: { name: 'body-heavy', time: 0.32 } },
      ...ON_HIS_BACK,
      ...OUT_COLD,
    }),
    /** His hand on its way to the other man, who isn't there. */
    reachingForHim: MOVES.throws.reaches,
    sweepingHim: throwingHim(ANKLES_THROWS.sweeps),
    takingHisAnkles: throwingHim(ANKLES_THROWS.takes),
    swingingHim: throwingHim(ANKLES_THROWS.swings),
    dizzy: throwingHim(ANKLES_THROWS.reels),
    lurching: throwingHim(ANKLES_THROWS.lurches),
    hurledUp: thrown(BELLY_THROWN.hangs),
    droppingBack: thrown(BELLY_THROWN.drops),
    onHisBelly: thrown(BELLY_THROWN.folds),
    flyingOff: thrown(BELLY_THROWN.flies),
    rammed: runOver(0.05),
    flungBack: runOver(0.25),
    handUp: awayFromIt(asks.sample(0.7)),
    running: awayFromIt(midStride(gait, 'L')),
    runningOn: awayFromIt(midStride(gait, 'R')),
    bothHandsDown: awayFromIt(handsClear(atThePillar.does.sample(0.5))),
    leaningBack: awayFromIt(handsClear(atThePillar.does.sample(2.7))),
    onHisWatch: awayFromIt(waits.sample(1.1)),
    kneeUp: KNEE_UP,
    lunging: lunging(LUNGES.hits),
    onBackLeg: ON_BACK_LEG,
    pulling: passingTime(6.6),
    headBack: passingTime(8.3),
  }),
  turned: [facing('right', MOVES.guard)],
};

export const SHORTS_DRAPES = {
  ...bothWays({
    ...partway({
      trailing: highKick(0.2),
      chambered: highKick(0.325),
      snapping: highKick(0.36),
      kicking: highKick(0.42),
      folding: highKick(0.505),
      kickedPast: KICKED_PAST,
      backFromPast: { ...CHARGED, handsTime: 0.42 },
      stridingForward: { legs: 'walk-forward', legsTime: 0.13 },
      stridingBack: { legs: 'walk-back', legsTime: 0.12 },
      down: DOWN,
      reachingOut: sweep(0.29),
      sweeping: sweep(0.39),
      sweptPast: sweep(0.52),
      aloft: ALOFT,
      snappingAloft: { ...ALOFT, hands: 'heavy', handsTime: 0.12 },
      kickingAloft: { ...ALOFT, hands: 'heavy', handsTime: FLYING_KICK.lands + 0.02 },
      foldingAloft: { ...ALOFT, hands: 'heavy', handsTime: FLYING_KICK.leaves + 0.06 },
      comingDown: { legs: 'jump', legsTime: JUMP.touches - 0.06, hands: 'heavy', handsTime: FLYING_KICK.leaves },
      curled: OVER_HIM,
      atEase: AT_EASE,
      longHit: LONG_HIT,
      thrownBack: { reel: { name: 'head-heavy', time: 0.14 } },
      foldedOver: { reel: { name: 'body-heavy', time: 0.18 } },
      thrownBackLow: { ...DOWN, reel: { name: 'head-heavy', time: 0.24 } },
      buckling: { reel: { name: 'knockout-body', time: 0.38 } },
      ...ON_HIS_BACK,
      ...OUT_COLD,
    }),
    takingHisAnkles: throwingHim(ANKLES_THROWS.takes),
    swingingHim: throwingHim(ANKLES_THROWS.swings),
    lurching: throwingHim(ANKLES_THROWS.lurches),
    onHisBelly: thrown(BELLY_THROWN.folds),
    flyingOff: thrown(BELLY_THROWN.flies),
    kneeUp: KNEE_UP,
    chamberedLow: lunging(LUNGES.chambers),
    lunging: lunging(LUNGES.hits),
    onBackLeg: ON_BACK_LEG,
    onFrontLeg: passingTime(1.4),
  }),
  turned: [facing('right', MOVES.guard)],
};
