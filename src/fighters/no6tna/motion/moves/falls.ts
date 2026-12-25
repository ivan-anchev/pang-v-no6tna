import type { Vec3 } from '../../../../geometry/sdf';
import { add } from '../../../../geometry/vec';
import { dropping, flungLegs } from '../../../../character/motion/fall';
import { knocked, withHandOnChest, type Knock, type Reel } from '../../../../character/motion/reel';
import { courseThrough, createRecoil, stayingAt, type Key } from '../../../../character/motion/track';
import type { PartialPose, Pose } from '../../../../character/rig/pose';
import { GUARD } from '../guard';

/*
 * He is light: a blow turns him over in the air, his feet go higher than his head and he comes down on his shoulders. He lies no
 * longer than he has to: he draws his knees up, rocks back on his shoulders and rolls forward onto his feet, hands off the floor.
 */

/** How far behind the place where he will stand again his hips lie, in metres. */
const LIES_BEHIND = 0.52;
/** How high off the floor his hips are on his back, as he comes down on his shoulders, and drawn up over them, in metres. */
const HIPS = { lying: 0.133, landing: 0.206, rocking: 0.27, rolling: 0.17 };
/** How far a blow from the side turns him on his way down, in radians. */
const TURNS = 0.45;
/** How long he takes from the floor to his guard, in seconds, and how long before that he is steady on his feet. */
const GETS_UP = 0.86;
const STEADIES = 0.1;

/** Where his hips lie, `travel` metres in all from where he was hit, turned to a side by a blow that came from one. */
const lyingAt = (travel: number, turned: number, height: number, share = 1): Vec3 => [-turned * 0.26 * share, height, (travel - LIES_BEHIND) * share];

/** From when his shoulders hit the floor, at `down`, until he is in his guard again. */
function liesAndRollsUp(down: number, travel: number, turned: number): Key[] {
  const { hips: [, standing, ahead], footL: [lx, ly, lz], footR: [rx, ry, rz], footTurnL, footTurnR } = GUARD;
  const lands = { hips: lyingAt(travel, turned, HIPS.landing, 0.97), hipsTurn: [-1.72, turned, 0] } satisfies PartialPose;
  const slaps = { hips: lyingAt(travel, turned, HIPS.lying), hipsTurn: [-1.55, turned, 0] } satisfies PartialPose;
  const rocks = { hips: add(lyingAt(travel, turned, HIPS.rocking), [0, 0, -0.12]), hipsTurn: [-1.92, turned, 0] } satisfies PartialPose;
  const rolls = { hips: add(lyingAt(travel, turned, HIPS.rolling), [0, 0, 0.12]), hipsTurn: [-0.95, turned * 0.6 - 0.1, 0] } satisfies PartialPose;
  return [
    { time: down, pose: { ...lands, ...flungLegs(lands, { L: [0.75, 0.5, 0.1], R: [0.45, 0.6, 0.1] }), torsoTurn: [0.1, 0, 0], neckTurn: [0.35, 0, 0], headTurn: [0.25, 0, 0], upperArmR: [0, -0.35, 0.2], forearmR: [0.25, 0.4, 0], openR: [1, 0, 0], kick: [1, 1, 1], face: [1.4, 1, 0], mouth: [0, 1, 0.3] } },
    { time: down + 0.1, pose: { ...slaps, ...flungLegs(slaps, { L: [0.85, 0.95, 0.12], R: [0.55, 1, 0.12] }), torsoTurn: [-0.02, 0, 0], neckTurn: [-0.1, 0, 0], headTurn: [-0.24, 0.1, 0], upperArmR: [0.04, -0.4, 0] } },
    { time: down + 0.22, pose: { ...slaps, ...flungLegs(slaps, { L: [1.1, 1.75, 0.14], R: [0.9, 1.6, 0.14] }), torsoTurn: [0, 0, 0], neckTurn: [-0.06, 0, 0], headTurn: [-0.18, 0.15, 0], upperArmR: [0.02, -0.45, 0], forearmR: [0.25, 0.4, 0], face: [0.7, 0.6, 0], mouth: [0, 0.4, 0] } },
    // Knees to his chest, back over his shoulders.
    { time: down + 0.36, pose: { ...rocks, ...flungLegs(rocks, { L: [1.7, 1.5, 0.12], R: [1.6, 1.5, 0.12] }), torsoTurn: [0.5, 0, 0], neckTurn: [0.4, 0, 0], headTurn: [0.3, 0, 0], upperArmR: [0.3, -0.7, 0.2], forearmR: [0.6, 0.3, 0], face: [1.1, 0.3, 0], kick: [1, 1, 1] } },
    { time: down + 0.48, pose: { ...rolls, ...flungLegs(rolls, { L: [1.9, 1.85, 0.1], R: [1.85, 2.1, 0.1] }), torsoTurn: [0.75, 0, 0], neckTurn: [0.2, 0.1, 0], headTurn: [0.05, 0.1, 0], upperArmR: [0.8, -0.1, 0.3], forearmR: [0.6, 0.4, 0], openR: [0.5, 0, 0], mouth: [0, 0.2, 0] } },
    // Onto his feet, and the roll carries him on up.
    { time: down + 0.6, pose: { footL: [lx, ly, lz + travel], footR: [rx, ry, rz + travel], footTurnL: [0.15, footTurnL[1], 0.1], footTurnR: [0.5, footTurnR[1], -0.1], kick: [0, 0, 0.9] } },
    { time: down + 0.62, pose: { hips: [-turned * 0.1, 0.44, travel - 0.2], hipsTurn: [0.15, -0.35, 0], torsoTurn: [0.6, -0.1, 0], neckTurn: [-0.05, 0.35, 0], headTurn: [-0.2, 0.2, 0], upperArmR: [1, 0, 0.3], forearmR: [1.1, 0.6, 0], face: [0.6, 0.1, 0] } },
    { time: down + 0.72, pose: { hips: [0, 0.7, travel + ahead + 0.02], hipsTurn: [0.15, -0.5, 0], torsoTurn: [0.3, -0.16, 0], headTurn: [-0.15, 0.24, 0], upperArmR: [1.5, -0.2, 0.45], forearmR: [1.75, 0.7, 0], footTurnL, footTurnR, openR: [0, 0, 0], kick: [0, 0, 0.2] } },
    { time: down + GETS_UP - 0.02, pose: { hips: [0, standing - 0.03, travel + ahead + 0.01], kick: [0, 0, 0] } },
  ];
}

