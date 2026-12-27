import { lerp, type Vec3 } from '../../geometry/sdf';
import { add, blend } from '../../geometry/vec';
import { flungLegs } from '../../character/motion/fall';
import type { Reeling } from '../../character/motion/reel';
import type { Throw } from '../../character/motion/throw';
import { courseThrough, createRecoil, type Key } from '../../character/motion/track';
import type { PartialPose, Pose } from '../../character/rig/pose';
import { GUARD } from '../no6tna/motion/guard';
import { DRAWING } from '../no6tna/motion/moves/hit';
import { STATURE } from '../no6tna/stature';
import { GUARD as XIAO_PANGS } from '../xiao-pang/motion/guard';
import { RISES_AFTER, downFrom, handAsHeFalls, liesAndGetsUp } from '../xiao-pang/motion/moves/falls';
import { STATURE as XIAO_PANGS_STATURE } from '../xiao-pang/stature';
import { across, arc, back as asHis, curve, flinging, gone, mixing } from './course';

/*
 * No6tna throws Xiao Pang: he sweeps both legs from under him, takes him by the ankles, swings him round and round through the air,
 * faster each time, and lets go. Xiao Pang flies off low and flat, bounces on his back and slides, and the other is dizzy.
 */

/** When his legs are gone, when his back is on the floor, when he has him by the ankles, when they start to go round, when he lets go, and when that one hits the floor and has bounced on it, in seconds. */
const SWEPT = 0.2;
const DOWN = 0.36;
const TAKES = 0.52;
const SETS_OFF = 0.56;
export const LETS_GO = 1.84;
export const FLOOR = 2.24;
const BOUNCES = 0.24;
const RESTS = FLOOR + BOUNCES;
const STEPPED_BACK = RESTS + 0.68;

const TWO = { apart: 0.95, thrower: STATURE, thrown: XIAO_PANGS_STATURE };
const TURN = 2 * Math.PI;

/** Which way the other man is from him, in radians from straight ahead and away from the side camera first. He lets go when that one is nearest to it, on his way forward and a little back to the middle. */
const HEADS = { letsGo: 2.75 * TURN + 0.32, comesTo: 3 * TURN };
const SPEEDS_UP = 1.75;
function heading(time: number): number {
  if (time <= SETS_OFF) return 0;
  if (time < LETS_GO) return HEADS.letsGo * ((time - SETS_OFF) / (LETS_GO - SETS_OFF)) ** SPEEDS_UP;
  return HEADS.letsGo;
}
const ahead = (turned: number): Vec3 => [Math.sin(turned), 0, Math.cos(turned)];
const aside = (turned: number): Vec3 => [Math.cos(turned), 0, -Math.sin(turned)];
/** So far that way, so far to the left of it, and so high. */
const from = (turned: number, out: number, left: number, up: number): Vec3 => [ahead(turned)[0] * out + aside(turned)[0] * left, up, ahead(turned)[2] * out + aside(turned)[2] * left];

/** From his hips to his ankles with his legs all but straight, in metres of the man who is swung. */
const LEG = 0.845;
/** How far down the way from his ankles to his hips goes, in radians: his hips are still on the floor as they set off. */
const hangs = curve([0, -1.1], [SETS_OFF, -0.62], [SETS_OFF + 0.42, -0.1], [LETS_GO - 0.3, 0.02], [LETS_GO, 0.05]);
/** He goes round on a slant: high as he passes behind, low as he passes in front of the side camera. */
const SLANTS = 0.1;
const slant = (time: number) => SLANTS * Math.sin(heading(time) + 0.4) * gone(time, SETS_OFF + 0.2, SETS_OFF + 0.7);
/** Where the hands have his ankles, how far out and how high, in the poses of him who holds them. */
const HELD = { out: curve([0, 0.5], [TAKES, 0.5], [SETS_OFF + 0.35, 0.44], [LETS_GO, 0.42]), up: curve([0, 0.72], [TAKES, 0.72], [SETS_OFF + 0.4, 0.98], [LETS_GO, 1.08]) };
/** His trunk stays flat on the floor as his legs are taken up, and goes the way they go once his hips are off it. */
const trunkHangs = (time: number) => (hangs(time) + slant(time)) * gone(time, SETS_OFF + 0.02, SETS_OFF + 0.36);
/** How far what he swings trails behind his hands, in radians. */
const trails = curve([SETS_OFF, 0], [SETS_OFF + 0.3, 0.16], [LETS_GO, 0.1]);

