import { lerp, type Vec3 } from '../../geometry/sdf';
import { add, blend } from '../../geometry/vec';
import { flungLegs, type FlungLeg } from '../../character/motion/fall';
import { backOnChest, seenFromChest } from '../../character/motion/on-chest';
import type { Reeling } from '../../character/motion/reel';
import type { Throw } from '../../character/motion/throw';
import { courseThrough, createRecoil, type Key } from '../../character/motion/track';
import type { PartialPose, Pose } from '../../character/rig/pose';
import type { Side } from '../../character/rig/skeleton';
import { GUARD } from '../no6tna/motion/guard';
import { DRAWING } from '../no6tna/motion/moves/hit';
import { STATURE } from '../no6tna/stature';
import { GUARD as XIAO_PANGS } from '../xiao-pang/motion/guard';
import { RISES_AFTER, downFrom } from '../xiao-pang/motion/moves/falls';
import { STATURE as XIAO_PANGS_STATURE } from '../xiao-pang/stature';
import { FALLEN_OUT, FLUNG_OUT, LIES, LIES_STILL, ON_HIS_BACK, SPRAWLED, heavilyUp } from './heavily-up';
import { spunOut } from './spun-out';
import { across, arc, back as asHis, curve, flinging, gone, mixing, scrapes, sentOff, type Sent } from './course';

/*
 * No6tna throws Xiao Pang: he sweeps both legs from under him, takes him by the ankles, swings him round and round through the air,
 * faster each time, and lets go. Xiao Pang flies off low and flat, bounces on his back and slides, and the other is dizzy.
 */

/** How much sooner he who throws can do something again than the man on the floor, in seconds. */
const AHEAD = 0.3;
/** When he has pulled him off his balance by the jacket, when his legs are gone, when his back is on the floor, when he has him by the ankles, when they start to go round, when he lets go, when that one hits the floor and has bounced on it, and how long he slides then, in seconds. */
const PULLED = 0.05;
const SWEPT = 0.2;
const DOWN = 0.36;
const TAKES = 0.52;
const SETS_OFF = 0.56;
const LETS_GO = 1.84;
const FLOOR = 2.24;
const BOUNCES = 0.24;
const RESTS = FLOOR + BOUNCES;
const SLIDES = 0.5;
const STEPPED_BACK = RESTS + RISES_AFTER - AHEAD;

/** When he who throws, and he who is thrown, is bent another way than anywhere else, for their clothes, in seconds. As he is swung he faces the way he was grabbed. */
export const ANKLES_THROWS = { sweeps: SWEPT - 0.03, takes: TAKES, stepsRound: 0.9, swings: 1.3, reels: LETS_GO + 0.24, catchesHimself: LETS_GO + 0.46, lurches: LETS_GO + 0.76 };
export const ANKLES_THROWN = { topples: SWEPT, held: TAKES, swung: 1.62, flies: LETS_GO + 0.2, lands: FLOOR, liesFlat: 2.7, rollsOver: 2.8, onHisHand: 2.94, kneels: 3.18 };

const TWO = { apart: 0.95, thrower: STATURE, thrown: XIAO_PANGS_STATURE };
const TURN = 2 * Math.PI;
/** How much thicker than usual it is what he blows out at the end. */
const PUFFS = 6;

