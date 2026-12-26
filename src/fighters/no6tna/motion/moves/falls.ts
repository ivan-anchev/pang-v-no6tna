import type { Vec3 } from '../../../../geometry/sdf';
import { add } from '../../../../geometry/vec';
import { dropping, flungLegs } from '../../../../character/motion/fall';
import { withHandOnChest, type Reel } from '../../../../character/motion/reel';
import { courseThrough, createRecoil, type Key } from '../../../../character/motion/track';
import type { PartialPose, Pose } from '../../../../character/rig/pose';
import { GUARD } from '../guard';

/*
 * He is light: a blow turns him over in the air, his feet go higher than his head and he comes down on his shoulders. He lies no
 * longer than he has to: he draws his knees up, rocks back on his shoulders and rolls forward onto his feet with a push of his free hand.
 */

/** How far behind the place where he will stand again his hips lie, in metres. */
const LIES_BEHIND = 0.52;
/** How high off the floor his hips are on his back, as he comes down on his shoulders, and drawn up over them, in metres. */
const HIPS = { lying: 0.133, landing: 0.206, rocking: 0.27, rolling: 0.17 };
/** How far a blow from the side turns him on his way down, in radians. */
const TURNS = 0.45;
/** How long he takes from the floor to his guard, in seconds, and how long before that he is steady on his feet. */
const GETS_UP = 0.97;
const STEADIES = 0.1;

/** His free arm straight down to the floor beside him, his weight on the palm. */
const PROPPED: PartialPose = { upperArmR: [0.78, -1.33, 1.34], forearmR: [1.25, 0.78, 0], handR: [1.2, 0, 0], openR: [0.9, 0, 1] };

/** Where his shoulders hang once he has let go of his guard. */
export const HANGING = { shoulderL: [0.04, 0.16, 0], shoulderR: [-0.04, -0.08, 0] } satisfies PartialPose;

/** Where his hips lie, `travel` metres in all from where he was hit, turned to a side by a blow that came from one. */
export const lyingAt = (travel: number, turned: number, height: number, share = 1): Vec3 => [-turned * 0.26 * share, height, (travel - LIES_BEHIND) * share];