/** The way the swung man goes, as the poses of him who swings have it: his hips, how far he is turned, how far tipped back, and how far his legs are up from there. */
function swung(time: number) {
  const slope = hangs(time) + slant(time);
  const turned = heading(time) - trails(time);
  const ankles = from(heading(time), HELD.out(time), 0, HELD.up(time) + slant(time) * 0.5);
  const leg = (LEG * TWO.thrown) / TWO.thrower;
  return { hips: add(ankles, from(turned, leg * Math.cos(slope), 0, leg * Math.sin(slope))), turned, pitch: trunkHangs(time) - Math.PI / 2, legs: trunkHangs(time) - slope };
}

/* ---- Xiao Pang ---- */

const LIES_BEHIND = 0.6;
/** How far of his way over the floor he has got as he comes down on it, and once he has bounced. */
const [LANDS_AT, BOUNCED_TO] = [0.76, 0.94];
const PULL = 12;

const hipsHigh = curve([0, XIAO_PANGS.hips[1]], [0.1, 0.9], [SWEPT, 0.66], [DOWN - 0.05, 0.2], [DOWN, 0.17], [TAKES, 0.17]);
const hipsAlong = curve([0, XIAO_PANGS.hips[2]], [0.1, -0.12], [DOWN, -0.42], [TAKES, across(TWO)(swung(TAKES).hips)[2]]);
const raise = curve([0, 0.1], [SWEPT, 1.0], [DOWN, 1.05], [TAKES, 0.04], [LETS_GO, 0.02], [LETS_GO + 0.15, 0.35], [FLOOR, 1.0], [FLOOR + 0.1, 1.2], [RESTS, 0.75]);
const bend = curve([0, 0.4], [SWEPT, 0.5], [DOWN, 0.35], [TAKES, 0.08], [LETS_GO, 0.06], [LETS_GO + 0.18, 0.5], [FLOOR, 0.4], [RESTS, 0.5]);
const torso = courseThrough([[0, XIAO_PANGS.torsoTurn], [SWEPT, [0.3, 0, 0]], [DOWN, [0.1, 0, 0]], [TAKES, [0.12, 0, 0]], [SETS_OFF + 0.4, [-0.2, 0, -0.1]], [LETS_GO, [-0.28, 0, -0.14]], [LETS_GO + 0.2, [0, 0, 0]], [FLOOR, [0.12, 0, 0]], [RESTS, [-0.04, 0, 0]]]);
const neck = courseThrough([[0, XIAO_PANGS.neckTurn], [SWEPT, [0.3, 0, 0]], [DOWN, [0.1, 0, 0]], [TAKES, [0.35, 0, 0]], [SETS_OFF + 0.4, [-0.1, 0, 0]], [LETS_GO, [-0.25, 0, 0]], [FLOOR, [0.3, 0, 0]], [RESTS, [0.2, 0, 0]]]);
const looks = courseThrough([[0, XIAO_PANGS.headTurn], [SWEPT, [0.2, 0, 0]], [TAKES, [0.35, 0, 0]], [SETS_OFF + 0.4, [-0.1, 0, 0]], [LETS_GO, [-0.2, 0, 0]], [FLOOR, [0.2, 0, 0]], [RESTS, [0.15, 0, 0]]]);
const lift = curve([0, -0.6], [SWEPT, 0.1], [DOWN, -0.3], [TAKES, -0.3], [SETS_OFF + 0.35, 0.6], [LETS_GO, 0.75], [LETS_GO + 0.2, 0.6], [FLOOR, 0.1], [RESTS, -0.62]);
const sweep = curve([0, 1.4], [SWEPT, 0.8], [DOWN, 0.1], [TAKES, 0.5], [SETS_OFF + 0.35, 0.7], [LETS_GO, 0.55], [FLOOR, 0.2], [RESTS, -0.12]);
const flaps = (time: number, turn: number) => 0.16 * Math.sin(TURN * (3.4 * time + turn)) * gone(time, SWEPT, TAKES) * (1 - gone(time, FLOOR - 0.1, RESTS));
const armOf = (time: number, turn: number) => ({
  shoulderR: [0.12 * gone(time, SETS_OFF, SETS_OFF + 0.4) * (1 - gone(time, LETS_GO, FLOOR)), 0, 0], upperArmR: [sweep(time) + flaps(time, turn + 0.3), lift(time) + flaps(time, turn), 0.4], forearmR: [0.3 + flaps(time, turn + 0.15), 0.4, 0], handR: [0.1, 0, 0],
}) satisfies PartialPose;