/** Which way the other man is from him, in radians from straight ahead and away from the side camera first. He lets go when that one is nearest to it, on his way forward and a little back to the middle. */
const HEADS = { letsGo: 2.75 * TURN + 0.32, comesTo: 3 * TURN };
const SPEEDS_UP = 1.75;
function heading(time: number): number {
  if (time <= SETS_OFF) return 0;
  if (time < LETS_GO) return HEADS.letsGo * ((time - SETS_OFF) / (LETS_GO - SETS_OFF)) ** SPEEDS_UP;
  return HEADS.letsGo;
}
/** When each round starts, in seconds, and how long it takes. The last is cut short as he lets go. */
const ROUNDS = Array.from({ length: Math.ceil(HEADS.letsGo / TURN) }, (_, round) => {
  const [at, until] = [round, round + 1].map((rounds) => lerp(SETS_OFF, LETS_GO, Math.min(1, (rounds * TURN) / HEADS.letsGo) ** (1 / SPEEDS_UP))) as [number, number];
  return { is: 'swings-round', at, takes: until - at } as const;
});
const ahead = (turned: number): Vec3 => [Math.sin(turned), 0, Math.cos(turned)];
const aside = (turned: number): Vec3 => [Math.cos(turned), 0, -Math.sin(turned)];
/** So far that way, so far to the left of it, and so high. */
const from = (turned: number, out: number, left: number, up: number): Vec3 => [ahead(turned)[0] * out + aside(turned)[0] * left, up, ahead(turned)[2] * out + aside(turned)[2] * left];

/** From his hips to his ankles with his legs all but straight, in metres of the man who is swung. */
const LEG = 0.845;
/** How far down the way from his ankles to his hips goes, in radians: his hips are still on the floor as they set off. */
const hangs = curve([0, -1.1], [SETS_OFF, -0.62], [SETS_OFF + 0.42, -0.1], [LETS_GO - 0.3, -0.12], [LETS_GO, -0.08]);
/** He goes round on a slant: high as he passes behind, low as he passes in front of the side camera. */
const SLANTS = 0.1;
const slant = (time: number) => SLANTS * Math.sin(heading(time) + 0.4) * gone(time, SETS_OFF + 0.2, SETS_OFF + 0.7);
/** Where the hands have his ankles, how far out and how high, in the poses of him who holds them. */
const HELD = { out: curve([0, 0.5], [TAKES, 0.5], [SETS_OFF + 0.35, 0.27], [LETS_GO, 0.27]), up: curve([0, 0.72], [TAKES, 0.72], [SETS_OFF + 0.4, 0.98], [LETS_GO, 1.08]) };
/** His trunk stays flat on the floor as his legs are taken up, and goes the way they go once his hips are off it. */
const trunkHangs = (time: number) => (hangs(time) + slant(time)) * gone(time, SETS_OFF + 0.02, SETS_OFF + 0.36);
/** How hard he is swung, from 0 to 1, as it bends him: he is as limp as a wet towel. */
const bends = (time: number) => gone(time, SETS_OFF + 0.15, SETS_OFF + 0.8) * (1 - gone(time, LETS_GO, LETS_GO + 0.22));
/** How far what he swings trails behind his hands, in radians. */
const trails = curve([SETS_OFF, 0], [SETS_OFF + 0.3, 0.16], [LETS_GO, 0.1]);

/** The way the swung man goes, as the poses of him who swings have it: his hips, how far he is turned, how far tipped back, and how far his legs are up from there. */
function swung(time: number) {
  const slope = hangs(time) + slant(time);
  const turned = heading(time) - trails(time);
  const ankles = from(heading(time), HELD.out(time), 0, HELD.up(time) + slant(time) * 0.5);
  const leg = (LEG * TWO.thrown) / TWO.thrower;
  return { hips: add(ankles, from(turned, leg * Math.cos(slope), 0, leg * Math.sin(slope))), turned, pitch: trunkHangs(time) + 0.16 * bends(time) - Math.PI / 2, legs: trunkHangs(time) + 0.16 * bends(time) - slope };
}

/* ---- Xiao Pang ---- */

/** How far of his way over the floor he has got as he comes down on it, and once he has bounced. */
const COMES_DOWN = { lands: 0.72, bounced: 0.845 };
/** How much further on he may lie near the end of the stage, in metres: he takes a step forward as he gets up from there. */
const STEPS_UP = 0.4;
/** How far he is sent where there is room for it, in metres. */
const SENDS = -2.45;
const PULL = 12;

