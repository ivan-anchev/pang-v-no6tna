import type { BodyPart } from '../../../../character/body/body-part';
import { handToCharacter } from '../../../../character/hands/placement';
import type { Rig } from '../../../../character/rig/rig';
import { BIND_JOINTS, SIDES } from '../../../../character/rig/skeleton';
import { leastDistance, placed, type Part } from '../../../../character/testing/clearance';
import { BODY } from '../../body/build';
import { HEAD_SPACE } from '../../head-seat';
import { EMBER, alongJoint } from '../../props/joint';

/** Distances between him and what he holds, and between parts of him, for tests. All are of the rig as it was last posed. */

export const HEAD: Part = { bone: 'head', from: HEAD_SPACE.toCharacter([0, -3, 1]), to: HEAD_SPACE.toCharacter([0, 5, -1]), fromRadius: 0.085, toRadius: 0.095 };
const partsOn = (bones: RegExp): readonly BodyPart[] => BODY.filter(({ bone }) => bones.test(bone));

/** All of him but the arm that holds it. */
const TRUNK_AND_REST = partsOn(/^(spine|belly|paunch|chest|breast|thigh|shin|(upperArm|forearm|wristTwist|hand)L)/);

const inHand = (rig: Rig, along: number) => placed(rig, 'handR', handToCharacter('R', alongJoint(along)));

/** From the joint, and from its ember, to the nearest of him. At his lips it is meant to touch his head. */
export function jointClearance(rig: Rig, { withHead }: { withHead: boolean }) {
  const obstacles = withHead ? [...TRUNK_AND_REST, HEAD] : TRUNK_AND_REST;
  return {
    joint: leastDistance(rig, [-2.4, -1, 1, 3].map((along) => inHand(rig, along)), obstacles),
    ember: leastDistance(rig, [placed(rig, 'handR', handToCharacter('R', EMBER))], [...TRUNK_AND_REST, HEAD]),
  };
}

const LIMBS = [
  ['forearms', /^(forearm|wristTwist)/, /^(spine|belly|chest|thigh)/],
  ['shins', /^shin/, /^(spine|belly|chest)/],
] as const;

/** From the middle of each forearm and shin to the nearest of his trunk, less half of how thick it is: how far, in metres, the two would run into each other when negative. */
export function limbClearance(rig: Rig): { limb: string; value: number } {
  const all = LIMBS.flatMap(([limb, of, against]) => partsOn(of).map(({ bone, from, to, fromRadius, toRadius }) => {
    const points = [0.35, 0.6, 1].map((share) => placed(rig, bone, [0, 1, 2].map((axis) => from[axis]! + (to[axis]! - from[axis]!) * share) as [number, number, number]));
    return { limb: `${limb} (${bone})`, value: leastDistance(rig, points, partsOn(against)) - 0.5 * Math.min(fromRadius, toRadius) };
  }));
  return all.reduce((least, one) => (one.value < least.value ? one : least));
}

/** From one of his legs' middles to the other's. */
export function legsApart(rig: Rig): number {
  const [shin] = partsOn(/^shinR/);
  const points = [0.2, 0.5, 0.8].map((share) => placed(rig, 'shinR', [0, 1, 2].map((axis) => shin!.from[axis]! + (shin!.to[axis]! - shin!.from[axis]!) * share) as [number, number, number]));
  return leastDistance(rig, points, partsOn(/^(shin|thigh)L/));
}

/** The ends of a sole, in the bind pose: his heel, and the tip of his toes. */
const SOLE = { foot: -0.075, toes: 0.165 } as const;

/** How high over the floor the lowest end of either sole is, in metres. Shoes sink a few millimetres into their own tread. */
export function lowestSole(rig: Rig): number {
  return Math.min(...SIDES.flatMap((side) => (['foot', 'toes'] as const).map((bone) => placed(rig, `${bone}${side}`, [BIND_JOINTS[`toes${side}`][0], 0, SOLE[bone]]).y)));
}
