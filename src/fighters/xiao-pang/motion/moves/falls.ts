import type { Vec3 } from '../../../../geometry/sdf';
import { add } from '../../../../geometry/vec';
import { dropping, flungLegs } from '../../../../character/motion/fall';
import { ON_HIS_FEET, OUT_OF_BREATH, withHandOnChest, type Down, type Reel, type Reeling } from '../../../../character/motion/reel';
import { courseThrough, createRecoil, type Key } from '../../../../character/motion/track';
import type { PartialPose, Pose } from '../../../../character/rig/pose';
import { GUARD } from '../guard';

/*
 * He goes down like a sack: seat first, then his back, and his bulk gives once under him. To get up he rolls onto his elbow, plants his
 * free hand beside him and lifts himself off the floor over it and over his feet, which are back in their places long before he is.
 */

/** How far behind the place where he will stand again his hips lie, in metres. */
const LIES_BEHIND = 0.6;
/** How high off the floor his hips are on his back, on his seat as he comes down on it, and sitting up, in metres. */
const HIPS = { lying: 0.184, seated: 0.202, sitting: 0.217 };
/** How far a blow from the side turns him on his way down, in radians. */
const TURNS = 0.35;
/** How long his back takes to follow his seat to the floor, and how long he takes from there to his guard, in seconds. */
const BACK_FOLLOWS = 0.07;
export const RISES_AFTER = 1.04;
/** How long he lies flat before he starts to get up, in seconds. */
export const LIES_FOR = 0.29;
/** How long before that he is up on his feet again. */
const STEADIES = 0.1;
/** For how long he is down if his back hits the floor by then. */
export const downFrom = (floor: number): Down => ({ liesFrom: floor, downUntil: floor + RISES_AFTER - STEADIES });

/** His free arm straight down to the floor beside him, all his weight on the palm. */
const PROPPED: PartialPose = { upperArmR: [0.83, -1.15, 1.3], forearmR: [0.75, 0.93, 0], handR: [1.2, 0, 0], openR: [0.9, 0, 1] };

/** Where his shoulders hang once he has let go of his guard. */
export const HANGING = { shoulderL: [0.1, 0.22, 0], shoulderR: [0, -0.06, 0] } satisfies PartialPose;

/** Where his hips lie, `travel` metres in all from where he was hit, turned to a side by a blow that came from one. */
export const lyingAt = (travel: number, turned: number, height: number, share = 1): Vec3 => [-turned * 0.3 * share, height, (travel - LIES_BEHIND) * share];

