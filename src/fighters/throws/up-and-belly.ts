import type { Vec3 } from '../../geometry/sdf';
import { add, blend } from '../../geometry/vec';
import { flungLegs, type FlungLeg } from '../../character/motion/fall';
import type { Reeling } from '../../character/motion/reel';
import type { Throw } from '../../character/motion/throw';
import { courseThrough, createRecoil, type Key, type Move } from '../../character/motion/track';
import type { PartialPose, Pose } from '../../character/rig/pose';
import type { Side } from '../../character/rig/skeleton';
import { GUARD as NO6TNAS } from '../no6tna/motion/guard';
import { GETS_UP, LIES_FOR, RISES_AFTER, downFrom, handAsHeFalls, liesAndRollsUp } from '../no6tna/motion/moves/falls';
import { STATURE as NO6TNAS_STATURE } from '../no6tna/stature';
import { GUARD } from '../xiao-pang/motion/guard';
import { DRAWING } from '../xiao-pang/motion/moves/smoke';
import { STATURE } from '../xiao-pang/stature';
import { across, arc, curve, flinging, gone, hangingFrom, mixing, scrapes, sentOff, stuck, type Sent } from './course';

/*
 * Xiao Pang throws No6tna: he hurls him straight up out of the picture with one hand, has a calm draw of his IQOS while that one is
 * gone, and meets him with his belly as he drops back in. No6tna flies off flat, bounces once and slides.
 */

/** How much sooner he who throws can do something again than the man on the floor, in seconds. */
const AHEAD = 0.3;
/** When he is down in his knees, when he lets go, when that one is back and stuck to his belly for a moment, when he hits the floor, how long after that he has bounced, and how long he slides then, in seconds. */
const SUNK = 0.17;
const LETS_GO = 0.36;
const MEETS = 1.42;
const STICKS = 0.1;
const FLOOR = 1.88;
const BOUNCES = 0.2;
const RESTS = FLOOR + BOUNCES;
const SLIDES = 0.5;
const STEPPED_BACK = RESTS + RISES_AFTER - AHEAD;

/** From when on he can be heard to come down, before he is back in the picture, in seconds. */
const COMES_BACK = MEETS - 0.32;

/** When he who throws, and he who is thrown, is bent another way than anywhere else, for their clothes, in seconds. */
export const BELLY_THROWS = { sinks: SUNK, hurls: LETS_GO - 0.02, looksUp: 0.7, windsUp: MEETS - 0.13, meets: MEETS + STICKS, tugs: 1.88 + STICKS };
export const BELLY_THROWN = { hangs: LETS_GO - 0.02, drops: MEETS - 0.1, folds: MEETS + STICKS, flies: 1.72 };

const TWO = { apart: 0.95, thrower: STATURE, thrown: NO6TNAS_STATURE };
/** How much thicker than usual it is what he blows out: it has to be seen against the sky before the other man is back. */
const PUFFS = 18;
const clock = stuck(MEETS, STICKS);

/** He leans in with his free arm out for the shirt. */
const REACHES: Pose = { ...GUARD, hips: [0, 0.93, 0.03], hipsTurn: [0.04, -0.2, 0], torsoTurn: [-0.059, 0.529, -0.332], shoulderR: [-0.261, 0.451, 0], upperArmR: [2.183, -0.681, 0.5], forearmR: [0.6, 0, 0], face: [0.6, 0, 0], neckTurn: [0.16, 0.24, 0], wristL: [0.373, 1.375, 0.56], elbowL: [2.751, -2.112, 0.122] };