/** From when his shoulders hit the floor, at `down`, until he is in his guard again. */
function liesAndRollsUp(down: number, travel: number, turned: number): Key[] {
  const { hips: [, standing, ahead], footL: [lx, ly, lz], footR: [rx, ry, rz], footTurnL, footTurnR } = GUARD;
  const lands = { hips: lyingAt(travel, turned, HIPS.landing, 0.97), hipsTurn: [-1.72, turned, 0] } satisfies PartialPose;
  const slaps = { hips: lyingAt(travel, turned, HIPS.lying), hipsTurn: [-1.55, turned, 0] } satisfies PartialPose;
  const rocks = { hips: add(lyingAt(travel, turned, HIPS.rocking), [0, 0, -0.12]), hipsTurn: [-1.92, turned, 0] } satisfies PartialPose;
  const rolls = { hips: add(lyingAt(travel, turned, HIPS.rolling), [0, Math.abs(turned) * 0.08, 0.09]), hipsTurn: [-0.7, turned * 0.6 - 0.25, 0.05] } satisfies PartialPose;
  return [
    { time: down, pose: { ...lands, ...HANGING, ...flungLegs(lands, { L: [0.75, 0.5, 0.1], R: [0.45, 0.6, 0.1] }), torsoTurn: [0.1, 0, 0], neckTurn: [0.35, 0, 0], headTurn: [0.25, 0, 0], upperArmR: [0, -0.35, 0.2], forearmR: [0.25, 0.4, 0], openR: [1, 0, 0], kick: [1, 1, 1], face: [1.4, 1, 0], mouth: [0, 1, 0.3] } },
    { time: down + 0.1, pose: { ...slaps, ...flungLegs(slaps, { L: [0.85, 0.95, 0.12], R: [0.55, 1, 0.12] }), torsoTurn: [-0.02, 0, 0], neckTurn: [-0.1, 0, 0], headTurn: [-0.24, 0.1, 0], upperArmR: [0.04, -0.4, 0] } },
    { time: down + 0.22, pose: { ...slaps, ...HANGING, ...flungLegs(slaps, { L: [1.1, 1.75, 0.14], R: [0.9, 1.6, 0.14] }), torsoTurn: [0, 0, 0], neckTurn: [-0.06, 0, 0], headTurn: [-0.18, 0.15, 0], upperArmR: [0.02, -0.45, 0], forearmR: [0.25, 0.4, 0], face: [0.7, 0.6, 0], mouth: [0, 0.4, 0] } },
    // Knees to his chest, back over his shoulders.
    { time: down + 0.36, pose: { ...rocks, ...flungLegs(rocks, { L: [1.7, 1.5, 0.12], R: [1.6, 1.5, 0.12] }), torsoTurn: [0.5, 0, 0], neckTurn: [0.4, 0, 0], headTurn: [0.3, 0, 0], upperArmR: [0.3, -0.7, 0.2], forearmR: [0.6, 0.3, 0], face: [1.1, 0.3, 0], kick: [1, 1, 1] } },
    { time: down + 0.5, pose: { ...rolls, ...flungLegs(rolls, { L: [1.9, 1.85, 0.1], R: [1.85, 2.1, 0.1] }), torsoTurn: [0.7, -0.1, 0.12], neckTurn: [0.1, 0.2, 0], headTurn: [0, 0.15, 0], shoulderR: [0.1, 0.05, 0], ...PROPPED, mouth: [0, 0.2, 0] } },
    // Onto his feet, off the hand he has put down beside him, and the roll carries him on up.
    { time: down + 0.6, pose: { footL: [lx, ly, lz + travel], footR: [rx, ry, rz + travel], footTurnL: [0.15, footTurnL[1], 0.1], footTurnR: [0.5, footTurnR[1], -0.1], kick: [0, 0, 0.9] } },
    { time: down + 0.65, pose: { hips: [-turned * 0.1 - 0.04, 0.31 + Math.abs(turned) * 0.24, travel - 0.28], hipsTurn: [-0.05, turned * 0.35 - 0.4, 0.16], torsoTurn: [0.62, -0.2, 0.2], neckTurn: [-0.05, 0.35, -0.05], headTurn: [-0.25, 0.2, -0.04], shoulderR: [0.1, 0.05, 0], ...PROPPED, upperArmR: [0.45, -1.33, 1.4], forearmR: [1.2, 0.78, 0], face: [0.8, 0.1, 0] } },
    { time: down + 0.75, pose: { hips: [-0.03, 0.5, travel - 0.12], hipsTurn: [0.25, -0.48, 0.1], torsoTurn: [0.62, -0.22, 0.12], headTurn: [-0.38, 0.22, -0.02], shoulderR: [-0.04, 0.08, 0], upperArmR: [0.9, -0.6, 1], forearmR: [0.5, 0.7, 0], handR: [0.4, 0, 0], openR: [0.6, 0, 0], kick: [0, 0, 0.4] } },
    { time: down + 0.86, pose: { hips: [0, 0.78, travel + ahead + 0.03], hipsTurn: [0.18, -0.5, 0.02], torsoTurn: [0.4, -0.2, 0], headTurn: [-0.3, 0.24, 0], footTurnL, footTurnR, openR: [0, 0, 0], handR: GUARD.handR, kick: [0, 0, 0.1] } },
    { time: down + GETS_UP - 0.02, pose: { hips: [0, standing - 0.03, travel + ahead + 0.01], kick: [0, 0, 0] } },
  ];
}

/** The hand with the joint is flung up, and comes to his chest, where it stays until he stands. */
const handAsHeFalls = (down: number) => courseThrough([[0, [0, 0, 0]], [0.1, [0.12, 0.06, 0.04]], [down + 0.05, [0.04, 0, 0.02]], [down + 0.36, [0.02, -0.01, 0.01]], [down + 0.6, [0.09, -0.02, 0.04]], [down + GETS_UP, [0, 0, 0]]]);