/** The hand with the joint is flung up, and comes to his chest, where it stays until he stands. */
const handAsHeFalls = (down: number) => courseThrough([[0, [0, 0, 0]], [0.1, [0.12, 0.06, 0.04]], [down + 0.05, [0.04, 0, 0.02]], [down + 0.36, [0.02, -0.01, 0.01]], [down + 0.6, [0.09, -0.02, 0.04]], [down + GETS_UP, [0, 0, 0]]]);

/** Both his feet are whipped out from under him, and for a moment he lies flat on nothing. */
const sweep: Reel = {
  push: 0.6,
  create: (travel, way) => {
    const turned = way[0] * TURNS;
    const [x, y, z] = GUARD.hips;
    const down = 0.38;
    const off = { hips: [x, y - 0.03, z + (travel - LIES_BEHIND) * 0.12], hipsTurn: [-0.5, -0.3 + turned * 0.5, 0] } satisfies PartialPose;
    const flat = { hips: lyingAt(travel, turned, 0.76, 0.42), hipsTurn: [-1.25, turned, 0] } satisfies PartialPose;
    const dropped = { hips: lyingAt(travel, turned, 0.48, 0.74), hipsTurn: [-1.62, turned, 0] } satisfies PartialPose;
    return withHandOnChest(GUARD, createRecoil(GUARD, down + GETS_UP, [
      { time: 0.045, pose: { face: [1.2, 0.2, 0], mouth: [0, 0.6, 0], headTurn: [0.25, 0.2, 0] } },
      { time: 0.09, pose: { ...off, ...flungLegs(off, { L: [0.95, 0.4, 0.1 + way[0] * 0.35], R: [0.65, 0.6, 0.05] }), kick: [0.95, 0.25, 0], openR: [1, 0, 0] } },
      { time: 0.115, pose: { upperArmR: [1.2, -0.2, 0.4], forearmR: [1.5, 0.6, 0] } },
      { time: 0.17, pose: { ...flat, ...flungLegs(flat, { L: [1.2, 0.2, 0.12], R: [0.95, 0.35, 0.12] }), torsoTurn: [0.1, 0, 0], neckTurn: [0.15, 0, 0], headTurn: [0.15, 0, 0], kick: [1, 1, 1], upperArmR: [0.7, -0.05, 0.3], forearmR: [0.8, 0.5, 0] } },
      { time: 0.28, pose: { ...dropped, ...flungLegs(dropped, { L: [0.95, 0.3, 0.12], R: [0.65, 0.4, 0.12] }), torsoTurn: [0.1, 0, 0], neckTurn: [0.3, 0, 0], headTurn: [0.25, 0, 0], upperArmR: [0.05, -0.1, 0.2], forearmR: [0.35, 0.4, 0] } },
      ...liesAndRollsUp(down, travel, turned),
    ], travel), handAsHeFalls(down), down + GETS_UP - STEADIES);
  },
};