const hipsHigh = curve([0, XIAO_PANGS.hips[1]], [0.1, 0.9], [SWEPT, 0.66], [DOWN - 0.05, 0.2], [DOWN, 0.17], [TAKES, 0.17]);
const hipsAlong = curve([0, XIAO_PANGS.hips[2]], [0.1, -0.12], [DOWN, -0.42], [TAKES, across(TWO)(swung(TAKES).hips)[2]]);
/** His legs until then: the foot that sweeps them catches one a little before the other, behind the knees, and they fly up as they like until he is taken by the ankles. */
const taken: Record<Side, (time: number) => FlungLeg> = {
  L: courseThrough([[0, [0.1, 0.4, 0.15]], [SWEPT - 0.035, [0.93, 1.05, 0.2]], [DOWN - 0.08, [1.25, 0.75, 0.2]], [DOWN, [1.15, 0.45, 0.17]], [TAKES, [0.04, 0.08, 0.05]], [LETS_GO, [0.02, 0.06, 0.05]]]),
  R: courseThrough([[0, [-0.02, 0.4, 0.15]], [SWEPT, [0.6, 1.15, 0.24]], [DOWN - 0.04, [0.95, 0.8, 0.24]], [DOWN + 0.02, [0.85, 0.6, 0.2]], [TAKES, [0.04, 0.08, 0.05]], [LETS_GO, [0.02, 0.06, 0.05]]]),
};
/** Either leg as he is let go of: it goes on from how the swing has it bent. */
const LET_GO_OF: FlungLeg = [0.02 + swung(LETS_GO).legs, 0.06, 0.05];
/** His legs once nobody holds them: they bend and trail, stay up as his seat hits the floor, and whip down after it one a little behind the other. His hips are on their way up again by then. */
const loose: Record<Side, (time: number) => FlungLeg> = {
  L: courseThrough([[LETS_GO, LET_GO_OF], [LETS_GO + 0.2, [0.3, 0.5, 0.14]], [FLOOR - 0.03, [0.84, 0.45, 0.18]], [FLOOR + 0.04, [0.86, 0.4, 0.18]], [FLOOR + 0.13, [-0.02, 0.06, 0.22]], [RESTS, SPRAWLED.L]]),
  R: courseThrough([[LETS_GO, LET_GO_OF], [LETS_GO + 0.18, [0.2, 0.4, 0.1]], [FLOOR - 0.03, [0.7, 0.4, 0.14]], [FLOOR + 0.06, [0.78, 0.45, 0.14]], [FLOOR + 0.17, [0, 0.12, 0.17]], [RESTS, SPRAWLED.R]]),
};
const torso = courseThrough([[0, XIAO_PANGS.torsoTurn], [SWEPT, [0.55, 0.1, -0.14]], [DOWN, [0.14, 0, -0.04]], [DOWN + 0.08, [-0.02, 0, 0]], [TAKES, [0.12, 0, 0]], [SETS_OFF + 0.4, [-0.2, 0, -0.1]], [LETS_GO, [-0.28, 0, -0.14]], [LETS_GO + 0.2, [-0.06, 0, -0.05]], [FLOOR, [0.16, 0, 0]], [FLOOR + 0.12, [-0.12, 0, 0]], [RESTS, [-0.09, 0, 0]]]);
const neck = courseThrough([[0, XIAO_PANGS.neckTurn], [0.1, [-0.15, 0.1, 0]], [SWEPT + 0.04, [0.5, 0, 0.1]], [DOWN + 0.03, [-0.1, 0, 0.05]], [TAKES, [0.35, 0, 0]], [SETS_OFF + 0.4, [-0.1, 0, 0]], [LETS_GO, [-0.25, 0, 0]], [FLOOR, [0.3, 0, 0]], [FLOOR + 0.13, [-0.12, 0, 0.05]], [RESTS, [0.16, 0, 0]]]);
const looks = courseThrough([[0, XIAO_PANGS.headTurn], [SWEPT, [0.2, 0, 0]], [TAKES, [0.35, 0, 0]], [SETS_OFF + 0.4, [-0.1, 0, 0]], [LETS_GO, [-0.2, 0, 0]], [FLOOR, [0.2, 0, 0]], [RESTS, [0.15, 0, 0]]]);
const lift = curve([0, -0.6], [SWEPT, 0.1], [DOWN, -0.3], [TAKES, -0.3], [SETS_OFF + 0.35, 0.6], [LETS_GO, 0.75], [LETS_GO + 0.2, 0.5], [FLOOR, 0.35], [FLOOR + 0.06, 0.3], [RESTS - 0.03, FLUNG_OUT.upperArmR[1]]);
const sweep = curve([0, 1.4], [SWEPT, 0.8], [DOWN, 0.1], [TAKES, 0.5], [SETS_OFF + 0.35, 0.7], [LETS_GO, 0.55], [FLOOR, 0.6], [FLOOR + 0.07, 0.65], [RESTS - 0.03, FLUNG_OUT.upperArmR[0]]);
/** They go round for something to hold on to as his legs are taken away. */
const grabs = (time: number, turn: number) => 0.5 * Math.sin(TURN * (2.4 * time + turn)) * gone(time, 0.05, SWEPT) * (1 - gone(time, DOWN - 0.04, TAKES));
const flaps = (time: number, turn: number) => grabs(time, turn) + 0.16 * Math.sin(TURN * (3.4 * time + turn)) * gone(time, SWEPT, TAKES) * (1 - gone(time, FLOOR - 0.1, RESTS));
/** `lags` is how far the arm trails behind the way he is swung: out from him, or in over his head. */
const armOf = (time: number, turn: number, lags = 0) => ({
  shoulderR: [0.12 * gone(time, SETS_OFF, SETS_OFF + 0.4) * (1 - gone(time, LETS_GO, FLOOR)), 0, 0], upperArmR: [sweep(time) + flaps(time, turn + 0.3), lift(time) + flaps(time, turn) + lags * bends(time), 0.4], forearmR: [0.3 + 0.3 * bends(time) + flaps(time, turn + 0.15), 0.4, 0], handR: [0.1, 0, 0],
}) satisfies PartialPose;

