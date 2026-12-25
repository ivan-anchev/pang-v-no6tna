import type { Vec3 } from '../../../../geometry/sdf';
import { add } from '../../../../geometry/vec';
import { dropping, flungLegs } from '../../../../character/motion/fall';
import { knocked, withHandOnChest, type Knock, type Reel } from '../../../../character/motion/reel';
import { courseThrough, createRecoil, stayingAt, type Key } from '../../../../character/motion/track';
import type { PartialPose, Pose } from '../../../../character/rig/pose';
import { GUARD } from '../guard';

/*
 * He goes down like a sack: seat first, then his back, and his bulk gives once under him. To get up he sits up, pushes himself
 * off the floor with his free hand and drives up over his feet, which are back in their places long before he is.
 */

/** How far behind the place where he will stand again his hips lie, in metres. */
const LIES_BEHIND = 0.6;
/** How high off the floor his hips are on his back, on his seat as he comes down on it, and sitting up, in metres. */
const HIPS = { lying: 0.184, seated: 0.202, sitting: 0.217 };
/** How far a blow from the side turns him on his way down, in radians. */
const TURNS = 0.35;
/** How long his back takes to follow his seat to the floor, and how long he takes from there to his guard, in seconds. */
const BACK_FOLLOWS = 0.07;
const GETS_UP = 0.92;
/** How long before that he is up on his feet again. */
const STEADIES = 0.1;

/** Where his hips lie, `travel` metres in all from where he was hit, turned to a side by a blow that came from one. */
const lyingAt = (travel: number, turned: number, height: number, share = 1): Vec3 => [-turned * 0.3 * share, height, (travel - LIES_BEHIND) * share];

/** From when his back hits the floor, at `down`, until he is in his guard again. */
function liesAndGetsUp(down: number, travel: number, turned: number): Key[] {
  const { hips: [, standing, ahead], footL: [lx, ly, lz], footR: [rx, ry, rz], footTurnL, footTurnR } = GUARD;
  const back = { hips: lyingAt(travel, turned, HIPS.lying - 0.01), hipsTurn: [-1.6, turned, 0] } satisfies PartialPose;
  const rests = { hips: lyingAt(travel, turned, HIPS.lying), hipsTurn: [-1.6, turned, 0], torsoTurn: [-0.07, 0, 0] } satisfies PartialPose;
  return [
    { time: down, pose: { ...back, ...flungLegs(back, { L: [0.75, 0.5, 0.14], R: [1.05, 1.1, 0.14] }), torsoTurn: [-0.04, 0, 0], neckTurn: [0.2, 0, 0], headTurn: [0.15, 0, 0], upperArmR: [-0.12, -0.62, 0.3], forearmR: [0.3, 0.5, 0], openR: [0.9, 0, 0], kick: [1, 1, 1], face: [1.4, 1, 0], mouth: [0, 1, 0.3] } },
    { time: down + 0.1, pose: { neckTurn: [-0.13, 0.05, 0], headTurn: [-0.1, 0.06, 0] } },
    { time: down + 0.16, pose: { footL: [lx, ly, lz + travel], footR: [rx, ry, rz + travel], footTurnL: [0, footTurnL[1], 0.1], footTurnR: [0.1, -0.5, -0.1], kick: [0, 0, 1] } },
    { time: down + 0.18, pose: { ...rests, neckTurn: [-0.12, 0.08, 0], headTurn: [-0.1, 0.1, 0], upperArmR: [-0.18, -0.66, 0.3], forearmR: [0.35, 0.4, 0], face: [0.7, 0.9, 0], mouth: [0, 0.5, 0] } },
    { time: down + 0.29, pose: { ...rests, neckTurn: [-0.1, 0.1, 0], headTurn: [-0.08, 0.08, 0], upperArmR: [-0.2, -0.75, 0.25], face: [0.7, 0.6, 0] } },
    // Chin on his chest, and up he sits.
    { time: down + 0.4, pose: { hipsTurn: [-1.15, turned * 0.8, 0], torsoTurn: [0.35, 0, 0], neckTurn: [0.3, 0.1, 0], headTurn: [0.2, 0, 0], upperArmR: [-0.4, -0.9, 0.1], forearmR: [0.4, 0.3, 0] } },
    { time: down + 0.52, pose: { hips: add(lyingAt(travel, turned, HIPS.sitting), [0, 0, 0.03]), hipsTurn: [-0.45, turned * 0.4 - 0.1, 0], torsoTurn: [0.55, 0, 0], neckTurn: [0.15, 0.2, 0], headTurn: [0.05, 0.15, 0], upperArmR: [-0.45, -1.13, 0.1], forearmR: [0.3, 0.2, 0], face: [1.2, 0.4, 0], mouth: [0, 0.2, 0], kick: [0, 0, 1] } },
    // Off the floor, his hand the last to leave it.
    { time: down + 0.64, pose: { hips: [-turned * 0.15, 0.35, travel - 0.3], hipsTurn: [0.2, -0.3, 0], torsoTurn: [0.55, -0.1, 0], neckTurn: [-0.1, 0.3, 0], headTurn: [-0.2, 0.2, 0], upperArmR: [-0.2, -1.25, 0.1], forearmR: [0.3, 0.3, 0], openR: [0.6, 0, 0] } },
    { time: down + 0.78, pose: { hips: [0, 0.66, travel + ahead - 0.02], hipsTurn: [0.22, -0.48, 0], torsoTurn: [0.4, -0.15, 0], headTurn: [-0.25, 0.22, 0], footTurnL, footTurnR, face: [0.8, 0.2, 0], openR: [0, 0, 0], kick: [0, 0, 0.25] } },
    { time: down + GETS_UP - 0.02, pose: { hips: [0, standing - 0.05, travel + ahead + 0.01], kick: [0, 0, 0] } },
  ];
}