/** From when his jacket is taken hold of until he has bounced, `lies` metres in front of where that one stands. */
function swinging(time: number, lies: number): Pose {
  const to = across(TWO);
  const held = swung(time);
  const right = armOf(time, 0);
  const limp = gone(time, 0.04, SWEPT);
  const taken = gone(time, DOWN, TAKES);
  const falls = curve([0, XIAO_PANGS.hipsTurn[0]], [SWEPT, -0.75], [DOWN, -1.5])(time);
  const faces = curve([0, XIAO_PANGS.hipsTurn[1]], [DOWN, 0])(time);
  const flies = time > LETS_GO;
  const raised = raise(time) + (flies ? 0 : held.legs * taken);
  const trunk: Pose = {
    ...XIAO_PANGS,
    hips: flies ? to(alone(time, lies)) : blend([0, hipsHigh(time), hipsAlong(time)], to(held.hips), taken),
    hipsTurn: flies ? [tipped(time), -turning(time), 0] : [lerp(falls, held.pitch, taken), lerp(faces, -held.turned, taken), 0],
    torsoTurn: torso(time), neckTurn: neck(time), headTurn: looks(time), openR: [limp, 0, 0], kick: [gone(time, 0.06, 0.16), gone(time, 0.08, 0.18), gone(time, 0.08, SWEPT)],
    face: [1.4 * gone(time, 0, 0.1), -0.6 * gone(time, 0.2, TAKES), 0], mouth: [0, gone(time, 0.05, 0.2), 0],
    upperArmR: blend(XIAO_PANGS.upperArmR, right.upperArmR, limp), forearmR: blend(XIAO_PANGS.forearmR, right.forearmR, limp), handR: blend(XIAO_PANGS.handR, right.handR, limp), shoulderR: blend(XIAO_PANGS.shoulderR, right.shoulderR, limp),
  };
  const legs = flungLegs(trunk, { L: [raised, bend(time), 0.05 + 0.1 * (1 - taken)], R: [raised - 0.12 * (1 - taken), bend(time), 0.05 + 0.1 * (1 - taken)] });
  const off = gone(time, 0.06, 0.18);
  const placed: Pose = { ...trunk, footL: blend(XIAO_PANGS.footL, legs.footL!, off), footR: blend(XIAO_PANGS.footR, legs.footR!, off), footTurnL: blend(XIAO_PANGS.footTurnL, legs.footTurnL!, off), footTurnR: blend(XIAO_PANGS.footTurnR, legs.footTurnR!, off) };
  return flinging(placed, XIAO_PANGS, [0, 0, 0], armOf(time, 0.5), limp);
}

/** How far round he is once nobody holds him: his head goes first by the time he lands. */
const turning = curve([LETS_GO - 0.04, HEADS.letsGo - trails(LETS_GO) - 0.9], [LETS_GO, HEADS.letsGo - trails(LETS_GO)], [LETS_GO + 0.16, HEADS.comesTo - 0.35], [FLOOR, HEADS.comesTo], [RESTS, HEADS.comesTo]);
const tipped = curve([LETS_GO, swung(LETS_GO).pitch], [FLOOR - 0.12, -1.42], [FLOOR, -1.3], [RESTS, -1.6]);

function alone(time: number, lies: number): Vec3 {
  const down = (0.2 * TWO.thrown) / TWO.thrower;
  const { hips } = swung(LETS_GO);
  const [lands, bounced]: [Vec3, Vec3] = [[hips[0] * 0.12, down, (lies / TWO.thrower) * LANDS_AT], [0, down, (lies / TWO.thrower) * BOUNCED_TO]];
  return time < FLOOR ? arc(hips, lands, FLOOR - LETS_GO, PULL)(time - LETS_GO) : arc(lands, bounced, BOUNCES, PULL)(time - FLOOR);
}