/** From when his jacket is taken hold of until he has bounced, `lies` metres in front of where that one stands. */
function swinging(time: number, lies: number, sent: Sent): Pose {
  const to = across(TWO);
  const held = swung(time);
  const right = armOf(time, 0, 0.35);
  const limp = gone(time, 0.04, SWEPT);
  const picked = gone(time, DOWN, TAKES);
  const falls = curve([0, XIAO_PANGS.hipsTurn[0]], [SWEPT, -0.75], [DOWN, -1.5])(time);
  const faces = curve([0, XIAO_PANGS.hipsTurn[1]], [DOWN, 0])(time);
  const flies = time > LETS_GO;
  const bent = bends(time);
  const trunk: Pose = {
    ...XIAO_PANGS,
    hips: flies ? to(alone(time, lies, sent)) : blend([0, hipsHigh(time), hipsAlong(time)], to(held.hips), picked),
    hipsTurn: flies ? [tipped(time), -turning(time), 0] : [lerp(falls, held.pitch, picked), lerp(faces, -held.turned, picked), 0],
    torsoTurn: add(torso(time), [-0.3 * bent, 0, -0.34 * bent]), neckTurn: add(neck(time), [-0.3 * bent, 0, -0.3 * bent]), headTurn: add(looks(time), [-0.25 * bent, 0, -0.25 * bent]), openR: [limp, 0, 0], kick: [gone(time, 0.06, 0.16), gone(time, 0.08, 0.18), gone(time, 0.08, SWEPT)],
    face: [1.4 * gone(time, 0, 0.1), -0.6 * gone(time, 0.2, TAKES), 0], mouth: [0, gone(time, 0.05, 0.2), 0],
    upperArmR: blend(XIAO_PANGS.upperArmR, right.upperArmR, limp), forearmR: blend(XIAO_PANGS.forearmR, right.forearmR, limp), handR: blend(XIAO_PANGS.handR, right.handR, limp), shoulderR: blend(XIAO_PANGS.shoulderR, right.shoulderR, limp),
  };
  const fallen = gone(time, FLOOR + 0.1, RESTS);
  const legs = flungLegs(trunk, flies ? { L: loose.L(time), R: loose.R(time) } : { L: add(taken.L(time), [held.legs * picked, 0, 0]), R: add(taken.R(time), [held.legs * picked, 0, 0]) }, undefined, { L: FALLEN_OUT.L * fallen, R: FALLEN_OUT.R * fallen });
  const off = gone(time, 0.06, 0.18);
  const placed: Pose = { ...trunk, footL: blend(XIAO_PANGS.footL, legs.footL!, off), footR: blend(XIAO_PANGS.footR, legs.footR!, off), footTurnL: blend(XIAO_PANGS.footTurnL, legs.footTurnL!, off), footTurnR: blend(XIAO_PANGS.footTurnR, legs.footTurnR!, off) };
  return flinging(placed, XIAO_PANGS, [0, 0, 0], armOf(time, 0.5, -0.6), limp);
}

