import { Vector3 } from 'three';
import type { Pair } from '../../fight/presence';
import { nearness, type Capsule } from '../../geometry/capsule';
import { lerp, type Vec3 } from '../../geometry/sdf';
import { blend } from '../../geometry/vec';
import type { BodyPart } from '../body/body-part';
import type { BodyBone } from '../rig/skeleton';
import { unitsFor, type TouchedBody, type Trunk } from './body';

/** So far into each other flesh and cloth give, in metres. */
const GIVES = 0.008;
/** Nearer than this to each other two parts are kept an eye on, in metres. */
const NEAR = 0.09;
/** Of what is too deep so much is taken out at a time. */
const AT_A_TIME = 0.8;

/** A part of one man and one of the other that are close to each other. */
export type Close = Pair<BodyPart>;

/** Which parts of the two may get into each other from here. */
export function closeParts(bodies: Pair<TouchedBody>, parts: Pair<readonly BodyPart[]>): Close[] {
  const [mine, his] = [0, 1].map((i) => parts[i as 0 | 1].map((part) => inBall(part, bodies[i as 0 | 1].placed(part)))) as [InBall[], InBall[]];
  const close: Close[] = [];
  for (const a of mine) for (const b of his) if (mayTouch(a, b) && nearness(a.shape, b.shape).apart < NEAR) close.push([a.part, b.part]);
  return close;
}

/** A part where it is, and the ball round all of it. */
interface InBall {
  part: BodyPart;
  shape: Capsule;
  x: number;
  y: number;
  z: number;
  radius: number;
}

function inBall(part: BodyPart, shape: Capsule): InBall {
  const { from, to, fromRadius, toRadius } = shape;
  const radius = Math.hypot(from[0] - to[0], from[1] - to[1], from[2] - to[2]) / 2 + Math.max(fromRadius, toRadius);
  return { part, shape, x: (from[0] + to[0]) / 2, y: (from[1] + to[1]) / 2, z: (from[2] + to[2]) / 2, radius };
}

/** How a man makes way for the other one: what his trunk does for it, and how readily one of his parts goes, from 0 to 1. */
export interface Yielding {
  trunk: Trunk;
  goes: (bone: BodyBone) => number;
}

/** Takes the two out of each other where they are too deep, and says how deep they were, in metres. */
export function takeApart([one, other]: Pair<TouchedBody>, close: readonly Close[], [mine, his]: Pair<Yielding>): number {
  let deepest = 0;
  for (const [a, b] of close) {
    const between = meetingOf(one.placed(a), other.placed(b));
    const deep = -between.apart - GIVES;
    if (deep <= 0) continue;
    deepest = Math.max(deepest, deep);
    const { on, onOther, way } = between;
    const [goes, otherGoes] = [mine.goes(a.bone), his.goes(b.bone)];
    const gives = goes * one.yieldsTo(a.bone, on, way, mine.trunk) + otherGoes * other.yieldsTo(b.bone, onOther, way.clone().negate(), his.trunk);
    const units = unitsFor(AT_A_TIME * deep, gives);
    one.push(units * goes);
    other.push(units * otherGoes);
  }
  return deepest;
}

/** Whether the balls round them do. */
function mayTouch(a: InBall, b: InBall): boolean {
  const x = a.x - b.x;
  const y = a.y - b.y;
  const z = a.z - b.z;
  const reach = a.radius + b.radius + NEAR;
  return x * x + y * y + z * z < reach * reach;
}

export interface Meeting {
  apart: number;
  /** Where on the surface of each that is, and which way the first is off the other. */
  on: Vector3;
  onOther: Vector3;
  way: Vector3;
}

/** Where two parts come nearest to each other. */
export function meetingOf(one: Capsule, other: Capsule): Meeting {
  const { apart, along, alongOther } = nearness(one, other);
  const place = ({ from, to }: Capsule, share: number): Vec3 => blend(from, to, share);
  const [a, b] = [new Vector3(...place(one, along)), new Vector3(...place(other, alongOther))];
  const way = a.clone().sub(b).normalize();
  return { apart, on: a.addScaledVector(way, -lerp(one.fromRadius, one.toRadius, along)), onOther: b.addScaledVector(way, lerp(other.fromRadius, other.toRadius, alongOther)), way };
}