/** From when his back hits the floor, at `down`, until he is in his guard again. */
export function liesAndGetsUp(down: number, travel: number, turned: number): Key[] {
  const { hips: [, standing, ahead], footL: [lx, ly, lz], footR: [rx, ry, rz], footTurnL, footTurnR } = GUARD;
  const back = { hips: lyingAt(travel, turned, HIPS.lying - 0.01), hipsTurn: [-1.6, turned, 0] } satisfies PartialPose;
  const rests = { hips: lyingAt(travel, turned, HIPS.lying), hipsTurn: [-1.6, turned, 0], torsoTurn: [-0.07, 0, 0] } satisfies PartialPose;
  return [
    { time: down, pose: { ...back, ...HANGING, ...flungLegs(back, { L: [0.75, 0.5, 0.14], R: [1.05, 1.1, 0.14] }), torsoTurn: [-0.04, 0, 0], neckTurn: [0.2, 0, 0], headTurn: [0.15, 0, 0], upperArmR: [-0.12, -0.62, 0.3], forearmR: [0.3, 0.5, 0], openR: [0.9, 0, 0], kick: [1, 1, 1], face: [1.4, 1, 0], mouth: [0, 1, 0.3] } },
    { time: down + 0.1, pose: { neckTurn: [-0.13, 0.05, 0], headTurn: [-0.1, 0.06, 0] } },
    { time: down + 0.16, pose: { footL: [lx, ly, lz + travel], footR: [rx, ry, rz + travel], footTurnL: [0, footTurnL[1], 0.1], footTurnR: [0.1, -0.5, -0.1], kick: [0, 0, 1] } },
    { time: down + 0.18, pose: { ...rests, neckTurn: [-0.12, 0.08, 0], headTurn: [-0.1, 0.1, 0], upperArmR: [-0.18, -0.66, 0.3], forearmR: [0.35, 0.4, 0], face: [0.7, 0.9, 0], mouth: [0, 0.5, 0] } },
    { time: down + LIES_FOR, pose: { ...rests, ...HANGING, neckTurn: [-0.1, 0.1, 0], headTurn: [-0.08, 0.08, 0], upperArmR: [-0.2, -0.75, 0.25], face: [0.7, 0.6, 0] } },
    // Chin on his chest, over onto his elbow, and up he sits.
    { time: down + 0.42, pose: { hips: add(lyingAt(travel, turned, HIPS.sitting), [-0.02, -0.02, 0]), hipsTurn: [-1.12, turned * 0.8 - 0.3, 0.15], torsoTurn: [0.3, -0.2, 0.15], neckTurn: [0.3, 0.2, -0.05], headTurn: [0.2, 0.2, 0], shoulderR: [0.1, -0.05, 0], upperArmR: [-0.27, -0.7, -1.01], forearmR: [1.12, 0.93, 0], handR: [0.2, 0, 0], openR: [0.6, 0, 1], face: [1.1, 0.4, 0] } },
    // His palm goes flat on the floor beside him, and stays there while he lifts all of himself off it.
    { time: down + 0.56, pose: { hips: add(lyingAt(travel, turned, HIPS.sitting), [-0.02, 0, 0.03]), hipsTurn: [-0.5, turned * 0.4 - 0.3, 0.12], torsoTurn: [0.45, -0.15, 0.2], neckTurn: [0.15, 0.3, -0.08], headTurn: [-0.05, 0.2, -0.05], shoulderR: [0.12, 0, 0], ...PROPPED, mouth: [0, 0.2, 0], kick: [0, 0, 1] } },
    { time: down + 0.7, pose: { hips: [-turned * 0.15 - 0.05, 0.34, travel - 0.36], hipsTurn: [0.05, -0.42, 0.18], torsoTurn: [0.5, -0.2, 0.24], neckTurn: [0, 0.35, -0.08], headTurn: [-0.24, 0.2, -0.06], shoulderR: [0.12, 0.02, 0], ...PROPPED, upperArmR: [0.64, -1.05, 1.25], forearmR: [0.54, 0.93, 0], face: [1.4, 0.3, 0] } },
    { time: down + 0.8, pose: { hips: [-0.04, 0.52, travel - 0.16], hipsTurn: [0.3, -0.5, 0.12], torsoTurn: [0.62, -0.25, 0.16], headTurn: [-0.4, 0.24, -0.02], shoulderR: [-0.04, 0.05, 0], upperArmR: [0.99, -0.88, 1.2], forearmR: [0.2, 0.9, 0], handR: [0.4, 0, 0], openR: [0.6, 0, 0], kick: [0, 0, 0.4] } },
    { time: down + 0.92, pose: { hips: [-0.01, 0.76, travel + ahead - 0.01], hipsTurn: [0.24, -0.5, 0.04], torsoTurn: [0.5, -0.22, 0.02], headTurn: [-0.38, 0.26, 0], footTurnL, footTurnR, face: [0.8, 0.2, 0], openR: [0, 0, 0], handR: GUARD.handR, kick: [0, 0, 0.1] } },
    { time: down + RISES_AFTER - 0.02, pose: { hips: [0, standing - 0.05, travel + ahead + 0.01], kick: [0, 0, 0] } },
  ];
}

/** How long it takes him to come down on his seat once his feet are swept away, in seconds, and how fast his weight is on its way as they go, in metres a second: nothing that heavy hangs in the air. */
const SWEPT = { seat: 0.25, sinks: 1.4 };