/** How far round he is once nobody holds him: he goes on turning evenly until his back is on the floor, his head first by then. */
const HELD_AT = HEADS.letsGo - trails(LETS_GO);
const LIES_DOWN = 0.1;
const turning = (time: number) => HEADS.comesTo - (HEADS.comesTo - HELD_AT) * Math.max(0, 1 - (time - LETS_GO) / (FLOOR + LIES_DOWN - LETS_GO)) ** 1.35;
/** His seat gets there first, his back slams down after it and gives. */
const tipped = curve([LETS_GO, swung(LETS_GO).pitch], [FLOOR - 0.1, -1.2], [FLOOR, -1.08], [FLOOR + 0.07, ON_HIS_BACK], [FLOOR + 0.14, -1.5], [RESTS, ON_HIS_BACK]);

function alone(time: number, lies: number, sent: Sent): Vec3 {
  const down = (height: number) => (height * TWO.thrown) / TWO.thrower;
  const { hips } = swung(LETS_GO);
  const [lands, bounced]: [Vec3, Vec3] = [[hips[0] * 0.12, down(LIES.seated), (lies / TWO.thrower) * sent.lands], [0, down(LIES.high), (lies / TWO.thrower) * sent.bounced]];
  return time < FLOOR ? arc(hips, lands, FLOOR - LETS_GO, PULL)(time - LETS_GO) : arc(lands, bounced, BOUNCES, PULL)(time - FLOOR);
}

/** He lies there, having slid the last of it, and gets up onto his feet. */
function goesDown(nearer: number, beaten = false): Reeling {
  const sent = sentOff(nearer, SENDS, COMES_DOWN, STEPS_UP);
  const lies = TWO.apart - (nearer - LIES.behind - sent.further) * TWO.thrown;
  const slides = scrapes((lies * (1 - sent.bounced)) / TWO.thrown, SLIDES);
  const rises = heavilyUp(RISES_AFTER, nearer, sent.further);
  const lying = (since: number): Pose => {
    const slid: Vec3 = [0, 0, slides(since)];
    const pose = rises.sample(beaten ? Math.min(since, LIES_STILL) : since);
    return { ...pose, hips: add(pose.hips, slid), footL: add(pose.footL, slid), footR: add(pose.footR, slid), wristL: add(pose.wristL, slid) };
  };
  const lands = (time: number): Pose => {
    const { hips, footL, footR, footTurnL, footTurnR, hipsTurn, ...rest } = swinging(time, lies, sent);
    const share = gone(time, FLOOR + 0.05, RESTS);
    const thrown = { hips, footL, footR, footTurnL, footTurnR, hipsTurn, ...rest };
    return share === 0 ? thrown : { ...mixing(thrown, lying(0), share), hips, hipsTurn, footL, footR, footTurnL, footTurnR };
  };
  return { duration: RESTS + RISES_AFTER, travel: nearer, ...downFrom(RESTS), sample: (time) => (time >= RESTS ? lying(time - RESTS) : lands(time)) };
}