/** His free arm down by his side with nothing to do. */
const AT_HIS_SIDE = { shoulderR: [0, 0, 0], upperArmR: [0.35, -1.25, 0], forearmR: [0.35, 0.5, 0], handR: [0, 0, 0], openR: [0.45, 0, 0] } satisfies PartialPose;
/** The IQOS at his lips and his chin up, to see over his sunglasses where that one has got to. */
const LOOKS_UP: Pose = { ...DRAWING, ...AT_HIS_SIDE, hips: [-0.02, 0.965, 0.01], hipsTurn: [-0.06, -0.22, -0.04], torsoTurn: [-0.02, 0, 0.05], neckTurn: [-0.14, 0.06, 0], headTurn: [-0.3, 0.06, 0.05], knees: [0.7, 0, 0], face: [-0.1, 0.35, 0] };

const THROWS: readonly Key[] = [
  // Down into his knees, that one with him.
  { time: SUNK, pose: { hips: [0.0, 0.66, 0.02], hipsTurn: [0.36, -0.5, 0], torsoTurn: [0.36, -0.1, 0.06], neckTurn: [-0.1, 0.3, 0], headTurn: [-0.3, 0.2, 0], shoulderR: [-0.05, 0.1, 0], upperArmR: [1.5, -0.6, 0.3], forearmR: [0.5, 0, 0], wristL: [0.46, 0.92, -0.02], elbowL: [1.8, -0.6, -2.3], knucklesL: [0.3, -0.5, 0.6], face: [1.2, 0, 0] } },
  // And all of him goes up: legs, back, shoulder, arm.
  { time: 0.29, pose: { elbowL: [0.5, -0.8, -0.35], hips: [0.04, 0.96, 0.1], hipsTurn: [-0.1, 0.05, 0], footTurnL: [0.2, -0.2, 0.05], footTurnR: [0.55, -0.5, 0] } },
  { time: LETS_GO, pose: { hips: [0.05, 1.04, 0.12], hipsTurn: [-0.2, 0.3, 0.06], torsoTurn: [-0.24, 0.3, 0.16], neckTurn: [-0.2, -0.1, 0], headTurn: [-0.38, -0.1, 0], shoulderR: [0.24, 0.1, 0], upperArmR: [1.5, 0.75, 1.3], forearmR: [0.12, 0, 0], wristL: [0.5, 0.95, -0.12], elbowL: [0.5, -0.85, -0.18], footTurnL: [0.45, -0.2, 0.05], footTurnR: [0.8, -0.45, 0], footL: GUARD.footL, footR: GUARD.footR, face: [1.4, -0.4, 0], mouth: [0, 0.8, 0], openR: [0, 0, 0] } },
  { time: 0.47, pose: { hips: [0.05, 1.0, 0.08], hipsTurn: [-0.2, 0.25, 0.06], torsoTurn: [-0.24, 0.24, 0.16], headTurn: [-0.42, -0.06, 0], upperArmR: [1.35, 0.72, 1.2], openR: [1, 0, 0], face: [0.4, -0.4, 0], mouth: [0, 0.1, 0], elbowL: [0.5, -0.85, -0.1], stickToLips: [0, 0, 0], footTurnL: [0.1, -0.2, 0.05], footTurnR: [0.3, -0.6, 0] } },
  // He has all the time in the world.
  { time: 0.6, pose: { ...LOOKS_UP, stickToLips: [1, 0, 0], mouth: [1, 0, 0] } },
  { time: 0.8, pose: { ...LOOKS_UP, hips: [-0.02, 0.97, 0.03], torsoTurn: [-0.06, 0, 0.05], shoulderL: [0.1, 0, 0], shoulderR: [0.12, 0, 0], face: [-0.1, 0.6, 0] } },
  { time: 0.86, pose: { stickToLips: [0.3, 0, 0], mouth: [0, 0.4, 0] } },
  { time: 0.93, pose: { wristL: [0.34, 1.3, 0.3], elbowL: [0.8, -0.8, 0], stickToLips: [0, 0, 0], mouth: [0, 1, PUFFS], headTurn: [-0.36, 0.06, 0.05], face: [0, 0.4, 0] } },
  // He sees him come, and winds up for it: hips back, chest down, both arms behind him, and the hand with the IQOS hangs from its arm.
  { time: 1.12, pose: { hips: [-0.02, 0.92, -0.06], hipsTurn: [0.1, -0.15, 0], torsoTurn: [0.12, 0, 0], neckTurn: [-0.1, 0.06, 0], headTurn: [-0.36, 0.06, 0], mouth: [0, 1, PUFFS * 0.8], elbowL: [0.45, -0.81, -0.38], knucklesL: [0.2, -0.25, 0.95], backL: [0.95, 0.25, -0.1], footL: GUARD.footL, footR: GUARD.footR, footTurnL: [0, -0.1, 0.05], footTurnR: [0.2, -0.4, 0], knees: [0, 0, 0] } },
  { time: MEETS - 0.13, pose: { hips: [0, 0.8, -0.26], hipsTurn: [0.62, -0.1, 0], torsoTurn: [0.42, 0, 0], neckTurn: [-0.3, 0.04, 0], headTurn: [-0.5, 0.04, 0], shoulderL: [0, -0.2, 0], shoulderR: [0, -0.2, 0], upperArmR: [-0.65, -0.75, 0.2], forearmR: [0.4, 0.2, 0], openR: [0, 0, 0], wristL: [0.52, 0.95, -0.35], elbowL: [0.4, -0.25, -0.87], knucklesL: [0.3, -0.95, 0.1], backL: [0.95, 0.3, -0.05], footL: [0.12, 0.1, 0.4], footTurnL: [-0.2, -0.1, 0.05], face: [0.8, 0, 0], mouth: [0, 0.2, 0] } },
  // Then all of him goes forwards and up behind his belly, off the front foot that has just come down.
  { time: MEETS - 0.05, pose: { hips: [0, 0.84, 0.14], hipsTurn: [0.05, -0.06, 0], torsoTurn: [0.1, 0, 0], footL: [0.13, 0, 0.66], footTurnL: [0, -0.1, 0.05], footTurnR: [0.5, -0.35, 0] } },
  { time: MEETS, pose: { hips: [0, 0.93, 0.46], hipsTurn: [-0.5, -0.04, 0], torsoTurn: [-0.36, 0, 0], neckTurn: [0.35, 0.02, 0], headTurn: [0.25, 0, 0], shoulderL: [0, -0.25, 0], shoulderR: [0, -0.25, 0], upperArmR: [-0.6, -0.3, 0.2], forearmR: [0.4, 0.3, 0], openR: [0.8, 0, 0], wristL: [0.62, 1.15, -0.1], elbowL: [0.46, -0.6, -0.66], knucklesL: [0.7, -0.45, 0.55], backL: [0.7, 0.6, -0.4], footR: GUARD.footR, footTurnR: [0.85, -0.3, 0], face: [1.4, -0.2, 0], mouth: [0, 0.9, 0] } },
  { time: MEETS + 0.08, pose: { hips: [0, 0.98, 0.53], hipsTurn: [-0.5, 0.02, 0], torsoTurn: [-0.42, 0, 0], footTurnR: [1.05, -0.3, 0], upperArmR: [-0.75, -0.1, 0.2], mouth: [0, 0.6, 0] } },
  // It leaves him standing up straight again. He sees that one off, and tugs his jacket straight.
  { time: 1.62, pose: { hips: [0, 0.96, 0.24], hipsTurn: [-0.2, -0.1, 0], torsoTurn: [-0.1, 0, 0], footL: [0.14, 0.09, 0.42], footTurnL: [0.2, -0.1, 0.05], footTurnR: [0.4, -0.5, 0], footR: GUARD.footR, elbowL: [0.45, -0.75, -0.48], mouth: [0, 0, 0] } },
  { time: 1.72, pose: { hips: [0, 0.965, 0.0], hipsTurn: [-0.04, -0.24, 0], torsoTurn: [-0.02, 0, 0], neckTurn: [0.04, 0.12, 0], headTurn: [-0.1, 0.1, 0], shoulderL: [0.02, 0.05, 0], shoulderR: [0.05, 0.1, 0], footL: GUARD.footL, footTurnL: GUARD.footTurnL, footTurnR: GUARD.footTurnR, wristL: [0.4, 1.08, 0.3], elbowL: [0.7, -0.8, 0], knucklesL: GUARD.knucklesL, backL: GUARD.backL, upperArmR: [1.35, -0.95, 0.1], forearmR: [1.75, 0.9, 0], openR: [0, 0, 0], face: [0, 0.3, 0] } },
  { time: 1.88, pose: { hips: [0, 0.975, 0.02], shoulderL: [0.2, 0, 0], shoulderR: [0.26, 0.06, 0], upperArmR: [1.42, -0.8, 0.15], forearmR: [1.8, 0.9, 0], headTurn: [-0.24, 0.1, 0.05], neckTurn: [-0.06, 0.1, 0.05] } },
  { time: 1.98, pose: { hips: [0, 0.955, 0], hipsTurn: [0, -0.24, 0], torsoTurn: [0.06, 0, 0], shoulderL: [-0.05, 0.05, 0], shoulderR: [-0.1, 0.05, 0], upperArmR: [1.2, -1.25, 0], forearmR: [1.1, 0.9, 0], headTurn: [-0.12, 0.12, 0.04], face: [0, 0.3, 0.6] } },
  { time: 2.2, pose: { hips: [0, 0.96, 0], hipsTurn: [0, -0.3, 0], upperArmR: [1.25, -1.15, 0.1], forearmR: [1.4, 0.9, 0], face: [0, 0.2, 0.6] } },
];