/** From a blow in the air until his shoulders hit the floor: it turns him right over, his head goes back and his feet come up past it. */
function turnedOver(travel: number, way: Vec3, turned: number, drop: ReturnType<typeof dropping>): { found: Pose; keys: Key[] } {
  const down = drop.lands;
  const along = (share: number, pitch: number) => ({
    hips: lyingAt(travel, turned, drop.heightAt(share * down), share * 0.97), hipsTurn: [pitch, GUARD.hipsTurn[1] * (1 - share) ** 2 + turned * share, 0],
  } satisfies PartialPose);
  const speedAt = (share: number) => ({ hips: [0, drop.speedAt(share * down), (0.97 * (travel - LIES_BEHIND)) / down] } satisfies PartialPose);
  const [found, hit, over] = [along(0, 0), along(0.25, -0.65), along(0.62, -1.4)];
  return { found: { ...GUARD, ...found, ...flungLegs(found, { L: [0.9, 1.4, 0.08], R: [0.4, 1.4, 0.08] }), kick: [1, 1, 0.3] }, keys: [
    { time: 0.05, pose: { neckTurn: [0.1 + 0.4 * way[2], 0.25 + 0.25 * way[0], 0], headTurn: [0.5 * way[2], 0.28 + 0.35 * way[0], 0], face: [1.3, 1, 0], mouth: [0, 0.8, 0] } },
    { time: 0.25 * down, speed: speedAt(0.25), pose: { ...hit, ...flungLegs(hit, { L: [0.9, 1, 0.08], R: [0.3, 1.2, 0.08] }), torsoTurn: [-0.25, 0, 0], kick: [1, 1, 0.9], openR: [1, 0, 0] } },
    { time: 0.38 * down, pose: { upperArmR: [0.65, 0.2, 0.3], forearmR: [0.8, 0.5, 0] } },
    { time: 0.62 * down, speed: speedAt(0.62), pose: { ...over, ...flungLegs(over, { L: [1.05, 0.5, 0.14], R: [0.65, 0.75, 0.14] }), torsoTurn: [0, 0, 0], neckTurn: [0.2, 0, 0], headTurn: [0.1, 0, 0], kick: [1, 1, 1], upperArmR: [0.1, 0.05, 0.2], forearmR: [0.4, 0.4, 0] } },
  ] };
}

const aloft: Reel = {
  push: 0.8,
  create: (travel, way, rise) => {
    const turned = way[0] * TURNS;
    const drop = dropping({ standing: GUARD.hips[1], rise, to: HIPS.landing, up: 0.7 + 2 * way[1] });
    const down = drop.lands;
    const { found, keys } = turnedOver(travel, way, turned, drop);
    return withHandOnChest(GUARD, createRecoil(GUARD, down + GETS_UP, [...keys, ...liesAndRollsUp(down, travel, turned)], travel, {}, found), handAsHeFalls(down), down + GETS_UP - STEADIES);
  },
};

/** How long after his shoulders hit the floor he is still, in seconds. */
const COMES_TO_REST = 1;

/** From when his shoulders hit the floor, at `down`: he bounces once, his heels drop after him, and he lies with everything flung open. */
function liesStill(down: number, travel: number, turned: number): Key[] {
  const lands = { hips: lyingAt(travel, turned, HIPS.landing, 0.97), hipsTurn: [-1.72, turned, 0] } satisfies PartialPose;
  const lies = { hips: lyingAt(travel, turned, HIPS.lying), hipsTurn: [-1.55, turned, 0] } satisfies PartialPose;
  const still: PartialPose = {
    ...lies, ...flungLegs(lies, { L: [0.0, 0.1, 0.24], R: [0.04, 0.16, 0.22] }, { L: 0.5, R: 0.4 }),
    torsoTurn: [-0.02, 0, 0], neckTurn: [-0.1, 0.2, 0], headTurn: [-0.2, 0.35, 0], upperArmR: [-0.16, -0.05, 1.4], forearmR: [0.95, 0.4, 0], openR: [1, 0, 0], kick: [1, 1, 1], face: [0, 1, 0], mouth: [0, 0.3, 0],
  };
  return [
    { time: down, pose: { ...lands, ...flungLegs(lands, { L: [0.7, 0.4, 0.14], R: [0.4, 0.5, 0.14] }), torsoTurn: [0.1, 0, 0], neckTurn: [0.3, 0, 0], headTurn: [0.2, 0, 0], upperArmR: [0, -0.3, 0.1], forearmR: [0.25, 0.5, 0], openR: [1, 0, 0], kick: [1, 1, 1], face: [0.5, 1, 0], mouth: [0, 0.8, 0.2] } },
    { time: down + 0.1, pose: { ...lies, torsoTurn: [-0.02, 0, 0], neckTurn: [-0.1, 0, 0], headTurn: [-0.24, 0.1, 0], upperArmR: [-0.1, -0.16, 0.9], forearmR: [0.7, 0.4, 0] } },
    { time: down + 0.2, pose: flungLegs(lies, { L: [0.3, 0.3, 0.2], R: [0.16, 0.4, 0.18] }, { L: 0.5, R: 0.4 }) },
    { time: down + 0.36, pose: flungLegs(lies, { L: [0.02, 0.14, 0.24], R: [0.12, 0.3, 0.2] }, { L: 0.5, R: 0.4 }) },
    { time: down + 0.7, pose: still },
    { time: down + COMES_TO_REST, pose: still },
  ];
}

