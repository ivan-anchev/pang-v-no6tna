import type { Vec3 } from '../../../../geometry/sdf';
import { flungLegs } from '../../../../character/motion/fall';
import { OUT_OF_BREATH, type Floored } from '../../../../character/motion/reel';
import type { Key } from '../../../../character/motion/track';
import type { PartialPose } from '../../../../character/rig/pose';
import { isFromBelow } from '../../../../fight/presence';
import { GUARD } from '../guard';
import { HIPS, ON_HIS_BELLY, TURNS, lyingAt, type Flung } from './lying';

/*
 * How a blow that finds him on his feet has him off them, up to when his back is on the floor.
 */

/** One way of going over: all of him up to when his back is on the floor, at `down`, turned to a side by a blow that came from one. */
export interface KnockedOver {
  keys: Key[];
  down: number;
  turned: number;
  /** The moment of it that the pause at the blow is there to show, if there is one. */
  heldAt: number | null;
  /** Where the hand he guards with goes on the way, as his chest sees it. */
  hand: Flung;
}

/** When his back hits the floor as he is knocked flat off his feet, in seconds. */
export const FLAT_BY = 0.5;

/** His hips on their way from his guard to where they lie: what share of it they have gone, and how high they are, in metres. */
const onTheWay = (travel: number, turned: number) => {
  const [x, , z] = GUARD.hips;
  const ends = lyingAt(travel, turned, 0)[2];
  return {
    at: (share: number, height: number): Vec3 => [x - turned * 0.3 * share, height, z + (ends - z) * share],
    /** How fast his hips go down, and how much of their way back they are on in a second. */
    falls: (down: number, back: number) => ({ hips: [0, -down, (ends - z) * back] }) satisfies PartialPose,
  };
};

/**
 * Struck on the head: it snaps back, and for a moment there is nobody home. His shoulders go after it, then both knees give under him, and he goes
 * down backwards with his arms loose, onto his seat and on over his back. Nothing lifts him, and his feet only leave the floor once he is most of the way down.
 */
function crumpling(travel: number, way: Vec3): KnockedOver {
  const turned = way[0] * TURNS;
  const { at, falls } = onTheWay(travel, turned);
  const { footL: [lx, , lz], footR: [rx, , rz], footTurnL: [, headingL], footTurnR: [, headingR] } = GUARD;
  const seat = FLAT_BY - 0.065;
  const rocks = { hips: at(0.1, 0.92), hipsTurn: [-0.2, -0.46 + turned * 0.3, 0] } satisfies PartialPose;
  const gives = { hips: at(0.37, 0.7), hipsTurn: [-0.4, -0.3 + turned * 0.6, 0.06] } satisfies PartialPose;
  const drops = { hips: at(0.76, 0.3), hipsTurn: [-0.72, turned - 0.12, 0.05] } satisfies PartialPose;
  const seated = { hips: at(0.9, HIPS.seated), hipsTurn: [-0.9, turned - 0.06, 0.03] } satisfies PartialPose;
  return { down: FLAT_BY, turned, heldAt: null, hand: [[0.12, [0.08, 0.04, 0.02]], [0.3, [0.12, -0.28, -0.02]], [FLAT_BY + 0.05, ON_HIS_BELLY]], keys: [
    { time: 0.05, pose: { neckTurn: [0.1 + 0.34 * way[2], 0.24 + 0.3 * way[0], 0], headTurn: [-0.2 + 0.5 * way[2], 0.26 + 0.4 * way[0], 0], face: [1.3, 1, 0], ...OUT_OF_BREATH } },
    { time: 0.13, speed: falls(0.7, 1.3), pose: { ...rocks, torsoTurn: [-0.24, -0.1, 0], footL: [lx, 0, lz], footR: [rx, 0, rz], footTurnL: [0, headingL, 0.05], footTurnR: [0.35, headingR, 0], shoulderR: [0.1, -0.2, 0], upperArmR: [0.7, -0.5, 0.5], forearmR: [0.7, 0.4, 0], openR: [0.9, 0.6, 0] } },
    { time: 0.27, speed: falls(2.5, 2.5), pose: { ...gives, footL: [lx, 0.015, lz - 0.14], footR: [rx, 0, rz + 0.02], footTurnL: [-0.05, headingL, 0.16], footTurnR: [0.75, headingR, -0.12], torsoTurn: [-0.12, 0, 0.06], neckTurn: [-0.22, 0.08, 0.1], headTurn: [-0.2, 0.08, 0.1], kick: [0, 0, 0.5], upperArmR: [0.35, -0.9, 0.3], forearmR: [0.35, 0.3, 0] } },
    { time: 0.4, speed: falls(2.9, 2.8), pose: { ...drops, ...flungLegs(drops, { L: [1.07, 0.7, 0.2], R: [1.35, 1.4, 0.22] }, { L: 0.4, R: 0.45 }), torsoTurn: [0.1, 0, 0.05], neckTurn: [0.02, 0.05, 0.06], headTurn: [-0.05, 0.05, 0.06], kick: [1, 1, 1], upperArmR: [0.5, -0.5, 0.3], forearmR: [0.3, 0.3, 0] } },
    { time: seat, pose: { ...seated, ...flungLegs(seated, { L: [0.98, 0.62, 0.2], R: [1.26, 1.36, 0.22] }), torsoTurn: [0.2, 0, 0.03], neckTurn: [0.22, 0, 0.03], headTurn: [0.12, 0, 0.03] } },
  ] };
}