/** The leg he stands on goes from under him and the other after it, and he sits down on nothing. */
const sweep: Reel = {
  push: 0.45,
  create: (travel, way) => {
    const turned = way[0] * TURNS;
    const [x, y, z] = GUARD.hips;
    const seat = 0.32;
    const down = seat + BACK_FOLLOWS;
    const tipping = { hips: [x, y - 0.08, z + (travel - LIES_BEHIND) * 0.16], hipsTurn: [-0.4, -0.35 + turned * 0.4, 0] } satisfies PartialPose;
    const falling = { hips: lyingAt(travel, turned, 0.62, 0.55), hipsTurn: [-0.9, turned * 0.9 - 0.1, 0] } satisfies PartialPose;
    const seated = { hips: lyingAt(travel, turned, HIPS.seated, 0.93), hipsTurn: [-1.12, turned, 0] } satisfies PartialPose;
    return withHandOnChest(GUARD, createRecoil(GUARD, down + GETS_UP, [
      { time: 0.05, pose: { face: [1.2, 0.2, 0], mouth: [0, 0.6, 0], headTurn: [0.2, 0.2, 0] } },
      { time: 0.095, pose: { ...tipping, ...flungLegs(tipping, { L: [0.7, 0.45, 0.1 + way[0] * 0.65], R: [0.25, 0.75, 0.05] }), kick: [0.75, 0.4, 0.1], upperArmR: [0.9, -0.3, 0.3], forearmR: [1.1, 0.4, 0], openR: [0.8, 0, 0] } },
      { time: 0.2, pose: { ...falling, ...flungLegs(falling, { L: [1.35, 0.3, 0.12], R: [1.0, 0.75, 0.12] }), torsoTurn: [0.3, 0, 0], neckTurn: [0.25, 0, 0], headTurn: [0.2, 0, 0], kick: [1, 1, 1], upperArmR: [0.1, -0.35, 0.2], forearmR: [0.5, 0.3, 0] } },
      { time: seat, pose: { ...seated, ...flungLegs(seated, { L: [1.15, 0.4, 0.14], R: [1.25, 0.9, 0.14] }), torsoTurn: [0.35, 0, 0], neckTurn: [0.35, 0, 0], headTurn: [0.25, 0, 0], upperArmR: [-0.25, -0.75, 0.1], forearmR: [0.4, 0.4, 0] } },
      ...liesAndGetsUp(down, travel, turned),
    ], travel), handAsHeFalls(down), down + GETS_UP - STEADIES);
  },
};

/** The hand he guards with is flung up, and falls to his belly, where it stays until he stands. */
const handAsHeFalls = (down: number) => courseThrough([[0, [0, 0, 0]], [0.12, [0.08, 0.04, 0.02]], [down + 0.05, [0.02, -0.08, -0.02]], [down + 0.4, [0, -0.05, 0]], [down + GETS_UP, [0, 0, 0]]]);