/** Both his feet end `back` metres further back. */
const stepsBack = (back: number): Key[] => {
  const { footL: [lx, , lz], footR: [rx, , rz] } = GUARD;
  return [
    { time: 2.26, pose: { footL: [lx, 0, lz], footR: [rx, 0, rz] } },
    { time: 2.34, pose: { footR: [rx, 0.04, rz - back / 2] } },
    { time: 2.42, pose: { footR: [rx, 0, rz - back], footL: [lx, 0, lz] } },
    { time: 2.52, pose: { footL: [lx, 0.04, lz - back / 2] } },
    { time: 2.6, pose: { footL: [lx, 0, lz - back] } },
  ];
};

/** How far he is thrown over the floor once he has met the belly, as what he comes down at first, after the bounce, and as he comes to rest, each a share of it. */
const COMES_DOWN = { lands: 0.69, bounced: 0.81 };
/** How much further on he may lie near the end of the stage, in metres: his roll onto his feet takes him that much further forward. */
const ROLLS_ON = 0.3;
/** How far he is sent where there is room for it, in metres. */
const SENDS = -2.45;
/** He leaves the belly faster than he lands, by twice so much of what he does on the whole. */
const SLOWED = 0.12;
/** How hard he is pulled down on his way up and back, which has to be over before anybody misses him, and after that, in metres a second squared. */
const PULLS = { up: 21, off: 13 };
/** Where what he is held by goes, as the poses of him who throws have it: down, up over that one's head, and from there on his own. */
const HANGS = { sunk: [-0.1, 0.94, 0.62], leaves: [-0.12, 1.98, 0.52] } satisfies Record<string, Vec3>;
/** Where his hips are as he drops onto the belly, in the same poses. */
const DROPS_TO: Vec3 = [0, 0.94, 0.78];