/** Both his feet are whipped out from under him: he drops on his seat with his legs in the air, and his back follows. */
const sweep: Reel = {
  push: 0.6,
  create: (travel, way) => {
    const turned = way[0] * TURNS;
    const [x, y, z] = GUARD.hips;
    const down = 0.38;
    const off = { hips: [x, y - 0.03, z + (travel - LIES_BEHIND) * 0.12], hipsTurn: [-0.5, -0.3 + turned * 0.5, 0] } satisfies PartialPose;
    const drops = { hips: lyingAt(travel, turned, 0.68, 0.45), hipsTurn: [-0.78, turned, 0] } satisfies PartialPose;
    const seated = { hips: lyingAt(travel, turned, 0.24, 0.78), hipsTurn: [-1.15, turned, 0] } satisfies PartialPose;
    return withHandOnChest(GUARD, createRecoil(GUARD, down + GETS_UP, [
      { time: 0.045, pose: { face: [1.2, 0.2, 0], mouth: [0, 0.6, 0], headTurn: [0.25, 0.2, 0] } },
      { time: 0.09, pose: { ...off, ...flungLegs(off, { L: [0.95, 0.4, 0.1 + way[0] * 0.35], R: [0.65, 0.6, 0.05] }), kick: [0.95, 0.25, 0], openR: [1, 0, 0] } },
      { time: 0.115, pose: { upperArmR: [1.2, -0.2, 0.4], forearmR: [1.5, 0.6, 0] } },
      { time: 0.17, pose: { ...drops, ...flungLegs(drops, { L: [1.35, 0.3, 0.12], R: [1.1, 0.55, 0.12] }), torsoTurn: [0.3, 0, 0], neckTurn: [0.25, 0, 0], headTurn: [0.2, 0, 0], kick: [1, 1, 1], upperArmR: [0.7, -0.05, 0.3], forearmR: [0.8, 0.5, 0] } },
      { time: 0.29, pose: { ...seated, ...flungLegs(seated, { L: [1.3, 0.35, 0.12], R: [1.05, 0.5, 0.12] }), ...HANGING, torsoTurn: [0.35, 0, 0], neckTurn: [0.35, 0, 0], headTurn: [0.25, 0, 0], upperArmR: [0.05, -0.1, 0.2], forearmR: [0.35, 0.4, 0] } },
      ...liesAndRollsUp(down, travel, turned),
    ], travel), handAsHeFalls(down), down + GETS_UP - STEADIES);
  },
};

/** From a blow in the air until his shoulders hit the floor, at `down`: it turns him right over, his head goes back and his feet come up past it. */
export function turnedOver(travel: number, way: Vec3, rise: number): { found: Pose; keys: Key[]; down: number; turned: number } {
  const turned = way[0] * TURNS;
  const drop = dropping({ standing: GUARD.hips[1], rise, to: HIPS.landing, up: 0.7 + 2 * way[1] });
  const down = drop.lands;
  const along = (share: number, pitch: number) => ({
    hips: lyingAt(travel, turned, drop.heightAt(share * down), share * 0.97), hipsTurn: [pitch, GUARD.hipsTurn[1] * (1 - share) ** 2 + turned * share, 0],
  } satisfies PartialPose);
  const speedAt = (share: number) => ({ hips: [0, drop.speedAt(share * down), (0.97 * (travel - LIES_BEHIND)) / down] } satisfies PartialPose);
  const [found, hit, over] = [along(0, 0), along(0.25, -0.5), along(0.62, -1.12)];
  return { down, turned, found: { ...GUARD, ...found, ...flungLegs(found, { L: [0.9, 1.4, 0.08], R: [0.4, 1.4, 0.08] }), kick: [1, 1, 0.3] }, keys: [
    { time: 0.05, pose: { neckTurn: [0.1 + 0.4 * way[2], 0.25 + 0.25 * way[0], 0], headTurn: [0.5 * way[2], 0.28 + 0.35 * way[0], 0], face: [1.3, 1, 0], mouth: [0, 0.8, 0] } },
    { time: 0.25 * down, speed: speedAt(0.25), pose: { ...hit, ...flungLegs(hit, { L: [0.9, 1, 0.08], R: [0.3, 1.2, 0.08] }), torsoTurn: [-0.25, 0, 0], kick: [1, 1, 0.9], openR: [1, 0, 0] } },
    { time: 0.38 * down, pose: { upperArmR: [0.65, 0.2, 0.3], forearmR: [0.8, 0.5, 0] } },
    { time: 0.62 * down, speed: speedAt(0.62), pose: { ...over, ...flungLegs(over, { L: [1.1, 0.55, 0.14], R: [0.65, 0.95, 0.14] }), torsoTurn: [0.22, 0, 0], neckTurn: [0.3, 0, 0], headTurn: [0.2, 0, 0], kick: [1, 1, 1], upperArmR: [0.1, 0.05, 0.2], forearmR: [0.4, 0.4, 0] } },
  ] };
}

const aloft: Reel = {
  push: 0.8,
  create: (travel, way, rise) => {
    const { found, keys, down, turned } = turnedOver(travel, way, rise);
    return withHandOnChest(GUARD, createRecoil(GUARD, down + GETS_UP, [...keys, ...liesAndRollsUp(down, travel, turned)], travel, {}, found), handAsHeFalls(down), down + GETS_UP - STEADIES);
  },
};

export const FALLS = { sweep, aloft };