/** How long it takes a blow into his belly to fold him, which the pause at it shows, in seconds. */
const FOLDS = 0.05;
/** A pause that shows nothing takes him only so far into what comes after it. He is on his back no sooner for the rest. */
const HARDLY = 0.015;

/**
 * Folded round what has got him in the belly. His hips go back first and leave his head, his arms and his feet behind. He drops onto his seat with
 * his heels dragged after him over the floor, and only then rolls out onto his back. His arms and his head get there last.
 */
function folding(travel: number, way: Vec3): KnockedOver {
  const turned = way[0] * TURNS;
  const { at, falls } = onTheWay(travel, turned);
  const down = FLAT_BY + FOLDS - HARDLY;
  const seat = down - 0.1;
  const { footL: [lx, , lz], footR: [rx, , rz], footTurnL: [, headingL], footTurnR: [, headingR] } = GUARD;
  const folded = { hips: at(0.17, 0.95), hipsTurn: [0.32, -0.46 + turned * 0.2, 0] } satisfies PartialPose;
  const sinks = { hips: at(0.45, 0.82), hipsTurn: [0.26, -0.36 + turned * 0.5, 0] } satisfies PartialPose;
  const drops = { hips: at(0.77, 0.5), hipsTurn: [0.1, -0.2 + turned * 0.8, 0] } satisfies PartialPose;
  const seated = { hips: at(0.95, HIPS.seated), hipsTurn: [-0.4, turned - 0.06, 0] } satisfies PartialPose;
  const rolls = { hips: at(0.985, 0.19), hipsTurn: [-1.12, turned, 0] } satisfies PartialPose;
  return { down, turned, heldAt: FOLDS, hand: [[FOLDS, [0.06, 0.24, 0.12]], [0.2, [0.02, 0.24, 0.24]], [down - 0.1, [0.03, 0.18, 0.18]], [down, [0.04, 0.06, 0.1]], [down + 0.08, [0.03, 0, 0.05]], [down + 0.18, ON_HIS_BELLY]], keys: [
    { time: FOLDS, pose: { ...folded, torsoTurn: [1.05, -0.1, 0], neckTurn: [0.1, 0.1, 0], headTurn: [-0.15, 0.1, 0], footL: [lx, 0, lz], footR: [rx, 0, rz], footTurnL: [0, headingL, 0.05], footTurnR: [0.3, headingR, 0], kick: [0, 0, 0], shoulderL: [0.14, 0.2, 0], shoulderR: [0.14, 0.1, 0], upperArmR: [1.55, 0.4, 0.2], forearmR: [0.35, 0.3, 0], openR: [0.9, 0, 0], face: [1.5, 1, 0], mouth: [0, 1, 0.35] } },
    { time: 0.17, speed: falls(1.4, 2.4), pose: { ...sinks, ...flungLegs(sinks, { L: [1.02, 0.24, 0.1], R: [1.2, 0.78, 0.12] }, { L: 0.4, R: 0.35 }), kick: [1, 1, 0.3], torsoTurn: [1.05, -0.06, 0], neckTurn: [0.4, 0.05, 0], headTurn: [0.25, 0.05, 0] } },
    { time: 0.31, speed: falls(2.8, 1.9), pose: { ...drops, ...flungLegs(drops, { L: [1.52, 0.46, 0.14], R: [1.72, 0.97, 0.16] }, { L: 0.25, R: 0.2 }), torsoTurn: [1.05, 0, 0], neckTurn: [0.4, 0, 0], headTurn: [0.28, 0, 0], kick: [1, 1, 0.7], upperArmR: [1.55, 0.55, 0.2], forearmR: [0.25, 0.3, 0] } },
    { time: seat, pose: { ...seated, ...flungLegs(seated, { L: [1.38, 0.42, 0.16], R: [1.6, 0.93, 0.18] }, { L: 0.1, R: 0.2 }), torsoTurn: [1, 0, 0], neckTurn: [0.45, 0, 0], headTurn: [0.35, 0, 0], kick: [1, 1, 1] } },
    { time: seat + 0.05, pose: { ...rolls, ...flungLegs(rolls, { L: [1.1, 0.6, 0.15], R: [1.3, 1.1, 0.16] }), torsoTurn: [0.6, 0, 0], neckTurn: [0.45, 0, 0], headTurn: [0.3, 0, 0], upperArmR: [1.5, 0.2, 0.2], forearmR: [0.35, 0.3, 0] } },
  ] };
}