/** How far behind the place where he will stand again his hips lie, and how high they are as his seat hits the floor and once he lies there, in metres. */
const LIES_BEHIND = 0.52;
const HIPS = { seated: 0.128, lying: 0.1 };
const HELD_AT: Vec3 = [0.044, 1.418, 0.103];

/** When he hits the floor, by the clock that leaves out what he sticks to that belly for. */
const DOWN = FLOOR - STICKS;

/** How he turns: over backwards once and a bit, so that he drops seat first, and hits the floor with that first too. His back slams down after it and gives. */
const pitch = curve([0, NO6TNAS.hipsTurn[0]], [SUNK, 0.55], [LETS_GO, 0.05], [0.5, -0.9], [MEETS - 0.32, -2 * Math.PI + 0.9], [MEETS, -2 * Math.PI - 0.95], [DOWN - 0.1, -2 * Math.PI - 1.12], [DOWN, -2 * Math.PI - 1.08], [DOWN + 0.07, -2 * Math.PI - 1.53], [DOWN + 0.12, -2 * Math.PI - 1.47], [RESTS - STICKS, -2 * Math.PI - 1.5]);
const yaw = curve([0, NO6TNAS.hipsTurn[1]], [LETS_GO, -0.1], [0.8, 0.5], [MEETS - 0.1, 0.1], [MEETS, 0]);
/** Kicks for the floor with both legs in turn. */
const kicks = (time: number, turn: number) => Math.sin(2 * Math.PI * (3.2 * time + turn)) * gone(time, LETS_GO, 0.6) * (1 - gone(time, MEETS - 0.24, MEETS - 0.1));
const raise = curve([LETS_GO - 0.1, -0.05], [LETS_GO, -0.15], [0.7, 0.8], [MEETS - 0.12, 1.75], [MEETS, 2.05], [MEETS + 0.1, 1.35]);
const bend = curve([LETS_GO - 0.1, 0.5], [LETS_GO, 0.25], [0.7, 0.9], [MEETS - 0.1, 0.9], [MEETS, 0.7], [MEETS + 0.1, 0.3]);
/** His legs once the belly has sent him off: one trails the other, both stay up as his seat hits the floor, and whip down after it. */
const SPRAWLED: Record<Side, FlungLeg> = { L: [0.1, 0.26, 0.2], R: [0.04, 0.12, 0.16] };
const loose: Record<Side, (time: number) => FlungLeg> = {
  L: courseThrough([[MEETS + 0.1, [1.35, 0.3, 0.12]], [DOWN - 0.12, [0.95, 0.75, 0.16]], [DOWN, [0.86, 0.5, 0.18]], [DOWN + 0.05, [0.92, 0.35, 0.18]], [DOWN + 0.15, [0.06, 0.12, 0.2]], [RESTS - STICKS, SPRAWLED.L]]),
  R: courseThrough([[MEETS + 0.1, [1.35, 0.3, 0.12]], [DOWN - 0.14, [0.6, 0.35, 0.12]], [DOWN, [0.62, 0.45, 0.12]], [DOWN + 0.04, [0.68, 0.3, 0.14]], [DOWN + 0.11, [0.04, 0.06, 0.16]], [RESTS - STICKS, SPRAWLED.R]]),
};
const torso = courseThrough([[0, NO6TNAS.torsoTurn], [SUNK, [0.5, 0, 0]], [LETS_GO, [-0.2, 0.1, 0]], [0.7, [0.1, 0, 0]], [MEETS - 0.06, [-0.15, 0, 0]], [MEETS, [0.85, 0, 0]], [MEETS + 0.12, [0.7, 0, 0]], [DOWN, [0.25, 0, 0]], [DOWN + 0.1, [-0.1, 0, 0]], [RESTS - STICKS, [-0.033, 0, 0]]]);
const neck = courseThrough([[0, NO6TNAS.neckTurn], [SUNK, [-0.2, 0.2, 0]], [LETS_GO, [0.35, 0, 0]], [0.8, [-0.2, 0, 0.1]], [MEETS - 0.06, [-0.2, 0, 0]], [MEETS + 0.02, [0.5, 0, 0]], [DOWN, [0.35, 0, 0]], [DOWN + 0.12, [-0.1, 0, 0.04]], [RESTS - STICKS, [0.1, 0, 0]]]);
const looks = courseThrough([[0, NO6TNAS.headTurn], [SUNK, [-0.2, 0.1, 0]], [LETS_GO, [0.25, 0, 0]], [0.8, [-0.2, 0.1, 0]], [MEETS - 0.06, [0.1, 0, 0]], [MEETS + 0.02, [0.35, 0, 0]], [FLOOR - STICKS, [0.25, 0, 0]], [RESTS - STICKS, [0, 0, 0]]]);
/** Both arms go round like the sails of a mill. */
const waves = (time: number, turn: number) => Math.sin(2 * Math.PI * (2.7 * time + turn)) * gone(time, LETS_GO, 0.6) * (1 - gone(time, MEETS - 0.04, MEETS + 0.04));
const armOf = (time: number, turn: number) => {
  const [lift, sweep] = [curve([0.2, -0.6], [LETS_GO, -1.1], [0.62, 0.1], [MEETS - 0.05, 0.35], [MEETS + 0.05, -0.1], [MEETS + 0.2, 0.3], [DOWN, 0.5], [DOWN + 0.05, 0.45], [RESTS - STICKS - 0.02, -0.35])(time), curve([0.2, 1], [LETS_GO, 0.6], [0.62, 0.7], [MEETS - 0.05, 0.6], [MEETS + 0.05, 1.7], [MEETS + 0.2, 1.3], [DOWN, 0.7], [DOWN + 0.05, 0.7], [RESTS - STICKS - 0.02, 0.05])(time)];
  return { shoulderR: [0, 0, 0], upperArmR: [sweep + 0.6 * waves(time, turn + 0.25), lift + 0.45 * waves(time, turn), 0.3], forearmR: [0.45 + 0.35 * waves(time, turn + 0.1), 0.4, 0], handR: [0.2, 0, 0] } satisfies PartialPose;
};