const OUT_COLD: Knock = {
  straight: { headTurn: [-0.6, 0, 0], neckTurn: [-0.42, 0, 0], torsoTurn: [-0.4, 0, 0], hipsTurn: [-0.12, 0, 0], face: [0.8, 1, 0], mouth: [0, 0.5, 0] },
  across: { headTurn: [0, 0.75, -0.2], neckTurn: [0, 0.36, -0.34], torsoTurn: [0, 0.3, -0.2] },
  down: { headTurn: [0.7, 0, 0], neckTurn: [0.42, 0, 0], torsoTurn: [0.4, 0, 0] },
};

/** He is lifted off his heels, stretches out on the air like a plank, and comes down flat. */
const knockout: Reel = {
  push: 0.62,
  create: (travel, way) => {
    const turned = way[0] * TURNS * 0.7;
    const [x, y, z] = GUARD.hips;
    const down = 0.52;
    const lifted = { hips: [x, y + 0.05, z + (travel - LIES_BEHIND) * 0.2], hipsTurn: [-0.4, -0.3 + turned * 0.4, 0] } satisfies PartialPose;
    const flat = { hips: lyingAt(travel, turned, 0.86, 0.5), hipsTurn: [-1.05, turned * 0.8, 0] } satisfies PartialPose;
    const drops = { hips: lyingAt(travel, turned, 0.52, 0.8), hipsTurn: [-1.52, turned, 0] } satisfies PartialPose;
    return stayingAt(withHandOnChest(GUARD, createRecoil(GUARD, down + COMES_TO_REST + 1, [
      { time: 0.055, pose: knocked(GUARD, OUT_COLD, way) },
      { time: 0.13, pose: { ...lifted, ...flungLegs(lifted, { L: [0.55, 0.45, 0.1], R: [0.05, 0.35, 0.08] }), kick: [0.9, 0.5, 0.4], upperArmR: [0.5, 0.1, 0.3], forearmR: [0.9, 0.5, 0], openR: [1, 0, 0] } },
      { time: 0.26, pose: { ...flat, ...flungLegs(flat, { L: [0.7, 0.3, 0.14], R: [0.35, 0.45, 0.12] }), torsoTurn: [-0.15, 0, 0], neckTurn: [-0.1, 0, 0], headTurn: [-0.1, 0, 0], kick: [1, 1, 1], upperArmR: [0.2, 0.3, 0.2], forearmR: [0.4, 0.5, 0] } },
      { time: 0.4, pose: { ...drops, ...flungLegs(drops, { L: [0.75, 0.3, 0.14], R: [0.45, 0.45, 0.14] }), torsoTurn: [0.05, 0, 0], neckTurn: [0.25, 0, 0], headTurn: [0.2, 0, 0], upperArmR: [0.05, 0.05, 0.1], forearmR: [0.3, 0.5, 0] } },
      ...liesStill(down, travel, turned),
    ], travel), handLetGo(down), Infinity), down + COMES_TO_REST);
  },
};

/** Out of the air for good. */
const knockoutAloft: Reel = {
  push: 0.8,
  create: (travel, way, rise) => {
    const turned = way[0] * TURNS;
    const drop = dropping({ standing: GUARD.hips[1], rise, to: HIPS.landing, up: 0.7 + 2 * way[1] });
    const down = drop.lands;
    const { found, keys } = turnedOver(travel, way, turned, drop);
    return stayingAt(withHandOnChest(GUARD, createRecoil(GUARD, down + COMES_TO_REST + 1, [...keys, ...liesStill(down, travel, turned)], travel, {}, found), handLetGo(down), Infinity), down + COMES_TO_REST);
  },
};

/** With nobody to call it back, the hand he guards with ends up on the floor beside him, the joint still in it. */
const handLetGo = (down: number) => courseThrough([[0, [0, 0, 0]], [0.1, [0.1, 0.08, 0.02]], [down, [0.16, 0.06, -0.05]], [down + 0.18, [0.27, 0.04, -0.36]], [down + 0.26, [0.28, 0.03, -0.32]], [down + 0.38, [0.28, 0.03, -0.36]]]);

export const FALLS = { sweep, aloft, knockout, 'knockout-aloft': knockoutAloft };