/** Both feet go from under him and all his weight straight down between them: he hits the floor with his seat before he has got a hand to it. */
const sweep: Reel = {
  push: 0.45,
  create: (travel, way) => {
    const turned = way[0] * TURNS;
    const [x, y, z] = GUARD.hips;
    const { seat, sinks } = SWEPT;
    const down = seat + BACK_FOLLOWS;
    const pull = (2 * (y - HIPS.seated - sinks * seat)) / seat ** 2;
    const heightAt = (time: number) => y - sinks * time - (pull * time ** 2) / 2;
    const speedAt = (time: number) => ({ hips: [0, -sinks - pull * time, (0.93 * (travel - LIES_BEHIND) - z) / seat] } satisfies PartialPose);
    const tipping = { hips: [x, heightAt(0.08), z + (travel - LIES_BEHIND) * 0.24], hipsTurn: [-0.2, -0.4 + turned * 0.4, 0] } satisfies PartialPose;
    const falling = { hips: lyingAt(travel, turned, heightAt(0.165), 0.6), hipsTurn: [-0.55, turned * 0.9 - 0.1, 0] } satisfies PartialPose;
    const seated = { hips: lyingAt(travel, turned, HIPS.seated, 0.93), hipsTurn: [-0.95, turned, 0] } satisfies PartialPose;
    return withHandOnChest(GUARD, createRecoil(GUARD, down + RISES_AFTER, [
      { time: 0.05, pose: { face: [1.2, 0.2, 0], mouth: [0, 0.6, 0], headTurn: [0.2, 0.2, 0] } },
      { time: 0.08, speed: speedAt(0.08), pose: { ...tipping, ...flungLegs(tipping, { L: [0.85, 0.7, 0.1 + way[0] * 0.65], R: [0.6, 1.25, 0.08] }), torsoTurn: [0.4, 0, 0], kick: [0.8, 0.6, 0.2], upperArmR: [0.9, -0.3, 0.3], forearmR: [1.1, 0.4, 0], openR: [0.8, 0, 0] } },
      { time: 0.165, speed: speedAt(0.165), pose: { ...falling, ...flungLegs(falling, { L: [1.1, 0.35, 0.14], R: [1.05, 0.95, 0.14] }), torsoTurn: [0.5, 0, 0], neckTurn: [0.15, 0, 0], headTurn: [0.1, 0, 0], kick: [1, 1, 1], upperArmR: [0.2, -0.2, 0.2], forearmR: [0.6, 0.3, 0] } },
      { time: seat, pose: { ...seated, ...flungLegs(seated, { L: [0.95, 0.35, 0.16], R: [1.05, 0.8, 0.16] }), ...HANGING, torsoTurn: [0.5, 0, 0], neckTurn: [0.4, 0, 0], headTurn: [0.3, 0, 0], upperArmR: [-0.2, -0.75, 0.1], forearmR: [0.4, 0.4, 0] } },
      ...liesAndGetsUp(down, travel, turned),
    ], travel), handAsHeFalls(down), downFrom(down));
  },
};

/** The hand he guards with is flung up, and falls to his belly, where it stays until he stands. */
export const handAsHeFalls = (down: number) => courseThrough([[0, [0, 0, 0]], [0.12, [0.08, 0.04, 0.02]], [down + 0.05, [0.02, -0.08, -0.02]], [down + 0.4, [0, -0.05, 0]], [down + RISES_AFTER, [0, 0, 0]]]);

/** From a blow in the air until he is on his seat, with his back on the floor at `down`: all the lift goes out of him, he folds round it and tips over backwards with his legs in the air. */
export function tippedOver(travel: number, way: Vec3, rise: number): { found: Pose; keys: Key[]; down: number; turned: number } {
  const turned = way[0] * TURNS;
  const drop = dropping({ standing: GUARD.hips[1], rise, to: HIPS.seated, up: 0.3 + 1.6 * way[1] });
  const seat = drop.lands;
  const along = (share: number, pitch: number) => ({
    hips: lyingAt(travel, turned, drop.heightAt(share * seat), share * 0.95), hipsTurn: [pitch, GUARD.hipsTurn[1] * (1 - share) ** 2 + turned * share, 0],
  } satisfies PartialPose);
  const speedAt = (share: number) => ({ hips: [0, drop.speedAt(share * seat), (0.95 * (travel - LIES_BEHIND)) / seat] } satisfies PartialPose);
  const [found, hit, tipped, seated] = [along(0, 0.05), along(0.24, -0.25), along(0.6, -0.72), along(1, -1.15)];
  return { down: seat + BACK_FOLLOWS, turned, found: { ...GUARD, ...found, ...flungLegs(found, { L: [1, 1.4, 0.08], R: [0.6, 1.4, 0.08] }), kick: [1, 1, 0.3] }, keys: [
    { time: 0.05, pose: { neckTurn: [0.04 + 0.3 * way[2], 0.4 + 0.2 * way[0], 0], headTurn: [0.35 * way[2], 0.24 + 0.3 * way[0], 0], face: [1.3, 1, 0], mouth: [0, 0.8, 0] } },
    { time: 0.24 * seat, speed: speedAt(0.24), pose: { ...hit, ...flungLegs(hit, { L: [1.25, 1.2, 0.08], R: [0.75, 1.3, 0.08] }), torsoTurn: [0.4, 0, 0], kick: [1, 1, 0.8], upperArmR: [1.1, 0.05, 0.3], forearmR: [0.9, 0.4, 0], openR: [0.9, 0, 0] } },
    { time: 0.6 * seat, speed: speedAt(0.6), pose: { ...tipped, ...flungLegs(tipped, { L: [1.3, 0.7, 0.14], R: [1.05, 1, 0.14] }), torsoTurn: [0.3, 0, 0], neckTurn: [0.2, 0, 0], headTurn: [0.2, 0, 0], kick: [1, 1, 1], upperArmR: [0.35, -0.05, 0.2], forearmR: [0.6, 0.3, 0] } },
    { time: seat, pose: { ...seated, ...flungLegs(seated, { L: [1.2, 0.6, 0.16], R: [1.3, 1, 0.16] }), ...HANGING, torsoTurn: [0.35, 0, 0], neckTurn: [0.35, 0, 0], headTurn: [0.25, 0, 0], upperArmR: [-0.2, -0.6, 0.1], forearmR: [0.4, 0.4, 0] } },
  ] };
}