/** From when he is taken hold of until he lies there, `lies` metres in front of where that one stands. */
function flying(time: number, lies: number, sent: Sent): Pose {
  const now = clock(time);
  const to = across(TWO);
  const right = armOf(now, 0);
  const limp = gone(now, 0.1, LETS_GO);
  const trunk: Pose = {
    ...NO6TNAS, hipsTurn: [pitch(now), yaw(now), 0], torsoTurn: torso(now), neckTurn: neck(now), headTurn: looks(now), openR: [limp, 0, 0],
    kick: [gone(now, 0.2, 0.32), gone(now, 0.2, 0.32), gone(now, 0.12, 0.3)], face: [1.4 * gone(now, 0, 0.1), -0.5 * gone(now, 0.2, 0.4), 0], mouth: [0, gone(now, 0.05, 0.2), 0],
    upperArmR: blend(NO6TNAS.upperArmR, right.upperArmR, limp), forearmR: blend(NO6TNAS.forearmR, right.forearmR, limp), handR: blend(NO6TNAS.handR, right.handR, limp), shoulderR: blend(NO6TNAS.shoulderR, right.shoulderR, limp),
  };
  const placed = now < LETS_GO ? hangingFrom(trunk, HELD_AT, heldAlong(now)) : { ...trunk, hips: to(alone(now, lies, sent)) };
  // Where he doesn't get far his feet have to stay up over that one's belly.
  const clear: Vec3 = [CLEARS * sent.short * gone(now, MEETS + 0.1, MEETS + 0.2) * (1 - gone(now, DOWN - 0.02, DOWN + 0.13)), 0, 0];
  const legs = flungLegs(placed, now > MEETS + 0.1 ? { L: add(loose.L(now), clear), R: add(loose.R(now), clear) } : { L: [raise(now) + 0.55 * kicks(now, 0), bend(now) - 0.4 * kicks(now, 0.2), 0.12], R: [raise(now) + 0.55 * kicks(now, 0.5), bend(now) - 0.4 * kicks(now, 0.7), 0.12] });
  const off = gone(now, 0.18, 0.3);
  const standing: Pose = { ...placed, footL: blend(NO6TNAS.footL, legs.footL!, off), footR: blend(NO6TNAS.footR, legs.footR!, off), footTurnL: blend(NO6TNAS.footTurnL, legs.footTurnL!, off), footTurnR: blend(NO6TNAS.footTurnR, legs.footTurnR!, off) };
  return flinging(standing, NO6TNAS, [0, 0, 0], armOf(now, 0.5), limp);
}