/* ---- No6tna ---- */

/** A step in with his free arm out for the jacket. */
const REACHES: Pose = { ...GUARD, hips: [0, 0.93, 0.05], hipsTurn: [0.04, -0.2, 0], torsoTurn: [0.874, 1.086, 0.088], shoulderR: [-0.178, -0.077, 0], upperArmR: [2.233, -0.406, 0.5], forearmR: [0.6, 0, 0], face: [0.6, 0, 0], neckTurn: [0.094, 0.444, -0.022], wristL: [0.45, 1.3, 0.3], elbowL: [0.6, -1, 0] };

const DRAWS: PartialPose = { wristL: DRAWING.wristL, elbowL: DRAWING.elbowL, knucklesL: DRAWING.knucklesL, backL: DRAWING.backL, shoulderL: DRAWING.shoulderL };

const RX = GUARD.footR[0];
const THROWS: readonly Key[] = [
  // His back leg goes in low behind both of the other's, and comes back with them.
  { time: 0.1, pose: { hips: [0.06, 0.86, 0.06], hipsTurn: [-0.1, 0.1, 0.1], torsoTurn: [0.35, 0.3, 0], footR: [-0.2, 0.1, 0.5], footTurnR: [0.2, 0.2, 0], kick: [0, 0.8, 0], wristL: [0.5, 1.12, 0.3], elbowL: [0.7, -0.7, -0.2] } },
  { time: SWEPT - 0.03, pose: { hips: [0.1, 0.82, 0.05], hipsTurn: [-0.3, 0.5, 0.18], torsoTurn: [0.3, 0.1, 0.1], footR: [0.1, 0.16, 0.86], footTurnR: [0.1, 0.7, 0], kick: [0, 1, 0], upperArmR: [1.5, -0.3, 0.4], forearmR: [0.5, 0, 0], wristL: [0.52, 1.08, 0.12], elbowL: [0.8, -0.6, -0.4], face: [1.2, 0, 0], openR: [0, 0, 0] } },
  { time: 0.27, pose: { hips: [0.1, 0.86, -0.02], hipsTurn: [-0.15, 0.55, 0.15], footR: [0.2, 0.3, 0.34], footTurnR: [0.3, 0.9, 0], kick: [0, 1, 0], openR: [1, 0, 0] } },
  // It goes between his lips on the way, as he needs both hands now.
  { time: 0.36, pose: { ...DRAWS, stickToLips: [1, 0, 0], mouth: [1, 0, 0] } },
  { time: 0.37, pose: { stickToLips: [1, 0, 1] } },
  { time: 0.42, pose: { hips: [0, 0.82, -0.06], hipsTurn: [0.35, 0, 0], torsoTurn: [0.4, 0, 0], neckTurn: [0, 0, 0], headTurn: [-0.1, 0, 0], footL: GUARD.footL, footR: [RX - 0.07, 0, -0.04], footTurnL: GUARD.footTurnL, footTurnR: [0.1, -0.2, 0], kick: [0, 0, 0.3], upperArmR: [1.3, -0.7, 0], forearmR: [0.4, 0, 0], wristL: [0.18, 0.92, 0.36], elbowL: [0.7, -0.6, -0.3], stickToLips: [0, 0, 1] } },
  { time: TAKES, pose: { hips: [0, 0.78, -0.1], hipsTurn: [0.3, 0, 0], torsoTurn: [0.36, 0, 0], footL: GUARD.footL, footR: [RX - 0.07, 0, -0.04], kick: [0, 0, 1], openR: [0, 0, 0] } },
  // His face and his smoke, while the rest of him goes on turning.
  { time: LETS_GO + 0.1, pose: { openR: [0.9, 0, 0], kick: [0, 0, 1], face: [0.2, 0.3, 0], mouth: [1, 0, 0] } },
  { time: 2.42, pose: { openR: [1, 0, 0], kick: [0, 0, 1], face: [0, 0.6, 0] } },
  { time: 2.86, pose: { openR: [0.7, 0, 0], kick: [0, 0, 0.5], stickToLips: [0, 0, 1], mouth: [1, 0, 0] } },
  // Then the floor stays where it is, and he has earned a puff.
  { time: 2.92, pose: { stickToLips: [1, 0, 1] } },
  { time: 2.93, pose: { stickToLips: [1, 0, 0] } },
  { time: 3.0, pose: { stickToLips: [1, 0, 0], mouth: [1, 0, 0], face: [0, 0.8, 0] } },
  { time: 3.07, pose: { stickToLips: [0.1, 0, 0], mouth: [0, 0.8, PUFFS], openR: [0.2, 0, 0], kick: [0, 0, 0] } },
  { time: 3.12, pose: { stickToLips: [0, 0, 0], mouth: [0, 1, PUFFS], openR: [0, 0, 0] } },
  { time: 3.18, pose: { mouth: [0, 1, PUFFS * 0.9] } },
];