/** He lies there, having slid the last of it, and gets up onto his feet. */
function goesDown(nearer: number): Reeling {
  const lies = TWO.apart - (nearer - LIES_BEHIND) * TWO.thrown;
  const slides = (lies * (1 - BOUNCED_TO)) / TWO.thrown;
  const rises = createRecoil(XIAO_PANGS, RESTS + RISES_AFTER, liesAndGetsUp(RESTS, nearer, 0), nearer);
  const hand = handAsHeFalls(RESTS);
  const lying = (time: number): Pose => {
    const slid: Vec3 = [0, 0, slides * (1 - gone(time, RESTS - 0.12, RESTS + 0.2))];
    const pose = rises.sample(time);
    return flinging({ ...pose, hips: add(pose.hips, slid), footL: add(pose.footL, slid), footR: add(pose.footR, slid) }, XIAO_PANGS, hand(time), pose, 0);
  };
  const lands = (time: number): Pose => {
    const { hips, footL, footR, footTurnL, footTurnR, hipsTurn, ...rest } = swinging(time, lies);
    const thrown = { hips, footL, footR, footTurnL, footTurnR, hipsTurn, ...rest };
    const share = gone(time, FLOOR + 0.05, RESTS);
    return share === 0 ? thrown : { ...mixing(thrown, lying(RESTS), share), hips, hipsTurn, footL, footR, footTurnL, footTurnR };
  };
  return { duration: RESTS + RISES_AFTER, travel: nearer, ...downFrom(RESTS), sample: (time) => (time >= RESTS ? lying(time) : lands(time)) };
}

/* ---- No6tna ---- */

/** A step in with his free arm out for the jacket. */
const REACHES: Pose = { ...GUARD, hips: [0, 0.93, 0.05], hipsTurn: [0.04, -0.2, 0], torsoTurn: [0.874, 1.086, 0.088], shoulderR: [-0.178, -0.077, 0], upperArmR: [2.233, -0.406, 0.5], forearmR: [0.6, 0, 0], face: [0.6, 0, 0], neckTurn: [0.094, 0.444, -0.022], wristL: [0.45, 1.3, 0.3], elbowL: [0.6, -1, 0] };

const DRAWS: PartialPose = { wristL: DRAWING.wristL, elbowL: DRAWING.elbowL, knucklesL: DRAWING.knucklesL, backL: DRAWING.backL, shoulderL: DRAWING.shoulderL };