/** Where the hand has what it holds him by, as his own poses have it, until it lets go. */
const heldAlong = ((): (time: number) => Vec3 => {
  const [from, sunk, leaves] = [hangsInGuard(), across(TWO)(HANGS.sunk), across(TWO)(HANGS.leaves)];
  return (time) => {
    if (time < SUNK) return blend(from, sunk, gone(time, 0, SUNK));
    // It sets off from rest and is at its fastest as it lets go.
    return blend(sunk, leaves, ((time - SUNK) / (LETS_GO - SUNK)) ** 1.9);
  };
})();

function hangsInGuard(): Vec3 {
  const { hips } = hangingFrom(NO6TNAS, HELD_AT, [0, 0, 0]);
  return [NO6TNAS.hips[0] - hips[0], NO6TNAS.hips[1] - hips[1], NO6TNAS.hips[2] - hips[2]];
}

/** How much higher than usual his legs then are, in radians. */
const CLEARS = 0.7;

/** Where his hips are once nobody holds him, as the poses of him who throws have it. */
function alone(now: number, lies: number, sent: Sent): Vec3 {
  const { apart, thrown, thrower } = TWO;
  const rests = lies / thrower;
  const at = (share: number, height: number): Vec3 => [0, (height * thrown) / thrower, DROPS_TO[2] + (rests - DROPS_TO[2]) * share];
  const [lands, bounced] = [at(sent.lands, HIPS.seated), at(sent.bounced, HIPS.lying)];
  if (now < MEETS) {
    const { hips } = hangingFrom({ ...NO6TNAS, hipsTurn: [pitch(LETS_GO), yaw(LETS_GO), 0], torsoTurn: torso(LETS_GO) }, HELD_AT, heldAlong(LETS_GO));
    const left: Vec3 = [(hips[0] * thrown) / thrower, (hips[1] * thrown) / thrower, (apart - hips[2] * thrown) / thrower];
    return arc(left, DROPS_TO, MEETS - LETS_GO, PULLS.up)(now - LETS_GO);
  }
  if (now < DOWN) return arc(DROPS_TO, lands, DOWN - MEETS, PULLS.off, SLOWED)(now - MEETS);
  return arc(lands, bounced, BOUNCES, PULLS.off)(now - DOWN);
}

