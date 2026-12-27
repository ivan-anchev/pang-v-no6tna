import type { Vec3 } from '../../../../geometry/sdf';
import { dropping, flungLegs } from '../../../../character/motion/fall';
import { HIT_HIGH, ON_HIS_FEET, withHandOnChest, type Reel, type Reeling } from '../../../../character/motion/reel';
import { createRecoil, type Key } from '../../../../character/motion/track';
import type { PartialPose, Pose } from '../../../../character/rig/pose';
import { GUARD } from '../guard';
import { FLAT_BY, knockedOver, type KnockedOver } from './knocked-over';
import { BACK_FOLLOWS, HANGING, HIPS, LIES_BEHIND, RISES_AFTER, TURNS, downFrom, handAsHeFalls, liesAndGetsUp, lyingAt } from './lying';

/*
 * He goes down like a sack: seat first, then his back.
 */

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

/** Down where he stands. The pause at the blow may take him further into it, but he can't be hit again a moment later for that. */
function offHisFeet({ keys, down, turned, heldAt, hand }: KnockedOver, travel: number): Reeling {
  const falls = createRecoil(GUARD, down + RISES_AFTER, [...keys, ...liesAndGetsUp(down, travel, turned, true)], travel);
  return { ...withHandOnChest(GUARD, falls, handAsHeFalls(down, hand), downFrom(FLAT_BY)), heldAt };
}

/** In the air a blow tips him over. On his feet nothing lifts him: he goes down from where they are. */
const aloft: Reel = {
  push: 0.5,
  create: (travel, way, rise, floored = HIT_HIGH) => {
    if (rise <= ON_HIS_FEET) return offHisFeet(knockedOver(travel, way, floored), travel);
    const { found, keys, down, turned } = tippedOver(travel, way, rise);
    return withHandOnChest(GUARD, createRecoil(GUARD, down + RISES_AFTER, [...keys, ...liesAndGetsUp(down, travel, turned)], travel, {}, found), handAsHeFalls(down), downFrom(down));
  },
};

export const FALLS = { sweep, aloft };