/** From a blow in the air until he is on his seat: all the lift goes out of him, he folds round it and tips over backwards with his legs in the air. */
function tippedOver(travel: number, way: Vec3, turned: number, drop: ReturnType<typeof dropping>): { found: Pose; keys: Key[] } {
  const seat = drop.lands;
  const along = (share: number, pitch: number) => ({
    hips: lyingAt(travel, turned, drop.heightAt(share * seat), share * 0.95), hipsTurn: [pitch, GUARD.hipsTurn[1] * (1 - share) ** 2 + turned * share, 0],
  } satisfies PartialPose);
  const speedAt = (share: number) => ({ hips: [0, drop.speedAt(share * seat), (0.95 * (travel - LIES_BEHIND)) / seat] } satisfies PartialPose);
  const [found, hit, tipped, seated] = [along(0, 0.05), along(0.24, -0.25), along(0.6, -0.72), along(1, -1.15)];
  return { found: { ...GUARD, ...found, ...flungLegs(found, { L: [1, 1.4, 0.08], R: [0.6, 1.4, 0.08] }), kick: [1, 1, 0.3] }, keys: [
    { time: 0.05, pose: { neckTurn: [0.04 + 0.3 * way[2], 0.4 + 0.2 * way[0], 0], headTurn: [0.35 * way[2], 0.24 + 0.3 * way[0], 0], face: [1.3, 1, 0], mouth: [0, 0.8, 0] } },
    { time: 0.24 * seat, speed: speedAt(0.24), pose: { ...hit, ...flungLegs(hit, { L: [1.25, 1.2, 0.08], R: [0.75, 1.3, 0.08] }), torsoTurn: [0.4, 0, 0], kick: [1, 1, 0.8], upperArmR: [1.1, 0.05, 0.3], forearmR: [0.9, 0.4, 0], openR: [0.9, 0, 0] } },
    { time: 0.6 * seat, speed: speedAt(0.6), pose: { ...tipped, ...flungLegs(tipped, { L: [1.3, 0.7, 0.14], R: [1.05, 1, 0.14] }), torsoTurn: [0.3, 0, 0], neckTurn: [0.2, 0, 0], headTurn: [0.2, 0, 0], kick: [1, 1, 1], upperArmR: [0.35, -0.05, 0.2], forearmR: [0.6, 0.3, 0] } },
    { time: seat, pose: { ...seated, ...flungLegs(seated, { L: [1.2, 0.6, 0.16], R: [1.3, 1, 0.16] }), torsoTurn: [0.35, 0, 0], neckTurn: [0.35, 0, 0], headTurn: [0.25, 0, 0], upperArmR: [-0.2, -0.6, 0.1], forearmR: [0.4, 0.4, 0] } },
  ] };
}

const aloft: Reel = {
  push: 0.5,
  create: (travel, way, rise) => {
    const turned = way[0] * TURNS;
    const drop = dropping({ standing: GUARD.hips[1], rise, to: HIPS.seated, up: 0.3 + 1.6 * way[1] });
    const down = drop.lands + BACK_FOLLOWS;
    const { found, keys } = tippedOver(travel, way, turned, drop);
    return withHandOnChest(GUARD, createRecoil(GUARD, down + GETS_UP, [...keys, ...liesAndGetsUp(down, travel, turned)], travel, {}, found), handAsHeFalls(down), down + GETS_UP - STEADIES);
  },
};

/** How long after his back hits the floor he is still, in seconds. */
const COMES_TO_REST = 1.1;

/** From when his back hits the floor, at `down`: it gives under him once, his legs slide out, and his head rolls over to the camera's side. */
function liesStill(down: number, travel: number, turned: number): Key[] {
  const back = { hips: lyingAt(travel, turned, HIPS.lying - 0.01), hipsTurn: [-1.6, turned, 0] } satisfies PartialPose;
  const rests = { hips: lyingAt(travel, turned, HIPS.lying), hipsTurn: [-1.6, turned, 0], torsoTurn: [-0.07, 0, 0] } satisfies PartialPose;
  const still: PartialPose = {
    ...rests, ...flungLegs(rests, { L: [0.0, 0.2, 0.2], R: [0.6, 1.5, 0.24] }, { L: 0.5, R: -0.35 }),
    neckTurn: [-0.13, -0.25, 0], headTurn: [-0.08, -0.35, 0], upperArmR: [-0.22, -0.35, 1.35], forearmR: [0.75, 0.3, 0], openR: [1, 0, 0], kick: [1, 1, 1], face: [0, 1, 0], mouth: [0, 0.25, 0],
  };
  return [
    { time: down, pose: { ...back, ...flungLegs(back, { L: [0.6, 0.35, 0.14], R: [0.95, 0.9, 0.16] }), torsoTurn: [-0.04, 0, 0], neckTurn: [0.2, 0, 0], headTurn: [0.15, 0, 0], upperArmR: [-0.12, -0.45, 0.8], forearmR: [0.6, 0.4, 0], openR: [1, 0, 0], kick: [1, 1, 1], face: [0.6, 1, 0], mouth: [0, 0.8, 0.2] } },
    { time: down + 0.1, pose: { neckTurn: [-0.13, -0.05, 0], headTurn: [-0.1, -0.05, 0], torsoTurn: [-0.07, 0, 0] } },
    { time: down + 0.34, pose: { ...flungLegs(rests, { L: [0.03, 0.2, 0.2], R: [0.66, 1.5, 0.24] }, { L: 0.5, R: -0.3 }), upperArmR: still.upperArmR! } },
    { time: down + 0.75, pose: still },
    { time: down + COMES_TO_REST, pose: still },
  ];
}