/** A foot that goes round with him in steps, half a turn each: from where he looks, how far that way it stands, and how high it is on its way. */
const STEP = { stands: 0.42, high: 0.09 };
function stepping(turned: number, off: number): { turned: number; up: number } {
  const [steps, share] = [Math.floor(turned / Math.PI - off), (turned / Math.PI - off) - Math.floor(turned / Math.PI - off)];
  const goes = Math.max(0, (share - STEP.stands) / (1 - STEP.stands));
  return { turned: Math.PI * (steps + off + gone(goes, 0, 1) + STEP.stands / 2), up: STEP.high * Math.sin(Math.PI * goes) };
}

/** With that one's ankles in his hands, leaning out against him. */
function swinger(time: number): Pose {
  const turned = time < LETS_GO ? heading(time) : HEADS.letsGo + SPEED * (time - LETS_GO);
  const leans = gone(time, SETS_OFF, SETS_OFF + 0.45) * (1 - gone(time, LETS_GO, LETS_GO + 0.2));
  const [left, right] = [stepping(turned, 0), stepping(turned, 0.5)];
  const lets = gone(time, LETS_GO - 0.01, LETS_GO + 0.1);
  const hips = from(turned, lerp(-0.08, -0.17, leans), 0, lerp(0.8, 0.87, leans));
  const { footL: hisLeft } = swinging(Math.min(time, LETS_GO), 0, sentOff(SENDS, SENDS, COMES_DOWN, 0));
  const wrist = add(add(asHis(TWO)(hisLeft), from(turned, -0.11, 0, 0)), [0, 0.035, 0]);
  return {
    ...GUARD, hips, hipsTurn: [lerp(0.25, -0.42, leans), turned, 0], torsoTurn: [lerp(0.36, -0.02, leans), 0, 0], neckTurn: [lerp(0, 0.2, leans), 0, 0], headTurn: [lerp(-0.1, 0.16, leans), 0, 0],
    shoulderL: [0, 0.3, 0], shoulderR: [0, 0.2, 0], upperArmR: [lerp(1.45, 0.3, lets), lerp(-0.35, 0.25, lets), 0], forearmR: [0.2, 0, 0], handR: [0, 0, 0], openR: [lets, 0, 0],
    wristL: blend(wrist, from(turned, 0.12, 0.62, 1.36), lets), elbowL: blend([aside(turned)[0], -0.8, aside(turned)[2]], [0, -1, 0], 0.4), knucklesL: ahead(turned), backL: [0, 1, 0],
    footL: from(left.turned, 0.1, 0.17, left.up), footR: from(right.turned, 0.02, -0.17, right.up), footTurnL: [2 * left.up, left.turned, 0.05], footTurnR: [2 * right.up, right.turned, -0.05],
    knees: [0, 0, 0], kick: [0, 0, 1], face: [1.4 * (1 - lets), 0, 0], mouth: [1, 0, 0], stickToLips: [0, 0, 1],
  };
}

