import { Vector3 } from 'three';
import type { BodyPart } from '../body/body-part';
import { LEADING_FOOT, opposite, type Facing } from '../facing';
import type { Blow } from '../motion/range';
import { FINGERS, PHALANGES, type BodyBone, type Side } from '../rig/skeleton';
import { leastDistance, placed } from './clearance';
import { SAMPLE_RATE, type Input, type Performer, type Sample } from './performance';

/** How far apart two men can be for a blow of one to land on the other, for tests. */

/** Someone who strikes and is struck. */
export interface Opponent {
  performer: Performer;
  /** What a blow has to touch: all of him but his forearms and hands, which are up in his guard. */
  target: readonly BodyPart[];
  strikesWith: Record<Blow, 'fist' | 'foot'>;
}

/** Those of a man's parts that aren't below his elbows. */
export const downToElbows = (parts: readonly BodyPart[]): readonly BodyPart[] => parts.filter(({ bone }) => !/^(forearm|wristTwist|hand)/.test(bone));

/** Further apart than any blow carries. */
const OUT_OF_REACH = 3;
/** Nearer to him than this, in metres, is touching him. */
const TOUCHING = 0.001;

/** How thick a finger and a shoe are round the points they are measured by, in metres. */
const THICKNESS = { fist: 0.012, foot: 0.045 };
/** The middle of a shoe from the ankle to the toes, as in the bind pose of the left one: how high and how far forward. */
const ALONG_THE_SHOE = [['foot', 0.095, -0.03], ['foot', 0.07, 0.04], ['toes', 0.045, 0.11], ['toes', 0.045, 0.12]] as const;

/** Where a point of one man's is for the other, who faces him from so far off. */
export const across = ({ x, y, z }: Vector3, apart: number) => new Vector3(-x, y, apart - z);

/**
 * The furthest apart the two can stand before the first key is pressed for this blow to touch the other man, who stands in his guard.
 * As on the stage, no step takes him nearer than `nearest`. 0 is for one that never touches him, as when it goes over his head.
 */
export function rangeOf(blow: Blow, inputs: readonly Input[], seconds: number, facing: Facing, attacker: Opponent, other: Opponent, nearest: number): number {
  other.performer.perform([], 1 / SAMPLE_RATE, opposite(facing));
  // Closing in by the least there is between them can't take him past the first touch.
  for (let apart = OUT_OF_REACH; ;) {
    const gap = Math.min(...strikes(attacker, blow, inputs, seconds, facing, apart, nearest).map((points) => (
      leastDistance(other.performer.rig, points.map((point) => across(point, apart).divideScalar(other.performer.rig.stature)), other.target)
    ))) - THICKNESS[attacker.strikesWith[blow]];
    if (gap < TOUCHING) return apart;
    apart -= gap;
    if (apart < 0) return 0;
  }
}

/** Where what he strikes with is over the floor, in metres, at every moment of the blow. */
function strikes({ performer, strikesWith }: Opponent, blow: Blow, inputs: readonly Input[], seconds: number, facing: Facing, apart: number, nearest: number): Vector3[][] {
  const { rig } = performer;
  const free: Side = rig.guards === 'L' ? 'R' : 'L';
  const behind: Side = LEADING_FOOT[facing] === 'L' ? 'R' : 'L';
  const fist = () => FINGERS.flatMap((finger) => PHALANGES.map((n) => new Vector3().setFromMatrixPosition(rig.placement(`${finger}${n}${free}`))));
  const foot = () => ALONG_THE_SHOE.map(([bone, y, z]) => placed(rig, `${bone}${behind}` satisfies BodyBone, [behind === 'L' ? 0.185 : -0.185, y, z]));
  const pointsAt = ({ posture, place }: Sample) => {
    rig.apply(posture);
    return (strikesWith[blow] === 'fist' ? fist() : foot()).map((point) => point.setZ(point.z + place).multiplyScalar(rig.stature));
  };
  return performer.perform(inputs, seconds, facing, [-1, (apart - nearest) / rig.stature], apart / rig.stature).filter(({ doing }, i) => doing.hands === blow && i % 2 === 0).map(pointsAt);
}
