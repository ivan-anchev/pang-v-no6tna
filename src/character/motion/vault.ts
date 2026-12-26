import type { Vec3 } from '../../geometry/sdf';
import type { PartialPose, Pose } from '../rig/pose';
import { add } from '../../geometry/vec';
import { FEELS_THE_FLOOR, footAt, takeOffSpeed, trunkOf, trunkSpeed } from './flight';
import type { Vault } from './move-set';
import { createMove, type Key } from './track';

/** How a man goes over another. Times are seconds from when he sets off, heights metres. */
export interface VaultHow {
  /** How deep he sinks for it, and when he is at the bottom of that. */
  sinks: number;
  sunk: number;
  leaves: number;
  touches: number;
  /** How far his hips rise from where he leaves the floor. */
  rises: number;
  /** How high his hips are once he has caught his weight again. */
  catches: number;
  /** Drawn up as small as he gets, his hips where `TUCKED` has them. */
  tucked: Pose;
  /** What his trunk does as he sinks, as he leaves the floor and as he catches himself. */
  crouches: PartialPose;
  stretches: PartialPose;
  folds: PartialPose;
}

/** How much of his way across he keeps for when he is above the other man, from 0 to 1: his legs have to be up before they are over him. */
const UP_FIRST = 0.4;
/** How long after he touches the floor he has caught his weight, and stands in his guard again if he does nothing else, in seconds. */
const [CAUGHT, STANDS] = [0.085, 0.25];
const TURN = 2 * Math.PI;

/** A jump high enough to clear a man who stands up straight: he goes up as fast as that takes and comes down the same way, his feet drawn up while he is over the other. */
export function vaultOver(guard: Pose, how: VaultHow): Vault {
  const { sinks, sunk, leaves, touches, rises, catches, tucked } = how;
  const [caught, over] = [touches + CAUGHT, touches + STANDS];
  const trunkAt = trunkOf(guard);
  const inTheAir = touches - leaves;
  const speed = takeOffSpeed(rises, inTheAir);
  const off = guard.hips[1] + 0.02;
  const { footL, footR, footTurnL, footTurnR } = guard;
  const hangs = (foot: 'footL' | 'footR'): Vec3 => [tucked[foot][0], tucked[foot][1] - tucked.hips[1], tucked[foot][2]];
  return {
    lands: touches + FEELS_THE_FLOOR,
    rises,
    create: (distance) => {
      const drift = distance / (touches + 0.05 - sunk);
      const crossed = (time: number) => (time - sunk) / (touches + 0.05 - sunk);
      const along = (time: number) => distance * (crossed(time) - (UP_FIRST / TURN) * Math.sin(TURN * crossed(time)));
      const driftAt = (time: number) => drift * (1 - UP_FIRST * Math.cos(TURN * crossed(time)));
      const heightAt = (time: number) => off + speed * (time - leaves) * (1 - (time - leaves) / inTheAir);
      const speedAt = (time: number) => speed * (1 - (2 * (time - leaves)) / inTheAir);
      const { hips: _hips, footL: _footL, footR: _footR, wristL: _wristL, ...curled } = tucked;
      const inTuck = (share: number): Key => {
        const time = leaves + share * inTheAir;
        const hips: Vec3 = [guard.hips[0], heightAt(time), guard.hips[2] + along(time)];
        const flies: PartialPose = { hips: [0, speedAt(time), driftAt(time)] };
        return {
          time,
          pose: { ...curled, hips, footL: add(hips, hangs('footL')), footR: add(hips, hangs('footR')), wristL: add(hips, add(tucked.wristL, [-tucked.hips[0], -tucked.hips[1], -tucked.hips[2]])) },
          speed: { ...flies, footL: flies.hips!, footR: flies.hips!, wristL: flies.hips! },
        };
      };
      return createMove(guard, over, [
        { time: sunk, pose: { ...trunkAt(guard.hips[1] - sinks, 0), ...how.crouches }, speed: trunkSpeed(0, drift * 0.35) },
        { time: leaves - 0.01, pose: { footL, footR } },
        { time: leaves, pose: { ...trunkAt(off, along(leaves)), ...how.stretches, footTurnL: [0.8, footTurnL[1], 0], footTurnR: [0.85, footTurnR[1], 0] }, speed: trunkSpeed(speed, driftAt(leaves)) },
        inTuck(0.27), inTuck(0.5), inTuck(0.7),
        { time: touches, pose: {
          ...trunkAt(off - 0.01, along(touches)), ...how.stretches, footL: footAt(footL, 0.012, distance), footR: footAt(footR, 0.012, distance),
          footTurnL: [0.5, footTurnL[1], 0.05], footTurnR: [0.65, footTurnR[1], 0],
        }, speed: { ...trunkSpeed(-speed * 0.8, driftAt(touches) * 0.7), footL: [0, -0.9, 0], footR: [0, -0.9, 0] } },
        { time: touches + 0.033, pose: { footL: footAt(footL, 0, distance), footR: footAt(footR, 0, distance) } },
        { time: touches + 0.05, pose: { footTurnL: [0.02, footTurnL[1], 0.12], footTurnR: [0.35, footTurnR[1], -0.06] } },
        { time: caught, pose: { ...trunkAt(catches, distance + 0.02, 0.5), ...how.folds } },
      ], distance);
    },
  };
}