/** How fast he goes round as he lets go, in radians a second. */
const SPEED = (HEADS.letsGo * SPEEDS_UP) / (LETS_GO - SETS_OFF);
/** The swing passes into what is left of it over so many seconds, and his feet are by then where the swing puts them down. */
const PASSES = 0.1;
/** How many rounds he has made by the time he stands. */
const ROUNDS_IN_ALL = 4 * TURN;

function throws(back: number) {
  const move = createRecoil(GUARD, STEPPED_BACK, THROWS, -back, {}, REACHES);
  const [lands, stands] = [stepping(3 * TURN, 0), stepping(HEADS.letsGo, 0.5)].map(({ turned }) => turned) as [number, number];
  const goesOn = spunOut(HEADS.letsGo - ROUNDS_IN_ALL, SPEED, {
    footL: { at: from(lands, 0.1, 0.17, 0), points: lands - ROUNDS_IN_ALL }, footR: { at: from(stands, 0.02, -0.17, 0), points: stands - ROUNDS_IN_ALL },
  }, back);
  /** The same turned as far round as he will be once he stands. */
  const turnedOn = ({ hipsTurn: [pitch, yaw, roll], footTurnL, footTurnR, ...pose }: Pose): Pose => ({
    ...pose, hipsTurn: [pitch, yaw - ROUNDS_IN_ALL, roll], footTurnL: [footTurnL[0], footTurnL[1] - ROUNDS_IN_ALL, footTurnL[2]], footTurnR: [footTurnR[0], footTurnR[1] - ROUNDS_IN_ALL, footTurnR[2]],
  });
  return { ...move, sample: (time: number): Pose => {
    const rest = move.sample(time);
    if (time >= LETS_GO + PASSES) return goesOn(time - LETS_GO, rest);
    // His chest is going round fast, and his hands go with it.
    if (time >= LETS_GO) {
      const on = goesOn(time - LETS_GO, rest);
      const swings = turnedOn(swinger(time));
      const passes = backOnChest(mixing(seenFromChest(swings), seenFromChest(on), gone(time, LETS_GO, LETS_GO + PASSES)));
      // The foot he stands on stays there, and the other gets to where the swing puts it down.
      return { ...passes, footL: swings.footL, footTurnL: swings.footTurnL, footR: on.footR, footTurnR: on.footTurnR };
    }
    const share = gone(time, 0.42, SETS_OFF + 0.02);
    if (share === 0) return rest;
    const goes = mixing(rest, swinger(time), share);
    // His front foot takes a step to where he turns.
    return { ...goes, footL: add(goes.footL, [0, STEP.high * Math.sin(Math.PI * share), 0]) };
  } };
}

export const ROUND_BY_THE_ANKLES: Throw = {
  apart: TWO.apart,
  grips: [{ by: 'chest', from: 0, until: PULLED }, { by: 'ankle', from: TAKES, until: LETS_GO }],
  heaves: SETS_OFF,
  floor: FLOOR,
  swings: { from: SETS_OFF, until: LETS_GO, reaches: 1.9 },
  beats: [{ is: 'sweeps', at: SWEPT - 0.03 }, { is: 'takes-hold', at: TAKES }, ...ROUNDS, { is: 'lets-go', at: LETS_GO }],
  reaches: REACHES,
  stepsBack: 0.1,
  comesNearer: SENDS,
  throws,
  goesDown,
};
