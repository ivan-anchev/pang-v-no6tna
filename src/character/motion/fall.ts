import { Quaternion, Vector3 } from 'three';
import type { Vec3 } from '../../geometry/sdf';
import type { PartialPose, Pose } from '../rig/pose';
import { BIND_JOINTS, type Side } from '../rig/skeleton';
import { hipJoint, turnOf } from '../rig/trunk';

/** What every fall has in common: legs that fly where his hips take them, and hips that nothing holds up. */

const lengthOf = (from: Vec3, to: Vec3) => new Vector3(...to).distanceTo(new Vector3(...from));
const THIGH = lengthOf(BIND_JOINTS.thighL, BIND_JOINTS.shinL);
const SHIN = lengthOf(BIND_JOINTS.shinL, BIND_JOINTS.footL);

/** A leg as his hips see it: [how far the thigh is raised in front of him, bend of the knee, how far it is spread], in radians. */
export type FlungLeg = Vec3;

type Trunk = Pick<Pose, 'hips' | 'hipsTurn'>;

/**
 * Legs off the floor, for a man whose hips are like that. `points` is how far he points each foot, and `rolls` how far each leg has
 * rolled outwards about the line from his hip to his heel, knee and toes together, in radians.
 */
export function flungLegs(trunk: Trunk, legs: Record<Side, FlungLeg>, points: Record<Side, number> = { L: 0.3, R: 0.3 }, rolls: Record<Side, number> = { L: 0, R: 0 }): PartialPose {
  const yaw = trunk.hipsTurn[1];
  return {
    footL: ankleOf(trunk, 'L', legs.L), footTurnL: [points.L, yaw + rolls.L, legs.L[2]],
    footR: ankleOf(trunk, 'R', legs.R), footTurnR: [points.R, yaw - rolls.R, -legs.R[2]],
  };
}

function ankleOf(trunk: Trunk, side: Side, [raise, bend, spread]: FlungLeg): Vec3 {
  const hanging = (angle: number, length: number) => new Vector3(0, -Math.cos(angle), Math.sin(angle)).multiplyScalar(length);
  const leg = hanging(raise, THIGH).add(hanging(raise - bend, SHIN));
  leg.applyAxisAngle(new Vector3(0, 0, 1), side === 'L' ? spread : -spread);
  return leg.applyQuaternion(new Quaternion().setFromEuler(turnOf(trunk.hipsTurn))).add(hipJoint(trunk, side)).toArray();
}

/** Pulls him down harder than the world would: a fight is over by the time that lets go of a man. */
const GRAVITY = 12;

/** With his soles this close to the floor, in metres, a blow has to throw him up before he can fall: so fast, at the least, in metres a second, from right on it. */
const TOO_LOW_TO_FALL = 0.25;
const THROWN_UP = 1.1;

/** Hips that nothing holds up, `rise` metres over where they are when he stands, on their way down to the height `to`. The blow sends them off upwards at `up` metres a second. */
export function dropping({ standing, rise, to, up: sentOff }: { standing: number; rise: number; to: number; up: number }) {
  const from = standing + rise;
  const up = Math.max(sentOff, THROWN_UP * (1 - rise / TOO_LOW_TO_FALL));
  return {
    /** When they get there, in seconds. */
    lands: (up + Math.sqrt(up ** 2 + 2 * GRAVITY * (from - to))) / GRAVITY,
    heightAt: (time: number) => from + up * time - (GRAVITY * time ** 2) / 2,
    speedAt: (time: number) => up - GRAVITY * time,
  };
}