/** He lies there, having slid the last of it, and rolls up onto his feet. */
function goesDown(nearer: number, beaten = false): Reeling {
  const sent = sentOff(nearer, SENDS, COMES_DOWN, ROLLS_ON);
  const lies = TWO.apart - (nearer - LIES_BEHIND - sent.further) * TWO.thrown;
  const slides = scrapes((lies - DROPS_TO[2] * TWO.thrower) * (1 - sent.bounced) / TWO.thrown, SLIDES);
  const rises = createRecoil(NO6TNAS, RESTS + RISES_AFTER, fromHisSprawl(liesAndRollsUp(RESTS, nearer, 0)), nearer);
  const hand = handAsHeFalls(RESTS);
  const lying = (time: number): Pose => {
    const since = beaten ? Math.min(time, RESTS + LIES_FOR) : time;
    const slid: Vec3 = [0, 0, slides(time - RESTS) - sent.further * (1 - gone(since, RESTS + LIES_FOR, RESTS + LANDS_ON_HIS_FEET))];
    const pose = rises.sample(since);
    return flinging({ ...pose, hips: add(pose.hips, slid), footL: add(pose.footL, slid), footR: add(pose.footR, slid), footTurnR: add(pose.footTurnR, [0, 0, -KNEE_OUT * gone(since, RESTS + 0.46, RESTS + 0.56) * (1 - gone(since, RESTS + 0.66, RESTS + 0.84))]) }, NO6TNAS, hand(since), pose, 0);
  };
  return {
    duration: RESTS + RISES_AFTER, travel: nearer, ...downFrom(RESTS),
    sample: (time) => (time >= RESTS ? lying(time) : settling(flying(time, lies, sent), lying(RESTS), gone(time, FLOOR + 0.05, RESTS))),
  };
}

