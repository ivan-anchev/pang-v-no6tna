import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { standingBody } from '../../../fighters/no6tna/body/standing';
import { FINGERS, SIDES } from '../../rig/skeleton';
import { fingerPlaces } from './fingers';

it.each(SIDES)('tells the back of every finger of a closed %s hand from the side it is closed on', (side) => {
  const body = standingBody(), places = fingerPlaces(body);
  for (const finger of FINGERS) {
    const [knuckle, middle, , tip] = body.hands.fingers[side][finger].map((joint) => new Vector3(...joint)) as [Vector3, Vector3, Vector3, Vector3];
    const backs = Array.from({ length: places.length / 3 }, (_, v) => v)
      .filter((v) => Math.abs(places[v * 3]! - 1) < 0.15 && places[v * 3 + 2]! > 0.7)
      .map((v) => new Vector3().fromArray(body.positions, v * 3)).filter((at) => at.distanceTo(middle) < 0.02);
    expect(backs.length).toBeGreaterThan(0);
    const closedOn = knuckle.clone().add(tip).multiplyScalar(0.5);
    const away = backs.reduce((sum, at) => sum + at.distanceTo(closedOn), 0) / backs.length;
    expect(away).toBeGreaterThan(middle.distanceTo(closedOn) + 0.002);
  }
});