const [LX, RX] = [GUARD.footL[0], GUARD.footR[0]];
const THROWS: readonly Key[] = [
  // His back leg goes in low behind both of the other's, and comes back with them.
  { time: 0.1, pose: { hips: [0.06, 0.86, 0.06], hipsTurn: [-0.1, 0.1, 0.1], torsoTurn: [0.35, 0.3, 0], footR: [-0.2, 0.1, 0.5], footTurnR: [0.2, 0.2, 0], kick: [0, 0.8, 0] } },
  { time: SWEPT - 0.03, pose: { hips: [0.1, 0.82, 0.05], hipsTurn: [-0.3, 0.5, 0.18], torsoTurn: [0.3, 0.1, 0.1], footR: [0.1, 0.16, 0.86], footTurnR: [0.1, 0.7, 0], kick: [0, 1, 0], upperArmR: [1.5, -0.3, 0.4], forearmR: [0.5, 0, 0], wristL: [0.45, 1.2, 0], elbowL: [0.8, -0.6, -0.4], face: [1.2, 0, 0], openR: [0, 0, 0] } },
  { time: 0.27, pose: { hips: [0.1, 0.86, -0.02], hipsTurn: [-0.15, 0.55, 0.15], footR: [0.2, 0.3, 0.34], footTurnR: [0.3, 0.9, 0], kick: [0, 1, 0], openR: [1, 0, 0] } },
  { time: 0.39, pose: { hips: [0, 0.82, -0.06], hipsTurn: [0.35, 0, 0], torsoTurn: [0.4, 0, 0], neckTurn: [0, 0, 0], headTurn: [-0.1, 0, 0], footL: [LX + 0.06, 0, 0.16], footR: [RX - 0.07, 0, -0.04], footTurnL: [0, 0.1, 0.05], footTurnR: [0.1, -0.2, 0], kick: [0, 0, 0.3], upperArmR: [1.3, -0.7, 0], forearmR: [0.4, 0, 0], wristL: [0.18, 0.92, 0.36], elbowL: [0.7, -0.6, -0.3] } },
  { time: TAKES, pose: { hips: [0, 0.78, -0.1], hipsTurn: [0.3, 0, 0], torsoTurn: [0.36, 0, 0], footL: [LX + 0.06, 0, 0.16], footR: [RX - 0.07, 0, -0.04], kick: [0, 0, 1], openR: [0, 0, 0] } },
  // Once he has let go it takes his feet a while to find the floor under him, and his head longer.
  { time: 2.2, pose: { hips: [0.02, 0.86, -0.12], hipsTurn: [-0.2, 0.5, 0.2], torsoTurn: [-0.1, 0.1, 0.3], neckTurn: [0.1, 0.1, 0.3], headTurn: [-0.05, 0.1, 0.25], ...staggers(-0.1, 0.3), kick: [0, 0, 1], shoulderL: [0, 0, 0], shoulderR: [0, 0, 0], upperArmR: [0.4, -0.5, 0.2], forearmR: [0.6, 0.3, 0], openR: [0.9, 0, 0], wristL: [0.55, 1.05, 0.1], elbowL: [0.6, -0.8, -0.3], face: [0, 0.5, 0], mouth: [0, 0.5, 0] } },
  { time: 2.29, pose: { footL: [0.16, 0.07, 0.2], footTurnL: [0.1, 0, 0] } },
  { time: 2.38, pose: { hips: [0.1, 0.84, 0.14], hipsTurn: [0.35, -0.2, -0.2], torsoTurn: [0.35, -0.1, -0.25], neckTurn: [0.2, 0, -0.25], headTurn: [0.1, -0.1, -0.25], ...staggers(0.36, 0.3), kick: [0, 0, 0.8], upperArmR: [0.6, -0.8, 0.2], wristL: [0.4, 1.1, 0.36] } },
  { time: 2.47, pose: { footR: [-0.14, 0.07, -0.05] } },
  { time: 2.56, pose: { hips: [-0.06, 0.9, 0.02], hipsTurn: [0.04, -0.3, 0.12], torsoTurn: [0.1, -0.06, 0.12], neckTurn: [0.05, 0.1, 0.16], headTurn: [0, 0.1, 0.14], footL: [0.12, 0, 0.36], footR: [-0.16, 0, -0.16], ...DRAWS, stickToLips: [1, 0, 0], mouth: [1, 0, 0], kick: [0, 0, 0.4] } },
  { time: 2.68, pose: { ...DRAWS, stickToLips: [1, 0, 0], mouth: [1, 0, 0], neckTurn: [0.06, 0.24, 0], headTurn: [-0.05, 0.2, 0], hips: [0, 0.94, 0.01], hipsTurn: [0, -0.36, 0], torsoTurn: [0.12, -0.06, 0] } },
  { time: 2.76, pose: { stickToLips: [0.1, 0, 0], mouth: [0, 0.6, 0.3], headTurn: [-0.1, 0.5, 0], kick: [0, 0, 0] } },
  { time: 2.86, pose: { wristL: GUARD.wristL, elbowL: GUARD.elbowL, knucklesL: GUARD.knucklesL, backL: GUARD.backL, stickToLips: [0, 0, 0], mouth: [0, 1, 1], headTurn: [-0.1, -0.1, 0], openR: [0, 0, 0] } },
  { time: 2.96, pose: { headTurn: [-0.15, 0.45, 0], mouth: [0, 0.8, 0.8] } },
];

function staggers(left: number, z: number): PartialPose {
  return { footL: [0.16, 0, left > 0 ? left : 0.12], footR: [-0.14, 0, left > 0 ? -0.08 : -z + 0.1], footTurnL: [0, 0, 0], footTurnR: [0.1, -0.3, 0] };
}

const stepsBack = (back: number): Key[] => {
  const { footL: [lx, , lz], footR: [rx, , rz], footTurnL, footTurnR } = GUARD;
  return [
    { time: 2.84, pose: { footL: [0.12, 0, 0.36], footR: [-0.16, 0, -0.16] } },
    { time: 2.92, pose: { footR: [rx, 0.04, (rz - back - 0.16) / 2] } },
    { time: 3, pose: { footR: [rx, 0, rz - back], footTurnR } },
    { time: 3.07, pose: { footL: [lx, 0.04, (lz - back + 0.36) / 2] } },
    { time: STEPPED_BACK - 0.02, pose: { footL: [lx, 0, lz - back], footTurnL } },
  ];
};

