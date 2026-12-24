import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { standingBody } from '../../../fighters/no6tna/body/standing';
import { FINGERS, SIDES, type Finger, type Side } from '../../rig/skeleton';
import { fingerPlaces } from './fingers';

const body = standingBody(), places = fingerPlaces(body);
const middleJoint = (side: Side, finger: Finger) => new Vector3(...body.hands.fingers[side][finger][1]!);

/** How far each vertex round a finger's middle joint is out on the side the finger bends away from, in metres, by whether it is told to be the back of it. */
function outwards(side: Side, finger: Finger) {
  const [knuckle, middle, next] = body.hands.fingers[side][finger].map((joint) => new Vector3(...joint)) as [Vector3, Vector3, Vector3];
  const outward = middle.clone().sub(knuckle.clone().add(next).multiplyScalar(0.5)).normalize();
  // The fingers of a closed hand lie so near each other that a joint's surroundings take in its neighbours.
  const isNearest = (at: Vector3) => FINGERS.every((other) => other === finger || middleJoint(side, other).distanceTo(at) > middle.distanceTo(at));
  const around = Array.from({ length: places.length / 3 }, (_, v) => ({ at: new Vector3().fromArray(body.positions, v * 3), along: places[v * 3]!, back: places[v * 3 + 2]! }))
    .filter(({ at }) => at.distanceTo(middle) < 0.02 && isNearest(at))
    .map(({ at, along, back }) => ({ fromJoint: Math.abs(along - 1), back, out: at.sub(middle).dot(outward) }));
  // Inside the fold skin is always nearer to the middle of a bone than to the joint.
  return { backs: around.filter(({ back, fromJoint }) => back > 0.7 && fromJoint < 0.05), palms: around.filter(({ back, fromJoint }) => back < -0.7 && fromJoint < 0.4) };
}

describe.each(SIDES)('the fingers of his %s hand', (side) => {
  it.each(FINGERS)('has the back of its %s on the side it bends away from, and the palm on the other', (finger) => {
    const { backs, palms } = outwards(side, finger);
    expect(backs.length).toBeGreaterThan(0);
    expect(palms.length).toBeGreaterThan(0);
    for (const { out } of backs) expect(out).toBeGreaterThan(0.001);
    for (const { out } of palms) expect(out).toBeLessThan(-0.001);
  });
});