/** How far the knee of his back leg falls out to the side as he goes over that foot: there is no room for it under him. */
const KNEE_OUT = 0.9;
/** By when his feet are in their places as he rolls up onto them, in seconds from when he lies there. */
const LANDS_ON_HIS_FEET = 0.59;

/** His legs are down already as he comes to lie there. He is dazed, not out: his head rolls to a side, and one knee comes up before the other. */
function fromHisSprawl(keys: readonly Key[]): Key[] {
  const [lies, ...gets] = keys as [Key, ...Key[]];
  const trunk = { hips: lies.pose.hips!, hipsTurn: lies.pose.hipsTurn! };
  const { footL, footTurnL } = flungLegs(trunk, { ...SPRAWLED, L: [0.32, 0.72, 0.18] });
  const rolls = ({ neckTurn, headTurn, ...pose }: PartialPose): PartialPose => ({ ...pose, ...(neckTurn && { neckTurn: add(neckTurn, [0, 0.25, 0.06]) }), ...(headTurn && { headTurn: add(headTurn, [0, 0.2, 0]) }) });
  /** The foot he is about to roll over is close to him by the time he sits. */
  const tucked = (pose: PartialPose): PartialPose => {
    const { footR, footTurnR } = flungLegs({ hips: pose.hips!, hipsTurn: pose.hipsTurn! }, { ...SPRAWLED, R: [1.75, 2.45, 0.2] });
    return { ...pose, footR, footTurnR };
  };
  return [
    { ...lies, pose: { ...lies.pose, ...flungLegs(trunk, SPRAWLED) } }, { time: RESTS + 0.1, pose: { footL, footTurnL } },
    ...gets.map((key) => {
      if (key.time > RESTS + 0.1 && key.time <= RESTS + LIES_FOR) return { ...key, pose: rolls(key.pose) };
      return key.time === RESTS + GETS_UP.sits ? { ...key, pose: tucked(key.pose) } : key;
    }),
  ];
}

/** What of him isn't where his hips throw it goes over to how he lies. */
function settling(thrown: Pose, lies: Pose, share: number): Pose {
  const { hips, footL, footR, footTurnL, footTurnR, hipsTurn } = thrown;
  return share === 0 ? thrown : { ...mixing(thrown, lies, share), hips, hipsTurn, footL, footR, footTurnL, footTurnR };
}

/** It sticks to him for a moment as well. */
const sticking = (move: Move): Move => ({ ...move, duration: move.duration + STICKS, sample: (time) => move.sample(clock(time)) });

export const UP_AND_BELLY: Throw = {
  apart: TWO.apart,
  grips: [{ by: 'chest', from: 0, until: LETS_GO }],
  heaves: SUNK,
  floor: FLOOR,
  swings: null,
  beats: [{ is: 'lets-go', at: LETS_GO }, { is: 'comes-back', at: COMES_BACK }, { is: 'bumps', at: MEETS }, { is: 'tugs', at: BELLY_THROWS.tugs - 0.03 }],
  reaches: REACHES,
  stepsBack: 0.1,
  comesNearer: SENDS,
  throws: (back) => sticking(createRecoil(GUARD, STEPPED_BACK - STICKS, [...THROWS, ...stepsBack(back)], -back, {}, REACHES)),
  goesDown,
};