/**
 * Bent double over what has come up under his ribs, which has him on his toes and then off them. It leaves his legs hanging. His head and his arms
 * come up again as he goes over backwards, and he falls from up there, seat first.
 */
function lifted(travel: number, way: Vec3): KnockedOver {
  const turned = way[0] * TURNS;
  const { at, falls } = onTheWay(travel, turned);
  const down = FLAT_BY + FOLDS - HARDLY;
  const seat = down - 0.085;
  const { footL: [lx, , lz], footR: [rx, , rz], footTurnL: [, headingL], footTurnR: [, headingR] } = GUARD;
  const over = { hips: at(0.14, 1.04), hipsTurn: [0.52, -0.46 + turned * 0.2, 0] } satisfies PartialPose;
  const highest = { hips: at(0.2, 1.06), hipsTurn: [0.42, -0.42 + turned * 0.3, 0] } satisfies PartialPose;
  const tips = { hips: at(0.42, 0.97), hipsTurn: [-0.08, -0.32 + turned * 0.5, 0] } satisfies PartialPose;
  const drops = { hips: at(0.7, 0.68), hipsTurn: [-0.55, -0.18 + turned * 0.8, 0] } satisfies PartialPose;
  const seated = { hips: at(0.95, HIPS.seated), hipsTurn: [-0.95, turned - 0.05, 0] } satisfies PartialPose;
  return { down, turned, heldAt: FOLDS, hand: [[FOLDS, [0.08, 0.02, 0.08]], [0.2, [0.08, 0.14, 0.14]], [down, [0.05, 0.08, 0.06]], [down + 0.08, [0.03, 0, 0.03]], [down + 0.18, ON_HIS_BELLY]], keys: [
    { time: FOLDS, pose: { ...over, torsoTurn: [1, -0.1, 0], neckTurn: [0.3, 0.1, 0], headTurn: [0.1, 0.1, 0], footL: [lx, 0, lz - 0.02], footR: [rx, 0, rz + 0.02], footTurnL: [0.5, headingL, 0.05], footTurnR: [0.6, headingR, 0], kick: [0.1, 0.1, 0], shoulderL: [0.16, 0.2, 0], shoulderR: [0.16, 0.1, 0], upperArmR: [1.4, -0.1, 0.2], forearmR: [0.7, 0.2, 0], openR: [0.9, 0, 0], face: [1.5, 1, 0], mouth: [0, 1, 0.35] } },
    { time: 0.09, speed: falls(0, 1.6), pose: { ...highest, ...flungLegs(highest, { L: [0.84, 0.12, 0.08], R: [0.7, 0.5, 0.08] }, { L: 0.5, R: 0.6 }), torsoTurn: [1, -0.08, 0], kick: [0.6, 0.6, 0.3] } },
    { time: 0.2, speed: falls(1.6, 2.3), pose: { ...tips, ...flungLegs(tips, { L: [0.6, 0.6, 0.1], R: [0.2, 0.75, 0.1] }, { L: 0.5, R: 0.6 }), kick: [1, 1, 0.7], torsoTurn: [0.8, 0, 0], neckTurn: [0.1, 0.05, 0], headTurn: [-0.1, 0.05, 0], upperArmR: [1.3, 0.35, 0.3], forearmR: [0.4, 0.3, 0] } },
    { time: 0.32, speed: falls(3.3, 2.3), pose: { ...drops, ...flungLegs(drops, { L: [0.95, 0.65, 0.13], R: [0.72, 0.85, 0.14] }), torsoTurn: [0.6, 0, 0], neckTurn: [0.2, 0, 0], headTurn: [0.15, 0, 0], kick: [1, 1, 1], upperArmR: [1.1, 0.4, 0.4], forearmR: [0.4, 0.4, 0] } },
    { time: seat, pose: { ...seated, ...flungLegs(seated, { L: [1, 0.55, 0.15], R: [1.12, 1, 0.16] }), torsoTurn: [0.55, 0, 0], neckTurn: [0.45, 0, 0], headTurn: [0.35, 0, 0], upperArmR: [1, 0.2, 0.4], forearmR: [0.5, 0.4, 0] } },
  ] };
}

/** What a blow does to him that floors him where he stands. */
export function knockedOver(travel: number, way: Vec3, { zone, height }: Floored): KnockedOver {
  if (zone === 'head') return crumpling(travel, way);
  return isFromBelow(height) ? lifted(travel, way) : folding(travel, way);
}