/** His head goes back and nobody is home: the knees give, and all of him comes down on his seat and then flat on his back. */
const knockout: Reel = {
  push: 0.35,
  create: (travel, way) => {
    const turned = way[0] * TURNS * 0.7;
    const [x, y, z] = GUARD.hips;
    const { footL: [lx, ly, lz], footR: [rx, ry, rz] } = GUARD;
    const seat = 0.46;
    const down = seat + 0.13;
    const buckles = { hips: [x, y - 0.24, z + (travel - LIES_BEHIND) * 0.3], hipsTurn: [-0.16, -0.4 + turned * 0.4, 0] } satisfies PartialPose;
    const falling = { hips: lyingAt(travel, turned, 0.46, 0.72), hipsTurn: [-0.55, turned * 0.8 - 0.08, 0] } satisfies PartialPose;
    const seated = { hips: lyingAt(travel, turned, HIPS.seated, 0.95), hipsTurn: [-0.95, turned, 0] } satisfies PartialPose;
    const snapped = knocked(GUARD, OUT_COLD, way);
    return stayingAt(withHandOnChest(GUARD, createRecoil(GUARD, down + COMES_TO_REST + 1, [
      { time: 0.06, pose: snapped },
      { time: 0.18, pose: { ...buckles, footTurnL: [0.1, -0.2, 0.25], footTurnR: [0.5, -0.7, -0.15], torsoTurn: [-0.1, 0, 0], neckTurn: [-0.2, 0.1, 0], headTurn: [-0.3, 0.1, 0], upperArmR: [0.8, -1.0, 0.2], forearmR: [0.9, 0.4, 0], openR: [1, 0, 0], kick: [0, 0, 0.35], face: [0.4, 1, 0] } },
      { time: 0.24, pose: { footL: [lx, ly, lz], footR: [rx, ry, rz], kick: [0, 0, 0.6] } },
      { time: 0.34, pose: { ...falling, ...flungLegs(falling, { L: [1.25, 0.85, 0.14], R: [1.2, 1.2, 0.14] }), torsoTurn: [0.2, 0, 0], neckTurn: [0.15, 0, 0], headTurn: [0.1, 0, 0], kick: [0.9, 0.9, 1], upperArmR: [0.2, -0.9, 0.2], forearmR: [0.6, 0.4, 0] } },
      { time: seat, pose: { ...seated, ...flungLegs(seated, { L: [1.1, 0.55, 0.14], R: [1.2, 0.95, 0.15] }), torsoTurn: [0.3, 0, 0], neckTurn: [0.35, 0, 0], headTurn: [0.2, 0, 0], kick: [1, 1, 1], upperArmR: [-0.1, -0.85, 0.1], forearmR: [0.5, 0.4, 0], face: [0.6, 1, 0], mouth: [0, 0.6, 0] } },
      ...liesStill(down, travel, turned),
    ], travel), handLetGo(down), Infinity), down + COMES_TO_REST);
  },
};

const OUT_COLD: Knock = {
  straight: { headTurn: [-0.5, 0, 0], neckTurn: [-0.34, 0, 0], torsoTurn: [-0.24, 0, 0], face: [0.8, 1, 0], mouth: [0, 0.6, 0] },
  across: { headTurn: [0, 0.6, -0.16], neckTurn: [0, 0.3, -0.3], torsoTurn: [0, 0.15, -0.1] },
  down: { headTurn: [0.62, 0, 0], neckTurn: [0.4, 0, 0] },
};

/** Out of the air for good. */
const knockoutAloft: Reel = {
  push: 0.5,
  create: (travel, way, rise) => {
    const turned = way[0] * TURNS;
    const drop = dropping({ standing: GUARD.hips[1], rise, to: HIPS.seated, up: 0.3 + 1.6 * way[1] });
    const down = drop.lands + BACK_FOLLOWS;
    const { found, keys } = tippedOver(travel, way, turned, drop);
    return stayingAt(withHandOnChest(GUARD, createRecoil(GUARD, down + COMES_TO_REST + 1, [...keys, ...liesStill(down, travel, turned)], travel, {}, found), handLetGo(down), Infinity), down + COMES_TO_REST);
  },
};

/** With nobody to call it back, the hand he guards with ends up on the floor beside him, still round the IQOS. */
const handLetGo = (down: number) => courseThrough([[0, [0, 0, 0]], [0.12, [0.08, 0.04, 0.02]], [down, [0.12, -0.04, -0.05]], [down + 0.22, [0.26, -0.12, -0.35]], [down + 0.3, [0.27, -0.13, -0.325]], [down + 0.42, [0.27, -0.13, -0.35]]]);

export const FALLS = { sweep, aloft, knockout, 'knockout-aloft': knockoutAloft };