/** When his back hits the floor as he is knocked flat off his feet, in seconds. */
export const FLAT_BY = 0.5;

/** Knocked down on his feet: his head and shoulders are thrown back and he topples after them over his heels like a tree. Nothing lifts him, and his legs only leave the floor once he is most of the way down. */
export function toppling(travel: number, way: Vec3): { keys: Key[]; turned: number } {
  const turned = way[0] * TURNS;
  const [x, , z] = GUARD.hips;
  const { footR: [rx, , rz], footTurnR: [, heading] } = GUARD;
  const ends = lyingAt(travel, turned, 0)[2];
  const at = (share: number, height: number): Vec3 => [x - turned * 0.3 * share, height, z + (ends - z) * share];
  /** How fast his hips go down, and how much of their way back they are on in a second. */
  const falls = (down: number, back: number) => ({ hips: [0, -down, (ends - z) * back] }) satisfies PartialPose;
  const rocks = { hips: at(0.1, 0.93), hipsTurn: [-0.22, -0.46 + turned * 0.3, 0] } satisfies PartialPose;
  const topples = { hips: at(0.36, 0.81), hipsTurn: [-0.62, -0.3 + turned * 0.6, 0] } satisfies PartialPose;
  const drops = { hips: at(0.72, 0.5), hipsTurn: [-1.15, turned - 0.1, 0] } satisfies PartialPose;
  const front = flungLegs(topples, { L: [0.6, 0.35, 0.12], R: [0, 0, 0] });
  return { turned, keys: [
    { time: 0.05, pose: { neckTurn: [0.1 + 0.34 * way[2], 0.24 + 0.3 * way[0], 0], headTurn: [-0.2 + 0.5 * way[2], 0.26 + 0.4 * way[0], 0], face: [1.3, 1, 0], ...OUT_OF_BREATH } },
    { time: 0.13, speed: falls(0.45, 1.3), pose: { ...rocks, torsoTurn: [-0.24, -0.1, 0], footL: [GUARD.footL[0], 0.095, GUARD.footL[2]], footTurnL: [-0.2, GUARD.footTurnL[1], 0.05], shoulderR: [0.1, -0.2, 0], upperArmR: [0.5, -0.1, 0.6], forearmR: [0.8, 0.4, 0], openR: [0.9, 0, 0] } },
    { time: 0.27, speed: falls(1.6, 2.4), pose: { ...topples, footL: front.footL!, footTurnL: front.footTurnL!, footR: [rx, 0.03, rz], footTurnR: [-0.12, heading, -0.1], torsoTurn: [-0.26, 0, 0], neckTurn: [0.05, 0.05, 0], headTurn: [0, 0.05, 0], kick: [0.9, 0, 0.6], upperArmR: [0.15, 0.05, 0.4], forearmR: [0.5, 0.4, 0] } },
    { time: 0.4, speed: falls(2.9, 2.9), pose: { ...drops, ...flungLegs(drops, { L: [0.7, 0.3, 0.14], R: [0.4, 0.5, 0.14] }), torsoTurn: [-0.12, 0, 0], neckTurn: [0.24, 0, 0], headTurn: [0.18, 0, 0], kick: [1, 1, 1], upperArmR: [0, -0.3, 0.3], forearmR: [0.4, 0.45, 0] } },
  ] };
}

function knockedFlat(travel: number, way: Vec3): Reeling {
  const { keys, turned } = toppling(travel, way);
  return withHandOnChest(GUARD, createRecoil(GUARD, FLAT_BY + RISES_AFTER, [...keys, ...liesAndGetsUp(FLAT_BY, travel, turned)], travel), handAsHeFalls(FLAT_BY), downFrom(FLAT_BY));
}

/** In the air a blow tips him over. On his feet nothing lifts him: he topples from where they are. */
const aloft: Reel = {
  push: 0.5,
  create: (travel, way, rise) => {
    if (rise <= ON_HIS_FEET) return knockedFlat(travel, way);
    const { found, keys, down, turned } = tippedOver(travel, way, rise);
    return withHandOnChest(GUARD, createRecoil(GUARD, down + RISES_AFTER, [...keys, ...liesAndGetsUp(down, travel, turned)], travel, {}, found), handAsHeFalls(down), downFrom(down));
  },
};

export const FALLS = { sweep, aloft };