/** A foot that goes round with him in steps, half a turn each: from where he looks, how far that way it stands, and how high it is on its way. */
const STEP = { stands: 0.42, high: 0.09 };
function stepping(turned: number, off: number): { turned: number; up: number } {
  const [steps, share] = [Math.floor(turned / Math.PI - off), (turned / Math.PI - off) - Math.floor(turned / Math.PI - off)];
  const goes = Math.max(0, (share - STEP.stands) / (1 - STEP.stands));
  return { turned: Math.PI * (steps + off + gone(goes, 0, 1) + STEP.stands / 2), up: STEP.high * Math.sin(Math.PI * goes) };
}

/** With that one's ankles in his hands, leaning out against him. */
function swinger(time: number): Pose {
  const turned = time < LETS_GO ? heading(time) : curve([LETS_GO - 0.05, HEADS.letsGo - 1.1], [LETS_GO, HEADS.letsGo], [2.2, HEADS.comesTo + 0.5])(time);
  const leans = gone(time, SETS_OFF, SETS_OFF + 0.45) * (1 - gone(time, LETS_GO, LETS_GO + 0.2));
  const [left, right] = [stepping(turned, 0), stepping(turned, 0.5)];
  const lets = gone(time, LETS_GO - 0.01, LETS_GO + 0.08);
  const hips = from(turned, lerp(-0.08, -0.22, leans), 0, lerp(0.8, 0.87, leans));
  const { footL: hisLeft } = swinging(Math.min(time, LETS_GO), 0);
  const wrist = add(add(asHis(TWO)(hisLeft), from(turned, -0.11, 0, 0)), [0, 0.035, 0]);
  return {
    ...GUARD, hips, hipsTurn: [lerp(0.25, -0.42, leans), turned, 0], torsoTurn: [lerp(0.36, -0.02, leans), 0, 0], neckTurn: [lerp(0, 0.2, leans), 0, 0], headTurn: [lerp(-0.1, 0.16, leans), 0, 0],
    shoulderL: [0, 0.3, 0], shoulderR: [0, 0.2, 0], upperArmR: [lerp(1.45, 0.3, lets), lerp(-0.35, 0.25, lets), 0], forearmR: [0.2, 0, 0], handR: [0, 0, 0], openR: [lets, 0, 0],
    wristL: blend(wrist, from(turned, 0.12, 0.62, 1.36), lets), elbowL: blend([aside(turned)[0], -0.8, aside(turned)[2]], [0, -1, 0], 0.4), knucklesL: ahead(turned), backL: [0, 1, 0],
    footL: from(left.turned, 0.1, 0.17, left.up), footR: from(right.turned, 0.02, -0.17, right.up), footTurnL: [2 * left.up, left.turned, 0.05], footTurnR: [2 * right.up, right.turned, -0.05],
    knees: [0, 0, 0], kick: [0, 0, 1], face: [1.4 * (1 - lets), 0, 0], mouth: [0, 0.5 * lets, 0],
  };
}

function throws(back: number) {
  const move = createRecoil(GUARD, STEPPED_BACK, [...THROWS, ...stepsBack(back)], -back, {}, REACHES);
  /** The same turned as far round as he is when he has let go. */
  return { ...move, sample: (time: number): Pose => {
    const share = gone(time, 0.42, SETS_OFF + 0.02) * (1 - gone(time, LETS_GO + 0.18, 2.24));
    if (share === 0) return move.sample(time);
    const swings = swinger(time);
    const { hipsTurn: [pitch, yaw, roll], footTurnL, footTurnR } = swings;
    const less = time > LETS_GO ? HEADS.comesTo : 0;
    return mixing(move.sample(time), { ...swings, hipsTurn: [pitch, yaw - less, roll], footTurnL: [footTurnL[0], footTurnL[1] - less, footTurnL[2]], footTurnR: [footTurnR[0], footTurnR[1] - less, footTurnR[2]] }, share);
  } };
}

export const ROUND_BY_THE_ANKLES: Throw = {
  apart: TWO.apart,
  grips: [{ by: 'chest', from: 0, until: SWEPT }, { by: 'ankle', from: TAKES, until: LETS_GO }],
  heaves: SETS_OFF,
  floor: FLOOR,
  swings: { from: SETS_OFF, until: LETS_GO, reaches: 1.9 },
  still: RESTS + 0.29,
  reaches: REACHES,
  stepsBack: 0.1,
  comesNearer: -2.0,
  throws,
  goesDown,
};
